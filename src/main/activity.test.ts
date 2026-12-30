import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { branchSize, THRESHOLD } from '../../resources/branchsize.mjs'
import { guardLine, stuckAfter, summarise } from '../../resources/summarise.mjs'
import { WARN_AT } from '../renderer/flow/warn'
import { localiseActivity } from '../preload/activity-i18n'
import { translate } from '../preload/i18n'
import { listChanges } from './flow/changes'
import { run } from './run'
import type { WorkspaceView } from '../preload/api'
import { hooksSettings } from './agent'
import { cleanTmp, git, heldBursts, killTmux, makeRegisteredRepo, tmp, tmuxSock, untilWatched } from './test-helpers'
import { until } from '../../test/wait'

let sock: string
let home: string

beforeEach(() => {
  sock = tmuxSock()
  home = tmp()
  process.env['ATRIL_TMUX_SOCKET'] = sock
  process.env['ATRIL_HOME'] = home
  vi.resetModules()
})
afterEach(() => {
  killTmux(sock)
  delete process.env['ATRIL_TMUX_SOCKET']
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const hookCommand = (event: string): string => hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''

type Fire = [event: string, payload: object]
/** Runs the real hook command for each event, with the payload on stdin like Claude does. */
function fire(events: Fire[], opts: { wait?: number; gate?: string } = {}): string[] {
  const dir = tmp()
  const steps = events.map(([event, payload], i) => {
    const file = join(dir, `payload-${i}.json`)
    writeFileSync(file, JSON.stringify(payload))
    return `${hookCommand(event)} <'${file}'`
  })
  return ['sh', '-c', `${opts.wait ? `sleep ${opts.wait}; ` : ''}${opts.gate ? `while [ ! -f '${opts.gate}' ]; do sleep 0.1; done; ` : ''}${steps.join('; ')}; sleep 300`]
}

async function open(argv: string[], branch = 'feat/x'): Promise<WorkspaceView> {
  makeRegisteredRepo(home)
  const { openWorktree } = await import('./workspaces')
  const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv })
  if (!('workspace' in r)) throw new Error(r.error)
  return r.workspace
}

const lines = (session: string): { at: number; kind: string; text: string }[] => {
  try {
    return readFileSync(join(home, 'activity', `${session}.jsonl`), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  } catch {
    return []
  }
}
const stateFile = (session: string): { state: string; at: number; text?: string } | undefined => {
  try {
    return JSON.parse(readFileSync(join(home, 'state', `${session}.json`), 'utf8'))
  } catch {
    return undefined
  }
}

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]))

const NO_TAIL = (): string => ''

