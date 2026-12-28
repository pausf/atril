import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WorkspaceView } from '../preload/api'
import type { Runner } from './run'
import { makeRegisteredRepo, tmp, tmuxOut } from './test-helpers'
import { FAST, home, hookCommand, NO_OPTION, NOT_WAITING, open, q, SLEEP, sock, spied, until, useStatus, wait } from '../../test/status-harness'

useStatus()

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
    const deaf = await open(['sh', '-c', 'stty -echo; exec sleep 300'], 'feat/deaf')
    await until(() => tmuxOut(sock, 'display', '-p', '-t', deaf.paneId, '#{pane_current_command}'), (c) => c.trim() === 'sleep')
    wait(deaf.session, perm)
    expect(await answerLanded(deaf.id, { allow: true }, run, fast)).toEqual({ error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' })
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter'])

    // The hook moved on: the agent left the prompt, whatever the pane shows.
    // The move is written once the Enter went out, not on a clock: a slow tmux used to let the timer win.
    for (const after of [{ state: 'working', at: 2 }, { state: 'needs-you', at: 3, kind: 'turn-end' }]) {
      wait(deaf.session, perm)
      const moves: Runner = async (cmd, args, opts) => {
        const r = await run(cmd, args, opts)
        if (args.includes('send-keys') && args.at(-1) === 'Enter') wait(deaf.session, after)
        return r
      }
      expect(await answerLanded(deaf.id, { allow: true }, moves, fast)).toEqual({ ok: true })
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
  }, 120_000)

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
    const deaf = await open(['sh', '-c', 'stty -echo; exec sleep 300'], 'feat/ans-deaf')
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

  it('always is kept for this work, and only for what looks safe', async () => {
    const { answerAgent, answerLanded, waitOf } = await import('./status')
    const { allowed, askAgain } = await import('./allowed')
    const a = await open(['cat'], 'feat/al')
    const { run, sent } = await spied()
    const kept = join(home, 'allowed', a.session)
    const ask = (summary: string | undefined, tool = 'Bash', more: object = {}) => wait(a.session, { kind: 'permission', permission: { tool, ...(summary && { summary }) }, ...more })
    const ASKED = { error: 'Este se pregunta siempre: puedes permitirlo solo esta vez.' }

    // Nothing kept yet: there is nothing to take back, and nothing is written.
    expect(await askAgain(a.id, 'pnpm test')).toEqual({ ok: true })
    expect(existsSync(kept)).toBe(false)
    // A permission with no tool says nothing of it, and one left from before is not a question's.
    wait(a.session, { kind: 'permission', permission: { summary: 'ls' } })
    expect(await waitOf(a.session)).not.toHaveProperty('permission')
    wait(a.session, { kind: 'question', questions: [q('¿?', ['A'])], permission: { tool: 'Bash', summary: 'ls' } })
    expect(await waitOf(a.session)).not.toHaveProperty('permission')
    // The card gets what it does, judged here.
    ask('pnpm run test --run')
    expect(await waitOf(a.session)).toMatchObject({ permission: { tool: 'Bash', summary: 'pnpm run test --run' }, judged: { verdict: 'safe', kind: 'pnpm test' } })
    expect(await allowed(a.id)).toEqual([])
    expect(await answerAgent(a.id, { always: 'pnpm run test --run' }, run)).toEqual({ ok: true })
    expect(sent.map((x) => x.at(-1))).toEqual(['1', 'Enter'])
    expect(readFileSync(kept, 'utf8')).toBe('pnpm test\n')
    // Once each, in their order.
    for (const command of ['git diff --stat', 'pnpm test']) {
      ask(command)
      expect(await answerAgent(a.id, { always: command }, run)).toEqual({ ok: true })
    }
    expect(await allowed(a.id)).toEqual(['pnpm test', 'git diff'])

    // Anything else is neither kept nor allowed.
    sent.length = 0
    for (const [summary, tool, more] of [['git push'], ['pnpm lint; ls'], ['ls'], ['/x/pnpm lint', 'Edit'], ['pnpm lint', 'WebFetch'], [undefined], ['pnpm lint', 'Bash', { several: true }]] as [string | undefined, string?, object?][]) {
      ask(summary, tool, more)
      expect(await answerAgent(a.id, { always: summary ?? 'pnpm lint' }, run), String(summary)).toEqual(ASKED)
    }
    // Another command than the one it waits for, or no permission at all.
    ask('pnpm lint')
    expect(await answerAgent(a.id, { always: 'pnpm typecheck' }, run)).toEqual(NOT_WAITING)
    wait(a.session, { kind: 'question', questions: [q('¿?', ['A'])] })
    expect(await answerAgent(a.id, { always: 'pnpm lint' }, run)).toEqual(NOT_WAITING)
    for (const choice of [{ always: true }, { always: 1 }, { always: 'pnpm lint', allow: true }, { always: undefined }]) expect(await answerAgent(a.id, choice as never, run)).toEqual(NO_OPTION)
    expect(await answerAgent('nobody', { always: 'pnpm lint' }, run)).toHaveProperty('error')
    // It cannot be kept: it says so and allows nothing.
    ask('pnpm lint')
    chmodSync(kept, 0o400)
    expect(await answerAgent(a.id, { always: 'pnpm lint' }, run)).toEqual({ error: 'No he podido guardarlo en la carpeta de Atril, así que no he permitido nada. Puedes permitirlo solo esta vez.' })
    expect(await askAgain(a.id, 'git diff')).toEqual({ error: 'No he podido quitarlo de la carpeta de Atril: se sigue permitiendo solo.' })
    chmodSync(kept, 0o600)
    expect(sent).toEqual([])
    expect(await allowed(a.id)).toEqual(['pnpm test', 'git diff'])

    // Landed, it reads as working at once, like «Allow».
    ask('pnpm lint', 'Bash', { at: 9 })
    expect(await answerLanded(a.id, { always: 'pnpm lint' }, run, FAST)).toEqual({ ok: true })
    expect(await waitOf(a.session)).toBeNull()

    // Taken back, one at a time; what is not there is not asked for anyway.
    for (const kind of ['pnpm test', 'pnpm test', 'pnpm']) expect(await askAgain(a.id, kind)).toEqual({ ok: true })
    expect(await allowed(a.id)).toEqual(['git diff', 'pnpm lint'])
    expect(await allowed('nobody')).toEqual([])
    expect(await askAgain('nobody', 'git diff')).toEqual({ ok: true })

    // What the card says of the others.
    ask('git push')
    expect((await waitOf(a.session))?.judged?.verdict).toBe('careful')
    ask('/x/cart.ts', 'Edit')
    expect((await waitOf(a.session))?.judged?.facts[0]?.with).toEqual({ file: 'cart.ts' })
    ask(undefined, 'WebFetch')
    expect(await waitOf(a.session)).not.toHaveProperty('judged')
    ask('git push', 'Bash', { several: true })
    const several = await waitOf(a.session)
    expect(several).toMatchObject({ kind: 'permission', several: true })
    expect(several).not.toHaveProperty('permission')
    expect(several).not.toHaveProperty('judged')
    // Allowed for the one on screen, as ever.
    expect(await answerAgent(a.id, { allow: true }, run)).toEqual({ ok: true })
  }, 60_000)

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

  it('a wait says since when', async () => {
    const { waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', at: 1234, idle: true })
    expect(await waitOf(ws.session)).toMatchObject({ since: 1234 })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', at: 'soon' })
    expect(await waitOf(ws.session)).not.toHaveProperty('since')
  }, 30_000)

  it('the wait carries why the agent stopped', async () => {
    const { waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Espero la suite.', repeat: 1, why: 'cap', box: 'B' })
    expect(await waitOf(ws.session)).toMatchObject({ why: 'loop', said: 'Espero la suite.' })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Sigo.', repeat: 0, why: 'cap', box: 'Apply the coupon' })
    expect(await waitOf(ws.session)).toMatchObject({ why: 'cap', box: 'Apply the coupon', said: 'Sigo.' })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Sigo.', repeat: 2, why: 'stuck', box: 'Apply the coupon' })
    expect(await waitOf(ws.session)).toMatchObject({ why: 'stuck', box: 'Apply the coupon', said: 'Sigo.' })
    wait(ws.session, { kind: 'turn-end', text: 'Claude dice: x', said: 'Sigo.' })
    const plain = await waitOf(ws.session)
    expect(plain).toMatchObject({ said: 'Sigo.' })
    expect(plain).not.toHaveProperty('why')
    // Only a turn end carries a reason.
    wait(ws.session, { kind: 'question', text: 'Te pregunta: ¿?', questions: [q('¿?', ['A'])], said: 'x', repeat: 3 })
    expect(await waitOf(ws.session)).not.toHaveProperty('why')
  }, 30_000)

  it('a turn that Claude failed is a wait, its subagents or not', async () => {
    const { waitOf, createStatus } = await import('./status')
    const ws = await open(SLEEP)
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', `${ws.session}.json`), JSON.stringify({ entries: [{ id: 'a1', type: 'explorer', startedAt: 1 }] }))
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    for (const [i, why] of ['limit', 'login', 'failed'].entries()) {
      wait(ws.session, { at: 5 + i, kind: 'turn-end', text: 'Se ha parado por un error', why, repeat: 2, said: 'x' })
      const got = await waitOf(ws.session)
      expect(got).toMatchObject({ kind: 'turn-end', why, text: 'Se ha parado por un error' })
      expect(got).not.toHaveProperty('said')
    }
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => c.slice(1))).toEqual([['ask', 'Se ha parado por un error']])
    // It fails again, for another reason, before anybody saw it work: news. The same words are not.
    for (const at of [20, 21]) {
      wait(ws.session, { at, kind: 'turn-end', text: 'Se ha parado: has llegado al límite de Claude', why: 'limit' })
      await status.refresh()
      expect(notify.mock.calls.map((c) => c.slice(1))).toEqual([['ask', 'Se ha parado por un error'], ['ask', 'Se ha parado: has llegado al límite de Claude']])
    }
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
      const written = await until(async () => existsSync(join(home, 'state', `${ws.session}.json`)), (w) => w)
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
