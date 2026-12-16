import { lstat, open, readdir, readFile, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import type { NewTests, TestSeen } from '../../preload/api'
import { transcriptsFile } from '../cost'
import { t } from '../lang'
import type { Runner } from '../run'
import { flowWorkspace, workBase } from '../workspaces'
import { quietly } from './quiet'

// W1120: test code by name; a fixture under tests/ is not a test (unlike M10, which counts the folder).
const TEST_NAME = /\.(test|spec)\.[^./]+$|_test\.[^./]+$|^test_[^/]*\.py$/i
const XUNIT_NAME = /Test\.(php|java|kt|cs)$/
export const isTestFile = (path: string): boolean => {
  const name = path.split('/').pop() ?? ''
  return TEST_NAME.test(name) || XUNIT_NAME.test(name)
}

class GitFailed extends Error {}

async function lines(run: Runner, path: string, args: string[]): Promise<string[]> {
  const r = await run('git', ['-C', path, ...args])
  if (r.code !== 0) throw new GitFailed(r.stderr.trim() || `git ${args[0]} exited ${r.code}`)
  return r.stdout.split('\n').filter(Boolean)
}

/** W1120: test files added against the base (working tree) or untracked; reused while nothing in the work changed (F46). */
export const newTestFiles = (path: string, base: string, run: Runner): Promise<string[]> =>
  quietly(path, `tests:${base}`, run, async () => {
    const added = await lines(run, path, ['diff', '--name-only', '--no-renames', '--diff-filter=A', base, '--'])
    const untracked = await lines(run, path, ['ls-files', '--others', '--exclude-standard'])
    return [...new Set([...added, ...untracked])].filter(isTestFile).sort((a, b) => a.localeCompare(b))
  })

// W1121: a segment's first word is a runner, or a launcher with a runner or `test` after it.
const RUNNERS = new Set(['vitest', 'jest', 'pytest', 'phpunit', 'mocha'])
const LAUNCHERS = new Set(['npx', 'bunx', 'pnpm', 'npm', 'yarn', 'bun', 'uv', 'poetry', 'python', 'python3'])
export function isTestRun(command: string): boolean {
  const bare = command.replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, ' ')
  return bare.split(/[;&|\n]/).some((segment) => {
    const words = segment.trim().split(/\s+/).filter(Boolean)
    while (words[0] && /^[A-Za-z_]\w*=/.test(words[0])) words.shift()
    const first = words[0]?.split('/').pop() ?? ''
    if (RUNNERS.has(first)) return true
    if (first === 'go') return words[1] === 'test'
    return LAUNCHERS.has(first) && words.slice(1).some((w) => RUNNERS.has(w) || /^test\b/.test(w))
  })
}

const SAVED = /Full output saved to: (\S+)/
const SAVED_MAX = 4 * 1024 * 1024
const BACKGROUND = 'Command running in background'
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g
const TOKEN = /[A-Za-z0-9_@.+/-]+/g
const FAILURE = /\b(FAIL|FAILED|failed)\b|[✗×✕]/

interface Run {
  at: string
  failed: boolean
  names: string[]
  red: string[]
}

const tokens = (text: string): string[] => (text.match(TOKEN) ?? []).filter(isTestFile)

/** W1122: the test-file tokens a run names, and those on its failure lines. */
function runOf(at: string, command: string, text: string, failed: boolean): Run {
  const named = new Set(tokens(command))
  const red = new Set<string>()
  for (const line of text.replace(ANSI, '').split('\n')) {
    const found = tokens(line)
    if (!found.length) continue
    for (const f of found) named.add(f)
    // A file's own name (failed-login.test.ts) is no failure word.
    if (failed && FAILURE.test(line.replace(TOKEN, (w) => (isTestFile(w) ? ' ' : w)))) for (const f of found) red.add(f)
  }
  return { at, failed, names: [...named], red: [...red] }
}

const names = (file: string, token: string): boolean => token === file || token.endsWith(`/${file}`) || file.endsWith(`/${token}`)

const inside = (file: string, dir: string): boolean => {
  const r = relative(dir, file)
  return r !== '' && r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r)
}

/** W1121: the saved whole output, only from the session's own tool-results folder and never through a link. */
async function savedOutput(text: string, sessionDir: string): Promise<string> {
  const m = SAVED.exec(text)
  if (!m || !inside(m[1]!, join(sessionDir, 'tool-results'))) return text
  try {
    // A linked folder on the way leads elsewhere: the real path must stay inside too.
    if (!(await lstat(m[1]!)).isFile() || !inside(await realpath(m[1]!), await realpath(join(sessionDir, 'tool-results')))) return text
    const fh = await open(m[1]!, 'r')
    try {
      const buf = Buffer.alloc(SAVED_MAX)
      const { bytesRead } = await fh.read(buf, 0, SAVED_MAX, 0)
      return buf.subarray(0, bytesRead).toString('utf8')
    } finally {
      await fh.close()
    }
  } catch {
    return text
  }
}

