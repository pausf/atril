// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, BotWait } from '../../preload/api'
import type { PhoneBot, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const T0 = new Date('2026-12-27T10:00:00').getTime()
const ago = (min: number): number => T0 / 1000 - min * 60

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
const kept = (yes: boolean): void => void Object.defineProperty(navigator, 'standalone', { configurable: true, value: yes })
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  kept(true)
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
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
const work = (id: string, over: Partial<PhoneWork> = {}): PhoneWork => ({ id, project: 'shop-web', title: `Work ${id}`, alive: true, state: 'working', at: ago(1), ...over })
const asks = (question: string, options: [string, string?][] = [['No (Recommended)'], ['Sí']], over: Partial<AgentWait> = {}): AgentWait => ({ kind: 'question', next: 0, idle: false, questions: [{ question, header: '', multiSelect: false, options: options.map(([label, description = '']) => ({ label, description })) }], ...over })
const needs = (id: string, min: number, over: Partial<PhoneWork> = {}): PhoneWork => work(id, { state: 'needs-you', wait: asks(`¿${id}?`, undefined, { since: ago(min) }), ...over })
const bot = (id: string, over: Partial<PhoneBot> = {}): PhoneBot => ({ id, name: `Bot ${id}`, waits: [], ...over })
const leave = (over: object = {}): BotWait => ({ id: 'r1', kind: 'allow', what: 'command', command: 'rm x', ...over })
const now = (works: PhoneWork[], bots: PhoneBot[] = []): void => void (mac['now'] = { ok: { works, bots, lang: 'es' } })
async function boot(works: PhoneWork[], bots: PhoneBot[] = []) {
  mac = { context: { ok: null }, changes: { ok: [] }, bot: { ok: { gone: true } } }
  now(works, bots)
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
  render(<Phone />)
  await settled()
}
/** What the Mac says next, seen and settled. */
const then = async (works: PhoneWork[], bots: PhoneBot[] = []): Promise<void> => {
  now(works, bots)
  await later(3000)
  await settled()
}
const press = async (name: string | RegExp, inside: HTMLElement = document.body): Promise<void> => {
  fireEvent.click(within(inside).getByRole('button', { name }))
  await settled()
}
const faces = (group: string): string[] => within(screen.getByRole('group', { name: group })).getAllByRole('button').map((b) => [...b.children].map((c) => c.textContent).join('|'))
const balloon = (): HTMLElement => document.querySelector<HTMLElement>('.ph-balloon')!
const head = (): (string | null)[] => [...balloon().querySelector('h3')!.children].map((c) => c.textContent)
const pressed = (): (string | undefined)[] => screen.getAllByRole('button', { pressed: true }).map((b) => b.querySelector('b')!.textContent!)
const title = (): string => screen.getByRole('heading', { level: 1 }).textContent!

it('the row has who waits, how many more, and every bot', async () => {
  const parts = { stage: 'build', parts: { closed: 1, total: 4 } } as const
  await boot([needs('late', 1), needs('old', 9, { step: parts }), needs('mid', 5), work('run')], [bot('a'), bot('b', { waits: [leave()] }), bot('c', { last: { state: 'running', words: 'x', at: T0 } }), bot('d', { last: { state: 'queued', words: 'x', at: T0 } }), bot('e', { last: { state: 'completed', words: 'x', at: T0 } })])
  expect(faces('Te esperan')).toEqual(['1/4|Work old|pregunta', '+2|Más|esperan'])
  expect(faces('Tus bots')).toEqual(['|Bot a|en reposo', '|Bot b|te espera', '|Bot c|trabaja', '|Bot d|trabaja', '|Bot e|en reposo'])
  const rings = [...document.querySelectorAll<HTMLElement>('.ph-face .ph-ring')].map((r) => r.style.getPropertyValue('--p'))
  expect(rings).toEqual(['25%', '100%', '0%', '100%', '70%', '70%', '0%'])
  expect([...document.querySelectorAll('.ph-face')].map((f) => f.className)).toEqual(['ph-face you', 'ph-face you', 'ph-face awake', 'ph-face you', 'ph-face busy', 'ph-face busy', 'ph-face awake'])
  expect([...document.querySelectorAll('.bot-face')].map((f) => f.className)).toEqual(['awake', 'waits', 'busy', 'busy', 'awake'].map((s) => `bot-face ${s}`))
  expect(pressed()).toEqual(['Work old'])

  // Without parts, its letter in a whole ring; and what each kind of wait is called.
  await then([needs('p', 1, { title: 'papers', wait: { kind: 'permission', questions: [], next: 0, idle: false, permission: { tool: 'Bash', summary: 'ls' } } })])
  expect(faces('Te esperan')).toEqual(['P|papers|permiso'])
  expect(document.querySelector<HTMLElement>('.ph-face .ph-ring')!.style.getPropertyValue('--p')).toBe('100%')
  expect(screen.queryByRole('group', { name: 'Tus bots' })).toBeNull()
  await then([needs('p', 1, { wait: { kind: 'turn-end', questions: [], next: 0, idle: false } })])
  expect(faces('Te esperan')).toEqual(['W|Work p|tu turno'])
  // Only bots: no face of a work. Nobody: no row.
  await then([], [bot('b', { waits: [leave()] })])
  expect(screen.queryByRole('group', { name: 'Te esperan' })).toBeNull()
  expect(faces('Tus bots')).toHaveLength(1)
  await then([work('run')])
  expect([document.querySelector('.ph-faces'), balloon()]).toEqual([null, null])
})

it('the balloon has the one that waits longest, and answering brings the next', async () => {
  const [old, late] = [needs('old', 9), needs('late', 1)]
  await boot([late, old], [bot('b', { waits: [leave()] })])
  expect([head(), balloon().dataset['behind']]).toEqual([['Work old', '1 de 3'], '2'])
  expect(within(balloon()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Work old', 'NoRecomendada', 'Sí', 'Otra…'])
  mac['answer'] = () => (now([late], [bot('b', { waits: [leave()] })]), { ok: { ok: true } })
  await press('Sí', balloon())
  expect(calls('answer')).toEqual([['old', old.wait, { question: 0, option: 1 }]])
  expect([head(), balloon().dataset['behind']]).toEqual([['Work late', '1 de 2'], '1'])
  await then([], [bot('b', { waits: [leave()] })])
  expect([head(), balloon().dataset['behind']]).toEqual([['Bot b', ''], '0'])
  await then([late])
  // Alone, since when it waits.
  expect(head()).toEqual(['Work late', 'hace 1 min'])

  mac['page'] = { ok: { messages: [], before: null, after: '' } }
  await press('Work late', balloon())
  expect(calls('page')[0]![0]).toBe('late')
})

it('the options say more when asked to', async () => {
  await boot([work('a', { state: 'needs-you', wait: asks('¿Cómo?', [['Una', 'Rápida'], ['Dos']]) })])
  expect(balloon().className).toBe('ph-balloon')
  await press('Ver más')
  expect(balloon().className).toBe('ph-balloon more')
  expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull()
  // Of another one, folded again.
  await then([needs('b', 2)])
  expect([balloon().className, screen.queryByRole('button', { name: 'Ver más' })]).toEqual(['ph-balloon', null])
  const ask = (options: { label: string; description?: string }[]): BotWait => ({ id: 'q', kind: 'ask', questions: [{ id: '1', question: '¿Ya?', several: false, options }, { id: '2', question: '¿Y luego?', several: false, options: [{ label: 'Sí' }] }] })
  await then([], [bot('x', { waits: [ask([{ label: 'Sí' }])] })])
  expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull()
  await then([], [bot('y', { waits: [ask([{ label: 'Sí' }, { label: 'No', description: 'Mañana' }])] })])
  expect(screen.getByRole('button', { name: 'Ver más' })).toBeTruthy()
})

it('what the person pressed stays while it waits', async () => {
  const b = bot('b', { waits: [leave()] })
  await boot([needs('old', 9)], [b])
  // The one in sight stays though nobody has pressed anything, and pressing it changes nothing.
  await then([needs('old', 9), needs('early', 20)], [b])
  expect(head()).toEqual(['Work old', '2 de 3'])
  await press(/Work old/, screen.getByRole('group', { name: 'Te esperan' }))
  expect(head()).toEqual(['Work old', '2 de 3'])
  await then([needs('old', 9)], [b])
  await press(/Bot b/, screen.getByRole('group', { name: 'Tus bots' }))
  expect([head(), pressed()]).toEqual([['Bot b', '2 de 2'], ['Bot b']])
  expect(faces('Te esperan')).toHaveLength(1)
  // Others begin to wait, even longer ago: it stays.
  await then([needs('old', 9), needs('older', 20)], [b])
  expect(head()).toEqual(['Bot b', '3 de 3'])
  // Pressed again, as if nothing had been.
  await press(/Bot b/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(head()).toEqual(['Work older', '1 de 3'])
  await press(/Bot b/, screen.getByRole('group', { name: 'Tus bots' }))
  await press(/Work older/, screen.getByRole('group', { name: 'Te esperan' }))
  expect(head()[0]).toBe('Work older')
  await press(/Work older/, screen.getByRole('group', { name: 'Te esperan' }))
  expect(head()[0]).toBe('Work older')
  // Nobody pressed this one, and it stays too.
  await then([needs('old', 9), needs('older', 20), needs('oldest', 30)], [b])
  expect(head()).toEqual(['Work older', '2 de 4'])
  await then([needs('old', 9), needs('oldest', 30)], [b])
  expect(head()).toEqual(['Work oldest', '1 de 3'])
})

it('all that waits, in one list over the home', async () => {
  const all = [needs('old', 9), needs('late', 1)]
  await boot(all, [bot('b', { waits: [leave()] }), bot('c')])
  await press(/^.+Más/)
  expect([title(), screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)]).toEqual(['3 te esperan', ['Work oldhace 9 min', 'Work latehace 1 min', 'Bot b']])
  expect([document.querySelector('.ph-faces'), screen.queryByRole('navigation')]).toEqual([null, null])
  mac['bot'] = { ok: { id: 'b', name: 'Bot b', waits: [], turns: [] } }
  await press('Bot b')
  expect([title(), calls('bot')[0]]).toEqual(['Bot b', ['b']])
  act(() => history.back())
  await settled()
  mac['answer'] = { ok: { ok: true } }
  await press('Sí', screen.getAllByRole('article')[1])
  expect(calls('answer')[0]![0]).toBe('late')
  await then([needs('old', 9)])
  expect(title()).toBe('1 te espera')
  mac['page'] = { ok: { messages: [], before: null, after: '' } }
  await press('Work old')
  expect(calls('page')[0]![0]).toBe('old')
  act(() => history.back())
  await settled()
  // Nothing left: home by itself.
  const back = vi.spyOn(history, 'back')
  await then([work('run')])
  expect([title(), back.mock.calls.length]).toEqual(['Todo al día', 1])
  expect(screen.getByRole('navigation')).toBeTruthy()

  await then(all)
  await press(/^.+Más/)
  await press('Volver')
  expect(document.querySelector('.ph-faces')).toBeTruthy()

  // Read again with it open, without the Mac: nothing is known, and it does not go.
  await press(/^.+Más/)
  cleanup()
  mac['now'] = { silent: true }
  render(<Phone />)
  await settled()
  expect(screen.getByRole('status').textContent).toMatch(/^Tu Mac no responde. ¿Está/)
  now(all)
  await later(3000)
  mac['now'] = { silent: true }
  await later(3000)
  expect(screen.getByRole('status').textContent).toMatch(/^Reconectando con tu Mac… Esto es de las 10:0/)
})

it('what is written to a bot is only for that request', async () => {
  const q = (id: string, options: { label: string }[]) => ({ id, question: `¿${id}?`, several: false, options })
  const asker = (id: string) => bot(id, { waits: [{ id: 'r', kind: 'ask', questions: [q('one', [{ label: 'Sí' }]), q('two', [])] }] })
  await boot([], [asker('b'), asker('c')])
  const to = (id: string): Promise<void> => press(new RegExp(`Bot ${id}`), screen.getByRole('group', { name: 'Tus bots' }))
  const asked = (): string => balloon().querySelector('legend')!.textContent!
  const words = (): HTMLTextAreaElement => within(balloon()).getByRole('textbox')
  await press('Sí', balloon())
  expect(asked()).toBe('¿two?')
  fireEvent.change(words(), { target: { value: 'a las 6' } })
  await to('c')
  expect(asked()).toBe('¿one?')
  await press('Sí', balloon())
  expect([asked(), words().value]).toEqual(['¿two?', ''])
  await to('b')
  expect([asked(), words().value]).toEqual(['¿two?', 'a las 6'])
})

it('a bot tells what it is at, and pressing it again puts it away', async () => {
  const last = (state: 'running' | 'completed', words: string) => ({ last: { state, words, at: T0 - 120_000 } })
  const bots = [bot('a', last('running', 'Mira la 44')), bot('b', last('completed', 'Todo bien')), bot('c'), bot('d', { waits: [{ id: 't', kind: 'there', inOpenBot: true }] })]
  await boot([], bots.slice(0, 3))
  expect([title(), balloon()]).toEqual(['Todo al día', null])
  const says = async (name: RegExp): Promise<unknown[]> => (await press(name, screen.getByRole('group', { name: 'Tus bots' })), [...head(), balloon().querySelector('p')!.textContent, balloon().dataset['behind']])
  expect(await says(/Bot a/)).toEqual(['Bot a', 'hace 2 min', 'Está con esto: Mira la 44', '0'])
  expect(await says(/Bot b/)).toEqual(['Bot b', 'hace 2 min', 'Todo bien', '0'])
  expect(await says(/Bot c/)).toEqual(['Bot c', '', 'Aún no se le ha pedido nada desde Atril.', '0'])
  expect(balloon().className).toBe('ph-balloon calm')
  // Looked at again meanwhile, it is still there; pressed again, it goes.
  await then([], bots.slice(0, 3))
  expect(head()[0]).toBe('Bot c')
  await press(/Bot c/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(balloon()).toBeNull()
  // With something waiting it goes too, and what waits is back.
  await then([needs('w', 1)], bots)
  await press(/Bot a/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(head()).toEqual(['Bot a', 'hace 2 min'])
  await press(/Bot a/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(head()[0]).toBe('Work w')
  await press(/Bot d/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(balloon().querySelector('p')!.textContent).toMatch(/OpenBot/)
  expect(within(balloon()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Bot d'])
  // One that waited and no longer does leaves its place.
  await then([needs('w', 1)], bots.slice(0, 3).concat(bot('d')))
  expect(head()[0]).toBe('Work w')
})

it("a bot's questions go one at a time and are given whole", async () => {
  const q = (id: string, over = {}) => ({ id, question: `¿${id}?`, several: false, options: [{ label: 'Sí' }, { label: 'No', description: 'Mañana' }], ...over })
  const wait: BotWait = { id: 'r9', kind: 'ask', questions: [q('one', { detail: 'Es para hoy.' }), q('two', { options: [] }), q('three')] }
  await boot([], [bot('b', { waits: [wait] })])
  expect(balloon().querySelector('legend')!.textContent).toBe('¿one?\nEs para hoy.')
  expect(within(balloon()).getAllByRole('button').map((b) => b.textContent)).toContain('NoMañana')
  // Only what it offers.
  expect(within(balloon()).queryByRole('button', { name: 'Otra…' })).toBeNull()
  await press(/^No/, balloon())
  expect(calls('bot-answer')).toEqual([])
  fireEvent.change(within(balloon()).getByRole('textbox'), { target: { value: ' a las 6 ' } })
  await press('Contestar', balloon())
  expect(Object.values(localStorage).filter((v) => v === ' a las 6 ')).toEqual([])
  mac['bot-answer'] = { ok: { error: 'OpenBot no responde.' } }
  await press('Sí', balloon())
  const given = [{ one: ['No'], two: ['a las 6'], three: ['Sí'] }, 'b', 'r9']
  expect(calls('bot-answer')).toEqual([given])
  expect(within(balloon()).getByRole('alert').textContent).toContain('OpenBot no responde.')
  expect(balloon().querySelector('legend')!.textContent).toBe('¿three?')
  mac['bot-answer'] = { ok: { ok: true } }
  await press('Volver a intentar', balloon())
  expect(calls('bot-answer')).toEqual([given, given])
  expect(balloon().textContent).toContain('Enviado')
  // Its next request starts afresh; one that takes several is for the Mac from the start.
  await then([], [bot('b', { waits: [{ id: 'r10', kind: 'ask', questions: [q('four'), q('five', { several: true })] }] })])
  expect([...balloon().querySelectorAll('p')].map((p) => p.textContent)).toEqual(['¿four?', 'Esta se contesta en tu Mac.'])
  expect(within(balloon()).queryByRole('button', { name: 'Sí' })).toBeNull()
})

it('what a bot asks leave for is seen whole, or is not allowed', async () => {
  await boot([], [bot('b', { waits: [leave({ cwd: '~/shop', writes: '/tmp', reason: 'Limpiar', permissions: 'red' })] })])
  expect(balloon().querySelector('pre')!.textContent).toBe('rm x\nCarpeta: ~/shop\nEscribe en: /tmp\nMotivo: Limpiar\nPermisos: red')
  expect(balloon().querySelector('p')!.textContent).toBe('Bot b te pide permiso')
  mac['bot-allow'] = { silent: true }
  await press('Permitir', balloon())
  expect(within(balloon()).getByRole('alert')).toBeTruthy()
  await press('Denegar', balloon())
  expect(calls('bot-allow')).toEqual([[true, 'b', 'r1'], [false, 'b', 'r1']])
  await then([], [bot('b', { waits: [{ id: 'r2', kind: 'allow', what: 'other', reason: 'Porque sí' }] })])
  expect(within(balloon()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Bot b', 'Denegar'])
  expect(balloon().querySelector('pre')!.textContent).toBe('other\nMotivo: Porque sí')
  expect(balloon().textContent).toMatch(/míralo en tu Mac/i)
  await then([], [bot('b', { waits: [{ id: 'r3', kind: 'allow', what: 'other' }] })])
  expect(balloon().querySelector('pre')!.textContent).toBe('other')
})

it('a work lists its subagents', async () => {
  await boot([work('a', { line: 'Edits', subs: { running: 1, more: 2, list: [{ id: '1', type: 'Explore', ask: 'Busca el login', done: true }, { id: '2', type: 'Plan', ask: 'Piensa' }, { id: '3', type: 'Lens' }] } }), work('b', { line: 'Edits too' })])
  const list = screen.getByRole('list', { name: 'Subagentes' })
  expect(within(list).getAllByRole('listitem').map((l) => [l.textContent, l.className])).toEqual([['Explore ha terminado · Busca el login', 'done'], ['Plan trabajando · Piensa', ''], ['Lens trabajando', ''], ['y 2 más', 'rest']])
  // The word is only for who hears it, unless there is nothing else to tell.
  expect([...list.querySelectorAll('i')].map((i) => i.className)).toEqual(['ph-only', ''])
  expect([screen.queryByText('Edits'), !!screen.getByText('Edits too')]).toEqual([null, true])
  await then([work('a', { subs: { running: 1, more: 0, list: [{ id: '2', type: 'Plan' }] } })])
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

it('the list has the works that do not wait, the ready ones first', async () => {
  const landed = { stage: 'landed' } as const
  await boot([work('idle', { state: 'idle', at: ago(1) }), work('run', { at: ago(4) }), work('fast', { at: ago(3) }), needs('ask', 1), work('done', { state: 'done', at: ago(90) }), work('landed', { step: landed, at: ago(80) }), work('mine', { state: 'idle', step: landed, accepted: true, at: ago(2) }), work('merged', { merged: true, at: ago(0) }), work('held', { state: 'paused', step: landed, at: ago(5) })])
  const list = screen.getByRole('region', { name: 'Trabajos' })
  expect(within(list).getAllByRole('heading').map((h) => h.querySelector('button')!.textContent)).toEqual(['Work landed', 'Work done', 'Work fast', 'Work run', 'Work merged', 'Work idle', 'Work mine', 'Work held'])
  expect([...list.querySelectorAll('article')].map((a) => [!!a.querySelector('.ph-tick'), a.textContent!.includes('listo')])).toEqual([[true, true], [true, true], ...Array.from({ length: 6 }, () => [false, false])])
  await then([needs('ask', 1)])
  expect(screen.queryByRole('region', { name: 'Trabajos' })).toBeNull()
})

it('the title says how many wait, and the line under it what there is', async () => {
  const subs = (running: number) => ({ subs: { running, more: 0, list: [] } })
  const line = (): string => screen.getByRole('banner').querySelector('p')!.textContent!
  await boot([needs('a', 1), work('b', subs(2)), work('c', subs(1)), work('d', { ...subs(5), merged: true })], [bot('x', { waits: [leave()] }), bot('y')])
  expect([title(), line()]).toEqual(['2 te esperan', '4 trabajos · 3 subagentes · 2 bots'])
  await then([needs('a', 1, subs(4)), work('b', subs(1))], [bot('y')])
  expect([title(), line()]).toEqual(['1 te espera', '2 trabajos · 1 subagente · 1 bot'])
  await then([work('a')])
  expect([title(), line()]).toEqual(['Todo al día', '1 trabajo'])
  await then([], [bot('y')])
  expect([title(), line()]).toEqual(['Todo al día', '1 bot'])
  expect(screen.getByText('Todavía no hay trabajos.')).toBeTruthy()
  await then([])
  expect([title(), line()]).toEqual(['Trabajos', ''])
})

it('the bar counts the bots too', async () => {
  await boot([needs('a', 1)], [bot('x', { waits: [leave()] })])
  expect(within(screen.getByRole('navigation')).getAllByRole('button').map((b) => b.textContent)).toEqual(['Inicio2 te esperan', 'Nueva tarea', 'MR'])
})

it('how to install it goes first', async () => {
  kept(false)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  await boot([needs('a', 1)], [bot('x')])
  const main = screen.getByRole('main')
  expect([...main.children].map((c) => c.className)).toEqual(['ph-work ph-install', 'ph-faces', 'ph-balloon'])
  expect(screen.getByRole('heading', { level: 3, name: 'Ten Atril como una app' })).toBeTruthy()
  vi.unstubAllGlobals()
})

it('a press just after the balloon changed counts for nothing', async () => {
  await boot([needs('old', 9), needs('late', 1)])
  now([needs('late', 1)])
  await later(3000)
  expect(head()[0]).toBe('Work late')
  fireEvent.click(within(balloon()).getByRole('button', { name: 'Sí' }))
  await later(500)
  expect(calls('answer')).toEqual([])
})

it('a bot that waited while it was in sight gives its place once answered', async () => {
  await boot([needs('w', 1)], [bot('a')])
  await press(/Bot a/, screen.getByRole('group', { name: 'Tus bots' }))
  await then([needs('w', 1)], [bot('a', { waits: [leave()] })])
  expect(head()).toEqual(['Bot a', '2 de 2'])
  await then([needs('w', 1)], [bot('a')])
  expect(head()[0]).toBe('Work w')
  // Nothing waits, and then two: the one that waits longest, whoever was there before.
  await then([work('w')], [bot('a')])
  expect(balloon()).toBeNull()
  await then([needs('w', 1), needs('old', 9)], [bot('a')])
  expect(head()[0]).toBe('Work old')
})

it('a second tap does not answer the next question, and the first answers are kept', async () => {
  const q = (id: string) => ({ id, question: `¿${id}?`, several: false, options: [{ label: 'Sí' }] })
  const b = bot('b', { waits: [{ id: 'r', kind: 'ask', questions: [q('one'), q('two')] }] })
  await boot([needs('w', 1)], [b])
  await press(/Bot b/, screen.getByRole('group', { name: 'Tus bots' }))
  const yes = (): void => void fireEvent.click(within(balloon()).getByRole('button', { name: 'Sí' }))
  const asked = (): string => balloon().querySelector('legend')!.textContent!
  yes()
  await later(80)
  expect(asked()).toBe('¿two?')
  yes()
  await later(500)
  expect(calls('bot-answer')).toEqual([])
  // Elsewhere and back: where it was left.
  await press(/Work w/, screen.getByRole('group', { name: 'Te esperan' }))
  await press(/Bot b/, screen.getByRole('group', { name: 'Tus bots' }))
  expect(asked()).toBe('¿two?')
  mac['bot-answer'] = { ok: { ok: true } }
  yes()
  await later(500)
  expect(calls('bot-answer')).toEqual([[{ one: ['Sí'], two: ['Sí'] }, 'b', 'r']])
  expect(localStorage.getItem('draft given answer b r')).toBeNull()
})
