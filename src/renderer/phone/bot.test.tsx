// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BotTurn, BotWait, NextBot } from '../../preload/api'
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

const LYNX: NextBot = { name: 'Lince', text: 'Avísame si falla un pago', face: { character: 'ghost', colour: 'violet' }, label: 'Pagos', icon: 'credit-card' }
const now = (over: object): Said<unknown> => ({ ok: { works: [], bots: [], lang: 'es', ...over } })
const start = async (over: object): Promise<void> => {
  mac = { now: now(over) }
  render(<Phone />)
  await settled()
}
const faces = (): (string | null)[] => [...document.querySelectorAll('.ph-face')].map((f) => f.getAttribute('aria-label') ?? f.textContent)
const type = (name: string, value: string): void => void fireEvent.change(screen.getByLabelText(name), { target: { value } })

it('a bot is asked for from the phone', async () => {
  const ada = { id: 'a', name: 'Ada', waits: [] }
  await start({ bots: [ada], asks: true })
  expect(faces()).toEqual([expect.stringContaining('Ada'), 'Nuevo bot'])
  await press('Nuevo bot')
  const sheet = (): HTMLElement => screen.getByRole('dialog')
  expect([sheet().tabIndex, document.activeElement]).toEqual([-1, sheet()])
  expect(sheet().getAttribute('aria-labelledby') && within(sheet()).getByRole('heading', { level: 2 }).textContent).toBe('Nuevo bot')
  // What is behind stays there.
  expect(title()).toBe('Todo al día')
  mac['bot-guess'] = { ok: { label: 'Cobros', icon: 'coins' } }
  type('Nombre', 'Lince')
  type('Qué quieres que haga', LYNX.text)
  expect(['draft new bot name', 'draft new bot'].map((k) => localStorage.getItem(k))).toEqual(['Lince', LYNX.text])
  await act(async () => void fireEvent.blur(screen.getByLabelText('Qué quieres que haga')))
  expect([calls('bot-guess'), screen.getByLabelText<HTMLInputElement>('De qué se encarga').value]).toEqual([[[LYNX.text]], 'Cobros'])
  // What was written is there after going back, by the phone's own gesture or beside the sheet.
  fireEvent.click(sheet())
  expect(screen.queryByRole('dialog')).toBeTruthy()
  fireEvent.click(document.querySelector('.ph-scrim')!)
  await settled()
  expect(screen.queryByRole('dialog')).toBeNull()
  await press('Nuevo bot')
  expect([screen.getByLabelText<HTMLInputElement>('Nombre').value, screen.getByLabelText<HTMLTextAreaElement>('Qué quieres que haga').value]).toEqual(['Lince', LYNX.text])
  // A Mac that does not answer the question is no trouble.
  mac['bot-guess'] = { silent: true }
  await act(async () => void fireEvent.blur(screen.getByLabelText('Qué quieres que haga')))
  expect([alerts(), screen.getByLabelText<HTMLInputElement>('De qué se encarga').value]).toEqual([[], 'Pagos'])
  mac['bot-new'] = { ok: { error: 'OpenBot no está en este Mac: instálalo primero.' } }
  await press('Crear bot')
  expect([alerts(), calls('bot-new')]).toEqual([['OpenBot no está en este Mac: instálalo primero.'], [[{ name: 'Lince', text: LYNX.text, face: expect.any(Object) }]]])
  // While it is on its way, nothing is said of the one before.
  let done: (s: Said<unknown>) => void = () => undefined
  mac['bot-new'] = () => new Promise((r) => (done = r))
  await press('Crear bot')
  expect(document.querySelector('.ph-why')!.textContent).toBe('')
  mac['now'] = now({ bots: [ada], asks: true, next: LYNX })
  done({ ok: { ok: true } })
  await settled()
  // At once, without waiting for the next look.
  expect(within(sheet()).getByRole('heading').textContent).toBe('Lo que falta para Lince')
  expect([...sheet().querySelectorAll('li > b')].map((b) => b.textContent)).toEqual(['Créalo en OpenBot con este nombre', 'Pega sus instrucciones: están copiadas en tu Mac', 'Deja entrar a Atril'])
  expect(within(sheet()).queryByRole('button', { name: /Copiar|Abrir/ })).toBeNull()
  expect(faces().at(-1)).toBe('Nuevo bot')
  await press('Cerrar')
  expect(screen.queryByRole('dialog')).toBeNull()
  // The one that waits is what is shown, and of what was written nothing is left.
  await press('Nuevo bot')
  expect(within(sheet()).getByRole('heading').textContent).toBe('Lo que falta para Lince')
  expect(Object.keys(localStorage).filter((k) => k.includes('new bot'))).toEqual([])
  mac['now'] = now({ bots: [ada], asks: true, next: { ...LYNX, is: { id: 'u', name: 'Uno' } } })
  await later(3000)
  expect(within(sheet()).getByText('¿Es Uno? Dilo en Atril, en tu Mac.')).toBeTruthy()
  mac['bot-forget'] = { silent: true }
  await press('Olvidarlo')
  expect(alerts()).toEqual(['Tu Mac no ha respondido: no sé si ha llegado.'])
  mac['bot-forget'] = { ok: { ok: true } }
  mac['now'] = now({ bots: [ada], asks: true })
  await press('Olvidarlo')
  expect([calls('bot-forget').length, screen.queryByRole('dialog'), title()]).toEqual([2, null, 'Todo al día'])
})

