import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkspaceView } from '../preload/api'
import { hooksSettings } from './agent'
import type { Runner } from './run'
import { agentSpy, cleanTmp, git, killTmux, makeRegisteredRepo, tmp, tmuxOut, tmuxSock } from './test-helpers'

const SLEEP = ['sh', '-c', 'sleep 300']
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
// Claude closes the hook's stdin; a tmux pane's stdin is a tty, so the test closes it too.
const runHooks = (...events: string[]): string[] => [
  'sh',
  '-c',
  events.map((e) => `${hookCommand(e)} </dev/null`).join('; ') + '; sleep 300'
]

async function open(argv: string[], branch = 'feat/x'): Promise<WorkspaceView> {
  makeRegisteredRepo(home)
  const { openWorktree } = await import('./workspaces')
  const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv })
  if (!('workspace' in r)) throw new Error(r.error)
  return r.workspace
}

async function until<T>(read: () => Promise<T> | T, done: (v: T) => boolean, ms = 3000): Promise<T> {
  const end = Date.now() + ms
  let v = await read()
  while (!done(v) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 100))
    v = await read()
  }
  return v
}

const setHook = (session: string, state: string): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state, at: 1 }))
}

describe('status', () => {
  it('claude notification marks needs-you', async () => {
    const { agentState } = await import('./status')
    const ws = await open(runHooks('Notification'))

    const state = await until(() => agentState(ws), (s) => s === 'needs-you')

    expect(state).toBe('needs-you')
    const file = JSON.parse(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8')) as { state: string; at: number }
    expect(file.state).toBe('needs-you')
    expect(typeof file.at).toBe('number')
  })

  it('stop marks done and prompt submit marks working', async () => {
    const { agentState } = await import('./status')
    // No checklist and no question: done (W220).
    const stopped = await open(runHooks('Stop'), 'feat/stop')
    expect(await until(() => agentState(stopped), (s) => s === 'done')).toBe('done')

    const resumed = await open(runHooks('Stop', 'UserPromptSubmit'), 'feat/resume')
    const file = join(home, 'state', `${resumed.session}.json`)
    const written = await until(
      () => {
        try {
          return (JSON.parse(readFileSync(file, 'utf8')) as { state: string }).state
        } catch {
          return ''
        }
      },
      (s) => s === 'working'
    )
    expect(written).toBe('working')
    expect(await agentState(resumed)).toBe('working')
  })

  it('exited agent marks stopped', async () => {
    const { agentState } = await import('./status')
    const ws = await open(['sh', '-c', 'sleep 1'])
    // A second, live pane in the same session must not keep the agent "alive".
    execFileSync('tmux', ['-L', sock, 'split-window', '-d', '-t', ws.session, 'sleep 300'])
    // Started with no first message: at its prompt (W1162) until it exits.
    expect(await agentState(ws)).toBe('idle')

    const state = await until(() => agentState(ws), (s) => s === 'stopped')

    expect(state).toBe('stopped')
    expect(tmuxOut(sock, 'list-panes', '-t', ws.session, '-F', '#{pane_dead}').trim().split('\n').sort()).toEqual(['0', '1'])
  })

  it('notifies once per needs-you transition', async () => {
    const { createStatus, shouldNotify } = await import('./status')
    expect(shouldNotify('working', 'needs-you')).toBe(true)
    expect(shouldNotify('needs-you', 'needs-you')).toBe(false)

    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    setHook(ws.session, 'needs-you')
    await status.refresh()
    await status.refresh()
    await status.refresh()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0]?.[0].branch).toBe('feat/x')
    // No text from the hook: a question (V3).
    expect(notify.mock.calls[0]?.[1]).toBe('ask')
    setHook(ws.session, 'working')
    await status.refresh()
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('re-entering needs-you notifies again', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()

    for (const state of ['needs-you', 'working', 'needs-you']) {
      setHook(ws.session, state)
      await status.refresh()
    }

    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('hook writes the state of its own session when several exist', async () => {
    // A's hook fires after B exists, so B is tmux's most recent session when the hook asks.
    const a = await open(['sh', '-c', `sleep 1; ${hookCommand('Notification')} </dev/null; sleep 300`], 'feat/a')
    const b = await open(['sh', '-c', 'sleep 300'], 'feat/b')
    const fileA = join(home, 'state', `${a.session}.json`)
    const fileB = join(home, 'state', `${b.session}.json`)

    // Both start as main wrote them (W1162); only A's hook writes.
    const stateIn = (f: string): string => JSON.parse(readFileSync(f, 'utf8')).state
    await until(() => stateIn(fileA), (v) => v !== 'idle', 5000)

    expect(stateIn(fileB)).toBe('idle')
    expect(stateIn(fileA)).toBe('needs-you')
  })
  it('a damaged list does not break the poll', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const onChange = vi.fn()
    const notify = vi.fn()
    const status = createStatus({ onChange, notify })
    await status.refresh()
    expect(onChange).toHaveBeenCalledTimes(1)
    writeFileSync(join(home, 'workspaces.json'), '{not json')
    setHook(ws.session, 'needs-you')
    // The watcher and the timer call refresh with `void`: a rejection there is unhandled.
    await expect(status.refresh()).resolves.toBeUndefined()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it('one tmux call per tick whatever the number of works', async () => {
    const { run } = await import('./run')
    const { createStatus } = await import('./status')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b'), await open(SLEEP, 'feat/c')]
    setHook(works[1]!.session, 'needs-you')
    const calls: string[][] = []
    const spy: Runner = (cmd, args, opts) => (cmd === 'tmux' && calls.push(args), run(cmd, args, opts))
    const status = createStatus({ run: spy, onChange: () => {}, notify: () => {} })
    await status.refresh()
    expect(status.states()).toEqual({ [works[0]!.id]: 'idle', [works[1]!.id]: 'needs-you', [works[2]!.id]: 'idle' })
    expect(calls.map((a) => a.find((x) => !x.startsWith('-') && x !== sock))).toEqual(['list-panes'])
  }, 30_000)

  it('a burst of hook writes refreshes once', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const status = createStatus({ onChange: () => {}, notify: () => {} })
    await status.start()
    try {
      const refresh = vi.spyOn(status, 'refresh')
      const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
      for (let i = 0; i < 10; i++) setHook(ws.session, i % 2 ? 'working' : 'needs-you')
      await pause(900)
      expect(refresh).toHaveBeenCalledTimes(1)
      // Events that never stop still refresh at least once a second.
      refresh.mockClear()
      for (let i = 0; i < 14; i++) {
        setHook(ws.session, i % 2 ? 'working' : 'needs-you')
        await pause(100)
      }
      expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(1)
    } finally {
      status.stop()
    }
  }, 30_000)
})

const say = (session: string, state: string, text?: string): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state, at: 1, blocks: 0, ...(text !== undefined && { text }) }))
}
const kill = (ws: WorkspaceView): void => void execFileSync('tmux', ['-L', sock, 'kill-session', '-t', ws.session])
// tmux is read through a one-second snapshot: refresh until the pass has seen what changed.
const settle = (status: { refresh(): Promise<void> }, calls: () => number, n: number): Promise<number> =>
  until(async () => (await status.refresh(), calls()), (c) => c >= n)