describe('activity', () => {
  it('hook appends a short summary, never the payload', async () => {
    const secret = 'SECRET-TOKEN-9f8e7d6c'
    const tail = 'TAIL-OF-THE-PROMPT-MARKER'
    const ws = await open(
      fire([
        ['UserPromptSubmit', { prompt: `${'refactoriza esto '.repeat(30)}${tail}` }],
        ['PreToolUse', { tool_name: 'Write', tool_input: { file_path: '/repo/config/app.php', content: `<?php $key = '${secret}';` } }],
        ['PreToolUse', { tool_name: 'Bash', tool_input: { command: `${'x'.repeat(70)} ${secret}` } }]
      ])
    )

    const got = await until(() => lines(ws.session), (l) => l.length === 3)

    expect(got).toHaveLength(3)
    for (const l of got) {
      expect(l.text.length).toBeLessThanOrEqual(200)
    }
    expect(got[1]?.text).toBe('Escribiendo app.php')
    for (const f of files(home)) {
      const body = readFileSync(f, 'utf8')
      expect(body, f).not.toContain(secret)
      expect(body, f).not.toContain(tail)
    }
  })

  it('summarises each tool', () => {
    const pre = (tool_name: string, tool_input: object): string | undefined =>
      summarise('PreToolUse', { tool_name, tool_input: { ...tool_input, content: 'SECRET' } }, NO_TAIL)?.text
    expect(pre('Read', { file_path: '/a/src/Repository.php' })).toBe('Leyendo Repository.php')
    expect(pre('Edit', { file_path: '/a/src/ListOrders.php', old_string: 'SECRET' })).toBe('Editando ListOrders.php')
    expect(pre('Write', { file_path: '/a/src/New.php' })).toBe('Escribiendo New.php')
    expect(pre('Bash', { command: 'vendor/bin/phpunit --filter Orders' })).toBe('Ejecutando vendor/bin/phpunit --filter Orders')
    expect(pre('Bash', { command: 'a'.repeat(100) })).toBe(`Ejecutando ${'a'.repeat(60)}`)
    expect(pre('Grep', { pattern: 'OrderRepository' })).toBe('Buscando OrderRepository')
    expect(pre('Glob', { pattern: '**/*.php' })).toBe('Buscando **/*.php')
    expect(pre('Task', { description: 'T5 paginación', prompt: 'SECRET' })).toBe('Lanzando un subagente: T5 paginación')
    // A description can carry prompt-like text: the same 80-character cap as the person's prompt.
    expect(pre('Task', { description: 'x'.repeat(300) })?.length ?? Infinity).toBeLessThanOrEqual('Lanzando un subagente: '.length + 80)
    expect(pre('WebFetch', { url: 'https://x.test' })).toBe('WebFetch')
    expect(summarise('PreToolUse', { tool_name: 'Read', tool_input: { file_path: '/a/b.php' } }, NO_TAIL)?.kind).toBe('read')
  })

  it('failed command is marked', () => {
    const post = (tool_response: object | string): ReturnType<typeof summarise> =>
      summarise('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'vendor/bin/phpunit' }, tool_response }, NO_TAIL)
    const fail = { kind: 'fail', text: '✗ vendor/bin/phpunit falló' }

    expect(post({ exit_code: 1 })).toEqual(fail)
    expect(post({ error: 'command not found' })).toEqual(fail)
    expect(post({ stdout: '', interrupted: true })).toEqual(fail)
    expect(post({ stdout: 'ok', stderr: '', interrupted: false })).toBeNull()
    expect(post({ exit_code: 0 })).toBeNull()
    expect(summarise('PostToolUse', { tool_name: 'Read', tool_response: { error: 'x' } }, NO_TAIL)).toBeNull()
    expect(
      summarise('PostToolUse', { tool_name: 'Bash', tool_input: { command: 'b'.repeat(90) }, tool_response: { exit_code: 2 } }, NO_TAIL)?.text
    ).toBe(`✗ ${'b'.repeat(60)} falló`)
    // A3 (amended): a current Claude Code reports a failed command through PostToolUseFailure.
    expect(summarise('PostToolUseFailure', { tool_name: 'Bash', tool_input: { command: 'vendor/bin/phpunit' }, error: 'Exit code 1\nboom' }, NO_TAIL)).toEqual(fail)
    expect(summarise('PostToolUseFailure', { tool_name: 'Read', tool_input: { file_path: '/a' }, error: 'x' }, NO_TAIL)).toBeNull()
  })

  it('what one agent tells another leaves a line', async () => {
    const sent = [{ type: 'text', text: JSON.stringify({ ok: true }) }]
    const post = (tool_name: string, tool_input: unknown, more: object = {}) => summarise('PostToolUse', { tool_name, tool_input, tool_response: sent, ...more }, NO_TAIL)
    const write = 'mcp__atril__write_to_agent'
    const text = 'Le dice a otro agente: Hola a todos'
    expect(post(write, { work: 'w2', text: ' Hola\n a todos ' })).toEqual({ kind: 'tells', text, to: { work: 'w2' } })
    expect(post(write, { work: 'w2', subagent: 's1', text: 'Hola a todos' }, { agent_id: 'a9' })).toEqual({ kind: 'tells', text, to: { work: 'w2', sub: 's1' }, by: 'a9' })
    // In a few words too, when who tells it gives them.
    expect(post(write, { work: 'w2', text: 'Hola a todos', summary: ' Un\n saludo ' })).toEqual({ kind: 'tells', text, to: { work: 'w2' }, brief: 'Un saludo' })
    expect(post('SendMessage', { to: 'Fechas', message: 'Hola a todos', summary: 'x'.repeat(200) })).toMatchObject({ brief: `${'x'.repeat(79)}…` })
    // Among those of one session, by Claude Code's own.
    expect(post('SendMessage', { to: 'Fechas', message: 'Hola a todos' })).toEqual({ kind: 'tells', text, to: { sub: 'Fechas' } })
    expect(post(write, { work: 'w2', text: 'x'.repeat(500) })!.text.length).toBeLessThan(200)
    for (const [name, input] of [[write, { text: 'a' }], [write, { work: 'w2' }], [write, undefined], ['SendMessage', { message: 'a' }], ['SendMessage', { to: 'a', message: { type: 'stop' } }], ['mcp__other__write_to_agent', { work: 'w2', text: 'a' }], ['mcp__atril__write_to_agents', { work: 'w2', text: 'a' }]] as const) expect(post(name, input)).toBeNull()
    // Waiting for the person's yes, or refused, it has not been sent.
    const answered = (text: object | string) => [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }]
    for (const tool_response of [undefined, answered({ asked: 3, now: "waiting for the person's yes in Atril" }), answered('The person said no.'), answered({ error: 'not ok' })]) expect(post(write, { work: 'w2', text: 'a' }, { tool_response })).toBeNull()
    expect(post(write, { work: 'w2', text: 'a' }, { tool_response: { content: sent } })).toMatchObject({ kind: 'tells' })
    expect(post('SendMessage', { to: 'Fechas', message: 'a' }, { tool_response: undefined })).toMatchObject({ kind: 'tells' })
    expect(post('SendMessage', { to: 'Fechas', message: 'a' }, { tool_response: { success: false } })).toBeNull()
    // Before it is sent, it is a tool like any other.
    expect(summarise('PreToolUse', { tool_name: write, tool_input: { work: 'w2', text: 'a' } }, NO_TAIL)).toMatchObject({ kind: 'tool' })
  })

  it('the failure event is registered', () => {
    expect(hookCommand('PostToolUseFailure')).toBe(hookCommand('PostToolUse').replace(/PostToolUse$/, 'PostToolUseFailure'))
    expect(hookCommand('PostToolUseFailure')).toMatch(/claude-hook\.mjs" PostToolUseFailure$/)
  })

  it('the same failing command is counted in a row', async () => {
    const bash = (command: string, extra: object = {}) => ({ tool_name: 'Bash', tool_input: { command }, ...extra })
    const failure = (command: string, extra: object = {}) => ['PostToolUseFailure', bash(command, { error: 'Exit code 1', ...extra })] as const
    let s = stuckAfter(undefined, 'Stop', {}, 0)
    const step = (event: string, payload: object, now: number) => (s = stuckAfter(s, event, payload, now))

    step(...failure('pnpm  test\n --run'), 10)
    expect(s).toMatchObject({ cmd: 'pnpm test --run', n: 1, since: 10, at: 10 })
    expect(s!.key).toMatch(/^[0-9a-f]{16}$/)
    const key = s!.key
    // Whitespace does not make another command; other tools leave the streak as it is.
    step(...failure(' pnpm test   --run '), 20)
    step('PostToolUse', { tool_name: 'Edit', tool_input: { file_path: '/a' }, tool_response: {} }, 25)
    step('PreToolUse', bash('pnpm test --run'), 26)
    step('PostToolUse', bash('pnpm test --run', { tool_response: { exit_code: 3 } }), 30)
    expect(s).toEqual({ key, cmd: 'pnpm test --run', n: 3, since: 10, at: 30 })
    // One call reported through both events counts once.
    step('PostToolUse', bash('pnpm test --run', { tool_use_id: 't9', tool_response: { exit_code: 1 } }), 30)
    step(...failure('pnpm test --run', { tool_use_id: 't9' }), 30)
    expect(s?.n).toBe(4)
    s = { ...s!, n: 3 }
    // A subagent's command neither counts nor clears.
    step(...failure('pnpm test --run', { agent_id: 'a1' }), 31)
    step('PostToolUse', bash('pnpm test --run', { agent_id: 'a1', tool_response: { exit_code: 0 } }), 32)
    expect(s?.n).toBe(3)
    // Another failing command starts again at 1; the first 60 characters only.
    step(...failure('x'.repeat(90)), 40)
    expect(s).toMatchObject({ cmd: 'x'.repeat(60), n: 1, since: 40 })
    // A success, or the person writing, clears it.
    step(...failure('x'.repeat(90)), 41)
    step('PostToolUse', bash('ls', { tool_response: { stdout: 'ok' } }), 42)
    expect(s).toBeUndefined()
    step(...failure('ls'), 43)
    step('UserPromptSubmit', { prompt: 'para' }, 44)
    expect(s).toBeUndefined()

    // Through the real hook: carried across other events, never the whole command.
    const long = `pnpm -s vitest run src/main/status.test.ts ${'--reporter=verbose '.repeat(4)}`
    const ws = await open(
      fire([failure(long) as unknown as Fire, ['PreToolUse', { tool_name: 'Read', tool_input: { file_path: '/a' } }], failure(long) as unknown as Fire, failure(long) as unknown as Fire, ['Notification', { message: 'permiso' }]]),
      'feat/stuck'
    )
    const file = await until(() => stateFile(ws.session) as { state?: string; stuck?: { n: number; cmd: string } } | undefined, (f) => f?.state === 'needs-you')
    expect(file?.stuck).toMatchObject({ n: 3, cmd: long.replace(/\s+/g, ' ').trim().slice(0, 60) })
    expect(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8')).not.toContain('--reporter=verbose --reporter=verbose --reporter=verbose')
    expect(lines(ws.session).filter((l) => l.kind === 'fail')).toHaveLength(3)
  })

  it("notification carries the agent's message", async () => {
    const { createStatus } = await import('./status')
    const message = 'Claude necesita permiso para ejecutar phpunit'
    const ws = await open(fire([['Notification', { message }]], { wait: 2 }), 'feat/n')
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()

    // The file starts as main wrote it (W1162): wait for the hook's own write.
    const file = await until(() => stateFile(ws.session), (f) => f !== undefined && f.state !== 'idle')
    await status.refresh()

    expect(file?.state).toBe('needs-you')
    expect(file?.text).toBe(`Te pregunta: ${message}`)
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0]?.slice(1)).toEqual(['ask', `Te pregunta: ${message}`])
    expect(lines(ws.session)[0]).toMatchObject({ kind: 'asks', text: `Te pregunta: ${message}` })
  })

  it('stop quotes the last thing claude said', async () => {
    const entry = (role: string, content: unknown): string => JSON.stringify({ type: role, message: { role, content } })
    const transcript = [
      entry('user', 'haz X'),
      entry('assistant', [{ type: 'text', text: 'Primero miro el código.' }]),
      entry('assistant', [{ type: 'text', text: 'Tests en verde, todo listo.' }, { type: 'tool_use', name: 'Bash', input: { command: 'SECRET' } }]),
      entry('assistant', [{ type: 'tool_use', name: 'Bash', input: {} }])
    ].join('\n')

    expect(summarise('Stop', { transcript_path: '/t.jsonl' }, () => transcript)).toEqual({
      kind: 'says',
      text: 'Claude dice: Tests en verde, todo listo.'
    })
    expect(summarise('Stop', { transcript_path: '/t.jsonl' }, () => '')?.text).toBe('Claude ha terminado')
    expect(summarise('Stop', {}, NO_TAIL)?.text).toBe('Claude ha terminado')
    expect(
      summarise('Stop', { transcript_path: '/t' }, () => entry('assistant', [{ type: 'text', text: 'z'.repeat(500) }]))?.text.length
    ).toBeLessThanOrEqual(200)

    // The real hook reads only the tail of a big transcript, whose first line is cut mid-entry.
    const path = join(tmp(), 'transcript.jsonl')
    writeFileSync(path, [entry('assistant', [{ type: 'text', text: 'OLD-SECRET-MARKER' }]), 'x'.repeat(200_000), transcript].join('\n'))
    const ws = await open(fire([['Stop', { transcript_path: path }]]), 'feat/s')
    const got = await until(() => lines(ws.session), (l) => l.length === 1)
    expect(got[0]?.text).toBe('Claude dice: Tests en verde, todo listo.')
    // The hook writes the activity line before the state file, which is there from the start as idle.
    const state = await until(() => stateFile(ws.session), (f) => f !== undefined && f.state !== 'idle')
    expect(state).toMatchObject({ state: 'done', text: 'Claude dice: Tests en verde, todo listo.' })
  })

  it('activity file stays bounded', async () => {
    const gate = join(tmp(), 'go')
    const ws = await open(fire([['PreToolUse', { tool_name: 'Read', tool_input: { file_path: '/a/last.php' } }]], { gate }), 'feat/b')
    mkdirSync(join(home, 'activity'), { recursive: true })
    const seeded = Array.from({ length: 250 }, (_, i) => JSON.stringify({ at: i, kind: 'read', text: `Leyendo f${i}.php` }))
    writeFileSync(join(home, 'activity', `${ws.session}.jsonl`), seeded.join('\n') + '\n')
    writeFileSync(gate, '')
    await until(() => lines(ws.session).at(-1)?.text, (t) => t === 'Leyendo last.php')

    const got = lines(ws.session)
    expect(got).toHaveLength(200)
    expect(got[0]?.text).toBe('Leyendo f51.php')
    expect(got[199]?.text).toBe('Leyendo last.php')
  })

  it('an idle reminder leaves no activity line', () => {
    const idle = { notification_type: 'idle_prompt', message: 'Claude is waiting for your input' }
    expect(summarise('Notification', idle, NO_TAIL)).toBeNull()
    expect(summarise('Notification', { message: 'Claude is waiting for your input' }, NO_TAIL)).toBeNull()
    expect(summarise('Notification', { notification_type: 'idle_prompt' }, NO_TAIL)).toBeNull()
  })

  it('the hook appends nothing for an idle reminder', async () => {
    const idle = { notification_type: 'idle_prompt', message: 'Claude is waiting for your input' }
    const ws = await open(fire([['Notification', idle], ['Notification', { message: 'Claude is waiting for your input' }], ['PreToolUse', { tool_name: 'Read', tool_input: { file_path: '/a/b.php' } }]]), 'feat/idle')
    const got = await until(() => lines(ws.session), (l) => l.length > 0)
    expect(got.map((l) => l.text)).toEqual(['Leyendo b.php'])
  })

  it('a permission or a plain notification keeps its line', () => {
    expect(summarise('Notification', { message: 'Claude needs your permission to use Bash' }, NO_TAIL)?.text).toBe('Te pregunta: ¿Puede usar Bash?')
    expect(summarise('Notification', { notification_type: 'permission_prompt', message: 'x' }, NO_TAIL)?.text).toBe('Te pregunta: ¿Puede seguir?')
    expect(summarise('Notification', { message: 'hola' }, NO_TAIL)?.text).toBe('Te pregunta: hola')
    expect(summarise('Notification', {}, NO_TAIL)?.text).toBe('Claude te necesita')
  })

  it('a stored idle reminder is not the newest line', async () => {
    mkdirSync(join(home, 'activity'), { recursive: true })
    const stored = [
      { at: 1, kind: 'tool', text: 'Leyendo a.php' },
      { at: 2, kind: 'says', text: 'Claude dice: listo' },
      { at: 3, kind: 'asks', text: 'Te pregunta: Claude is waiting for your input' },
      { at: 4, kind: 'asks', text: 'Claude te necesita' }
    ]
    writeFileSync(join(home, 'activity', 's.jsonl'), stored.map((l) => JSON.stringify(l)).join('\n') + '\n')
    const { readLines } = await import('./activity')
    expect((await readLines('s')).map((l) => l.text)).toEqual(['Claude dice: listo', 'Leyendo a.php'])
    // Whom a line tells comes with it, and nothing that is no name.
    const tells = { at: 1, kind: 'tells', text: 'x' }
    writeFileSync(join(home, 'activity', 'to.jsonl'), [{ ...tells, to: { work: 'w', sub: 's' }, by: 'a', brief: 'b' }, { ...tells, to: { work: 5, sub: '' }, by: {}, brief: 7 }, { ...tells, to: { sub: 's' } }, { ...tells, to: { work: 'w' } }].map((l) => JSON.stringify(l)).join('\n'))
    expect(await readLines('to')).toEqual([{ ...tells, to: { work: 'w' } }, { ...tells, to: { sub: 's' } }, tells, { ...tells, to: { work: 'w', sub: 's' }, by: 'a', brief: 'b' }])
  })

  it('prompt line is short and tool events mean working', async () => {
    const prompt = summarise('UserPromptSubmit', { prompt: `  ${'palabra '.repeat(40)}` }, NO_TAIL)
    expect(prompt?.kind).toBe('prompt')
    expect(prompt?.text.startsWith('Le has escrito: palabra palabra')).toBe(true)
    expect(prompt?.text.length).toBe('Le has escrito: '.length + 80)

    const pre = await open(
      fire([['Notification', { message: 'permiso' }], ['PreToolUse', { tool_name: 'Read', tool_input: { file_path: '/a/b.php' } }]]),
      'feat/pre'
    )
    const post = await open(
      fire([['Notification', { message: 'permiso' }], ['PostToolUse', { tool_name: 'Read', tool_response: {} }]]),
      'feat/post'
    )
    const failed = await open(
      fire([['Notification', { message: 'permiso' }], ['PostToolUseFailure', { tool_name: 'Read', tool_input: { file_path: '/a' }, error: 'x' }]]),
      'feat/failed'
    )

    for (const ws of [pre, post, failed]) {
      await until(() => stateFile(ws.session)?.state, (s) => s === 'working')
      expect(stateFile(ws.session)?.state, ws.branch).toBe('working')
      expect(stateFile(ws.session)?.text).toBeUndefined()
    }
    expect(existsSync(join(home, 'state'))).toBe(true)
  })

  it('a question from claude means it needs you', async () => {
    const ask = { tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: '¿Seguimos con la casilla 1?', header: 'Stop', options: [] }] } }
    const asking = await open(fire([['PreToolUse', ask]]), 'feat/ask')
    await until(() => stateFile(asking.session)?.state, (s) => s === 'needs-you')
    expect(stateFile(asking.session)).toMatchObject({ state: 'needs-you', text: 'Te pregunta: ¿Seguimos con la casilla 1?' })

    const answered = await open(fire([['PreToolUse', ask], ['PostToolUse', { tool_name: 'AskUserQuestion', tool_response: {} }]]), 'feat/answered')
    await until(() => stateFile(answered.session)?.state, (s) => s === 'working')
    expect(stateFile(answered.session)?.state).toBe('working')
  })

  it('the hook counts like the change list', async () => {
    const repo = tmp()
    git(repo, 'init', '-q')
    writeFileSync(join(repo, 'a.txt'), 'uno\ndos\n')
    writeFileSync(join(repo, 'b.txt'), 'b\n')
    git(repo, 'add', '.')
    git(repo, 'commit', '-q', '-m', 'base')
    const base = git(repo, 'rev-parse', 'HEAD').trim()
    writeFileSync(join(repo, 'a.txt'), 'uno\nDOS\ntres\n')
    git(repo, 'rm', '-q', 'b.txt')
    writeFileSync(join(repo, 'new.md'), 'x\ny\n')
    writeFileSync(join(repo, 'bin.dat'), Buffer.from([0, 1, 2]))
    const listed = (await listChanges(repo, base, run)).reduce((n, c) => n + c.added + c.removed, 0)
    expect(branchSize(repo, base)).toBe(listed)
    expect(THRESHOLD).toBe(WARN_AT)
  })

  it('a new line is told though the first stays and there are as many', async () => {
    const ws = await open(['sleep', '300'])
    const { createActivity, activityDir } = await import('./activity')
    mkdirSync(activityDir(), { recursive: true })
    const write = (...l: string[]): void => writeFileSync(join(activityDir(), `${ws.session}.jsonl`), l.map((text) => JSON.stringify({ at: 1, kind: 'tool', text })).join('\n'))
    const emit = vi.fn()
    const activity = createActivity({ emit })
    write('old', 'top')
    await activity.refresh()
    await activity.refresh()
    expect(emit).toHaveBeenCalledTimes(1)
    write('new', 'top')
    await activity.refresh()
    expect(emit.mock.calls.map(([, l]) => l.map((x: { text: string }) => x.text))).toEqual([['top', 'old'], ['top', 'new']])
  })

  it('a burst of activity writes refreshes once', async () => {
    const { createActivity, activityDir } = await import('./activity')
    const activity = createActivity({ emit: () => {} })
    // Its own look every 2 s is not what is counted here.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await activity.start()
    let free = (): void => undefined
    try {
      const refresh = vi.spyOn(activity, 'refresh')
      await untilWatched(activityDir(), () => refresh.mock.calls.length)
      refresh.mockClear()
      // The events are real and the clock is held: each one that comes pushes the 200 ms, and nothing runs until it is moved.
      const write = (i: number): void => writeFileSync(join(activityDir(), 'atril-burst.jsonl'), `${JSON.stringify({ at: i, kind: 'tool', text: `paso ${i}` })}\n`, { flag: 'a' })
      const held = heldBursts()
      free = held.free
      await held.step(() => {
        for (let i = 0; i < 10; i++) write(i)
      }, 200)
      expect(refresh).toHaveBeenCalledTimes(1)
      // Events that never stop still refresh at least once a second.
      refresh.mockClear()
      for (let i = 0; i < 14; i++) {
        await held.step(() => write(100 + i), 100)
      }
      expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(1)
    } finally {
      free()
      vi.useRealTimers()
      activity.stop()
    }
  }, 30_000)

  describe('libretto guard', () => {
    const PATH = process.env['PATH']
    afterEach(() => {
      process.env['PATH'] = PATH
    })
    /**
     * A libretto on the pane's PATH that answers `guard` like the real one: 2 and a Demo reason for a request,
     * 2 and a removal reason for an `rm`, 0 otherwise. It logs every call.
     */
    function fakeLibretto(): string {
      const dir = tmp()
      const log = join(dir, 'calls')
      writeFileSync(
        join(dir, 'libretto'),
        `#!/bin/sh
in=$(cat); echo "$* $in" >> '${log}'
case "$in" in
  *'gh pr create'*) echo 'libretto guard: blocked \`gh pr create\` — the description has no \`## Demo\` section linking a video' >&2; exit 2;;
  *'rm -r .agents'*) echo 'libretto guard: blocked — .agents/changes/x is not in HEAD, so removing it loses the change' >&2; exit 2;;
esac
exit 0
`
      )
      chmodSync(join(dir, 'libretto'), 0o755)
      process.env['PATH'] = `${dir}:${PATH ?? ''}`
      return log
    }
    const bash = (command: string): Fire => ['PreToolUse', { tool_name: 'Bash', tool_input: { command }, cwd: '/tmp' }]

    it('a blocked request reaches the work as a block', async () => {
      fakeLibretto()
      const ws = await open(fire([bash('gh pr create --title x --body "sin vídeo"'), bash('rm -r .agents/changes/x')]))
      const got = await until(() => lines(ws.session), (l) => l.length === 2)
      expect(got.map(({ kind, text }) => ({ kind, text }))).toEqual([
        { kind: 'fail', text: 'Bloqueado: la MR no lleva vídeo de prueba' },
        { kind: 'fail', text: 'Bloqueado: borraría un cambio sin commit' }
      ])
    }, 30_000)

    it('a command the guard lets through keeps its line', async () => {
      const log = fakeLibretto()
      const ws = await open(fire([bash('git status'), bash('ls -la')]))
      const got = await until(() => lines(ws.session), (l) => l.length === 2)
      expect(got.map((l) => l.text)).toEqual(['Ejecutando git status', 'Ejecutando ls -la'])
      // Only the command that names git reached libretto, with the hook's payload on stdin.
      const calls = readFileSync(log, 'utf8').trim().split('\n')
      expect(calls).toHaveLength(1)
      expect(calls[0]).toMatch(/^guard \{.*"command":"git status"/)
    }, 30_000)

    it('the block lines are localised', () => {
      const en = (k: string, v?: Record<string, string | number>): string => translate('en', k, v)
      const es = (k: string, v?: Record<string, string | number>): string => translate('es', k, v)
      expect(localiseActivity('Bloqueado: la MR no lleva vídeo de prueba', en)).toBe('Blocked: the MR has no proof video')
      expect(localiseActivity('Bloqueado: borraría un cambio sin commit', en)).toBe('Blocked: it would delete an uncommitted change')
      expect(localiseActivity('Bloqueado: la MR no lleva vídeo de prueba', es)).toBe('Bloqueado: la MR no lleva vídeo de prueba')
      expect(localiseActivity('Bloqueado: borraría un cambio sin commit', es)).toBe('Bloqueado: borraría un cambio sin commit')
      expect(localiseActivity('Bloqueado: la MR no lleva sus evidencias', en)).toBe('Blocked: the MR lacks its evidence')
      expect(localiseActivity('Bloqueado: la MR no lleva sus evidencias', es)).toBe('Bloqueado: la MR no lleva sus evidencias')
    })

    it('the evidence refusal reads as missing evidence', () => {
      // W1402: `## Evidence` wins over the `## Demo` the same refusal also names.
      expect(guardLine('needs an `## Evidence` section… or a `## Demo` section linking a video').text).toBe('Bloqueado: la MR no lleva sus evidencias')
      expect(guardLine('the description has no `## Demo` section').text).toBe('Bloqueado: la MR no lleva vídeo de prueba')
      expect(guardLine('would remove .agents/changes/x, never committed').text).toBe('Bloqueado: borraría un cambio sin commit')
    })

    const recorded = JSON.parse(readFileSync(join(__dirname, '../../resources/libretto/.claude-plugin/plugin.json'), 'utf8')).version as string
    const libretto = join(homedir(), 'gitrepos/libretto-automata')
    const guardGo = existsSync(join(libretto, '.git')) ? spawnSync('git', ['show', `${recorded}:cmd/libretto/guard.go`], { cwd: libretto, encoding: 'utf8' }) : undefined
    it.skipIf(guardGo?.status !== 0)('the real guard refusals read as their block lines', () => {
      // W1415: the CLI's own text at the commit the bundle records; a renamed constant fails here instead of skipping.
      const literal = /const proofMissing = ("(?:[^"\\]|\\.)*")/.exec(guardGo!.stdout)?.[1]
      expect(literal).toBeDefined()
      expect(guardLine(JSON.parse(literal!) as string).text).toBe('Bloqueado: la MR no lleva sus evidencias')
    })
  })
})
