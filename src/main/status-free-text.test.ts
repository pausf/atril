import { describe, expect, it } from 'vitest'
import type { WorkspaceView } from '../preload/api'
import type { Runner } from './run'
import { tmuxOut } from './test-helpers'
import { FAST, NO_OPTION, NOT_WAITING, open, q, sock, until, useStatus, wait } from '../../test/status-harness'

useStatus()

describe('free-text answers', () => {
  const ASK = [q('¿Cómo?', ['Corto', 'Largo']), q('¿Pruebas?', ['Sí', 'No', 'Quizá'])]
  const ONE = [q('¿Cuál?', ['A', 'B'])]
  const DID_NOT_ARRIVE = { error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' }
  const key = (pane: string, k: string): string[] => ['send-keys', '-t', pane, k]
  const typed = (pane: string, text: string): string[] => ['send-keys', '-t', pane, '-l', '--', text]
  const deafPane = async (branch: string): Promise<WorkspaceView> => {
    const deaf = await open(['sh', '-c', 'stty -echo; exec sleep 300'], branch)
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

  it("a message never lands on a question's options", async () => {
    const { answerAgent, composeAgent, waitOf } = await import('./status')
    const a = await open(['cat'], 'feat/free-compose')
    const { run, sent } = await probe()
    const FIRST = { error: 'Contesta antes a su pregunta.' }
    // W1572: pasted over the selector, its Enter would choose an option.
    wait(a.session, { at: 10, kind: 'question', questions: ASK })
    expect(await composeAgent(a.id, 'hola', run)).toEqual(FIRST)
    expect(await answerAgent(a.id, { option: 0, question: 0 }, run)).toEqual({ ok: true })
    expect(await composeAgent(a.id, 'hola', run)).toEqual(FIRST)
    // W642: a prompt with previews takes only its options, on the screen and here.
    const shown = [{ ...ONE[0]!, options: [{ label: 'A', description: '', preview: 'a\n b' }, { label: 'B', description: '' }] }]
    wait(a.session, { at: 11, kind: 'question', questions: shown })
    expect((await waitOf(a.session))?.questions).toEqual(shown)
    wait(a.session, { at: 11, kind: 'question', questions: [{ question: '¿Qué?', header: '', multiSelect: false }, { ...ONE[0]!, options: [{ label: 'A', description: 'el corto' }] }, null] })
    expect((await waitOf(a.session))?.questions.map((x) => x.options)).toEqual([[], [{ label: 'A', description: 'el corto' }], []])
    wait(a.session, { at: 11, kind: 'question', questions: shown })
    sent.length = 0
    expect(await composeAgent(a.id, 'hola', run)).toEqual(FIRST)
    expect(await answerAgent(a.id, { question: 0, other: '1 de cada' }, run)).toEqual({ error: 'Esa pregunta solo se contesta con una de sus opciones.' })
    expect(sent).toEqual([])
    // Every question answered, nothing to press, another kind of wait, or none: written as always.
    for (const file of [
      { at: 13, kind: 'question', questions: [q('¿Hago push?', [])] },
      { at: 14, kind: 'turn-end', questions: ONE },
      { at: 15, state: 'working', questions: ONE }
    ]) {
      wait(a.session, file)
      expect(await composeAgent(a.id, 'hola', run)).toEqual({ ok: true })
    }
    wait(a.session, { at: 16, kind: 'question', questions: ONE })
    expect(await answerAgent(a.id, { option: 1, question: 0 }, run)).toEqual({ ok: true })
    expect(await composeAgent(a.id, 'hola', run)).toEqual({ ok: true })
  }, 30_000)

  it('a message takes the place of a permission and of a question of several answers', async () => {
    const { composeAgent, replyFromNotice } = await import('./status')
    const a = await open(['cat'], 'feat/free-instead')
    const { run, sent } = await probe()
    // W1572: the prompt goes first, or the message's Enter would say yes.
    for (const file of [
      { at: 10, kind: 'permission', permission: { tool: 'Bash', summary: 'ls' } },
      { at: 11, kind: 'question', questions: [q('¿Cuáles?', ['A', 'B'], true)] }
    ]) {
      wait(a.session, file)
      sent.length = 0
      expect(await composeAgent(a.id, 'mejor de otra forma', run)).toEqual({ ok: true })
      expect(sent[0]).toEqual(key(a.paneId, 'Escape'))
      expect(sent.slice(1).flat()).toContain('Enter')
    }
    // N3: from the Mac's notice, the same; and words for a question are its answer, or are refused.
    wait(a.session, { at: 12, kind: 'permission', permission: { tool: 'Bash', summary: 'ls' } })
    sent.length = 0
    expect(await replyFromNotice(a.id, 'no', run)).toBe('sent')
    expect(sent[0]).toEqual(key(a.paneId, 'Escape'))
    wait(a.session, { at: 13, kind: 'question', questions: ONE })
    sent.length = 0
    expect(await replyFromNotice(a.id, 'ni una', run)).toBe('sent')
    expect(sent.slice(0, 2)).toEqual([key(a.paneId, '3'), typed(a.paneId, 'ni una')])
    wait(a.session, { at: 14, kind: 'question', questions: [{ ...ONE[0]!, options: [{ label: 'A', description: '', preview: 'a' }] }] })
    sent.length = 0
    expect(await replyFromNotice(a.id, '2 de tres', run)).toEqual({ error: 'Esa pregunta solo se contesta con una de sus opciones.' })
    expect(sent).toEqual([])
    // One that does not close: nothing is written over it.
    const deaf = await deafPane('feat/free-deaf')
    wait(deaf.session, { at: 15, kind: 'permission', permission: { tool: 'Bash', summary: 'ls' } })
    expect(await composeAgent(deaf.id, 'hola', run)).toEqual(DID_NOT_ARRIVE)
    expect(sent).toEqual([key(deaf.paneId, 'Escape')])
  }, 30_000)

  it('nothing Atril types chooses for the person', async () => {
    const { answerAgent, replyToAgent } = await import('./status')
    const a = await open(['cat'], 'feat/free-none')
    const { run, sent } = await probe()
    // To go on is no answer to a permission nor to a question: nothing is pressed.
    for (const file of [
      { at: 20, kind: 'permission', permission: { tool: 'Bash', summary: 'rm x' } },
      { at: 21, kind: 'question', questions: ONE }
    ]) {
      wait(a.session, file)
      expect(await answerAgent(a.id, { continue: true }, run)).toEqual({ error: 'Esa opción ya no existe.' })
      expect(sent).toEqual([])
    }
    // Other words of Atril's: never over the options, and in the place of a permission.
    expect(await replyToAgent(a.id, 'arregla los checks', run)).toBe('ignored')
    expect(sent).toEqual([])
    wait(a.session, { at: 22, kind: 'permission', permission: { tool: 'Bash', summary: 'rm x' } })
    expect(await replyToAgent(a.id, 'arregla los checks', run)).toBe('sent')
    expect(sent[0]).toEqual(key(a.paneId, 'Escape'))
    const deaf = await deafPane('feat/free-none-deaf')
    wait(deaf.session, { at: 23, kind: 'permission', permission: { tool: 'Bash', summary: 'rm x' } })
    sent.length = 0
    expect(await replyToAgent(deaf.id, 'arregla los checks', run)).toBe('ignored')
    expect(sent).toEqual([key(deaf.paneId, 'Escape')])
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