describe('status notices', () => {
  it('a question after an end of turn notifies again', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    say(ws.session, 'needs-you', 'Claude dice: He terminado el paso.')
    await status.refresh()
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['done', 'Claude dice: He terminado el paso.']])
    // Same wait, now a question: one more, with the new text; the same question again is nothing.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Sigo?')
    await status.refresh()
    await status.refresh()
    // A question after a question, or an end of turn after a question, is not news.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Y ahora?')
    await status.refresh()
    say(ws.session, 'needs-you', 'Claude dice: Vale.')
    await status.refresh()
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ['done', 'Claude dice: He terminado el paso.'],
      ['ask', 'Te pregunta: ¿Sigo?']
    ])
    // Once per such change: back to «dice» then «pregunta» is a new change.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Otra?')
    await status.refresh()
    expect(notify).toHaveBeenCalledTimes(3)
  })

  it('an agent that stops is a notice', async () => {
    const { createStatus } = await import('./status')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b'), await open(SLEEP, 'feat/c')]
    // Already stopped when Atril starts: no notice (the first pass only records).
    kill(works[2]!)
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped })
    await status.refresh()
    say(works[1]!.session, 'needs-you')
    await status.refresh()
    kill(works[0]!)
    await settle(status, () => stopped.mock.calls.length, 1)
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch))).toEqual([['feat/a']])
    // From needs-you too; staying stopped is not a second notice.
    kill(works[1]!)
    await settle(status, () => stopped.mock.calls.length, 2)
    await status.refresh()
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch))).toEqual([['feat/a'], ['feat/b']])
  }, 30_000)

  it('closing a work from Atril is not a stop', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const closing = new Set<string>()
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped, closing: (id) => closing.has(id) })
    await status.refresh()
    closing.add(ws.id)
    kill(ws)
    // It is seen stopped, and still no notice.
    await settle(status, () => (status.states()[ws.id] === 'stopped' ? 1 : 0), 1)
    expect(status.states()[ws.id]).toBe('stopped')
    expect(stopped).not.toHaveBeenCalled()
  })

  it('several stops in one pass are one Mac notice', async () => {
    const { createStatus } = await import('./status')
    const { createAvisos } = await import('./avisos')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b')]
    const avisos = createAvisos()
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped })
    await status.refresh()
    works.forEach(kill)
    await settle(status, () => stopped.mock.calls.length, 1)
    // One call for the pass, with both: main turns it into one Mac notification.
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch).sort())).toEqual([['feat/a', 'feat/b']])
    // Avisos keeps one per workspace; the Mac gets a single notification for both, as main wires it.
    const added = []
    for (const w of stopped.mock.calls[0]![0] as WorkspaceView[]) added.push(...(await avisos.onAgent(w, 'stopped')))
    expect((await avisos.list()).map((n) => [n.kind, n.title]).sort()).toEqual([['stopped', 'feat/a'], ['stopped', 'feat/b']])
    const { createNotifier } = await import('./notify')
    const { readNotifySettings } = await import('./avisos')
    const made: Array<{ title: string; body: string }> = []
    const notifier = createNotifier({
      make: (o) => (made.push({ title: o.title, body: o.body }), { on: () => {}, show: () => {} }),
      settings: readNotifySettings,
      context: () => ({ focusOn: false, windowFocused: false }),
      markRead: () => {},
      front: () => {},
      openExternal: () => {},
      reply: async () => 'sent',
      options: async () => 0,
      reopen: async () => ({}),
      closable: async () => undefined
    })
    await notifier.stopped(added)
    expect(made).toEqual([{ title: '2 trabajos se han parado', body: expect.stringMatching(/^feat\/[ab] y feat\/[ab]$/) }])
  }, 30_000)

  it('a long wait reminds you once', async () => {
    const { createStatus } = await import('./status')
    const [old, fresh, gone] = [await open(SLEEP, 'feat/old'), await open(SLEEP, 'feat/new'), await open(SLEEP, 'feat/gone')]
    // Already waiting when Atril starts: it counts from that start.
    say(old.session, 'needs-you')
    let now = 0
    let minutes = 15
    const idle = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, idle, idleMinutes: async () => minutes, now: () => now })
    await status.refresh()
    now = 60_000
    say(fresh.session, 'needs-you')
    say(gone.session, 'needs-you')
    await status.refresh()
    // One that leaves needs-you before its time gets none.
    now = 5 * 60_000
    say(gone.session, 'working')
    await status.refresh()
    now = 15 * 60_000 - 1
    await status.refresh()
    expect(idle).not.toHaveBeenCalled()
    now = 15 * 60_000
    await status.refresh()
    expect(idle.mock.calls.map((c) => c[0].branch)).toEqual(['feat/old'])
    // Changing the minutes applies to waits in progress: 10 min is already past for the newer one.
    minutes = 10
    await status.refresh()
    await status.refresh()
    expect(idle.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/old', 15], ['feat/new', 10]])
    // Once per entry: a new entry counts again.
    say(old.session, 'working')
    await status.refresh()
    say(old.session, 'needs-you')
    now = 30 * 60_000
    await status.refresh()
    now = 40 * 60_000
    await status.refresh()
    expect(idle).toHaveBeenCalledTimes(3)
  }, 30_000)
})

/** Records every tmux send-keys and paste so "nothing was sent" is observed, not assumed. */
async function spied(): Promise<{ run: Runner; sent: string[][] }> {
  const { run } = await import('./run')
  const sent: string[][] = []
  return { sent, run: (cmd, args, opts) => ((args.includes('send-keys') || args.includes('paste-buffer')) && sent.push(args.slice(2)), run(cmd, args, opts)) }
}
const wait = (session: string, body: object): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state: 'needs-you', at: 1, blocks: 0, ...body }))
}
const q = (question: string, labels: string[], multiSelect = false) => ({ question, header: question, multiSelect, options: labels.map((label) => ({ label, description: '' })) })
const NOT_WAITING = { error: 'Ese agente ya no está esperando una respuesta.' }
const FAST = { tries: 20, every: 50 }
const NO_OPTION = { error: 'Esa opción ya no existe.' }

