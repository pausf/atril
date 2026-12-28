// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, ChatEvent, ChatMessage } from '../../preload/api'
import { App } from '../App'
import { setDraft } from '../given'
import { refills } from './Happened'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
const NOW = new Date(2026, 11, 27, 12, 0)
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

let n = 0
const at = (m = 0): string => new Date(2026, 11, 27, 10, m).toISOString()
const says = (text: string, m = 0): ChatMessage => ({ id: `e${++n}`, at: at(m), kind: 'agent', text })
const me = (text: string, m = 0): ChatMessage => ({ id: `e${++n}`, at: at(m), kind: 'person', text })
const event = (what: ChatEvent['what'], text = '', more: Partial<ChatEvent> = {}, m = 0): ChatMessage => ({ id: `e${++n}`, at: at(m), kind: 'event', what, text, ...more })
async function boot(messages: ChatMessage[], state: AgentState = 'done') {
  const id = `v${++n}`
  const api = mockApi({ workspaces: [workspace(id, 'PF-1')], states: { [id]: state }, chat: { [id]: { messages, more: false, cursor: '' } } })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByRole('region', { name: 'Conversación' })
  await act(async () => undefined)
  return { api, user, id }
}
const all = (sel: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`.chat ${sel}`)]
const problem = (): HTMLElement | undefined => all('.problem')[0]
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const GO = 'Dile que siga', WORDS = 'Sigue por donde lo dejaste'

it('each thing that happens is said in its words', async () => {
  const long = 'x'.repeat(81), fits = 'y'.repeat(80), eight = Array.from({ length: 8 }, (_, i) => i).join('\n')
  await boot([
    says('uno'),
    event('background', 'Background command "Pasa las pruebas" completed (exit code 0)'),
    event('background', 'Build ended', { bad: true }),
    event('ran', 'clean', { command: 'git status' }),
    event('ran', Array.from({ length: 9 }, (_, i) => i).join('\n'), { command: 'ls' }),
    event('ran', eight),
    event('ran', '', { command: 'true' }),
    event('recap', 'Ibas a pasar las pruebas.\n\n(disable recaps in /config)'),
    event('recap', 'Mira esto (abre /config) y sigue'),
    event('scheduled', 'Running scheduled task'),
    event('killed'),
    event('note', 'Corta'),
    event('note', fits),
    event('note', long),
    event('hook', 'Quedan casillas', { bad: true }),
    event('hook', 'Aviso'),
    event('limit', 'You hit your limit', { until: at(30) }),
    event('login', 'Login expired'),
    event('slept', 'slept'),
    event('failed'),
    event('stopped'),
    { id: 'c1', at: at(), kind: 'cut', tokens: [255119, 44646] },
    { id: 'c2', at: at(), kind: 'cut' },
    says('dos')
  ])
  // Its words, and what is behind them; nothing behind when they say it all.
  const row = (e: HTMLElement): unknown[] => {
    const inside = e.querySelector('summary')
    return inside ? [inside.textContent, e.lastElementChild!.textContent, ...((e as HTMLDetailsElement).open ? ['open'] : [])] : [e.textContent]
  }
  expect(all('.ch-ev').map(row)).toEqual([
    ['Ha terminado en segundo plano: Pasa las pruebas', 'Background command "Pasa las pruebas" completed (exit code 0)'],
    ['Ha fallado en segundo plano: Build ended', 'Build ended'],
    ['git status', 'clean', 'open'],
    ['ls', '0\n1\n2\n3\n4\n5\n6\n7\n8'],
    ['Lo que ha mostrado el comando', eight, 'open'],
    ['true'],
    ['Lo ha despertado una tarea programada', 'Running scheduled task'],
    ['Se pararon los subagentes que tenía en marcha'],
    ['Corta'],
    [fits],
    [long, long],
    ['Una comprobación automática le ha hecho seguir', 'Quedan casillas'],
    ['Una comprobación automática avisa de algo', 'Aviso'],
    ['Has llegado al límite de tu plan', 'You hit your limit'],
    ['Claude necesita que vuelvas a iniciar sesión', 'Login expired'],
    ['El Mac se durmió a mitad de la respuesta', 'slept'],
    ['Claude no ha podido responder'],
    ['Lo paraste aquí']
  ])
  expect(all('.ch-ev.bad').map((e) => e.textContent)).toEqual(['Ha fallado en segundo plano: Build endedBuild ended'])
  expect(all('.ch-ev code').map((c) => c.textContent)).toEqual(['git status', 'ls', 'true'])
  // What a command printed keeps its lines.
  expect(all('details.ch-ev').map((e) => [e.className, e.lastElementChild!.tagName]).filter(([, tag]) => tag !== 'P').map(([c]) => c)).toEqual(['ch-ev ev-ran', 'ch-ev ev-ran', 'ch-ev ev-ran'])
  // What went wrong has the sign of it.
  const sign = (e: HTMLElement): string => e.querySelector('svg')!.innerHTML
  expect([sign(all('.ch-ev.bad')[0]!) === sign(all('.ev-failed')[0]!), sign(all('.ev-background')[0]!) === sign(all('.ev-failed')[0]!)]).toEqual([true, false])
  expect(screen.getAllByRole('note', { name: 'Mientras no estabas' }).map((r) => r.querySelector('p')!.textContent)).toEqual(['Ibas a pasar las pruebas.', 'Mira esto (abre /config) y sigue'])
  expect(all('.ch-cut').map((c) => c.textContent!.replaceAll('\u00a0', ' '))).toEqual(['Aquí se resumió la conversación · de 255 mil a 45 mil tokens', 'Aquí se resumió la conversación'])
  // What is over is no problem any more, and an event has no buttons: the two messages have theirs.
  expect(problem()).toBeUndefined()
  expect(all('.ch-ev button, .ch-recap button')).toEqual([])
  // The agent is named once: what happens in between is not somebody else speaking.
  expect(all('.ch-who').length).toBe(2)
})

