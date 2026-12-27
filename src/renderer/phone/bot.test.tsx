// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BotTurn, BotWait } from '../../preload/api'
import type { PhoneBot, PhoneTalk } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const T0 = new Date('2026-12-27T10:00:00').getTime()

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
/** What moved is drawn first, and then it is still for long enough. */
const settled = async (): Promise<void> => {
  await later(0)
  await later(500)
}
const press = async (name: string | RegExp, inside: HTMLElement = document.body): Promise<void> => {
  fireEvent.click(within(inside).getByRole('button', { name }))
  await settled()
}
const title = (): string => screen.getByRole('heading', { level: 1 }).textContent!
const alerts = (): (string | null)[] => screen.queryAllByRole('alert').map((a) => a.textContent).filter(Boolean)
const leave: BotWait = { id: 'r1', kind: 'allow', what: 'command', command: 'ls' }
const turn = (id: string, over: Partial<BotTurn> = {}): BotTurn => ({ id, text: `Ask ${id}`, by: 'me', at: 1, state: 'completed', answer: `**Answer** ${id}`, ...over }) as BotTurn
const talk = (turns: BotTurn[], waits: BotWait[] = []): { ok: PhoneTalk } => ({ ok: { id: 'a', name: 'Ada', waits, turns } })
async function boot(waits: BotWait[] = []): Promise<void> {
  const bots: PhoneBot[] = [{ id: 'a', name: 'Ada', waits }]
  mac = { now: { ok: { works: [], bots, lang: 'es' } }, ...mac }
  render(<Phone />)
  await settled()
  if (waits.length === 0) await press(/Ada/, screen.getByRole('group', { name: 'Tus bots' }))
  await press('Ada', document.querySelector<HTMLElement>('.ph-balloon')!)
}
const box = (): HTMLTextAreaElement => screen.getByRole('textbox')
const said = (): (string | null)[] => [...screen.getByRole('main').children].map((c) => c.textContent)

it('a bot is talked to', async () => {
  let answer: (s: Said<unknown>) => void = () => undefined
  mac = { bot: () => new Promise((done) => (answer = done)), 'bot-say': { ok: { ok: true } } }
  await boot()
  expect([calls('bot'), said()]).toEqual([[['a']], ['Leyendo…']])
  expect(screen.queryByRole('textbox')).toBeNull()
  await act(async () => answer(talk([])))
  expect([title(), said()]).toEqual(['Ada', ['Aún no se le ha pedido nada desde Atril.']])
  expect(document.querySelector('.ph-top .bot-face')).toBeTruthy()
  // Written while it is being read: it is read again after, not with what was asked for before.
  await later(3000)
  fireEvent.change(box(), { target: { value: 'Look at the CI' } })
  expect(box().getAttribute('aria-label')).toBe('Escribe a Ada')
  const asked = calls('bot').length
  await press('Enviar')
  expect([calls('bot-say'), box().value, calls('bot').length]).toEqual([[['a', 'Look at the CI']], '', asked])
  const main = screen.getByRole('main')
  Object.defineProperty(main, 'scrollHeight', { configurable: true, value: 900 })
  await act(async () => answer(talk([])))
  expect(calls('bot')).toHaveLength(asked + 1)
  await act(async () => answer(talk([turn('1'), turn('2', { state: 'running', answer: undefined })], [leave])))
  expect(main.scrollTop).toBe(900)
  expect(said().slice(0, 4)).toEqual(['Ask 1', 'Answer 1', 'Ask 2', 'Trabajando en OpenBot…'])
  expect(within(main).getAllByRole('article', { name: 'Tú' })).toHaveLength(2)
  await settled()
  mac['bot-allow'] = { ok: { ok: true } }
  await press('Permitir')
  expect(calls('bot-allow')).toEqual([[true, 'a', 'r1']])
  await press('Volver')
  expect(title()).toBe('Todo al día')
  const left = calls('bot').length
  await later(6000)
  expect(calls('bot')).toHaveLength(left)
})

it('what a bot does not get stays in the box', async () => {
  mac = { bot: talk([turn('1')], [leave]), 'bot-say': { ok: { error: 'OpenBot is busy.' } } }
  await boot([leave])
  expect(title()).toBe('Ada')
  fireEvent.change(box(), { target: { value: 'Hello' } })
  await press('Enviar')
  expect([alerts(), box().value]).toEqual([['OpenBot is busy.'], 'Hello'])
  mac['bot-say'] = { silent: true }
  await press('Enviar')
  expect([alerts(), box().value]).toEqual([['Tu Mac no ha respondido: no sé si ha llegado.'], 'Hello'])
  // OpenBot closes: what there was stays, and it says so.
  mac['bot'] = { ok: { error: 'OpenBot is closed.' } }
  await later(3000)
  expect(alerts()).toContain('OpenBot is closed.')
  expect(screen.getByText('Ask 1')).toBeTruthy()
  mac['bot'] = { ok: { gone: true } }
  await later(3000)
  expect(alerts()).toContain('Ese bot ya no deja entrar a Atril.')
  mac['bot'] = talk([turn('1')])
  await later(3000)
  expect(alerts()).toEqual(['Tu Mac no ha respondido: no sé si ha llegado.'])
  mac['bot-say'] = { ok: { ok: true } }
  await press('Enviar')
  expect([alerts(), box().value]).toEqual([[], ''])
})

it('why a bot did not get it is there for who left meanwhile, and what is new is in sight', async () => {
  let land: (s: Said<unknown>) => void = () => undefined
  const all = Array.from({ length: 30 }, (_, n) => turn(`${n}`))
  mac = { bot: talk(all, [leave]), 'bot-say': () => new Promise((done) => (land = done)) }
  await boot([leave])
  fireEvent.change(box(), { target: { value: 'Hello' } })
  await press('Enviar')
  await press('Volver')
  await act(async () => land({ silent: true }))
  await press('Ada', document.querySelector<HTMLElement>('.ph-balloon')!)
  expect([alerts(), box().value]).toEqual([['Tu Mac no ha respondido: no sé si ha llegado.'], 'Hello'])
  // As many as there were, but another at the end.
  const main = screen.getByRole('main')
  Object.defineProperty(main, 'scrollHeight', { configurable: true, value: 700 })
  mac['bot'] = talk([...all.slice(0, 2), ...all.slice(3), turn('new')], [leave])
  await later(3000)
  expect(main.scrollTop).toBe(700)
})