describe('answers', () => {
  it('each answer shape sends its own keys', async () => {
    const { answerAgent, replyGone } = await import('./status')
    const { removeWorkspace } = await import('./workspaces')
    const a = await open(['cat'], 'feat/qa')
    const b = await open(['cat'], 'feat/qb')
    const { run, sent } = await spied()
    const capture = (ws: WorkspaceView): string => tmuxOut(sock, 'capture-pane', '-p', '-t', ws.paneId)
    wait(a.session, { at: 10, kind: 'question', text: 'Te pregunta: ¿Cómo?', questions: [q('¿Cómo?', ['Corto', 'Largo', 'Ninguno']), q('¿Pruebas?', ['Sí', 'No'])] })

    // The first question: its option's number as a key, then Enter, into that pane only.
    expect(await answerAgent(a.id, { option: 1, question: 0 }, run)).toEqual({ ok: true })
    expect(sent).toEqual([['send-keys', '-t', a.paneId, '2'], ['send-keys', '-t', a.paneId, 'Enter']])
    // Main remembers which question is next: the same index again is stale, and so is an option past the end.
    sent.length = 0
    for (const choice of [{ option: 0, question: 0 }, { option: 2, question: 1 }, { option: 0, question: 2 }]) expect(await answerAgent(a.id, choice, run)).toEqual(NO_OPTION)
    expect(sent).toEqual([])
    // The last question: its key, Enter, and one more Enter to submit the answers.
    expect(await answerAgent(a.id, { option: 0, question: 1 }, run)).toEqual({ ok: true })
    expect(sent).toEqual([['send-keys', '-t', a.paneId, '1'], ['send-keys', '-t', a.paneId, 'Enter'], ['send-keys', '-t', a.paneId, 'Enter']])
    expect(capture(b).trim()).toBe('')
    // A new entry into needs-you starts again at the first question.
    sent.length = 0
    wait(a.session, { at: 20, kind: 'question', questions: [q('¿Otra?', ['A', 'B'])] })
    expect(await answerAgent(a.id, { option: 1, question: 0 }, run)).toEqual({ ok: true })
    expect(sent).toEqual([['send-keys', '-t', a.paneId, '2'], ['send-keys', '-t', a.paneId, 'Enter'], ['send-keys', '-t', a.paneId, 'Enter']])
    // A state written before kinds existed: its options are one question.
    sent.length = 0
    wait(a.session, { at: 30, text: 'Te pregunta: ¿?', options: ['Sí', 'No'] })
    expect(await answerAgent(a.id, { option: 0, question: 0 }, run)).toEqual({ ok: true })
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter', 'Enter'])
    // A multiSelect question has no option to press.
    sent.length = 0
    wait(a.session, { at: 40, kind: 'question', questions: [q('¿Cuáles?', ['A', 'B'], true)] })
    expect(await answerAgent(a.id, { option: 0, question: 0 }, run)).toEqual(NO_OPTION)
    expect(sent).toEqual([])

    // Continue: main's own sentence as a bracketed paste, then Enter; never a bare «sí».
    wait(b.session, { at: 5, kind: 'turn-end', text: 'Claude dice: listo' })
    expect(await answerAgent(b.id, { continue: true }, run)).toEqual({ ok: true })
    expect(sent[0]).toEqual(expect.arrayContaining(['paste-buffer', '-p', '-t', b.paneId]))
    expect(sent.at(-1)).toEqual(['send-keys', '-t', b.paneId, 'Enter'])
    expect(await until(() => capture(b), (c) => c.includes('Sigue con el plan; no hagas nada que no esté en él.'))).toContain('Sigue con el plan; no hagas nada que no esté en él.')

    // Re-read at press time: a state that is not needs-you types nothing, whatever the shape.
    sent.length = 0
    wait(a.session, { state: 'working', at: 50, kind: 'question', questions: [q('¿?', ['A'])] })
    for (const choice of [{ option: 0, question: 0 }, { allow: true }, { deny: true }, { continue: true }] as const) expect(await answerAgent(a.id, choice, run)).toEqual(NOT_WAITING)
    // Any other shape is refused: the window never gets text typed.
    wait(a.session, { at: 60, kind: 'question', questions: [q('¿?', ['A'])] })
    for (const choice of ['yes', 1, null, { fixed: 'yes' }, { option: 0 }, { option: '0', question: 0 }, { option: 0.5, question: 0 }, { allow: false }, { continue: 'sí' }, { text: 'hola' }, { continue: true, text: 'x' }])
      expect(await answerAgent(a.id, choice as never, run)).toEqual(NO_OPTION)
    expect(sent).toEqual([])

    // A gone workspace or pane: nothing is sent and the caller says so (W53).
    expect(await removeWorkspace(b.id)).toEqual({ ok: true })
    expect(await answerAgent(b.id, { continue: true }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    expect(await answerAgent('nosuchid', { option: 0, question: 0 }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    expect(sent).toEqual([])
  }, 30_000)

  it('a reply to a gone agent offers to reopen it', async () => {
    const { answerAgent, composeAgent, pauseAgent, resumeAgent, replyGone } = await import('./status')
    const { run } = await import('./run')
    const gone = { error: replyGone(), fix: 'reopen' }
    expect(await answerAgent('nosuchid', { continue: true }, run)).toEqual(gone)
    expect(await composeAgent('nosuchid', 'hola', run)).toEqual(gone)
    expect(await pauseAgent('nosuchid', run)).toEqual(gone)
    expect(await resumeAgent('nosuchid', run)).toEqual(gone)
    // A live pane that refuses the paste is gone too.
    const a = await open(['cat'], 'feat/gone')
    const deaf: Runner = (cmd, args, opts) => (args.includes('paste-buffer') || args.includes('load-buffer') ? Promise.resolve({ code: 1, stdout: '', stderr: 'no' }) : run(cmd, args, opts))
    expect(await composeAgent(a.id, 'hola', deaf)).toEqual(gone)
    // Its other refusals carry no fix.
    expect(await composeAgent(a.id, '   ', run)).toEqual({ error: 'No hay nada que enviar.' })
  }, 30_000)

  it('a card answer counts only once the agent leaves the prompt', async () => {
    // W339: «Sent» once the agent moved, not once tmux took the keys (issue #6: a 90x1 window ignored them).
    const { answerLanded } = await import('./status')
    const fast = { tries: 20, every: 50 }
    const perm = { kind: 'permission', permission: { tool: 'Bash', summary: 'gh pr create' } }
    const { run, sent } = await spied()

    // A pane that takes no keys: nothing on screen moves and the hook stays put, so the answer did not arrive.
    const deaf = await open(['sh', '-c', 'stty -echo; sleep 300'], 'feat/deaf')
    await until(() => tmuxOut(sock, 'display', '-p', '-t', deaf.paneId, '#{pane_current_command}'), (c) => c.trim() === 'sleep')
    wait(deaf.session, perm)
    expect(await answerLanded(deaf.id, { allow: true }, run, fast)).toEqual({ error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' })
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter'])

    // The hook moved on: the agent left the prompt, whatever the pane shows.
    for (const after of [{ state: 'working', at: 2 }, { state: 'needs-you', at: 3, kind: 'turn-end' }]) {
      wait(deaf.session, perm)
      const moved = setTimeout(() => wait(deaf.session, after), 120)
      expect(await answerLanded(deaf.id, { allow: true }, run, fast)).toEqual({ ok: true })
      clearTimeout(moved)
    }

    // The pane changed after the keys: the agent took them.
    const echo = await open(['cat'], 'feat/echo')
    wait(echo.session, perm)
    expect(await answerLanded(echo.id, { allow: true }, run, fast)).toEqual({ ok: true })

    // The row's card and the strip's card show one wait: a second answer while the first is landing sends nothing.
    sent.length = 0
    wait(deaf.session, perm)
    const first = answerLanded(deaf.id, { allow: true }, run, fast)
    expect(await answerLanded(deaf.id, { allow: true }, run, fast)).toEqual({ error: 'Ya va de camino una respuesta a ese agente.' })
    await first
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter'])

    // A refusal from answerAgent passes through at once, with nothing sent.
    sent.length = 0
    wait(echo.session, { ...perm, state: 'working' })
    expect(await answerLanded(echo.id, { allow: true }, run, fast)).toEqual(NOT_WAITING)
    expect(sent).toEqual([])
  }, 30_000)

  it('an answered card reads working until the hook writes again', async () => {
    // W460 (issue #11): no hook fires between the grant and the end of the tool, so the landed answer must read working.
    const { answerLanded, agentState, waitOf } = await import('./status')
    const perm = { kind: 'permission', permission: { tool: 'Bash', summary: 'pnpm test' } }
    const ask = { kind: 'question', questions: [q('¿Cuál?', ['A', 'B'])] }
    const { run } = await spied()
    const a = await open(['cat'], 'feat/ans-a')
    let at = 10
    for (const [choice, body] of [[{ allow: true }, perm], [{ option: 1, question: 0 }, ask]] as const) {
      wait(a.session, { at: ++at, ...body })
      expect(await agentState(a)).toBe('needs-you')
      expect(await answerLanded(a.id, choice, run, FAST)).toEqual({ ok: true })
      expect(await agentState(a)).toBe('working')
      expect(await waitOf(a.session)).toBeNull()
    }
  }, 30_000)

  it('an answered card takes no second answer', async () => {
    // W461: a notice reply «1» must not retype into the command that is running.
    const { answerLanded, answerAgent } = await import('./status')
    const { run, sent } = await spied()
    const a = await open(['cat'], 'feat/ans-twice')
    wait(a.session, { at: 12, kind: 'permission', permission: { tool: 'Bash', summary: 'pnpm test' } })
    expect(await answerLanded(a.id, { allow: true }, run, FAST)).toEqual({ ok: true })
    sent.length = 0
    expect(await answerAgent(a.id, { allow: true }, run)).toEqual(NOT_WAITING)
    expect(sent).toEqual([])
  }, 30_000)

  it('an answer that did not land keeps the wait', async () => {
    // W462: the pane takes no keys, so nothing moved and the prompt is still there.
    const { answerLanded, agentState, waitOf } = await import('./status')
    const { run } = await spied()
    const deaf = await open(['sh', '-c', 'stty -echo; sleep 300'], 'feat/ans-deaf')
    await until(() => tmuxOut(sock, 'display', '-p', '-t', deaf.paneId, '#{pane_current_command}'), (c) => c.trim() === 'sleep')
    wait(deaf.session, { at: 20, kind: 'permission', permission: { tool: 'Bash', summary: 'ls' } })
    expect(await answerLanded(deaf.id, { allow: true }, run, FAST)).toEqual({ error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' })
    expect(await agentState(deaf)).toBe('needs-you')
    expect(await waitOf(deaf.session)).not.toBeNull()
  }, 30_000)

  it('a deny, an early question and a go-on keep the wait', async () => {
    // W463: each case on a pane that takes the keys, so the landing succeeds and only the kind of answer decides.
    const { answerLanded, agentState, waitOf } = await import('./status')
    const { run } = await spied()
    const echo = await open(['cat'], 'feat/ans-echo')
    wait(echo.session, { at: 30, kind: 'permission', permission: { tool: 'Bash', summary: 'rm x' } })
    expect(await answerLanded(echo.id, { deny: true }, run, FAST)).toEqual({ ok: true })
    expect(await agentState(echo)).toBe('needs-you')

    wait(echo.session, { at: 31, kind: 'question', questions: [q('¿Una?', ['A', 'B']), q('¿Dos?', ['C', 'D'])] })
    expect(await answerLanded(echo.id, { option: 0, question: 0 }, run, FAST)).toEqual({ ok: true })
    expect(await agentState(echo)).toBe('needs-you')
    expect(await waitOf(echo.session)).toMatchObject({ next: 1 })

    wait(echo.session, { at: 32, kind: 'turn-end', text: 'Claude dice: listo' })
    expect(await answerLanded(echo.id, { continue: true }, run, FAST)).toEqual({ ok: true })
    expect(await agentState(echo)).toBe('needs-you')
  }, 30_000)

  it('a newer wait after an answer reads needs-you again', async () => {
    // W464: the memory matches one wait (its at and kind); the hook's next write speaks for itself.
    const { answerLanded, agentState } = await import('./status')
    const { run } = await spied()
    const a = await open(['cat'], 'feat/ans-new')
    const answer = async (at: number): Promise<void> => {
      wait(a.session, { at, kind: 'permission', permission: { tool: 'Bash', summary: 'pnpm test' } })
      expect(await answerLanded(a.id, { allow: true }, run, FAST)).toEqual({ ok: true })
      expect(await agentState(a)).toBe('working')
    }
    await answer(50)
    wait(a.session, { at: 51, kind: 'permission', permission: { tool: 'Bash', summary: 'pnpm lint' } })
    expect(await agentState(a)).toBe('needs-you')
    await answer(60)
    wait(a.session, { at: 60, kind: 'turn-end', text: 'Claude dice: listo' })
    expect(await agentState(a)).toBe('needs-you')
    await answer(70)
    wait(a.session, { state: 'working', at: 70 })
    expect(await agentState(a)).toBe('working')
  }, 30_000)

  it('allow and deny send their keys', async () => {
    const { answerAgent } = await import('./status')
    const a = await open(['cat'], 'feat/pa')
    const { run, sent } = await spied()
    wait(a.session, { kind: 'permission', text: 'Te pregunta: ¿Puede usar Bash?', permission: { tool: 'Bash', summary: 'git push' } })
    // Permitir: «1» (Sí, una vez), then Enter.
    expect(await answerAgent(a.id, { allow: true }, run)).toEqual({ ok: true })
    expect(sent).toEqual([['send-keys', '-t', a.paneId, '1'], ['send-keys', '-t', a.paneId, 'Enter']])
    // Denegar: Escape and nothing else.
    sent.length = 0
    expect(await answerAgent(a.id, { deny: true }, run)).toEqual({ ok: true })
    expect(sent).toEqual([['send-keys', '-t', a.paneId, 'Escape']])
    // A permission written before kinds existed reads by its text.
    sent.length = 0
    wait(a.session, { text: 'Te pregunta: Claude needs your permission to use Bash' })
    expect(await answerAgent(a.id, { allow: true }, run)).toEqual({ ok: true })
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter'])
    // Only a permission can be allowed or denied.
    sent.length = 0
    for (const body of [{ kind: 'question', questions: [q('¿?', ['A'])] }, { kind: 'turn-end', text: 'Claude dice: hecho' }]) {
      wait(a.session, body)
      expect(await answerAgent(a.id, { allow: true }, run)).toEqual(NO_OPTION)
      expect(await answerAgent(a.id, { deny: true }, run)).toEqual(NO_OPTION)
    }
    expect(sent).toEqual([])
  }, 30_000)

  it('entering done adds one done notice', async () => {
    const { createStatus, leftWait } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    wait(ws.session, { state: 'done', at: 3, text: 'Claude dice: listo' })
    await status.refresh()
    await status.refresh()
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['done', 'Claude dice: listo']])
    // V11: entering done marks nothing read; leaving it, or needs-you, for any other state does.
    expect(leftWait('done')).toBe(false)
    expect(leftWait('needs-you')).toBe(false)
    for (const s of ['working', 'paused', 'stopped'] as const) expect(leftWait(s)).toBe(true)
  }, 30_000)

  it('the same turn end notifies once', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    let at = 1
    const step = async (body: object): Promise<void> => {
      wait(ws.session, { at: at++, ...body })
      await status.refresh()
    }
    const calls = (): unknown[] => notify.mock.calls.map((c) => [c[1], c[2]])
    await step({ state: 'done', turn: 10, text: 'Claude dice: listo' })
    await step({ state: 'working', turn: 10 })
    // The same turn, the same end: no second notice.
    await step({ state: 'done', turn: 10, text: 'Claude dice: listo' })
    expect(calls()).toEqual([['done', 'Claude dice: listo']])
    // Another kind in that turn is news; so is the same end in a new turn.
    await step({ state: 'working', turn: 10 })
    await step({ kind: 'turn-end', turn: 10, text: 'Claude dice: listo' })
    await step({ state: 'working', turn: 11 })
    await step({ state: 'done', turn: 11, text: 'Claude dice: listo' })
    expect(calls()).toHaveLength(3)
    // Without a turn, nothing matches: W27 as before.
    for (let i = 0; i < 2; i++) {
      await step({ state: 'working' })
      await step({ state: 'done', text: 'Claude dice: listo' })
    }
    expect(calls()).toHaveLength(5)
  }, 30_000)

  it('a stop behind a background shell shows what it waits for', async () => {
    const { createStatus, waitingLine } = await import('./status')
    const { readActivity } = await import('./activity')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    wait(ws.session, { state: 'working', at: 5, waiting: 'shell' })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('working')
    expect(await waitingLine(ws.session)).toEqual({ at: 5, text: 'Esperando a una shell en segundo plano' })
    expect((await readActivity(ws.session))[0]).toMatchObject({ text: 'Esperando a una shell en segundo plano' })
    expect(notify).not.toHaveBeenCalled()
    // Plain working says nothing of the kind.
    wait(ws.session, { state: 'working', at: 6 })
    expect(await waitingLine(ws.session)).toBeNull()
  }, 30_000)

  it('the wait carries why the agent stopped', async () => {
    const { waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Espero la suite.', repeat: 1, why: 'cap', box: 'B' })
    expect(await waitOf(ws.session)).toMatchObject({ why: 'loop', said: 'Espero la suite.' })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Sigo.', repeat: 0, why: 'cap', box: 'Apply the coupon' })
    expect(await waitOf(ws.session)).toMatchObject({ why: 'cap', box: 'Apply the coupon', said: 'Sigo.' })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Sigo.' })
    const plain = await waitOf(ws.session)
    expect(plain).toMatchObject({ said: 'Sigo.' })
    expect(plain).not.toHaveProperty('why')
    // Only a turn end carries a reason.
    wait(ws.session, { kind: 'question', text: 'Te pregunta: ¿?', questions: [q('¿?', ['A'])], said: 'x', repeat: 3 })
    expect(await waitOf(ws.session)).not.toHaveProperty('why')
  }, 30_000)

  it('a done agent waits for its subagents too', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    const subs = (entries: object[]): void => {
      mkdirSync(join(home, 'subagents'), { recursive: true })
      writeFileSync(join(home, 'subagents', `${ws.session}.json`), JSON.stringify({ entries }))
    }
    subs([{ id: 'a1', type: 'explorer', startedAt: 1 }])
    wait(ws.session, { state: 'done', at: 7, text: 'Claude dice: listo' })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('working')
    expect(notify).not.toHaveBeenCalled()
    subs([{ id: 'a1', type: 'explorer', startedAt: 1, endedAt: 9 }])
    await status.refresh()
    expect(status.states()[ws.id]).toBe('done')
    expect(notify.mock.calls.map((c) => c[1])).toEqual(['done'])
  }, 30_000)

  it('a turn end with a subagent still running is working', async () => {
    const { createStatus } = await import('./status')
    const { readActivity } = await import('./activity')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    const subs = (entries: object[]): void => {
      mkdirSync(join(home, 'subagents'), { recursive: true })
      writeFileSync(join(home, 'subagents', `${ws.session}.json`), JSON.stringify({ entries }))
    }
    subs([{ id: 'a1', type: 'explorer', startedAt: 1 }, { id: 'a0', type: 'explorer', startedAt: 0, endedAt: 1 }])
    wait(ws.session, { at: 7, kind: 'turn-end', text: 'Claude dice: espero al explorador' })
    await status.refresh()
    // Working, with what it waits for, and no notice.
    expect(status.states()[ws.id]).toBe('working')
    expect((await readActivity(ws.session))[0]).toMatchObject({ text: 'Esperando a un subagente' })
    expect(notify).not.toHaveBeenCalled()
    // A question is a question even with a subagent running.
    wait(ws.session, { at: 8, kind: 'question', text: 'Te pregunta: ¿?', questions: [q('¿?', ['A'])] })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    wait(ws.session, { at: 9, kind: 'turn-end', text: 'Claude dice: espero al explorador' })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('working')
    notify.mockClear()
    // The last one ends: the next poll is an entry into needs-you, with its notice.
    subs([{ id: 'a1', type: 'explorer', startedAt: 1, endedAt: 9 }])
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['done', 'Claude dice: espero al explorador']])
    expect((await readActivity(ws.session))[0]?.text).not.toBe('Esperando a un subagente')
  }, 30_000)

  it("claude's english wait messages never reach the person", async () => {
    const { createStatus, notificationBody } = await import('./status')
    const { readActivity } = await import('./activity')
    const { localiseActivity } = await import('../preload/activity-i18n')
    const { t } = await import('./lang')
    const ENGLISH = /Claude needs your permission|Claude is waiting for your input/
    const msgs = ['Claude needs your permission to use Bash', 'Claude needs your permission', 'Claude is waiting for your input']
    for (const [i, message] of msgs.entries()) {
      const dir = tmp()
      writeFileSync(join(dir, 'in.json'), JSON.stringify({ message, ...(i < 2 ? { notification_type: 'permission_prompt' } : {}) }))
      // Started with a first message, so no state file exists until the hook writes it (W1162).
      makeRegisteredRepo(home)
      const { openWorktree } = await import('./workspaces')
      const opened = await openWorktree({ repoId: 'demo', branch: `feat/en${i}`, agent: 'claude', prompt: 'x', argv: ['sh', '-c', `${hookCommand('Notification')} <'${join(dir, 'in.json')}'; sleep 300`] })
      if (!('workspace' in opened)) throw new Error(opened.error)
      const ws = opened.workspace
      const notify = vi.fn()
      const status = createStatus({ onChange: () => {}, notify })
      // W620: the idle reminder (the third message) leaves no activity line, so wait on the state file every message writes.
      const written = await until(async () => existsSync(join(home, 'state', `${ws.session}.json`)), (w) => w, 10_000)
      expect(written).toBe(true)
      await status.refresh()
      const shown = [
        readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8'),
        ...(await readActivity(ws.session)).map((l) => localiseActivity(l.text, t)),
        await notificationBody(ws)
      ]
      for (const text of shown) expect(text).not.toMatch(ENGLISH)
    }
    // Lines written before this change are told in Atril's words when shown.
    for (const m of msgs) expect(localiseActivity(`Te pregunta: ${m}`, t)).not.toMatch(ENGLISH)
    expect(localiseActivity('Te pregunta: Claude needs your permission to use Bash', t)).toBe('Te pregunta: ¿Puede usar Bash?')
    expect(localiseActivity('Te pregunta: Claude is waiting for your input', t)).toBe('Claude te necesita')
  }, 60_000)
})

describe('free-text answers', () => {
  const ASK = [q('¿Cómo?', ['Corto', 'Largo']), q('¿Pruebas?', ['Sí', 'No', 'Quizá'])]
  const ONE = [q('¿Cuál?', ['A', 'B'])]
  const DID_NOT_ARRIVE = { error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' }
  const key = (pane: string, k: string): string[] => ['send-keys', '-t', pane, k]
  const typed = (pane: string, text: string): string[] => ['send-keys', '-t', pane, '-l', '--', text]
  const deafPane = async (branch: string): Promise<WorkspaceView> => {
    const deaf = await open(['sh', '-c', 'stty -echo; sleep 300'], branch)
    await until(() => tmuxOut(sock, 'display', '-p', '-t', deaf.paneId, '#{pane_current_command}'), (c) => c.trim() === 'sleep')
    return deaf
  }
  /** Spies on every key sent, and fails the ones `failWhen` names the way a tmux that went away midway would. */
  async function probe(): Promise<{ run: Runner; sent: string[][]; failWhen: (fn: ((args: string[]) => boolean) | null) => void }> {
    const { run: real } = await import('./run')
    const sent: string[][] = []
    let fail: ((args: string[]) => boolean) | null = null
    const run: Runner = (cmd, args, opts) => {
      if (!args.includes('send-keys') && !args.includes('paste-buffer')) return real(cmd, args, opts)
      sent.push(args.slice(2))
      return fail?.(args.slice(2)) ? Promise.resolve({ code: 1, stdout: '', stderr: 'no server' }) : real(cmd, args, opts)
    }
    return {
      run,
      sent,
      failWhen: (fn) => {
        fail = fn
      }
    }
  }
  /** Waits until the pane shows `text`, wrapped or not. */
  const seen = (ws: WorkspaceView, text: string): Promise<string> =>
    until(() => tmuxOut(sock, 'capture-pane', '-p', '-t', ws.paneId), (c) => c.replace(/\s+/g, '').includes(text.replace(/\s+/g, '')))

  it('a free-text answer goes to the last entry of the selector', async () => {
    // W640, W641: the number past the last option, alone; the words typed on one line, then Enter.
    const { answerAgent } = await import('./status')
    const a = await open(['cat'], 'feat/free-a')
    const { run, sent } = await probe()
    wait(a.session, { at: 10, kind: 'question', questions: ASK })

    // Two options: the entry is the third. No Enter after the digit, the typed line brings its own.
    expect(await answerAgent(a.id, { question: 0, other: 'ni uno ni otro' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '3'), typed(a.paneId, 'ni uno ni otro'), key(a.paneId, 'Enter')])
    // The call's last question: three options, so the fourth entry, and one more Enter submits the call.
    sent.length = 0
    expect(await answerAgent(a.id, { question: 1, other: 'solo lo que toque' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '4'), typed(a.paneId, 'solo lo que toque'), key(a.paneId, 'Enter'), key(a.paneId, 'Enter')])
    // Main remembers it as for an option: the same question again is stale.
    sent.length = 0
    expect(await answerAgent(a.id, { question: 1, other: 'otra vez' }, run)).toEqual(NO_OPTION)
    expect(sent).toEqual([])

    // W641: one trimmed line; line breaks become a space, every control byte but tab is dropped, so nothing acts before Enter.
    wait(a.session, { at: 20, kind: 'question', questions: ONE })
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: '  uno\r\ndos\x03tres\x1b cuatro\tcinco\n\nseis  ' }, run)).toEqual({ ok: true })
    expect(sent[1]).toEqual(typed(a.paneId, 'uno dostres cuatro\tcinco seis'))
  }, 30_000)

  it('a free-text answer is refused unless it can land', async () => {
    // W642: each refusal types nothing and says why; the cap counts the trimmed one-line text.
    const { answerAgent } = await import('./status')
    const a = await open(['cat'], 'feat/free-refuse')
    const { run, sent } = await probe()
    wait(a.session, { at: 10, kind: 'question', questions: ONE })
    const badShapes = [{ question: 0, other: 5 }, { question: 0, other: null }, { question: 0 }, { other: 'x' }, { question: '0', other: 'x' }, { question: 0.5, other: 'x' }, { question: 0, other: 'x', option: 0 }, { question: 0, other: 'x', text: 'y' }]
    for (const choice of badShapes) expect(await answerAgent(a.id, choice as never, run)).toEqual(NO_OPTION)
    // A stale index, and a multiSelect question that has no entry to type into.
    expect(await answerAgent(a.id, { question: 1, other: 'x' }, run)).toEqual(NO_OPTION)
    wait(a.session, { at: 11, kind: 'question', questions: [q('¿Cuáles?', ['A', 'B'], true)] })
    expect(await answerAgent(a.id, { question: 0, other: 'x' }, run)).toEqual(NO_OPTION)
    // A state that is not waiting.
    wait(a.session, { state: 'working', at: 12, kind: 'question', questions: ONE })
    expect(await answerAgent(a.id, { question: 0, other: 'x' }, run)).toEqual(NOT_WAITING)
    // Nothing to send, and too much.
    wait(a.session, { at: 13, kind: 'question', questions: ONE })
    for (const other of ['', '   ', ' \r\n\t \n ']) expect(await answerAgent(a.id, { question: 0, other }, run)).toEqual({ error: 'No hay nada que enviar.' })
    expect(await answerAgent(a.id, { question: 0, other: 'x'.repeat(2001) }, run)).toEqual({ error: 'Esa respuesta es demasiado larga.' })
    expect(sent).toEqual([])
    // 2000 characters of text with blanks around it are accepted: the cap is on the line that would be typed.
    expect(await answerAgent(a.id, { question: 0, other: `  ${'x'.repeat(2000)} \n ` }, run)).toEqual({ ok: true })
    expect(sent[1]).toEqual(typed(a.paneId, 'x'.repeat(2000)))
  }, 30_000)

  it('a free-text answer lands like an option', async () => {
    // W643: ok once the agent left the prompt; the call's last question reads working (W460), an earlier one does not.
    const { answerLanded, answerAgent, agentState, waitOf } = await import('./status')
    const { run, sent } = await probe()
    const a = await open(['cat'], 'feat/free-land')
    wait(a.session, { at: 11, kind: 'question', questions: ONE })
    expect(await answerLanded(a.id, { question: 0, other: 'ninguna' }, run, FAST)).toEqual({ ok: true })
    expect(await agentState(a)).toBe('working')
    expect(await waitOf(a.session)).toBeNull()
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: 'ninguna' }, run)).toEqual(NOT_WAITING)
    expect(sent).toEqual([])

    // An earlier question: the wait goes on with the next one.
    wait(a.session, { at: 12, kind: 'question', questions: ASK })
    expect(await answerLanded(a.id, { question: 0, other: 'ninguna' }, run, FAST)).toEqual({ ok: true })
    expect(await agentState(a)).toBe('needs-you')
    expect((await waitOf(a.session))?.next).toBe(1)

    // A pane that takes no keys: it did not land, and a second answer while the first lands sends nothing.
    const deaf = await deafPane('feat/free-deaf')
    wait(deaf.session, { at: 13, kind: 'question', questions: ONE })
    sent.length = 0
    const first = answerLanded(deaf.id, { question: 0, other: 'nada' }, run, FAST)
    expect(await answerLanded(deaf.id, { question: 0, other: 'nada' }, run, FAST)).toEqual({ error: 'Ya va de camino una respuesta a ese agente.' })
    expect(await first).toEqual(DID_NOT_ARRIVE)
    expect(sent.filter((x) => x.includes('-l'))).toHaveLength(1)
  }, 30_000)

  it('a failed free-text answer keeps its question next', async () => {
    // W648: a retry must not be refused as stale, whether the landing timed out or a key send failed midway.
    const { answerLanded, answerAgent, replyGone } = await import('./status')
    const { run, sent, failWhen } = await probe()
    const deaf = await deafPane('feat/free-keep')
    wait(deaf.session, { at: 30, kind: 'question', questions: ASK })
    expect(await answerLanded(deaf.id, { question: 0, other: 'mi texto' }, run, FAST)).toEqual(DID_NOT_ARRIVE)
    sent.length = 0
    expect(await answerAgent(deaf.id, { question: 0, other: 'mi texto' }, run)).toEqual({ ok: true })
    expect(sent.length).toBeGreaterThan(0)

    // The text is refused by tmux after the digit went: nothing moved on, the same question takes another try.
    const b = await open(['cat'], 'feat/free-fail')
    wait(b.session, { at: 31, kind: 'question', questions: ASK })
    failWhen((args) => args.includes('-l'))
    expect(await answerAgent(b.id, { question: 0, other: 'mi texto' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    expect(await answerAgent(b.id, { question: 0, other: 'otro texto' }, run)).toEqual({ ok: true })

    // The call's last question: the text and its Enter went, the submit Enter is the one that fails; still nothing moved on.
    const c = await open(['cat'], 'feat/free-submit')
    wait(c.session, { at: 32, kind: 'question', questions: ASK })
    expect(await answerAgent(c.id, { option: 0, question: 0 }, run)).toEqual({ ok: true })
    let enters = 0
    failWhen((args) => args.at(-1) === 'Enter' && ++enters === 2)
    expect(await answerAgent(c.id, { question: 1, other: 'mi texto' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    expect(await answerAgent(c.id, { question: 1, other: 'mi texto' }, run)).toEqual({ ok: true })
  }, 30_000)

  it('a retried free-text answer presses Enter when its text is on screen', async () => {
    // W650 (Pau): the first attempt typed the line and lost its Enter; typing it again would double it in the field.
    const { answerAgent, replyGone } = await import('./status')
    const { run, sent, failWhen } = await probe()
    const a = await open(['cat'], 'feat/free-enter')
    const lostEnter = (args: string[]): boolean => args.at(-1) === 'Enter'
    wait(a.session, { at: 40, kind: 'question', questions: ASK })
    failWhen(lostEnter)
    expect(await answerAgent(a.id, { question: 0, other: 'mi texto' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    await seen(a, 'mi texto')
    sent.length = 0
    // The same line, written differently: it is the one remembered, so only Enter.
    expect(await answerAgent(a.id, { question: 0, other: '  mi\ntexto ' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, 'Enter')])

    // The call's last question: Enter, and the submit Enter.
    failWhen(lostEnter)
    expect(await answerAgent(a.id, { question: 1, other: 'otra cosa' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    await seen(a, 'otra cosa')
    sent.length = 0
    expect(await answerAgent(a.id, { question: 1, other: 'otra cosa' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, 'Enter'), key(a.paneId, 'Enter')])

    // A line longer than the pane wraps; it is still the text on screen.
    const long = Array.from({ length: 16 }, (_, i) => `palabra${i}`).join(' ')
    wait(a.session, { at: 41, kind: 'question', questions: ONE })
    failWhen(lostEnter)
    expect(await answerAgent(a.id, { question: 0, other: long }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    await seen(a, long)
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: long }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, 'Enter'), key(a.paneId, 'Enter')])
  }, 30_000)

  it('a retried free-text answer types again when its text is not on screen', async () => {
    // W651: only a line main typed itself and can see again skips the typing; the field is never typed into twice.
    const { answerAgent, replyGone } = await import('./status')
    const { run, sent, failWhen } = await probe()
    const a = await open(['cat'], 'feat/free-again')
    const lostEnter = (args: string[]): boolean => args.at(-1) === 'Enter'

    // A first attempt never reads the pane: the words are already on screen and still get typed.
    tmuxOut(sock, 'send-keys', '-t', a.paneId, '-l', 'ya en pantalla')
    await seen(a, 'ya en pantalla')
    wait(a.session, { at: 50, kind: 'question', questions: ONE })
    expect(await answerAgent(a.id, { question: 0, other: 'ya en pantalla' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '3'), typed(a.paneId, 'ya en pantalla'), key(a.paneId, 'Enter'), key(a.paneId, 'Enter')])

    // Remembered, but the text never got typed (tmux refused it): select the entry and type it.
    wait(a.session, { at: 51, kind: 'question', questions: ASK })
    failWhen((args) => args.includes('-l'))
    expect(await answerAgent(a.id, { question: 0, other: 'texto perdido' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: 'texto perdido' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '3'), typed(a.paneId, 'texto perdido'), key(a.paneId, 'Enter')])

    // Remembered and on screen, but the person changed the words: a new line, typed whole.
    wait(a.session, { at: 52, kind: 'question', questions: ASK })
    failWhen(lostEnter)
    expect(await answerAgent(a.id, { question: 0, other: 'texto viejo' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    await seen(a, 'texto viejo')
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: 'texto nuevo' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '3'), typed(a.paneId, 'texto nuevo'), key(a.paneId, 'Enter')])

    // The wait changed (another `at`): what was remembered ends with it.
    wait(a.session, { at: 53, kind: 'question', questions: ONE })
    failWhen(lostEnter)
    expect(await answerAgent(a.id, { question: 0, other: 'mismo texto' }, run)).toEqual({ error: replyGone(), fix: 'reopen' })
    failWhen(null)
    await seen(a, 'mismo texto')
    wait(a.session, { at: 54, kind: 'question', questions: ONE })
    sent.length = 0
    expect(await answerAgent(a.id, { question: 0, other: 'mismo texto' }, run)).toEqual({ ok: true })
    expect(sent).toEqual([key(a.paneId, '3'), typed(a.paneId, 'mismo texto'), key(a.paneId, 'Enter'), key(a.paneId, 'Enter')])
  }, 60_000)
})

describe('automatic', () => {
  async function openAuto(branch: string, auto = true): Promise<WorkspaceView> {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['cat'], ...(auto && { auto: true }) })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace
  }
  const working = (session: string, at: number): void => wait(session, { state: 'working', at })

  it('automatic answers its own questions with the recommended option', async () => {
    const { createStatus } = await import('./status')
    const { readActivity } = await import('./activity')
    const a = await openAuto('feat/auto-q')
    const m = await openAuto('feat/manual-q', false)
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()

    // Every question, each with its recommended option (else the first), by itself: no card, no notice.
    const questions = [q('¿Cómo?', ['Corto', 'Largo (Recommended)']), q('¿Pruebas?', ['Sí', 'No'])]
    wait(a.session, { at: 10, kind: 'question', text: 'Te pregunta: ¿Cómo?', questions })
    wait(m.session, { at: 10, kind: 'question', text: 'Te pregunta: ¿Cómo?', questions })
    await status.refresh()
    expect(sent.filter((x) => x.includes(a.paneId)).map((x) => x.at(-1))).toEqual(['2', 'Enter', '1', 'Enter', 'Enter'])
    expect(status.states()[a.id]).toBe('working')
    expect((await readActivity(a.session))[0]?.text).toBe('Decidió: Largo · Sí')
    // A manual workspace waits for the person, as before.
    expect(sent.filter((x) => x.includes(m.paneId))).toEqual([])
    expect(status.states()[m.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => c[0].branch)).toEqual(['feat/manual-q'])
    // Answered once: the next poll sends nothing more.
    sent.length = 0
    await status.refresh()
    expect(sent).toEqual([])

    // A call with a multiSelect question stops as Manual does.
    working(a.session, 11)
    await status.refresh()
    wait(a.session, { at: 12, kind: 'question', text: 'Te pregunta: ¿Cuáles?', questions: [q('¿Cómo?', ['A']), q('¿Cuáles?', ['A', 'B'], true)] })
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/manual-q', 'ask'], ['feat/auto-q', 'ask']])
  }, 30_000)

  it('automatic keeps going on its own and stops where it must', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-t')
    const { run, sent } = await spied()
    const notify = vi.fn()
    let now = 0
    const status = createStatus({ run, onChange: () => {}, notify, now: () => now })
    await status.refresh()
    const pastes = (): number => sent.filter((x) => x.includes('paste-buffer')).length
    let at = 1
    const turn = async (): Promise<void> => {
      wait(a.session, { at: at++, kind: 'turn-end', text: 'Claude dice: listo' })
      await status.refresh()
    }
    const work = async (ms: number): Promise<void> => {
      working(a.session, at++)
      await status.refresh()
      now += ms
      await status.refresh()
    }

    // Three ends of turn in a row: «Sigue con el plan…» by itself, no card, no notice.
    for (let i = 1; i <= 3; i++) {
      await turn()
      expect(pastes()).toBe(i)
      expect(status.states()[a.id]).toBe('working')
      await work(1000)
    }
    expect(notify).not.toHaveBeenCalled()
    // The fourth stops as Manual does.
    await turn()
    expect(pastes()).toBe(3)
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => c[1])).toEqual(['done'])
    // Working for less than 30 s without a break does not restart the count.
    await work(29_999)
    await turn()
    expect(pastes()).toBe(3)
    expect(notify).toHaveBeenCalledTimes(2)
    // 30 s working: the count restarts and the next end of turn goes on by itself.
    await work(30_000)
    await turn()
    expect(pastes()).toBe(4)
    expect(status.states()[a.id]).toBe('working')

    // A turn end behind a running subagent is working (W199): nothing is sent.
    await work(1000)
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', `${a.session}.json`), JSON.stringify({ entries: [{ id: 's', type: 'explorer', startedAt: 1 }] }))
    await turn()
    expect(pastes()).toBe(4)
    expect(status.states()[a.id]).toBe('working')
    expect(sent.filter((x) => x.includes('paste-buffer')).every((x) => x.includes(a.paneId))).toBe(true)
  }, 30_000)

  it('a done agent is done, not a wait', async () => {
    const { agentState, createStatus, waitOf } = await import('./status')
    const { nextUp } = await import('./nextup')
    const ws = await open(SLEEP)
    wait(ws.session, { state: 'done', at: 3, text: 'Claude dice: listo' })
    expect(await agentState(ws)).toBe('done')
    expect(await waitOf(ws.session)).toBeNull()
    expect(nextUp([{ id: ws.id, state: 'done', at: 3 }], null, [])).toEqual([])
    // Automático sends nothing to a done agent.
    const a = await openAuto('feat/auto-done')
    const { run, sent } = await spied()
    const status = createStatus({ run, onChange: () => {}, notify: () => {} })
    wait(a.session, { state: 'done', at: 4, text: 'Claude dice: listo' })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('done')
  }, 30_000)

  it('automatic leaves a question in prose to the person', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-prose')
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()
    wait(a.session, { at: 5, kind: 'question', text: 'Te pregunta: ¿Hago push?', questions: [{ question: '¿Hago push?', header: '', options: [], multiSelect: false }] })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['ask', 'Te pregunta: ¿Hago push?']])
  }, 30_000)

  it('automatic never grants a permission by itself', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-p')
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()
    // W59's push question and any other permission: the card and the notice, as Manual.
    wait(a.session, { at: 5, kind: 'permission', text: 'Te pregunta: ¿Puede usar Bash?', permission: { tool: 'Bash', summary: 'git push origin feat/auto-p' } })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['ask', 'Te pregunta: ¿Puede usar Bash?']])
  }, 30_000)
})

