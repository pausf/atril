import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IdeaJiraResult, IdeaResult, Lesson, LessonsState, JiraBoard, LibrettoCounts, LibrettoInFlight, LibrettoQueued, LibrettoState, WorkRefusal, WorkspaceResult, LibrettoInitResult } from '../preload/api'
import type { JiraCreds } from './credentials/check'
import { hasLessons } from './agent'
import { t } from './lang'
import { readChecklist } from './flow/checklist'
import { changeFolders, isQueued, QUEUED, queuedOn } from './flow/stage'
import { readRepos } from './repos'
import { reading as limited, run as defaultRun, type Runner } from './run'
import { flowPrompt, listWorkspaces, openWorktree, readRecordsOrNone } from './workspaces'
import { netProblem } from './net-problem'

const MAX_NAME = 40
const SAFE_NAME = /^[a-z0-9][a-z0-9._-]*$/i

const changesDir = (root: string): string => join(root, '.agents', 'changes')
const rel = (name: string): string => join('.agents', 'changes', name, 'proposal.md')

function reading(text: string): string | undefined {
  const body = /^## Reading[ \t]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text)?.[1]
  return body?.split('\n').find((l) => l.trim() !== '')?.trim()
}

const ASK = /^## The ask, verbatim[ \t]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m
const unquote = (l: string): string => l.replace(/^> ?/, '').trimEnd()
const askLines = (text: string): string[] => (ASK.exec(text)?.[1] ?? '').split('\n').map(unquote)
const askText = (text: string): string => askLines(text).join('\n').trim()
const firstLine = (text: string): string | undefined => askLines(text).find((l) => l.trim() !== '')?.trim()
const quote = (ask: string): string => ask.split('\n').map((l) => `> ${l.trimEnd()}`.trimEnd()).join('\n')

async function inFlightOf(dir: string): Promise<{ queued: Array<[string, string]>; inFlight: LibrettoInFlight[] }> {
  const queued: Array<[string, string]> = []
  const inFlight: LibrettoInFlight[] = []
  for (const name of await changeFolders(dir, { queued: true })) {
    const text = await readFile(join(dir, name, 'proposal.md'), 'utf8').catch(() => '')
    if (isQueued(text)) {
      queued.push([name, text])
      continue
    }
    const c = await readChecklist(join(dir, name))
    inFlight.push({ name, closed: c?.closed ?? 0, total: c?.total ?? 0, ...(c?.firstOpen !== undefined && { firstOpen: c.firstOpen }) })
  }
  return { queued, inFlight }
}