const contentText = (content: unknown): string =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content
          .filter((b): b is { text: string } => b?.type === 'text' && typeof b.text === 'string')
          .map((b) => b.text)
          .join('\n')
      : ''

interface FileState {
  offset: number
  /** The last timestamp read in this file, kept across asks (W1123). */
  at: string
  pending: Map<string, string>
}
interface Session {
  files: Map<string, FileState>
  runs: Run[]
}

/** The complete lines after `from`, or null when the file shrank. */
async function readNew(file: string, from: number): Promise<{ text: string; next: number } | null> {
  const fh = await open(file, 'r')
  try {
    const { size } = await fh.stat()
    if (size < from) return null
    const buf = Buffer.alloc(size - from)
    await fh.read(buf, 0, buf.length, from)
    const end = buf.lastIndexOf(10) + 1
    return { text: buf.subarray(0, end).toString('utf8'), next: from + end }
  } finally {
    await fh.close()
  }
}

type Block = { type?: unknown; id?: unknown; name?: unknown; input?: { command?: unknown }; tool_use_id?: unknown; content?: unknown; is_error?: unknown }

async function take(state: FileState, text: string, sessionDir: string, runs: Run[]): Promise<void> {
  for (const line of text.split('\n')) {
    if (!line.includes('"tool_use"') && !line.includes('"tool_result"')) continue
    let entry: { timestamp?: unknown; message?: { content?: unknown } }
    try {
      entry = JSON.parse(line)
    } catch {
      continue
    }
    if (typeof entry?.timestamp === 'string') state.at = entry.timestamp
    const content = entry?.message?.content
    if (!Array.isArray(content)) continue
    for (const b of content as Block[]) {
      if (b?.type === 'tool_use' && b.name === 'Bash' && typeof b.id === 'string' && typeof b.input?.command === 'string' && isTestRun(b.input.command)) {
        state.pending.set(b.id, b.input.command)
      } else if (b?.type === 'tool_result' && typeof b.tool_use_id === 'string') {
        const command = state.pending.get(b.tool_use_id)
        if (command === undefined) continue
        state.pending.delete(b.tool_use_id)
        const inline = contentText(b.content)
        if (inline.startsWith(BACKGROUND)) continue
        runs.push(runOf(state.at, command, await savedOutput(inline, sessionDir), b.is_error === true))
      }
    }
  }
}

/** W1123: red-green when the last is green after a red, green when never red, red when the last is red. */
function verdict(file: string, runs: Run[]): TestSeen | null {
  let out: TestSeen | null = null
  let wasRed = false
  for (const r of runs) {
    if (r.red.some((x) => names(file, x))) {
      out = 'red'
      wasRed = true
    } else if (!r.failed && r.names.some((x) => names(file, x))) out = wasRed ? 'red-green' : 'green'
  }
  return out
}

export function createRedGreen() {
  const sessions = new Map<string, Session>()
  // One read at a time: two asks must not read from the same offset.
  let queue: Promise<unknown> = Promise.resolve()

  async function read(session: string): Promise<Run[]> {
    const raw = await readFile(transcriptsFile(session), 'utf8').catch(() => '')
    let s = sessions.get(session)
    if (!s) sessions.set(session, (s = { files: new Map(), runs: [] }))
    for (const transcript of raw.split('\n').filter((p) => p.endsWith('.jsonl'))) {
      const sessionDir = transcript.slice(0, -'.jsonl'.length)
      const subs = await readdir(join(sessionDir, 'subagents')).catch(() => [] as string[])
      for (const file of [transcript, ...subs.filter((f) => f.endsWith('.jsonl')).sort().map((f) => join(sessionDir, 'subagents', f))]) {
        const state = s.files.get(file) ?? { offset: 0, at: '', pending: new Map<string, string>() }
        const got = await readNew(file, state.offset).catch(() => undefined)
        if (got === null) {
          sessions.delete(session)
          return read(session)
        }
        if (!got) continue
        await take(state, got.text, sessionDir, s.runs)
        state.offset = got.next
        s.files.set(file, state)
      }
    }
    return s.runs
  }

  const seen = (session: string, files: string[]): Promise<Record<string, TestSeen | null>> => {
    const next = queue.then(async () => {
      // Array.prototype.sort is stable: equal times keep the order read.
      const runs = [...(await read(session))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
      return Object.fromEntries(files.map((f) => [f, verdict(f, runs)]))
    })
    queue = next.catch(() => undefined)
    return next
  }

  /** W1124: the answer for `atril:flow:tests`. */
  async function tests(id: string, run: Runner): Promise<NewTests | null> {
    const ws = await flowWorkspace(id, run)
    if (!ws) return null
    let files: string[]
    try {
      files = await newTestFiles(ws.path, await workBase(ws, run), run)
    } catch (e) {
      if (!(e instanceof GitFailed)) throw e
      return { error: t("Could not read this work's new tests."), detail: e.message }
    }
    const v = files.length ? await seen(ws.session, files) : {}
    return { files: files.map((path) => ({ path, seen: v[path] ?? null })) }
  }

  return { seen, tests }
}

export const redGreen = createRedGreen()