describe('a merged work', () => {
  // W306/W307 mark the record; the hook's file keeps the stale needs-you an older hook left (issue #4).
  const stale = (session: string, at = 1): void => wait(session, { at, kind: 'turn-end', text: 'Claude dice: PR abierta.' })
  async function merge(id: string): Promise<WorkspaceView> {
    const { listWorkspaces, readRecords, writeRecords } = await import('./workspaces')
    await writeRecords((await readRecords()).map((r) => (r.id === id ? { ...r, merged: true as const } : r)))
    return (await listWorkspaces()).find((w) => w.id === id)!
  }
  async function openAuto(branch: string): Promise<WorkspaceView> {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['cat'], auto: true })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace
  }

  it('a merged work is done in main whatever its state file says', async () => {
    const { agentState } = await import('./status')
    const ws = await open(SLEEP)
    stale(ws.session)
    expect(await agentState(ws)).toBe('needs-you')
    const merged = await merge(ws.id)
    expect(await agentState(merged)).toBe('done')
    // The pause mark does not outrank it either.
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', ws.session), '1')
    expect(await agentState(merged)).toBe('done')
    // Nor a session that is gone.
    expect(await agentState({ ...merged, alive: false })).toBe('done')
  }, 30_000)

  it('a merged work adds no up-next chip', async () => {
    const { createStatus } = await import('./status')
    const { nextUp } = await import('./nextup')
    const [done, open_] = [await open(SLEEP, 'feat/merged'), await open(SLEEP, 'feat/open')]
    stale(done.session)
    stale(open_.session)
    await merge(done.id)
    const status = createStatus({ onChange: () => {}, notify: () => {} })
    await status.refresh()
    expect(status.states()[done.id]).toBe('done')
    expect(nextUp(status.snapshot(), null, [])).toEqual([{ kind: 'agent', id: open_.id }])
  }, 30_000)

  it('a merged work gets no reminder and no automatic answer', async () => {
    const { createStatus } = await import('./status')
    // A manual work for the reminder: Automático alone would read as working and never be reminded.
    const [a, manual] = [await openAuto('feat/merged-auto'), await open(SLEEP, 'feat/merged-manual')]
    stale(a.session)
    stale(manual.session)
    await merge(a.id)
    await merge(manual.id)
    const { run, sent } = await spied()
    const idle = vi.fn()
    let now = 0
    const status = createStatus({ run, onChange: () => {}, notify: () => {}, idle, idleMinutes: async () => 15, now: () => now })
    await status.refresh()
    now = 60 * 60_000
    await status.refresh()
    await status.refresh()
    expect(idle).not.toHaveBeenCalled()
    expect(sent).toEqual([])
  }, 30_000)

  it('a merge sends no finished notice', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    stale(ws.session)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    await merge(ws.id)
    await status.refresh()
    await status.refresh()
    expect(status.states()[ws.id]).toBe('done')
    expect(notify).not.toHaveBeenCalled()
  }, 30_000)
})