it('what stops the agent says why and how to go on', async () => {
  // Signed out: the Terminal, with the sign-in.
  const { user } = await boot([says('voy'), event('login', 'Login expired · run /login'), event('note', 'Algo más')], 'working')
  const install = vi.spyOn(window.atril, 'installTool').mockResolvedValueOnce({ error: 'No se abre' })
  expect([problem()!.querySelector('b')!.textContent, problem()!.querySelector('p')!.textContent, problem()!.querySelector('details code')!.textContent, problem()!.getAttribute('role')]).toEqual(['Claude necesita que vuelvas a iniciar sesión', 'Hasta entonces no puede seguir.', 'Login expired · run /login', 'note'])
  await user.click(within(problem()!).getByRole('button', { name: 'Iniciar sesión' }))
  expect(await within(problem()!).findByText('No se abre')).toBeTruthy()
  await user.click(within(problem()!).getByRole('button', { name: 'Iniciar sesión' }))
  expect(await within(problem()!).findByText('Hasta entonces no puede seguir.')).toBeTruthy()
  expect(install.mock.calls).toEqual([['claude-login'], ['claude-login']])
  cleanup()

  // The server or the Mac: its words go to the box, and nothing is sent.
  for (const [what, why, cant] of [['slept', 'El Mac se durmió a mitad de la respuesta', 'Lo que llevaba hecho está guardado.'], ['failed', 'Claude no ha podido responder', 'Lo que llevaba hecho está guardado. En el detalle está lo que dijo Claude Code.']] as const) {
    const { user, id } = await boot([me('haz'), event(what, 'API Error')], 'working')
    const send = vi.spyOn(window.atril.status, 'compose')
    expect(problem()!.textContent).toContain(why)
    expect(problem()!.textContent).toContain(cant)
    await user.click(within(problem()!).getByRole('button', { name: GO }))
    expect([box().value, document.activeElement === box(), send.mock.calls.length]).toEqual([WORDS, true, 0])
    // Never over what the person is writing.
    expect(within(problem()!).queryByRole('button', { name: GO })).toBeNull()
    await user.clear(box())
    await user.type(box(), ' ')
    expect(within(problem()!).getByRole('button', { name: GO })).toBeTruthy()
    act(() => setDraft(id, { files: [{ id: 1, name: 'a.ts', path: '/a.ts' }] }))
    expect(within(problem()!).queryByRole('button', { name: GO })).toBeNull()
    cleanup()
  }

  // The plan: until when, and that it can go on once the time passes.
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setTimeout', 'clearTimeout'], shouldAdvanceTime: true })
  await boot([me('haz'), event('limit', 'You hit your limit', { until: new Date(NOW.getTime() + 3_600_000).toISOString() })], 'working')
  expect(problem()!.textContent).toContain('No puede seguir hasta que se recargue el plan: hoy 13:00.')
  expect(within(problem()!).queryByRole('button', { name: GO })).toBeNull()
  await act(async () => void (await vi.advanceTimersByTimeAsync(3_600_000)))
  expect(problem()!.textContent).toContain('El plan ya se ha recargado: puede seguir.')
  expect(within(problem()!).getByRole('button', { name: GO })).toBeTruthy()
  cleanup()
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })

  // What was sent takes it away before its line is here; a compaction does not.
  const sentTo = await boot([me('haz'), event('failed', 'API Error'), { id: 'c3', at: at(), kind: 'cut' }], 'working')
  await sentTo.user.click(within(problem()!).getByRole('button', { name: GO }))
  await sentTo.user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(await screen.findByText('Enviando…')).toBeTruthy()
  expect([problem(), all('.ch-doing').length, box().value]).toEqual([undefined, 1, ''])
  cleanup()

  // Anything said or done after it, and it is one line.
  for (const next of [says('ya'), me('sigue'), { id: 'd1', at: at(), kind: 'did', steps: [{ name: 'Read', arg: 'a', failed: false }] } satisfies ChatMessage]) {
    await boot([event('failed', 'API Error'), next])
    expect([problem(), all('.ch-ev').length]).toEqual([undefined, 1])
    cleanup()
  }
})