/** W1181: `works` are the repo's work folders; a change in flight there replaces the checkout's copy, the first work winning. */
export async function librettoState(repoPath: string, run: Runner = defaultRun, works: string[] = []): Promise<LibrettoState> {
  const dir = changesDir(repoPath)
  if (!(await stat(dir).then((s) => s.isDirectory(), () => false))) return { none: true }
  const branches = new Set((await limited(run)('git', ['-C', repoPath, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/feat/'])).stdout.split('\n'))
  const own = await inFlightOf(dir)
  const queued: LibrettoQueued[] = own.queued.map(([name, text]) => {
    const r = reading(text) ?? firstLine(text)
    return { name, date: queuedOn(text)!, ask: askText(text), ...(r !== undefined && { reading: r }), started: branches.has(`feat/${name}`) }
  })
  const flight = new Map(own.inFlight.map((f) => [f.name, f]))
  const fromWork = new Set<string>()
  for (const path of works) {
    for (const f of (await inFlightOf(changesDir(path))).inFlight) {
      if (fromWork.has(f.name)) continue
      fromWork.add(f.name)
      flight.set(f.name, f)
    }
  }
  queued.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
  // An idea started from the queue stays queued in the checkout; its work's copy is the one in flight.
  return { queued: queued.filter((q) => !fromWork.has(q.name)), inFlight: [...flight.values()] }
}

const missingFolder = (repo: { id: string; path: string }): { error: string; fix: 'settings' } => ({
  error: t('The folder of {repo} no longer exists ({path}).', { repo: repo.id, path: repo.path }),
  fix: 'settings'
})

/** W1181, W1183, W1193: a registered repo's state, with its works' changes in flight and whether `.agents/` is in git. */
export async function librettoStateFor(repoId: string, run: Runner = defaultRun): Promise<LibrettoState> {
  const repo = (await readRepos()).find((r) => r.id === repoId)
  if (!repo) return { error: t('There is no repo “{id}”', { id: repoId }) }
  if (!existsSync(repo.path)) return missingFolder(repo)
  const works = (await readRecordsOrNone())
    .filter((r) => r.repoId === repoId && r.mode !== 'review' && !r.merged && r.path !== repo.path && existsSync(r.path))
    .map((r) => r.path)
  const s = await librettoState(repo.path, run, works)
  if (!('queued' in s)) return s
  const git = limited(run)
  const ls = await git('git', ['-C', repo.path, 'ls-files', '--', '.agents'])
  if (ls.code !== 0 || ls.stdout.trim() !== '') return s
  const ignored = (await git('git', ['-C', repo.path, 'check-ignore', '-q', '.agents'])).code === 0
  return ignored ? s : { ...s, untracked: true }
}

const SEP = ' · '
const RESOLVED = /^Resolved:/m
const blank = /^(?:[ \t]*\r?\n)+|(?:\r?\n[ \t]*)+$/g

function lesson(entry: string): Lesson {
  const [head = '', ...body] = entry.split('\n')
  const parts = head.trim().split(SEP)
  const text = body.join('\n').replace(blank, '')
  const three = parts.length >= 3
  return { date: parts[0] ?? '', change: three ? parts.slice(1, -1).join(SEP) : parts.slice(1).join(SEP), seam: three ? (parts.at(-1) ?? '') : '', text, resolved: RESOLVED.test(text) }
}

// Digit-led seams by their number, then the rest by text; '' (no seam) last.
const seamKey = (seam: string): [number, number, string] => {
  const n = /^\d+/.exec(seam)?.[0]
  return seam === '' ? [2, 0, ''] : n !== undefined ? [0, Number(n), seam] : [1, 0, seam]
}
const bySeam = (a: string, b: string): number => {
  const [x, y] = [seamKey(a), seamKey(b)]
  return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2])
}

const PROSE = 'prose'

/** W1719, W1722: the lessons `libretto lessons` calls without a working check, as heading and reason; none without the CLI. */
async function withoutCheck(repoPath: string, run: Runner): Promise<Set<string>> {
  const r = await run('libretto', ['lessons'], { cwd: repoPath, timeoutMs: 2000 })
  const out = r.code === 0 && r.stdout.startsWith('lessons: ') ? r.stdout.replace(/\r/g, '') : ''
  // W1721: a name in «» is one the CLI cannot read, so its «has no «…» says nothing.
  const named = out.matchAll(/^(?:BROKEN(.*) — Check: (?!.* has no «)(.*)|DEBT(.*) — resolved as prose)/gm) // i18n-ignore: what the CLI prints
  return new Set([...named].map(([, broken, why, debt]) => `${(broken ?? debt)!.trim()}\n${why ?? PROSE}`))
}

// ponytail: a `## ` heading that is no lesson is an entry here and part of the lesson above for the CLI, so its own Check: marks neither; join them if a ledger ever has one.
/** W1720: the reasons the CLI could give for this entry; its headings repeat, so the heading alone is not enough. */
function reasons({ text }: Lesson): string[] {
  const check = [...text.matchAll(/^Check:(.*)/gm)].at(-1)?.[1]!.trim()
  if (check) {
    const [file, name] = check.split(/\s+/)
    return [`${file} does not exist`, `${file} has no ${name}`]
  }
  // The last one, with the lines it wraps onto.
  const reading = [...text.matchAll(/^Resolved:.*(?:\n(?!Resolved:|Check:|#).*\S.*)*/gm)].at(-1)?.[0].replace(/\s+/g, ' ')
  return reading && !/one-off|flow defect/i.test(reading) ? [PROSE] : []
}

/** W1080, W1081: the ledger grouped by the seam each heading names, newest first (the file is append-only). */
export async function readLessons(repoPath: string, run: Runner = defaultRun): Promise<LessonsState> {
  if (!(await hasLessons(repoPath))) return { groups: [] }
  let text: string
  try {
    text = (await readFile(join(repoPath, '.agents', 'lessons.md'), 'utf8')).replace(/\r\n/g, '\n')
  } catch (err) {
    return { error: t("I couldn't read this repo's lessons."), detail: (err as NodeJS.ErrnoException).code ?? String(err) }
  }
  const groups = new Map<string, Lesson[]>()
  const entries = text.split(/^## /m).slice(1).reverse()
  const named = entries.length > 0 ? await withoutCheck(repoPath, run) : new Set<string>()
  for (const entry of entries) {
    const l = lesson(entry)
    const head = entry.split('\n', 1)[0]!.trim()
    if (reasons(l).some((why) => named.has(`${head}\n${why}`))) l.noCheck = true
    groups.set(l.seam, [...(groups.get(l.seam) ?? []), l])
  }
  return { groups: [...groups.keys()].sort(bySeam).map((seam) => ({ seam, lessons: groups.get(seam) ?? [] })) }
}

const RETRO = /^retro\/\d{4}-\d{2}-\d{2}(-\d+)?$/

/** W1082: the retro is a work of its own on `retro/<today>`, its first message the bundled command; W1182: one at a time. */
export async function startRetro(repoId: string, run: Runner = defaultRun): Promise<WorkspaceResult> {
  const repo = (await readRepos()).find((r) => r.id === repoId)
  if (!repo) return { error: t('There is no repo “{id}”', { id: repoId }) }
  const open = (await readRecordsOrNone()).find((r) => r.repoId === repoId && !r.merged && RETRO.test(r.branch))
  if (open) {
    const view = (await listWorkspaces(run).catch(() => [])).find((w) => w.id === open.id)
    return { workspace: view ?? { ...open, alive: false } }
  }
  const base = `retro/${today()}`
  let branch = base
  for (let n = 2; (await run('git', ['-C', repo.path, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`])).code === 0; n++) branch = `${base}-${n}`
  return openWorktree({ repoId, branch, agent: 'claude', prompt: '/libretto:libretto-retro', worktree: true }, run)
}

/** The counts are all in the files: git is not asked, so no repo waits for another's. */
export async function librettoCounts(repoId: string): Promise<LibrettoCounts> {
  const s = await librettoStateFor(repoId, async () => ({ code: 1, stdout: '', stderr: '' }))
  return 'queued' in s ? { none: false, queued: s.queued.length, inFlight: s.inFlight.length } : { none: true, queued: 0, inFlight: 0 }
}

const slug = (text: string): string =>
  (text.split('\n')[0] ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const today = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const taken = (dir: string, name: string): Promise<boolean> => stat(join(dir, name)).then(() => true, () => false)

/** W101: whole words up to `max`; the extra character keeps a word that ends exactly at `max`, and only a first word longer than that is cut. */
const cut = (s: string, max: number): string => (s.length <= max ? s : (/^(.*)-/.exec(s.slice(0, max + 1))?.[1] ?? s.slice(0, max)))

async function freeName(dir: string, text: string): Promise<string> {
  const base = cut(slug(text), MAX_NAME) || 'idea'
  if (!(await taken(dir, base))) return base
  for (let n = 2; ; n++) {
    const suffix = `-${n}`
    const name = `${cut(base, MAX_NAME - suffix.length)}${suffix}`
    if (!(await taken(dir, name))) return name
  }
}

/** W652: git's own words go folded in `detail`; Terminal at the repo is where they get fixed. */
const gitRefused = (error: string, r: { stderr: string }): { error: string; detail: string; fix: 'terminal' } => ({ error, detail: r.stderr.trim(), fix: 'terminal' })

/** What `/libretto-queue` does in its steps 2–3, without a model. The commit names the file so nothing else staged rides along. */
export async function queueIdea(repoPath: string, text: string, run: Runner = defaultRun): Promise<{ name: string } | { error: string; detail?: string; fix?: 'terminal' }> {
  const ask = text.trim()
  if (ask === '') return { error: t('Write the idea before queueing it.') }
  const dir = changesDir(repoPath)
  if (!(await stat(dir).then((s) => s.isDirectory(), () => false))) return { error: t('This repo does not use Libretto') }

  const name = await freeName(dir, ask)
  await mkdir(join(dir, name))
  await writeFile(join(repoPath, rel(name)), `# ${name}\n\nTracker: none\nQueued: ${today()}\n\n## The ask, verbatim\n\n${quote(ask)}\n\n## Reading\n\n${ask.split('\n')[0]?.trim()}\n`)
  const add = await run('git', ['-C', repoPath, 'add', '--', rel(name)])
  const commit = add.code === 0 ? await run('git', ['-C', repoPath, 'commit', '-q', '-m', `docs(queue): capture ${name}`, '--', rel(name)]) : add
  if (commit.code !== 0) {
    await run('git', ['-C', repoPath, 'reset', '-q', '--', rel(name)])
    await rm(join(dir, name), { recursive: true, force: true })
    return gitRefused(t('git could not put the idea in the queue.'), commit)
  }
  return { name }
}

/** W1060–W1061: `libretto init` from Atril's PATH, the bundled one first (W1141). It never commits. */
export async function initLibretto(repoId: string, run: Runner = defaultRun): Promise<LibrettoInitResult> {
  const repo = (await readRepos()).find((r) => r.id === repoId)
  if (!repo) return { error: t('There is no repo “{id}”', { id: repoId }) }
  // W1183: a missing cwd would read as a missing libretto (127).
  if (!existsSync(repo.path)) return missingFolder(repo)
  const r = await run('libretto', ['init'], { cwd: repo.path, timeoutMs: 15000 })
  if (r.code === 0) return { ok: true }
  return {
    error: r.code === 127 ? t('I cannot find the libretto command on this Mac.') : t('Libretto could not start in this repo.'),
    detail: r.stderr.trim() || r.stdout.trim() || `exit ${r.code}`,
    fix: 'terminal'
  }
}

/**
 * `/libretto-next` step 3 by hand: the branch is the workspace's, `Queued:` goes in a commit there, and the agent's first
 * message is step 4. The commit runs before the agent exists, so its first message is the argv prompt, not a typed reply.
 */
export async function startQueued(repoId: string, name: string, run: Runner = defaultRun): Promise<WorkspaceResult> {
  if (typeof name !== 'string' || !SAFE_NAME.test(name) || name.includes('..')) return { error: t('That idea does not exist') }
  const repo = (await readRepos()).find((r) => r.id === repoId)
  if (!repo) return { error: t('There is no repo “{id}”', { id: repoId }) }
  const prepare = async (path: string): Promise<string | WorkRefusal | undefined> => {
    const file = join(path, rel(name))
    const text = await readFile(file, 'utf8').catch(() => null)
    if (text === null || !isQueued(text)) return t('That idea does not exist')
    const [head, ...rest] = text.split(/^## /m)
    await writeFile(file, [(head ?? '').replace(QUEUED, '').replace(/\n{3,}/g, '\n\n'), ...rest].join('## '))
    const commit = await run('git', ['-C', path, 'commit', '-q', '-m', `docs(queue): start ${name}`, '--', rel(name)])
    return commit.code === 0 ? undefined : gitRefused(t('git could not mark the idea as started.'), commit)
  }
  return openWorktree({ repoId, branch: `feat/${name}`, agent: 'claude', auto: true, prompt: flowPrompt(name) }, run, prepare)
}

const unsafe = (name: unknown): boolean => typeof name !== 'string' || !SAFE_NAME.test(name) || name.includes('..')

/** Only an idea that is still queued may be edited, dropped or sent: a `Queued:` line and no `feat/<name>` branch. */
async function queuedProposal(repoPath: string, name: string, run: Runner): Promise<{ file: string; text: string } | { error: string }> {
  const missing = { error: t('That idea does not exist') }
  if (unsafe(name)) return missing
  const file = join(repoPath, rel(name))
  const text = await readFile(file, 'utf8').catch(() => null)
  if (text === null || !isQueued(text)) return missing
  const branch = await run('git', ['-C', repoPath, 'rev-parse', '--verify', '--quiet', `refs/heads/feat/${name}`])
  return branch.code === 0 ? { error: t('That idea is already started') } : { file, text }
}

export async function editIdea(repoPath: string, name: string, text: string, run: Runner = defaultRun): Promise<IdeaResult> {
  const ask = typeof text === 'string' ? text.trim() : ''
  if (ask === '') return { error: t('Write the idea before saving it.') }
  const found = await queuedProposal(repoPath, name, run)
  if ('error' in found) return found
  if (!ASK.test(found.text)) return { error: t('That idea does not exist') }
  // A replacer function: the request may hold «$&» and the like.
  const next = found.text.replace(ASK, () => `## The ask, verbatim\n\n${quote(ask)}\n\n`)
  if (next === found.text) return { ok: true }
  await writeFile(found.file, next)
  const commit = await run('git', ['-C', repoPath, 'commit', '-q', '-m', `docs(queue): edit ${name}`, '--', rel(name)])
  if (commit.code === 0) return { ok: true }
  await writeFile(found.file, found.text)
  return gitRefused(t('git could not save the change to the idea.'), commit)
}

export async function dropIdea(repoPath: string, name: string, run: Runner = defaultRun, message = `docs(queue): drop ${name}`): Promise<IdeaResult> {
  const found = await queuedProposal(repoPath, name, run)
  if ('error' in found) return found
  const folder = join('.agents', 'changes', name)
  const rm1 = await run('git', ['-C', repoPath, 'rm', '-r', '-q', '--ignore-unmatch', '--', folder])
  const commit = rm1.code === 0 ? await run('git', ['-C', repoPath, 'commit', '-q', '-m', message, '--', folder]) : rm1
  if (commit.code !== 0) {
    await run('git', ['-C', repoPath, 'reset', '-q', '--', folder])
    await run('git', ['-C', repoPath, 'checkout', '--', folder])
    return gitRefused(t('git could not take the idea out of the queue.'), commit)
  }
  await rm(join(repoPath, folder), { recursive: true, force: true })
  return { ok: true }
}

interface JiraDeps {
  run?: Runner
  /** null: Jira not connected. */
  creds: JiraCreds | null
  board: JiraBoard | null
  fetchImpl?: typeof fetch
}

interface IssueType {
  id?: unknown
  name?: unknown
  subtask?: unknown
}

const SUMMARY_MAX = 255

class JiraStatus extends Error {}

const adf = (lines: string[]): unknown => ({
  type: 'doc',
  version: 1,
  content: lines.map((l) => ({ type: 'paragraph', content: l === '' ? [] : [{ type: 'text', text: l }] }))
})

/** Creates the issue (W108, W118) and returns its key, or an error that never carries what Jira or the network said (it can echo the token). */
export async function createIssue(creds: JiraCreds, board: JiraBoard, summary: string, description: string, fetchImpl: typeof fetch = fetch): Promise<{ key: string } | { error: string }> {
  const origin = new URL(creds.site.trim()).origin
  const headers = { Authorization: `Basic ${Buffer.from(`${creds.email}:${creds.token}`).toString('base64')}`, Accept: 'application/json' }
  const call = async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const res = await fetchImpl(new URL(path, origin), { ...init, headers: { ...headers, ...init.headers }, signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new JiraStatus(netProblem('Jira', { status: res.status }).error)
    return res.json()
  }
  try {
    const projectKey = ((await call(`/rest/agile/1.0/board/${board.id}`)) as { location?: { projectKey?: unknown } }).location?.projectKey
    if (typeof projectKey !== 'string') return { error: t('The board has no project.') }
    const meta = (await call(`/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes`)) as { issueTypes?: IssueType[]; values?: IssueType[] }
    const types = meta.issueTypes ?? meta.values ?? []
    const pick = types.find((x) => x.name === 'Task') ?? types.find((x) => x.subtask === false)
    if (typeof pick?.id !== 'string') return { error: t('The project does not take tasks.') }
    const created = (await call('/rest/api/3/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          issuetype: { id: pick.id },
          summary: summary.slice(0, SUMMARY_MAX),
          description: adf(description.split('\n'))
        }
      })
    })) as { key?: unknown }
    return typeof created.key === 'string' ? { key: created.key } : { error: t('Jira did not return the key.') }
  } catch (err) {
    if (err instanceof JiraStatus) return { error: err.message }
    return { error: err instanceof Error && err.name === 'TimeoutError' ? t('Jira did not answer in 10 s.') : t('Could not connect to Jira.') }
  }
}

export async function ideaToJira(repoPath: string, name: string, deps: JiraDeps): Promise<IdeaJiraResult> {
  const { run = defaultRun, creds, board, fetchImpl = fetch } = deps
  const found = await queuedProposal(repoPath, name, run)
  if ('error' in found) return found
  if (!creds || !board) return { error: t('Connect Jira and pick a board in Settings.') }
  const request = askText(found.text)
  const issue = await createIssue(creds, board, request.split('\n')[0] ?? '', request, fetchImpl)
  if ('error' in issue) return issue
  const dropped = await dropIdea(repoPath, name, run, `docs(queue): ${issue.key} en Jira, ${name}`)
  return 'error' in dropped ? { key: issue.key, ...dropped } : { key: issue.key }
}