describe('a finished work from an older hook', () => {
  // W580–W582 (issue #21): a hook older than W220 wrote no `blocks`; main applies W220 itself.
  const OLD = { kind: 'turn-end', text: 'Claude dice: PR abierta, todo hecho.', blocks: undefined }
  const openBox = (path: string): void => {
    mkdirSync(join(path, '.agents', 'changes', 'x'), { recursive: true })
    writeFileSync(join(path, '.agents', 'changes', 'x', 'proposal.md'), '# x\n\n## Checklist\n\n- [x] done\n- [ ] next\n')
  }

  it('an old turn end with nothing open reads done', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, OLD)
    expect(JSON.parse(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8'))).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    expect(await agentState(ws)).toBe('done')
    expect(await waitOf(ws.session)).toBeNull()
    // The legacy text alone, before the hook wrote a kind, is a turn end too.
    wait(ws.session, { text: 'Claude ha terminado', blocks: undefined })
    expect(await agentState(ws)).toBe('done')
  }, 30_000)

  it('an old turn end with a box or a question keeps needing you', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { ...OLD, questions: [q('¿Sigo?', ['Sí'])] })
    expect(await agentState(ws)).toBe('needs-you')
    wait(ws.session, { ...OLD, text: 'Claude dice: ¿Abro la PR?' })
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
    openBox(ws.path)
    wait(ws.session, OLD)
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
    // A work whose folder is gone cannot be looked at, so it keeps asking.
    const gone = await open(SLEEP, 'feat/gone')
    wait(gone.session, OLD)
    rmSync(gone.path, { recursive: true, force: true })
    expect(await waitOf(gone.session)).toMatchObject({ kind: 'turn-end' })
    // A state file with no work behind it is never guessed finished.
    wait('atril-nobody', OLD)
    expect(await waitOf('atril-nobody')).toMatchObject({ kind: 'turn-end' })
  }, 30_000)

  it('a current hook turn end is read as written', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { ...OLD, blocks: 0 })
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
  }, 30_000)
})