it('the chat alone says that Claude failed', async () => {
  const { api, user, id } = await boot([says('voy'), event('failed', 'API Error')], 'needs-you')
  const card = (): Element | null => document.querySelector('.term-ask .ask')
  vi.spyOn(window.atril.status, 'wait').mockResolvedValue({ kind: 'turn-end', why: 'failed', text: 'Se ha parado por un error', questions: [], next: 0, idle: false })
  act(() => api.pushState(id, 'working'))
  act(() => api.pushState(id, 'needs-you'))
  await act(async () => undefined)
  expect([problem() !== undefined, card()]).toEqual([true, null])
  await user.click(screen.getByRole('tab', { name: 'Terminal' }))
  await vi.waitFor(() => expect(card()!.textContent).toContain('Se ha parado por un error'))
})

it('the agent is named again when it speaks after the person', async () => {
  await boot([me('haz'), event('note', 'Algo'), says('voy')])
  expect(all('.ch-who').length).toBe(1)
  // The plan is full again at its very time.
  const until = NOW.toISOString()
  expect([refills({ what: 'limit', text: '', until }), refills({ what: 'limit', text: '', until: new Date(NOW.getTime() + 1).toISOString() }), refills({ what: 'failed', text: '' })]).toEqual([false, true, false])
})

it('what stops the agent is heard once', async () => {
  const { api, id } = await boot([says('voy'), event('failed', 'API Error')], 'working')
  const heard = (): string => all('[aria-live]')[0]!.textContent!
  // A page says nothing, and nobody is working.
  expect([heard(), all('.ch-doing').length]).toEqual(['', 0])
  const again = says('sigo')
  act(() => api.pushChat(id, { messages: [again] }))
  expect(all('.ch-doing').length).toBe(1)
  const stop = event('stopped')
  act(() => api.pushChat(id, { messages: [event('note', 'Algo'), stop, event('background', 'x')] }))
  expect(heard()).toBe('Lo paraste aquí')
  act(() => api.pushChat(id, { messages: [says('fin'), stop] }))
  expect(heard()).toBe('fin')
})

it('what is usually answered looks past what happened', async () => {
  const offered = (): string[] => all('.ch-next button').map((b) => b.textContent!)
  const { user } = await boot([says('¿Sigo?'), event('recap', 'Ibas a seguir'), event('background', 'x')])
  expect(offered()).toEqual(['Sí, adelante'])
  cleanup()
  // Stopped by the person, Claude Code tells nobody: the state still says that it works.
  const { id } = await boot([says('¿Sigo?'), event('stopped'), event('note', 'x')], 'working')
  expect([offered(), problem()]).toEqual([[WORDS], undefined])
  act(() => setDraft(id, { text: 'hola' }))
  expect(offered()).toEqual([])
  cleanup()
  await boot([says('¿Sigo?'), event('failed')])
  expect(offered()).toEqual([])
  cleanup()
  void user

  // How long it took ends with the last thing said or done.
  const it = await boot([me('haz', 0), says('hecho', 4), event('recap', 'x', {}, 59)], 'working')
  act(() => it.api.pushState(it.id, 'done'))
  expect((await screen.findByText('Ha terminado')).parentElement!.textContent).toContain('4 min')
})

it('a plan that refills later than a timer can wait does not go off at once', async () => {
  const [wait, stop] = [vi.spyOn(globalThis, 'setTimeout'), vi.spyOn(globalThis, 'clearTimeout')]
  await boot([me('haz'), event('limit', 'You hit your limit', { until: new Date(NOW.getTime() + 30 * 86_400_000).toISOString() })], 'working')
  const timers = wait.mock.calls.flatMap(([, ms], i) => (ms === 2 ** 31 - 1 ? [wait.mock.results[i]!.value as unknown] : []))
  expect(timers).toHaveLength(1)
  cleanup()
  expect(stop.mock.calls.map(([t]) => t as unknown)).toContain(timers[0])
})