it('the sheet of a new bot is there before the Mac answers', async () => {
  history.replaceState({ newBot: true }, '')
  mac = { now: { silent: true } }
  render(<Phone />)
  await settled()
  expect(within(screen.getByRole('dialog')).getByRole('heading', { level: 2 }).textContent).toBe('Nuevo bot')
})

it('a new bot is offered alone, or not at all', async () => {
  await start({ asks: true })
  expect(faces()).toEqual(['Nuevo bot'])
  mac['now'] = now({})
  await later(3000)
  expect(document.querySelector('.ph-faces')).toBeNull()
})

it('what a bot takes care of is under its name', async () => {
  mac = { bot: { ok: { id: 'a', name: 'Ada', label: 'Pagos', icon: 'credit-card', waits: [], turns: [] } } }
  await boot()
  const cares = document.querySelector<HTMLElement>('.ph-top .bot-cares')!
  expect([cares.textContent, cares.title, cares.previousElementSibling!.textContent]).toEqual(['Pagos', 'Pagos', 'Ada'])
})

it('who reads older turns of a bot is left there', async () => {
  const all = Array.from({ length: 3 }, (_, n) => turn(`${n}`))
  mac = { bot: talk(all), 'bot-say': { ok: { ok: true } } }
  await boot([])
  const main = screen.getByRole('main')
  const tall = (height: number): void => {
    Object.defineProperties(main, { scrollHeight: { configurable: true, value: height }, clientHeight: { configurable: true, value: 100 } })
  }
  const more = async (height: number, id: string): Promise<number> => {
    tall(height)
    all.push(turn(id))
    mac['bot'] = talk([...all])
    await later(3000)
    return main.scrollTop
  }
  const scroll = (to: number): void => ((main.scrollTop = to), void fireEvent.scroll(main))
  tall(700)
  scroll(200)
  expect(await more(800, '3')).toBe(200)
  // As far from the end as is no longer near.
  scroll(620)
  expect(await more(800, '3b')).toBe(620)
  // Near the end it is followed again.
  scroll(650)
  expect(await more(900, '4')).toBe(900)
  // What they send takes them there.
  scroll(100)
  fireEvent.change(box(), { target: { value: 'Hello' } })
  await press('Enviar')
  expect(await more(1000, '5')).toBe(1000)
})

it('what is given takes to the end though the look comes before the answer', async () => {
  const all = Array.from({ length: 3 }, (_, n) => turn(`${n}`))
  let answer: (s: Said<unknown>) => void = () => undefined
  const held = () => new Promise<Said<unknown>>((done) => (answer = done))
  mac = { bot: talk(all, [leave]), 'bot-say': held, 'bot-allow': held }
  await boot([leave])
  const main = screen.getByRole('main')
  const tall = (height: number): void => {
    Object.defineProperties(main, { scrollHeight: { configurable: true, value: height }, clientHeight: { configurable: true, value: 100 } })
  }
  const more = async (height: number, id: string, waits = [leave]): Promise<number> => {
    tall(height)
    all.push(turn(id))
    mac['bot'] = talk([...all], waits)
    await later(3000)
    return main.scrollTop
  }
  const scroll = (to: number): void => ((main.scrollTop = to), void fireEvent.scroll(main))
  const write = async (): Promise<void> => {
    fireEvent.change(box(), { target: { value: 'Hello' } })
    await press('Enviar')
  }
  tall(700)
  scroll(100)
  await write()
  expect(await more(800, 'sent')).toBe(800)
  await act(async () => answer({ ok: { ok: true } }))

  // Refused, it is left where it was.
  scroll(100)
  await write()
  await act(async () => answer({ ok: { error: 'OpenBot is busy.' } }))
  expect(await more(900, 'refused')).toBe(100)

  // Nothing has just moved under the finger.
  await settled()
  await press('Permitir')
  expect(calls('bot-allow')).toHaveLength(1)
  expect(await more(1000, 'allowed', [])).toBe(1000)
  await act(async () => answer({ ok: { ok: true } }))
})

it('a bot is made from a template on the phone', async () => {
  await start({ bots: [{ id: 'a', name: 'Ada', waits: [] }], asks: true })
  mac['bot-new'] = { ok: { ok: true } }
  await press('Nuevo bot')
  const card = [...document.querySelectorAll('.bot-card')].find((c) => c.textContent!.startsWith('Correo importante'))!
  await act(async () => void fireEvent.click(card))
  expect(document.querySelector('.bot-maker')!.className).toBe('bot-maker writing')
  expect(document.querySelector('.bot-needs')!.textContent).toBe('Necesita tu correo: se conecta en OpenBot, en «Apps».')
  await act(async () => void fireEvent.click(screen.getByRole('switch', { name: 'Que lo haga solo' })))
  await press('Crear bot')
  expect(calls('bot-new')).toEqual([[expect.objectContaining({ name: 'Correo importante', schedule: { kind: 'daily', time: '09:00' }, needs: 'mail' })]])
  // One thing at a time, and big enough for a finger.
  const css = readFileSync('src/renderer/phone/page.css', 'utf8')
  const rule = (of: string): string => css.slice(css.indexOf(`\n${of} {`)).split('}')[0]!
  expect(css).toMatch(/\n\.bot-maker\.writing > \.bot-gallery,\n\.bot-maker:not\(\.writing\) > \.bot-form \{\n {2}display: none;/)
  for (const of of ['.bot-groups button', '.bot-back']) expect(rule(of)).toContain('min-height: 44px')
  for (const of of ['.bot-gallery input', '.bot-when :is(select, input)']) expect(rule(of)).toContain('min-height: 46px')
})