describe('an agent going round', () => {
  const stuck = (n: number, o: object = {}) => ({ stuck: { key: 'abcdef0123456789', cmd: 'pnpm test', n, since: 10, at: 20 + n }, ...o })

  it('a command failing three times in a row tops the feed while working', async () => {
    const { readActivity } = await import('./activity')
    const ws = await open(SLEEP)
    const top = async () => (await readActivity(ws.session))[0]
    wait(ws.session, { state: 'working', ...stuck(2) })
    expect((await top())?.kind).not.toBe('stuck')
    wait(ws.session, { state: 'working', ...stuck(3) })
    expect(await top()).toEqual({ at: 23, kind: 'stuck', text: 'Atascado en pnpm test' })
    // Not while it waits on a shell, waits for you, or is paused; gone with the streak.
    wait(ws.session, { state: 'working', waiting: 'shell', ...stuck(3) })
    expect((await top())?.kind).toBe('agent')
    for (const state of ['needs-you', 'done']) {
      wait(ws.session, { state, text: 'Claude dice: no', ...stuck(4) })
      expect((await top())?.kind, state).not.toBe('stuck')
    }
    wait(ws.session, { state: 'working', ...stuck(3) })
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', ws.session), '')
    expect((await top())?.kind).not.toBe('stuck')
    rmSync(join(home, 'paused', ws.session))
    wait(ws.session, { state: 'working' })
    expect((await top())?.kind).not.toBe('stuck')
  }, 30_000)

  it('a pause drops the stuck line from the feed without a hook event', async () => {
    const { createActivity } = await import('./activity')
    const ws = await open(SLEEP)
    wait(ws.session, { state: 'working', ...stuck(3) })
    const seen: string[] = []
    const activity = createActivity({ emit: (_id, lines) => seen.push(lines[0]?.kind ?? '') })
    await activity.start()
    try {
      expect(seen.at(-1)).toBe('stuck')
      writeFileSync(join(home, 'paused', ws.session), '')
      expect(await until(() => seen.at(-1), (k) => k !== 'stuck', 5000)).not.toBe('stuck')
    } finally {
      activity.stop()
    }
  }, 30_000)

  it('a stuck agent is announced once per streak and never interrupted', async () => {
    const { createStatus } = await import('./status')
    const [old, ws] = [await open(SLEEP, 'feat/old'), await open(SLEEP, 'feat/s')]
    const calls: string[][] = []
    const run: Runner = async (cmd, args, opts) => {
      if (cmd === 'tmux' && args.some((a) => a === 'send-keys' || a === 'paste-buffer')) calls.push(args)
      return (await import('./run')).run(cmd, args, opts)
    }
    const stuckFn = vi.fn()
    // Already stuck when Atril starts: recorded, not announced (W15).
    wait(old.session, { state: 'working', ...stuck(3) })
    const status = createStatus({ run, onChange: () => {}, notify: () => {}, stuck: stuckFn })
    await status.refresh()
    wait(ws.session, { state: 'working', ...stuck(2) })
    await status.refresh()
    expect(stuckFn).not.toHaveBeenCalled()
    wait(ws.session, { state: 'working', ...stuck(3) })
    await status.refresh()
    wait(ws.session, { state: 'working', ...stuck(5) })
    await status.refresh()
    wait(old.session, { state: 'working', ...stuck(4) })
    await status.refresh()
    expect(stuckFn.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/s', 'Atascado en pnpm test']])
    // A needs-you file with a streak is no stuck agent.
    wait(ws.session, { state: 'needs-you', text: 'Claude dice: x', ...stuck(6, { stuck: { key: 'ffff', cmd: 'a', n: 6, since: 50, at: 60 } }) })
    await status.refresh()
    expect(stuckFn).toHaveBeenCalledTimes(1)
    // A new streak, even of the same command, is news again.
    wait(ws.session, { state: 'working', stuck: { key: 'abcdef0123456789', cmd: 'pnpm test', n: 3, since: 90, at: 95 } })
    await status.refresh()
    expect(stuckFn).toHaveBeenCalledTimes(2)
    expect(calls).toEqual([])
  }, 30_000)
})

describe('a turn before the checklist', () => {
  const change = (path: string, body: string): void => {
    mkdirSync(join(path, '.agents', 'changes', 'c'), { recursive: true })
    writeFileSync(join(path, '.agents', 'changes', 'c', 'proposal.md'), body)
  }

  it('a turn that ends before the change has a checklist needs you', async () => {
    const { agentState, createStatus, waitOf, compactAgent } = await import('./status')
    const ws = await open(SLEEP)
    const done = (o: object = {}): void => wait(ws.session, { state: 'done', at: 5, text: 'Claude dice: He leído el código.', ...o })

    // Entrada: `.agents/` with no change folder and no commit past the base.
    mkdirSync(join(ws.path, '.agents'))
    done()
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end', text: 'Claude dice: He leído el código.' })
    // A Stop with no words keeps its stored text.
    done({ text: 'Claude ha terminado' })
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end', text: 'Claude ha terminado' })
    // Spec and Plan too.
    done()
    change(ws.path, '# c\n\n## Verification criteria\n- X\n')
    expect(await agentState(ws)).toBe('needs-you')
    change(ws.path, '# c\n\n## Verification criteria\n- X\n\n## Approach\nx\n\n## Checklist\n')
    expect(await agentState(ws)).toBe('needs-you')
    // W580's reading of an old turn end in Plan is a turn end too.
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: listo.', blocks: undefined })
    expect(await agentState(ws)).toBe('needs-you')
    // At its prompt for «Compactar».
    const { run, sent } = await spied()
    done()
    expect(await compactAgent(ws.id, run)).toEqual({ ok: true })
    expect(sent.length).toBeGreaterThan(0)

    // Terminado: every box closed.
    change(ws.path, '# c\n\n## Verification criteria\n- X\n\n## Approach\nx\n\n## Checklist\n- [x] a\n')
    expect(await agentState(ws)).toBe('done')
    expect(await waitOf(ws.session)).toBeNull()
    // Aterrizado: no change folder, a commit past the base.
    rmSync(join(ws.path, '.agents', 'changes'), { recursive: true })
    writeFileSync(join(ws.path, 'b.txt'), 'y')
    git(ws.path, 'add', 'b.txt')
    git(ws.path, 'commit', '-q', '-m', 'work')
    expect(await agentState(ws)).toBe('done')
    // «sin Libretto».
    rmSync(join(ws.path, '.agents'), { recursive: true })
    expect(await agentState(ws)).toBe('done')

    // A review keeps done whatever its stage.
    const review = { ...ws, mode: 'review' as const }
    change(ws.path, '# c\n\n## Verification criteria\n- X\n')
    const { writeRecords, readRecords } = await import('./workspaces')
    await writeRecords((await readRecords()).map((r) => ({ ...r, mode: 'review' as const })))
    expect(await agentState(review)).toBe('done')
    await writeRecords((await readRecords()).map((r) => ({ ...r, mode: 'worktree' as const })))
    expect(await agentState(ws)).toBe('needs-you')

    // One notice per entry, of the kind V3 reads from the text.
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    wait(ws.session, { state: 'working', at: 6 })
    await status.refresh()
    done({ at: 7 })
    await status.refresh()
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['done', 'Claude dice: He leído el código.']])
  }, 60_000)

  it('automatic says go on to a turn before the checklist', async () => {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch: 'feat/auto-early', agent: 'claude', argv: ['cat'], auto: true })
    if (!('workspace' in r)) throw new Error(r.error)
    const a = r.workspace
    mkdirSync(join(a.path, '.agents'))
    const { createStatus } = await import('./status')
    const { run, sent } = await spied()
    const status = createStatus({ run, onChange: () => {}, notify: vi.fn() })
    await status.refresh()
    wait(a.session, { state: 'done', at: 9, text: 'Claude dice: listo' })
    await status.refresh()
    expect(sent.filter((x) => x.includes('paste-buffer'))).toHaveLength(1)
    expect(status.states()[a.id]).toBe('working')
  }, 30_000)
})

describe('an agent at its prompt', () => {
  const file = (session: string): string => join(home, 'state', `${session}.json`)

  it('an agent started with nothing to do waits at its prompt', async () => {
    const { agentState, createStatus, waitOf } = await import('./status')
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    const ws = await open(SLEEP)
    expect(JSON.parse(readFileSync(file(ws.session), 'utf8'))).toEqual({ state: 'idle', at: expect.any(Number) })
    expect(await agentState(ws)).toBe('idle')
    expect(await waitOf(ws.session)).toBeNull()
    await status.refresh()
    await status.refresh()
    expect(status.states()[ws.id]).toBe('idle')
    expect(notify).not.toHaveBeenCalled()

    // A first message: no file, working until the first hook.
    const { openWorktree, reopenWorkspace } = await import('./workspaces')
    const asked = await openWorktree({ repoId: 'demo', branch: 'feat/asked', agent: 'claude', argv: SLEEP, prompt: 'hola' })
    if (!('workspace' in asked)) throw new Error(asked.error)
    expect(existsSync(file(asked.workspace.session))).toBe(false)
    expect(await agentState(asked.workspace)).toBe('working')

    // Automático leaves it alone.
    const { run, sent } = await spied()
    const auto = await openWorktree({ repoId: 'demo', branch: 'feat/auto-idle', agent: 'claude', argv: ['cat'], auto: true })
    if (!('workspace' in auto)) throw new Error(auto.error)
    const autoStatus = createStatus({ run, onChange: () => {}, notify })
    await autoStatus.refresh()
    await autoStatus.refresh()
    expect(autoStatus.states()[auto.workspace.id]).toBe('idle')
    expect(sent).toEqual([])

    // A reopen replaces whatever the last run left, a pending question included.
    wait(ws.session, { kind: 'question', questions: [q('¿Sigo?', ['Sí'])] })
    tmuxOut(sock, 'kill-session', '-t', `=${ws.session}`)
    const spy = agentSpy((await import('./run')).run)
    const back = await reopenWorkspace(ws.id, {}, spy.run)
    if (!('workspace' in back)) throw new Error(back.error)
    expect(JSON.parse(readFileSync(file(ws.session), 'utf8'))).toMatchObject({ state: 'idle' })
    expect(await agentState(back.workspace)).toBe('idle')

    // The first hook event replaces it.
    const hooked = await open(runHooks('UserPromptSubmit'), 'feat/hooked')
    expect(await until(() => agentState(hooked), (s) => s === 'working')).toBe('working')
  }, 60_000)

  it('the idle reminder keeps an agent waiting at its prompt', async () => {
    const dir = tmp()
    writeFileSync(join(dir, 'in.json'), JSON.stringify({ notification_type: 'idle_prompt', message: 'Claude is waiting for your input' }))
    const gate = join(dir, 'go')
    const ws = await open(['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.1; done; ${hookCommand('Notification')} <'${join(dir, 'in.json')}'; touch '${join(dir, 'done')}'; sleep 300`])
    const before = readFileSync(file(ws.session), 'utf8')
    writeFileSync(gate, '')
    await until(() => existsSync(join(dir, 'done')), (d) => d, 10_000)
    expect(existsSync(join(dir, 'done'))).toBe(true)
    expect(readFileSync(file(ws.session), 'utf8')).toBe(before)
    expect(existsSync(join(home, 'activity', `${ws.session}.jsonl`))).toBe(false)
  }, 30_000)
})
