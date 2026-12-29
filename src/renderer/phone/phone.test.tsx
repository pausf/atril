// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, ChatMessage, ChatPage } from '../../preload/api'
import type { PhoneNow, PhoneWork } from '../../preload/phone'
import { judge } from '../../../resources/permission.mjs'
import { ask, type Key, type Said } from './ask'
import { closesDialogs } from './test-helpers'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
closesDialogs()
const HEX = (c: string, n: number): string => c.repeat(n)
const OWN = `#${HEX('a', 32)}.${HEX('b', 64)}`
const CODE = `#c.${HEX('c', 32)}.${HEX('d', 64)}`
const T0 = new Date('2026-12-27T10:00:00').getTime()
const ago = (min: number): number => T0 / 1000 - min * 60

/** What the Mac answers to each thing; a function is asked each time. */
let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
let hidden = false
/** Whether the page was opened from the home screen of an iPhone. */
const kept = (yes: boolean): void => void Object.defineProperty(navigator, 'standalone', { configurable: true, value: yes })
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  hidden = false
  kept(true)
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  mac = { context: { ok: null }, changes: { ok: [] }, now: { ok: { works: [], bots: [], lang: 'es' } } }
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
const work = (id: string, over: Partial<PhoneWork> = {}): PhoneWork => ({ id, project: 'shop-web', title: `Work ${id}`, alive: true, state: 'working', at: ago(1), ...over })
const wait = (over: Partial<AgentWait> = {}): AgentWait => ({ questions: [], next: 0, idle: false, ...over })
const now = (...works: PhoneWork[]): { ok: PhoneNow } => ({ ok: { works, bots: [], lang: 'es' } })
async function boot(hash = OWN) {
  history.replaceState(null, '', `/${hash}`)
  const r = render(<Phone />)
  await later(0)
  return r
}
const titles = (group: string): string[] => within(screen.getByRole('region', { name: group })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent!)

it("the code becomes this phone's key", async () => {
  mac['hello'] = { ok: { id: HEX('a', 32), key: HEX('b', 64) } }
  mac['now'] = now(work('a'))
  const { unmount } = await boot(CODE)
  expect(calls('hello')).toEqual([[]])
  expect(location.hash).toBe(OWN)
  expect(screen.getByText('Work a')).toBeTruthy()
  expect(vi.mocked(ask).mock.calls.find((c) => c[1] === 'now')![0]).toMatchObject({ id: HEX('a', 32), code: false })
  unmount()
  await boot()
  expect(calls('hello')).toHaveLength(1)
  cleanup()

  // Nobody answers yet: hello again with the same code.
  mac['hello'] = { silent: true }
  await boot(CODE)
  expect(calls('hello')).toHaveLength(2)
  expect(screen.queryByText('Leyendo…')).toBeNull()
  expect(screen.getByRole('status').textContent).toBe('Tu Mac no responde. ¿Está encendido, con Atril abierto y en esta misma Wi-Fi?')
  mac['hello'] = { ok: { id: HEX('a', 32), key: HEX('b', 64) } }
  await later(3000)
  expect(calls('hello')).toHaveLength(3)
  // What the person asks for goes with its own key.
  mac['page'] = pageOf([])
  await press('Work a')
  expect(vi.mocked(ask).mock.calls.find((c) => c[1] === 'page')![0]).toMatchObject({ id: HEX('a', 32), code: false })
  cleanup()

  // Closed before the Mac answers: the code is left as it was.
  let hello: (s: Said<unknown>) => void = () => undefined
  mac['hello'] = () => new Promise((done) => (hello = done))
  await boot(CODE)
  expect(screen.getByText('Leyendo…')).toBeTruthy()
  cleanup()
  await act(async () => hello({ ok: { id: HEX('a', 32), key: HEX('b', 64) } }))
  expect(location.hash).toBe(CODE)

  // Said while the clocks are apart, and in as soon as they are put right.
  mac['hello'] = { late: 0 }
  await boot(CODE)
  expect(screen.getByRole('status').textContent).toMatch(/^El reloj de este móvil/)
  mac['hello'] = { ok: { id: HEX('a', 32), key: HEX('b', 64) } }
  await later(3000)
  expect(screen.getByText('Work a')).toBeTruthy()
  cleanup()
  for (const hash of ['', '#other']) {
    await boot(hash)
    expect(screen.getByRole('heading').textContent, hash).toBe('Este móvil no está conectado')
    cleanup()
  }
  mac['hello'] = { out: true }
  await boot(CODE)
  expect(screen.getByRole('heading').textContent).toBe('Este móvil no está conectado')
  expect(screen.getByText(/ve a Ajustes, Móvil/)).toBeTruthy()
  cleanup()
  // Removed: it is said, and not asked again.
  await boot()
  mac['now'] = { out: true }
  await later(3000)
  expect(screen.getByRole('heading').textContent).toBe('Este móvil no está conectado')
  const n = calls('now').length
  await later(20_000)
  expect(calls('now')).toHaveLength(n)
})

it('what waits goes first', async () => {
  const q = { question: 'Tell by mail too?', header: '', options: [], multiSelect: false }
  mac['now'] = now(
    work('done', { state: 'done', at: ago(50) }),
    work('run', { line: 'Edits cart.ts', at: ago(9) }),
    work('new', { state: 'needs-you', wait: wait({ kind: 'question', since: ago(2), questions: [q], next: 0 }), at: ago(1) }),
    work('old', { state: 'needs-you', wait: wait({ kind: 'permission', since: ago(5), permission: { tool: 'Bash', summary: 'npm i' } }), at: ago(90) }),
    work('gone', { state: 'stopped', alive: false, at: ago(3) }),
    work('fast', { at: ago(0) }),
    { id: 'idle', project: 'mail', title: 'Work idle', alive: true, at: ago(60) }
  )
  await boot()
  expect(screen.queryByText('Todavía no hay trabajos.')).toBeNull()
  expect(screen.queryByText('Leyendo…')).toBeNull()
  const looks = (which: string): string[] => [...document.querySelectorAll(which)].map((e) => e.className)
  expect(looks('h3 > i')).toEqual(['ph-tick', 'ph-dot working', 'ph-dot working', 'ph-dot stopped', 'ph-dot '])
  expect([...document.querySelectorAll('.ph-of')].map((e) => e.textContent)).toEqual(['shop-web · terminado · listo', 'shop-web', 'shop-web', 'shop-web · parado', 'mail'])
  expect(titles('Work old')).toEqual(['Work old1 de 2'])
  expect(titles('Trabajos')).toEqual(['Work donehace 50 min', 'Work fastahora', 'Work runhace 9 min', 'Work gonehace 3 min', 'Work idlehace 1 h'])
  expect(screen.getByText('Quiere ejecutar un comando')).toBeTruthy()
  expect(screen.getByText('npm i').tagName).toBe('PRE')
  expect(screen.getByText('Edits cart.ts').tagName).toBe('P')
  expect(screen.getByText('shop-web · parado')).toBeTruthy()
  expect(document.documentElement.lang).toBe('es')

  // One question at a time, however long the Mac takes.
  let answer: (s: Said<unknown>) => void = () => undefined
  mac['now'] = () => new Promise((done) => (answer = done))
  const n = calls('now').length
  await later(2999)
  expect(calls('now')).toHaveLength(n)
  await later(1)
  expect(calls('now')).toHaveLength(n + 1)
  await later(30_000)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(calls('now')).toHaveLength(n + 1)
  await act(async () => answer(now(work('run'))))
  expect(screen.queryByRole('group', { name: 'Te esperan' })).toBeNull()

  // Nobody looks: not asked. Back in sight: at once, and the round goes on.
  mac['now'] = now()
  hidden = true
  await later(30_000)
  expect(calls('now')).toHaveLength(n + 1)
  hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  await later(0)
  expect(calls('now')).toHaveLength(n + 2)
  expect(screen.getByText('Todavía no hay trabajos.')).toBeTruthy()
  await later(3000)
  expect(calls('now')).toHaveLength(n + 3)
  // Looked at in between, the round starts from there.
  await later(1000)
  document.dispatchEvent(new Event('visibilitychange'))
  await later(2999)
  expect(calls('now')).toHaveLength(n + 4)
  mac['now'] = () => new Promise((done) => (answer = done))
  await later(1)
  expect(calls('now')).toHaveLength(n + 5)
  cleanup()
  await act(async () => answer(now()))
  await later(10_000)
  expect(calls('now')).toHaveLength(n + 5)

  // Nothing read yet, in the phone's language; then in Atril's.
  await boot()
  expect(screen.getByText('Leyendo…')).toBeTruthy()
  expect(screen.queryAllByRole('region')).toEqual([])
  await act(async () => answer({ ok: { works: [], bots: [], lang: 'en' } }))
  expect([screen.getByRole('heading', { level: 1 }).textContent, document.documentElement.lang]).toEqual(['Works', 'en'])
  expect(screen.queryByText('Reading…')).toBeNull()
  mac['projects'] = { ok: [] }
  await press('New task')
  expect(screen.getByRole('dialog', { name: 'New task' })).toBeTruthy()
  // Closed with the next one due.
  cleanup()
  const last = calls('now').length
  await later(10_000)
  expect(calls('now')).toHaveLength(last)
})

it('the first line says how everything is', async () => {
  const landed = { stage: 'landed' as const }
  const said = async (...works: PhoneWork[]): Promise<void> => {
    mac['now'] = now(...works)
    await boot()
  }

  // Ready: landed and not accepted, even while it works; or finished with nothing to land. Each once.
  await said(
    work('waits', { state: 'needs-you', step: landed }),
    work('lands', { step: landed }),
    work('rests', { state: 'idle', step: landed }),
    work('ends', { state: 'done', step: { stage: 'build' } }),
    work('builds', { step: { stage: 'build' } }),
    work('seen', { state: 'done', step: landed, accepted: true }),
    work('goes', { step: landed, accepted: true }),
    work('off', { state: 'stopped', step: landed }),
    work('held', { state: 'paused', step: landed }),
    work('gone', { state: 'done', step: landed, merged: true }),
    work('late', { merged: true })
  )
  const listed = within(screen.getByRole('region', { name: 'Trabajos' })).getAllByRole('heading', { level: 3 }).map((h) => within(h).getByRole('button').textContent!.slice(5))
  expect([listed.slice(0, 3).sort(), listed.slice(3, 5).sort(), listed.slice(5).sort()]).toEqual([['ends', 'lands', 'rests'], ['builds', 'goes'], ['gone', 'held', 'late', 'off', 'seen']])
  expect(screen.getAllByRole('button', { name: 'Ver cambios' })).toHaveLength(3)
  expect(screen.getByRole('button', { name: 'Work late' }).closest('article')!.querySelector('.ph-of')!.textContent).toBe('shop-web · trabajando')

  // A new task does not wait for the works.
  cleanup()
  mac['now'] = { silent: true }
  mac['projects'] = { ok: [{ id: 'mail', ok: true }] }
  await boot()
  await press('Nueva tarea')
  expect(screen.getByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
})

it('each work says how far it is', async () => {
  const step = { stage: 'build' as const, parts: { closed: 1, total: 4 } }
  mac['now'] = now(work('a', { step }), work('c', { step: { stage: 'plan' } }), work('d', { state: 'idle', step, alive: false }), work('e', { state: 'done', step }))
  await boot()
  const card = (id: string): HTMLElement => screen.getByRole('button', { name: `Work ${id}` }).closest('article')!
  const mark = (id: string): (string | null)[] => {
    const i = card(id).querySelector<HTMLElement>('h3 > i')!
    return [i.className, i.textContent, i.style.getPropertyValue('--p'), i.getAttribute('aria-hidden')]
  }
  const foot = (id: string): string => card(id).querySelector('.ph-of')!.textContent!
  expect(mark('a')).toEqual(['ph-ring working', '1/4', '25%', 'true'])
  expect(foot('a')).toBe('shop-web · Construir · 1 de 4 partes')
  expect(card('a').querySelector('.ph-only')!.textContent).toBe(' · 1 de 4 partes')
  expect([mark('c'), foot('c')]).toEqual([['ph-dot working', '', '', 'true'], 'shop-web · Plan'])
  expect(mark('d').slice(0, 2)).toEqual(['ph-ring stopped', '1/4'])
  expect(mark('e').slice(0, 2)).toEqual(['ph-tick', ''])

  // And in its conversation.
  mac['page'] = { ok: { messages: [], more: false, cursor: '' } }
  const head = (): string[] => [...document.querySelectorAll('.ph-top p')].map((p) => p.textContent!)
  await press('Work a')
  expect(head()).toEqual(['shop-web · trabajando', 'Construir · 1 de 4 partes'])
  await press('Volver')
  await later(50)
  await press('Work c')
  expect(head()).toEqual(['shop-web · trabajando', 'Plan'])
  await press('Volver')
  await later(50)
  mac['now'] = now(work('a'))
  await later(3000)
  await press('Work a')
  expect(head()).toEqual(['shop-web · trabajando'])
})

it('without the Mac it says how old this is', async () => {
  mac['now'] = now(work('a'))
  await boot()
  const line = (): string => screen.getByRole('status').textContent!
  expect(line()).toBe('')
  mac['now'] = { silent: true }
  await later(3000)
  expect(line()).toMatch(/^Reconectando con tu Mac… Esto es de las 10:00(?!:)/)
  expect(screen.getByText('Work a')).toBeTruthy()
  mac['now'] = () => ({ late: Date.now() - 60_001 })
  await later(3000)
  expect(line()).toMatch(/^El reloj de este móvil y el del Mac no van a la par/)
  mac['now'] = now(work('b'))
  await later(3000)
  expect(line()).toBe('')
  expect(screen.queryByText('Work a')).toBeNull()
})

it('a conversation without the Mac says that it is reconnecting', async () => {
  mac['now'] = now(work('a'))
  mac['page'] = { ok: { messages: [{ id: '1', at: 1, kind: 'agent', text: 'Still here' }], more: false, cursor: '' } }
  await boot()
  await settled()
  await press('Work a')
  const line = (): HTMLElement => screen.getByRole('status')
  expect(line().textContent).toBe('')
  // At once, with no wait for the next look; and out of what scrolls.
  act(() => void window.dispatchEvent(new Event('offline')))
  expect(line().textContent).toMatch(/^Reconectando con tu Mac… Esto es de las 10:00/)
  expect(screen.getByRole('main').contains(line())).toBe(false)
  expect(screen.getByText('Still here')).toBeTruthy()
  mac['now'] = { silent: true }
  mac['write'] = { silent: true }
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hello' } })
  await press('Enviar')
  await later(9000)
  expect([(screen.getByRole('textbox') as HTMLTextAreaElement).value, line().textContent]).toEqual(['Hello', expect.stringMatching(/^Reconectando/)])
  // The network is back: it does not wait for its turn.
  mac['now'] = now(work('a'))
  const asked = calls('now').length
  await act(async () => void window.dispatchEvent(new Event('online')))
  expect([calls('now').length, line().textContent]).toEqual([asked + 1, ''])
  // A phone that is no longer connected has nothing to go back to.
  mac['now'] = { out: true }
  await later(3000)
  const out = document.body.textContent
  act(() => void window.dispatchEvent(new Event('offline')))
  expect(document.body.textContent).toBe(out)
})

it('every screen says that it is reconnecting', async () => {
  const mr = { forge: 'github', url: 'https://github.com/a/b/pull/1', number: 1, title: 'Fix', project: 'a/b', author: 'ana' }
  const at = async (state: object): Promise<string | null | undefined> => {
    cleanup()
    mac = { now: { ok: { works: [work('a')], bots: [], lang: 'es' } }, page: { silent: true }, 'pods-count': { silent: true }, changes: { silent: true }, team: { silent: true }, bot: { silent: true }, mrs: { silent: true }, mr: { silent: true }, more: { silent: true }, projects: { silent: true }, repos: { silent: true }, read: { silent: true } }
    history.replaceState(state, '', `/${OWN}`)
    render(<Phone />)
    await settled()
    act(() => void window.dispatchEvent(new Event('offline')))
    return [...document.querySelectorAll('[role=status].ph-lost')].map((l) => l.textContent).join()
  }
  for (const state of [{}, { all: true }, { work: 'a' }, { work: 'a', side: 'team' }, { work: 'a', side: 'changes' }, { bot: 'x' }, { mrs: true }, { mrs: true, mr: { row: mr, review: false } }, { search: true }, { search: true, path: '~/a.txt' }, { fresh: true }, { more: true }]) expect([state, await at(state)]).toEqual([state, expect.stringMatching(/^(Reconectando con tu Mac|Tu Mac no responde)/)])
})

const option = (label: string, over = {}) => ({ label, description: '', ...over })
const asking = (options: ReturnType<typeof option>[], over = {}) => wait({ kind: 'question', since: ago(1), questions: [{ question: 'Tell by mail too?', header: '', options, multiSelect: false, ...over }] })
const waiting = (w: AgentWait): { ok: PhoneNow } => now(work('a', { state: 'needs-you', wait: w }))
/** Past what may be for something that was there before (PH23). */
const settled = () => later(400)
const tap = async (on: HTMLElement): Promise<void> => {
  await settled()
  fireEvent.click(on)
  await later(0)
}
const press = (name: string | RegExp): Promise<void> => tap(screen.getByRole('button', { name }))
const buttons = (): (string | null)[] => within(screen.getByRole('main')).queryAllByRole('button').filter((b) => !b.matches('.ph-face, .ph-open, .ph-more')).map((b) => b.textContent)
const radios = (): [string | null, boolean][] => (screen.queryAllByRole('radio') as HTMLInputElement[]).map((r) => [r.closest('label')!.textContent, r.checked])

it('a question is answered from the list', async () => {
  const q = asking([option('No'), option('Yes (Recommended)', { description: 'In the cart too' })])
  mac['now'] = waiting(q)
  mac['answer'] = { ok: { ok: true } }
  await boot()
  expect([radios(), buttons()]).toEqual([[], ['No', 'YesRecomendadaIn the cart too', 'Otra…']])
  expect(screen.getByText('In the cart too').tagName).toBe('SMALL')
  expect([...document.querySelectorAll('.ph-opt')].map((e) => e.className)).toEqual(['ph-opt', 'ph-opt best', 'ph-opt'])
  // One press gives it.
  await press(/^Yes/)
  expect(calls('answer')).toEqual([['a', q, { question: 0, option: 1 }]])
  expect(screen.getByText('Enviado')).toBeTruthy()
  cleanup()

  // Another option, and the person's own words, that are not sent empty.
  await boot()
  await press('No')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, option: 0 })
  cleanup()
  await boot()
  await press('Otra…')
  expect(buttons()).toEqual(['No', 'YesRecomendadaIn the cart too', 'Contestar'])
  const send = (): HTMLButtonElement => screen.getByRole('button', { name: 'Contestar' })
  expect(send().disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: '  ' } })
  expect(send().disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: ' Only by SMS ' } })
  await settled()
  // The page does not go anywhere by itself.
  expect(fireEvent.submit(send())).toBe(false)
  await later(0)
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, other: 'Only by SMS' })
  cleanup()

  // With none recommended nothing is picked, and one with sketches shows that of the one picked and takes no words.
  mac['now'] = waiting(asking([option('A', { preview: '[ box ]' }), option('B')]))
  await boot()
  expect(radios()).toEqual([['A', false], ['B', false]])
  expect(send().disabled).toBe(true)
  expect(screen.queryByText('[ box ]')).toBeNull()
  await tap(screen.getAllByRole('radio')[0]!)
  expect(screen.getByText('[ box ]')).toBeTruthy()
  await press('Contestar')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, option: 0 })
  cleanup()
  // The recommended one is picked beforehand.
  mac['now'] = waiting(asking([option('A', { preview: '[ box ]' }), option('B (Recommended)')]))
  await boot()
  expect([radios(), send().disabled]).toEqual([[['A', false], ['BRecomendada', true]], false])
  cleanup()

  mac['now'] = waiting(asking([option('A')], { multiSelect: true }))
  await boot()
  expect([screen.getByText('Esta se contesta en tu Mac.').tagName, buttons()]).toEqual(['P', []])
  cleanup()
  // Asked in prose: nothing to pick, and the words go as they are written.
  const prose = asking([])
  mac['now'] = waiting(prose)
  mac['write'] = { ok: { ok: true } }
  await boot()
  expect([radios(), send().disabled]).toEqual([[], true])
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: ' At noon ' } })
  await press('Contestar')
  expect(calls('write')).toEqual([['a', prose, 'At noon']])
  expect(screen.getByText('Enviado')).toBeTruthy()
  cleanup()
  // The second of a call; and with all of them answered there is nothing to press.
  const two = { ...q, questions: [...q.questions, { ...q.questions[0]!, question: 'And by SMS?' }], next: 1 }
  mac['now'] = waiting(two)
  await boot()
  expect(screen.getByText('And by SMS?')).toBeTruthy()
  await press(/^Yes/)
  expect(calls('answer').at(-1)![2]).toEqual({ question: 1, option: 1 })
  mac['now'] = waiting({ ...two, next: 2 })
  await later(3000)
  expect([screen.getByText('Enviado').tagName, buttons()]).toEqual(['P', []])
  cleanup()

  const may = wait({ kind: 'permission', permission: { tool: 'Bash', summary: 'npm i\nnpm test' } })
  mac['now'] = waiting(may)
  await boot()
  expect(screen.getByText(/npm test/).textContent).toBe('npm i\nnpm test')
  expect(buttons()).toEqual(['Copiar', 'Permitir', 'Denegar'])
  await press('Permitir')
  expect(calls('answer').at(-1)).toEqual(['a', may, { allow: true }])
  cleanup()
  await boot()
  await press('Denegar')
  expect(calls('answer').at(-1)![2]).toEqual({ deny: true })
  cleanup()
  // Only a name, or nothing: it is not for the phone to allow.
  for (const [permission, head] of [[{ tool: 'WebFetch' }, 'Quiere usar WebFetch'], [undefined, 'Quiere permiso para seguir']] as const) {
    mac['now'] = waiting(wait({ kind: 'permission', ...(permission && { permission }) }))
    await boot()
    expect([screen.getByText(head).tagName, screen.getByText(/míralo en tu Mac para permitirlo/).tagName, buttons()]).toEqual(['P', 'P', ['Denegar']])
    cleanup()
  }

  mac['now'] = waiting(wait({ kind: 'turn-end', said: 'I need the key' }))
  await boot()
  expect(screen.getByText('Para porque: “I need the key”')).toBeTruthy()
  await press('Sigue')
  expect(calls('answer').at(-1)![2]).toEqual({ continue: true })
  cleanup()
  mac['now'] = now(work('a', { state: 'needs-you' }))
  await boot()
  expect(buttons()).toEqual([])
})

it('a permission says on the phone what it does', async () => {
  mac['answer'] = { ok: { ok: true } }
  const asks = (summary: string, over: Partial<AgentWait> = {}) => wait({ kind: 'permission', since: ago(1), permission: { tool: 'Bash', summary }, judged: judge(summary), ...over })
  const show = async (w: AgentWait) => {
    cleanup()
    mac['now'] = waiting(w)
    await boot()
  }
  const facts = () => [...document.querySelectorAll('.perm-facts li')].map((li) => `${li.className}: ${li.textContent}`)
  const main = () => [...document.querySelectorAll('.ph-b.main')].map((b) => b.textContent)
  const under = () => [...document.querySelectorAll('.ph-two .ph-b')].map((b) => b.textContent)

  const safe = asks('pnpm test --run')
  await show(safe)
  expect(screen.getByText('Parece seguro').className).toBe('perm-title safe')
  expect(facts()).toEqual(['good: No debería cambiar tu código', 'good: No debería salir a internet'])
  expect([buttons(), main(), under()]).toEqual([['Copiar', 'Permitir', 'Denegar', 'Permitir siempre'], ['Permitir'], ['Denegar', 'Permitir siempre']])
  expect(screen.getByText('«Siempre» vale para «pnpm test» y solo en este trabajo.').className).toBe('perm-note')
  await press('Permitir siempre')
  expect(calls('answer').at(-1)).toEqual(['a', safe, { always: 'pnpm test --run' }])
  await show(safe)
  await press('Permitir')
  expect(calls('answer').at(-1)![2]).toEqual({ allow: true })

  await show(asks('git push -f'))
  expect(screen.getByText('Cuidado').className).toBe('perm-title careful')
  expect(facts()).toEqual(['bad: Sale a internet: sube tus commits', 'bad: Sobrescribe lo que hay allí, y no se puede deshacer'])
  expect([buttons(), main(), under()]).toEqual([['Copiar', 'Denegar', 'Permitir esta vez'], [], ['Denegar', 'Permitir esta vez']])
  expect(screen.getByText('Este se pregunta siempre.')).toBeTruthy()
  await press('Permitir esta vez')
  expect(calls('answer').at(-1)![2]).toEqual({ allow: true })

  await show(asks('make all'))
  expect(screen.getByText('Quiere ejecutar un comando')).toBeTruthy()
  expect(screen.getByText('Atril no conoce este comando')).toBeTruthy()
  expect(document.querySelector('.perm-note, .perm-facts')).toBeNull()
  expect([main(), under()]).toEqual([['Permitir'], ['Denegar']])

  // Several at once: nobody knows which, so it is not for the phone.
  await show(wait({ kind: 'permission', several: true }))
  expect(screen.getByText('Quiere permiso para seguir')).toBeTruthy()
  expect(screen.getByText(/míralo en tu Mac para permitirlo/)).toBeTruthy()
  expect(buttons()).toEqual(['Denegar'])
})

it("the person's own words say they are on their way", async () => {
  mac['now'] = waiting(asking([option('No'), option('Yes')]))
  mac['answer'] = () => new Promise(() => undefined)
  await boot()
  await press('Otra…')
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: 'Neither' } })
  await press('Contestar')
  expect(screen.getByRole('button', { name: 'Enviando…' }).matches(':disabled')).toBe(true)
})

it('an answer that does not land is said', async () => {
  const q = asking([option('No'), option('Yes')])
  mac['now'] = waiting(q)
  let done: (s: Said<unknown>) => void = () => undefined
  mac['answer'] = () => new Promise((r) => (done = r))
  await boot()
  await press('No')
  // On its way: not twice.
  expect(screen.getByRole('group', { name: 'Lo que espera el agente' }).getAttribute('aria-busy')).toBe('true')
  expect(screen.getAllByRole('button').filter((b) => b.className.startsWith('ph-opt')).map((b) => b.matches(':disabled'))).toEqual([true, true, true])
  const n = calls('now').length
  await act(async () => done({ ok: { error: 'Its agent is gone.' } }))
  expect(calls('now')).toHaveLength(n + 1)
  expect(screen.getByRole('alert').textContent).toBe('Its agent is gone.Volver a intentar')
  expect(buttons()).toEqual(['No', 'Yes', 'Otra…', 'Volver a intentar'])
  await press('Volver a intentar')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(calls('answer')).toHaveLength(2)
  await act(async () => done({ silent: true }))
  expect(screen.getByRole('alert').textContent).toMatch(/^Tu Mac no ha respondido: no sé si ha llegado/)
  await press('Volver a intentar')
  await act(async () => done({ error: 'Odd' }))
  expect(screen.getByRole('alert').textContent).toMatch(/^Odd/)

  // It waits for something else by now: that is shown, with nothing picked for it.
  const seen = [option('Yes', { preview: '[ y ]' }), option('No')]
  mac['now'] = waiting(asking(seen, { question: 'Delete it all?' }))
  await press('No')
  await act(async () => done({ ok: { changed: true } }))
  const told = 'Ha cambiado mientras mirabas: esto es lo que pide ahora.'
  expect(screen.getByText(told)).toBeTruthy()
  expect(screen.getByText('Delete it all?')).toBeTruthy()
  expect(radios().map((r) => r[1])).toEqual([false, false])
  expect(screen.queryByRole('alert')).toBeNull()
  await tap(screen.getAllByRole('radio')[1]!)
  // Reminded of it is not another question: what was picked stays.
  mac['now'] = waiting({ ...asking(seen, { question: 'Delete it all?' }), idle: true })
  await later(3000)
  expect(radios().map((r) => r[1])).toEqual([false, true])
  await press('Contestar')
  expect(screen.queryByText(told)).toBeNull()

  // It lands: the work leaves those that wait as soon as the Mac says so.
  mac['now'] = now(work('a', { line: 'Goes on' }))
  await act(async () => done({ ok: { ok: true } }))
  expect([titles('Trabajos'), screen.queryByRole('group', { name: 'Te esperan' })]).toEqual([['Work ahace 1 min'], null])
  cleanup()

  // Answered on the Mac meanwhile: it waits for nothing, and that is said for a while.
  mac['now'] = waiting(q)
  mac['answer'] = { ok: { changed: true } }
  await boot()
  mac['now'] = now(work('a', { line: 'Goes on' }), work('b', { state: 'needs-you', wait: q }))
  await press('No')
  const none = 'Ha cambiado mientras mirabas: ya no espera nada.'
  expect(screen.getAllByText(none)).toHaveLength(1)
  mac['page'] = pageOf([])
  await press('Work a')
  expect(screen.getByText(none)).toBeTruthy()
  await later(10_000)
  expect(screen.queryByText(none)).toBeNull()
  // Of two so close, each is said for its own while.
  await goBack(() => history.back())
  for (const next of [now(work('a', { state: 'needs-you', wait: q }), work('b')), now(work('a'), work('b'))]) {
    mac['now'] = next
    await tap(screen.getAllByRole('button', { name: 'No' })[0]!)
    expect(screen.getAllByText(none)).toHaveLength(1)
    await later(6000)
  }
  expect(screen.getAllByText(none)).toHaveLength(1)
  await later(4000)
  expect(screen.queryByText(none)).toBeNull()
  cleanup()

  // The clocks came apart: it did not arrive, and why is known.
  mac['now'] = waiting(q)
  mac['answer'] = { late: 0 }
  await boot()
  await press('No')
  expect(screen.getByRole('alert').textContent).toMatch(/^El reloj de este móvil/)
})

it('a press just after something moved counts for nothing', async () => {
  const may = (id: string) => work(id, { state: 'needs-you', wait: wait({ kind: 'permission', since: ago(id === 'a' ? 5 : 1), permission: { tool: 'Bash', summary: `rm ${id}` } }) })
  mac['now'] = now(may('a'), may('b'))
  mac['answer'] = { ok: { ok: true } }
  mac['page'] = pageOf([])
  await boot()
  await settled()
  // The first is answered on the Mac: the second takes its place under the finger.
  mac['now'] = now(work('a'), may('b'))
  await later(2600)
  const allow = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'Permitir' }))
  expect(allow()).toBe(false)
  await later(399)
  allow()
  expect(calls('answer')).toEqual([])
  await later(1)
  allow()
  await later(0)
  expect(calls('answer').map((c) => c[0])).toEqual(['b'])
  cleanup()

  // What the person's own press moves does not stop the next one.
  mac['now'] = waiting(asking([option('No'), option('Yes')]))
  await boot()
  await settled()
  fireEvent.click(screen.getByRole('button', { name: 'Otra…' }))
  await later(0)
  expect(screen.getByRole('textbox')).toBeTruthy()
  const given = calls('answer').length
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
  await later(0)
  expect(calls('answer')).toHaveLength(given + 1)
  cleanup()
  mac['now'] = now(work('a'))
  await boot()

  // What comes after it is not of that press.
  await settled()
  mac['now'] = now(work('a', { line: 'One' }))
  await later(2600)
  fireEvent.click(screen.getByRole('button', { name: 'Work a' }))
  await settled()
  // A word that changes in its place is something that moved.
  mac['now'] = now(work('a', { line: 'Two' }))
  await later(2700)
  expect(screen.getByText('Two')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Work a' }))
  await later(0)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Todo al día')

  // In a conversation too.
  await press('Work a')
  await settled()
  mac['now'] = now(may('a'))
  await later(2600)
  allow()
  expect(calls('answer')).toHaveLength(2)
  await settled()
  allow()
  expect(calls('answer')).toHaveLength(3)
  await later(0)
})

const said = (id: string, over: Partial<ChatMessage> = {}): ChatMessage => ({ id, at: '', kind: 'agent', text: `Text ${id}`, ...over }) as ChatMessage
const pageOf = (messages: ChatMessage[], more = false, cursor = ''): { ok: ChatPage } => ({ ok: { messages, more, cursor } })
const shown = (): string[] => [...document.querySelectorAll('.md, .ph-me, .ph-did')].map((e) => e.textContent!)
const type = (text: string): void => void fireEvent.change(screen.getByRole('textbox', { name: 'Escribe al agente' }), { target: { value: text } })
const goBack = async (press: () => void): Promise<void> => (press(), void (await later(50)))

it('a conversation is read and written in', async () => {
  mac['now'] = now(work('a', { line: 'Reads' }), work('b'))
  const step = (name: string) => ({ name, arg: '', failed: false })
  const first = [said('1', { kind: 'person', text: 'Do it\n\n- ./docs/plan.md', shots: ['x'] }), said('2', { kind: 'did', steps: [step('Edit'), step('Edit'), step('Bash')] }), said('3', { text: 'Done **well**, see https://a.test/x' })]
  mac['page'] = (_id, cursor) => (cursor === 'c1' ? pageOf([said('0'), said('cut', { kind: 'cut' })]) : pageOf(first, true, 'c1'))
  await boot()
  await press('Work a')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Work a')
  expect(screen.getByText('shop-web · trabajando')).toBeTruthy()
  for (const none of ['Leyendo…', 'Esta conversación no se puede leer.', 'Aún no se ha dicho nada']) expect(screen.queryByText(none), none).toBeNull()
  expect(screen.getByRole('alert').textContent).toBe('')
  expect(screen.getByRole('article', { name: 'Tú' }).querySelectorAll('small')).toHaveLength(2)
  expect(screen.getByPlaceholderText('Escribe al agente')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Pausar' }).innerHTML).toContain('M9 6v12')
  expect(calls('page')).toEqual([['a', '']])
  expect(shown()).toEqual(['Do itplan.md1 imagen', '2 cambios · 1 comando', 'Done well, see https://a.test/x'])
  const opened = vi.spyOn(window, 'open').mockReturnValue(null)
  await tap(screen.getByRole('link'))
  expect(opened.mock.calls).toEqual([['https://a.test/x', '_blank', 'noopener']])

  // It does not come: said, and to be pressed again.
  let read: (s: Said<unknown>) => void = () => undefined
  const before = mac['page']
  mac['page'] = (_id, cursor) => (cursor ? new Promise((done) => (read = done)) : pageOf(first, true, 'c1'))
  await press('Mensajes anteriores')
  const older = (): HTMLButtonElement => screen.getByRole('button', { name: 'Mensajes anteriores' })
  expect(older().disabled).toBe(true)
  await act(async () => read({ silent: true }))
  expect([older().disabled, screen.getByRole('alert').textContent]).toEqual([false, 'Tu Mac no ha respondido. Vuelve a intentarlo.'])
  mac['page'] = before!
  await press('Mensajes anteriores')
  expect(screen.getByRole('alert').textContent).toBe('')
  expect(calls('page').at(-1)).toEqual(['a', 'c1'])
  expect(shown().slice(0, 3)).toEqual(['Text 0', 'Aquí se resumió la conversación', 'Do itplan.md1 imagen'])
  expect(screen.queryByRole('button', { name: 'Mensajes anteriores' })).toBeNull()
  // What comes next goes under it, and what was read before stays.
  mac['page'] = pageOf([first[1]!, said('3', { text: 'Done' }), said('4')], true, 'c2')
  await later(3000)
  expect(shown()).toEqual(['Text 0', 'Aquí se resumió la conversación', 'Do itplan.md1 imagen', '2 cambios · 1 comando', 'Done', 'Text 4'])

  // It is written as what waits now, seen until the conversation has it, and not twice.
  mac['write'] = { ok: { ok: true } }
  const send = (): HTMLButtonElement => screen.getByRole('button', { name: 'Enviar' })
  type('  ')
  expect(send().disabled).toBe(true)
  type(' In the cart too ')
  await settled()
  const looked = calls('now').length
  expect(fireEvent.submit(send())).toBe(false)
  await later(0)
  expect(calls('now')).toHaveLength(looked + 1)
  expect(calls('write')).toEqual([['a', null, 'In the cart too']])
  expect(shown().at(-1)).toBe('In the cart too')
  mac['page'] = pageOf([said('4'), said('5', { kind: 'person', text: 'In the  cart too' })])
  await later(3000)
  expect(shown().slice(-2)).toEqual(['Text 4', 'In the  cart too'])
  // The same words again are another message.
  type('In the cart too')
  await press('Enviar')
  expect(shown().slice(-2)).toEqual(['In the  cart too', 'In the cart too'])

  mac['pause'] = { ok: { ok: true } }
  await press('Pausar')
  expect(calls('pause')).toEqual([['a']])
  mac['now'] = now(work('a', { state: 'paused' }), work('b'))
  mac['resume'] = { ok: { error: 'That agent is not paused.' } }
  await later(3000)
  expect(screen.getByRole('button', { name: 'Reanudar' }).innerHTML).toContain('M8 5l11')
  await press('Reanudar')
  expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual(['That agent is not paused.', ''])

  // A question goes in its card, that takes the words; one that takes several leaves the box.
  const q = asking([option('No'), option('Yes')])
  mac['now'] = waiting(q)
  await later(3000)
  expect(screen.getByText('Tell by mail too?')).toBeTruthy()
  expect([screen.queryByRole('textbox'), screen.queryByRole('button', { name: /Pausar|Reanudar/ })]).toEqual([null, null])
  const several = asking([option('No')], { multiSelect: true })
  mac['now'] = waiting(several)
  await later(3000)
  type('None')
  await press('Enviar')
  expect(calls('write').at(-1)).toEqual(['a', several, 'None'])

  await goBack(() => fireEvent.click(screen.getByRole('button', { name: 'Volver' })))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('1 te espera')
  expect(location.hash).toBe(OWN)
  const n = calls('page').length
  await later(6000)
  expect(calls('page')).toHaveLength(n)
  // Another conversation, that starts empty or cannot be read; and one that is gone goes back to the works.
  mac['now'] = now(work('b'))
  mac['page'] = pageOf([])
  await later(3000)
  await press('Work b')
  expect(screen.getByText('Aún no se ha dicho nada')).toBeTruthy()
  mac['page'] = { ok: { unreadable: '/x' } }
  await later(3000)
  expect(screen.getByText('Esta conversación no se puede leer.')).toBeTruthy()
  mac['now'] = { silent: true }
  await later(3000)
  expect(screen.getByRole('status').textContent).toMatch(/^Reconectando con tu Mac… Esto es de las/)
  mac['now'] = now()
  await later(3000)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Trabajos')
})

it('a command is read and copied from the phone', async () => {
  const ran = (command: string, over = {}) => ({ name: 'Bash', arg: '', failed: false, command, ...over })
  const did = (id: string, ...steps: object[]): ChatMessage => ({ id, at: '', kind: 'did', steps: steps as never })
  mac['now'] = now(work('a'))
  mac['page'] = pageOf([did('1', ran('pnpm lint')), did('2', { name: 'Read', arg: '', failed: false }, ran('pnpm test', { out: 'a\nb\nc' }), ran('sleep 9')), { id: '3', at: '', kind: 'agent', text: 'Voy' }])
  await boot()
  await press('Work a')
  const consoles = screen.getAllByRole('group', { name: 'Comandos' })
  // Nothing else done, no line; and what goes on is only in the last stretch.
  expect([...document.querySelectorAll('.ph-did')].map((e) => e.textContent)).toEqual(['1 archivo leído'])
  expect(consoles.map((c) => [...c.querySelectorAll('.con-one')].map((e) => e.textContent!.includes('trabajando')))).toEqual([[false], [false, true]])

  // Over plain http there is no clipboard: a field that nobody sees is copied, and goes.
  let copied: unknown
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  const exec = vi.fn(() => {
    const { value, readOnly, className, selectionStart, selectionEnd } = document.activeElement as HTMLTextAreaElement
    // No keyboard comes up, nothing is seen and the page does not move.
    copied = [value.slice(selectionStart, selectionEnd), readOnly, className, focus.mock.lastCall]
    return true
  })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: exec })
  const button = within(consoles[1]!).getAllByRole('button', { name: 'Copiar' })[0]!
  button.focus()
  await later(400)
  await act(async () => fireEvent.click(button))
  expect([copied, exec.mock.lastCall as unknown, button.textContent, document.querySelectorAll('body > textarea').length]).toEqual([['pnpm test', true, 'ph-only', [{ preventScroll: true }]], ['copy'], 'Copiado', 0])
  expect(document.activeElement).toBe(button)
  exec.mockImplementation(() => {
    throw new Error('no')
  })
  await act(async () => fireEvent.click(button))
  expect([button.textContent, document.querySelectorAll('body > textarea').length]).toEqual(['No se ha copiado', 0])

  mac['now'] = now(work('a', { state: 'done' }))
  await later(3000)
  expect(consoles[1]!.textContent).not.toContain('trabajando')
  const css = readFileSync(join(__dirname, 'page.css'), 'utf8')
  expect(css).toMatch(/\n\.con button \{[^}]*min-height: 44px/)
})

it('what happened in a conversation is said on the phone', async () => {
  const event = (id: string, what: string, over = {}): ChatMessage => ({ id, at: '', kind: 'event', what, text: '', ...over }) as ChatMessage
  const said: ChatMessage = { id: 's', at: '', kind: 'agent', text: 'Done' }
  const then = async (...messages: ChatMessage[]): Promise<void> => {
    mac['page'] = pageOf(messages)
    await later(3000)
  }
  const card = (): HTMLElement | null => document.querySelector('main > .ph-work')
  const go = () => screen.queryByRole('button', { name: 'Dile que siga' })
  const box = () => screen.getByRole<HTMLTextAreaElement>('textbox')
  mac['now'] = now(work('a', { state: 'done' }))
  mac['page'] = pageOf([
    event('1', 'failed', { text: 'API Error' }),
    { id: '2', at: '', kind: 'cut', tokens: [180_000, 30_000] },
    event('3', 'ran', { command: 'ls', text: 'a.ts' }),
    event('4', 'recap', { text: 'It went on' }),
    said,
    event('5', 'stopped')
  ])
  await boot()
  await press('Work a')
  // What was before what was said is a line, and so is what the person stopped.
  expect([...document.querySelectorAll('.ch-ev')].map((e) => e.className)).toEqual(['ch-ev ev-failed', 'ch-ev ev-ran', 'ch-ev ev-stopped'])
  expect([document.querySelector('.ph-did')!.textContent!.replace(/\s/g, ' '), document.querySelector('.ch-recap p')!.textContent, card()]).toEqual(['Aquí se resumió la conversación · de 180 mil a 30 mil tokens', 'It went on', null])

  await then(said, event('6', 'failed', { text: 'API Error 529' }))
  expect(within(card()!).getByRole('heading').textContent).toBe('Claude no ha podido responder')
  expect([...card()!.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Lo que llevaba hecho está guardado. En el detalle está lo que dijo Claude Code.', 'API Error 529'])
  expect([card()!.querySelector('details p')!.textContent, card()!.querySelector('summary')!.textContent]).toEqual(['API Error 529', 'Ver detalle'])
  // It writes and sends nothing; with words of the person it is not there.
  await press('Dile que siga')
  expect([box().value, go(), calls('write')]).toEqual(['Sigue por donde lo dejaste', null, []])
  type(' ')
  await later(0)
  expect(go()).toBeTruthy()
  type('')
  // On its way, it has something to go on with.
  mac['write'] = { ok: { ok: true } }
  type('Go on')
  await press('Enviar')
  expect([card(), document.querySelector('.ch-ev')!.className]).toEqual([null, 'ch-ev ev-failed'])
  const asked: ChatMessage = { id: '7', at: '', kind: 'person', text: 'Go on' }
  await then(said, asked, event('8', 'slept'))
  expect([!!go(), card()!.querySelector('details')]).toEqual([true, null])

  await then(asked, event('9', 'login', { text: 'Not logged in' }))
  expect([card()!.querySelector('.ph-of')!.textContent, go()]).toEqual(['Hasta entonces no puede seguir: entra desde Atril, en tu Mac.', null])
  await then(asked, event('10', 'limit', { until: new Date(Date.now() + 60_000).toISOString() }))
  expect([card()!.querySelector('.ph-of')!.textContent, go()]).toEqual([expect.stringMatching(/^No puede seguir hasta que se recargue el plan: hoy/), null])
  await later(60_000)
  expect([card()!.querySelector('.ph-of')!.textContent, !!go()]).toEqual(['El plan ya se ha recargado: puede seguir.', true])
  // The reminder that nobody has written asks nothing: one card, with its button.
  mac['now'] = now(work('a', { state: 'needs-you', wait: { questions: [], next: 0, idle: true } }))
  await later(3000)
  expect([document.querySelectorAll('main > .ph-work').length, !!go()]).toEqual([1, true])
  // Asking something, or with nobody there, what is written there does not reach it.
  const answer = (): Element | null => document.querySelector('main > .ph-work.you')
  expect(answer()).toBeNull()
  mac['now'] = now(work('a', { state: 'needs-you', wait: wait({ kind: 'permission' }) }))
  await later(3000)
  expect([!!card(), go(), !!answer()]).toEqual([true, null, true])
  mac['now'] = now(work('a', { state: 'needs-you', wait: wait({ kind: 'question' }) }))
  await later(3000)
  expect(answer()).toBeTruthy()
  mac['now'] = now(work('a', { state: 'stopped', alive: false }))
  await later(3000)
  expect([!!card(), go()]).toEqual([true, null])
  // That Claude failed is said once: here by the conversation, elsewhere by what it waits for.
  const cards = (): number => document.querySelectorAll('main > .ph-work').length
  const failed = (why: 'limit' | 'login') => work('a', { state: 'needs-you', wait: wait({ kind: 'turn-end', why, text: 'Se ha parado: has llegado al límite de Claude' }) })
  mac['now'] = now(failed('limit'))
  await later(3000)
  expect([cards(), !!go()]).toEqual([1, true])
  await then(asked, said)
  expect([cards(), document.querySelector('.ph-asks')!.textContent, !!screen.getByRole('button', { name: 'Sigue' })]).toEqual([1, 'Se ha parado: has llegado al límite de Claude', true])
  mac['now'] = now(failed('login'))
  await later(3000)
  expect([card()!.textContent, screen.queryByRole('button', { name: 'Sigue' })]).toEqual([expect.stringMatching(/entra desde Atril, en tu Mac\.$/), null])
  // With nothing wrong, what waits is there whatever it is.
  mac['now'] = now(work('a', { state: 'needs-you', wait: wait({ kind: 'turn-end', idle: true }) }))
  await then(asked)
  expect(answer()).toBeTruthy()
  // A command it was sent is there once, as what it ran.
  mac['now'] = now(work('a', { state: 'done' }))
  await then(asked)
  type('!ls  -a')
  await press('Enviar')
  expect(document.querySelectorAll('.ph-me.going')).toHaveLength(1)
  await then(asked, event('11', 'ran', { command: 'ls -a' }), event('12', 'failed'))
  expect([document.querySelectorAll('.ph-me.going').length, !!card()]).toEqual([0, true])
  expect(readFileSync(join(__dirname, 'page.css'), 'utf8')).toMatch(/\.ch-ev summary,\n\.ph-work summary \{\n {2}min-height: 44px/)
})

it('a conversation is compacted from the phone', async () => {
  const at = (over: Partial<PhoneWork>) => (mac['now'] = now(work('a', over)))
  const under = (): HTMLElement | null => document.querySelector('.ph-under')
  const icon = (): HTMLElement => screen.getByRole('button', { name: /^Compactar la conversación/ })
  at({ runs: {} })
  mac['page'] = pageOf([])
  mac['context'] = { ok: { percent: 82, window: 200_000 } }
  await boot()
  await press('Work a')
  expect([under()!.textContent, under()!.previousElementSibling!.className]).toEqual(['Por defecto', 'ph-box'])
  expect([icon().getAttribute('aria-label'), icon().className]).toEqual(['Compactar la conversación, llena al 82 %', 'ctx-icon near'])
  fireEvent.click(icon())
  expect(under()!.textContent).toBe('Por defectoLlena al 82 %Compactarcuando acabe su turno')

  // With each look; what does not come leaves what was known.
  at({ runs: { model: 'opus', effort: 'high' }, state: 'done' })
  mac['context'] = { silent: true }
  await later(3000)
  expect(calls('context')).toEqual([['a'], ['a']])
  expect(under()!.textContent).toBe('Opus · AltoLlena al 82 %Compactar')

  let done: (s: Said<unknown>) => void = () => undefined
  mac['compact'] = () => new Promise((r) => (done = r))
  await press('Compactar')
  expect(calls('compact')).toEqual([['a']])
  expect((screen.getByRole('button', { name: 'Compactando…' }) as HTMLButtonElement).disabled).toBe(true)
  const looked = calls('now').length
  await act(async () => done({ ok: { error: 'Not now.' } }))
  expect([screen.getByRole('alert').textContent, under()!.textContent, calls('now').length]).toEqual(['Not now.', 'Opus · Alto', looked + 1])
  fireEvent.click(icon())
  await press('Compactar')
  expect(screen.getByRole('alert').textContent).toBe('')
  await act(async () => done({ silent: true }))
  expect(screen.getByRole('alert').textContent).toMatch(/^Tu Mac no ha respondido/)
  // What is written next takes its words away.
  mac['write'] = { ok: { ok: true } }
  type('Go on')
  await press('Enviar')
  expect(screen.getByRole('alert').textContent).toBe('')
  mac['compact'] = { ok: { ok: true } }
  fireEvent.click(icon())
  await press('Compactar')
  expect([screen.getByRole('alert').textContent, under()!.textContent]).toEqual(['', 'Opus · Alto'])

  mac['compact'] = () => new Promise((r) => (done = r))
  fireEvent.click(icon())
  await press('Compactar')
  // Another work is not being compacted.
  mac['now'] = now(work('a', { runs: { model: 'opus', effort: 'high' }, state: 'done' }), work('b', { state: 'done' }))
  await later(3000)
  act(() => history.back())
  await later(500)
  await press('Work b')
  fireEvent.click(icon())
  expect(screen.getByRole('button', { name: 'Compactar' })).toBeTruthy()
  await act(async () => done({ ok: { ok: true } }))
  act(() => history.back())
  await later(500)
  await press('Work a')

  at({ runs: { model: 'default', effort: 'high' } })
  await later(3000)
  expect(under()!.textContent).toBe('Alto')
  at({ runs: { model: 'opus', effort: 'max', permanent: 20 } })
  await later(3000)
  expect(under()!.textContent).toBe('Opus · Permanente')
  // A review says no model; a question of one choice takes the box and its line, and nobody there, the line.
  at({})
  await later(3000)
  expect([under()!.textContent, !!icon()]).toEqual(['', true])
  const question = (multiSelect: boolean) => wait({ kind: 'question', questions: [{ question: 'Which?', header: '', options: [], multiSelect }] })
  at({ state: 'needs-you', wait: question(false) })
  await later(3000)
  expect(under()).toBeNull()
  at({ state: 'needs-you', wait: question(true) })
  await later(3000)
  expect(under()).not.toBeNull()
  at({ state: 'stopped', alive: false })
  await later(3000)
  expect([under(), !!screen.getByRole('textbox')]).toEqual([null, true])
  const css = readFileSync(join(__dirname, 'page.css'), 'utf8')
  expect(css).toMatch(/\n\.ctx-icon \{[^}]*width: 44px;\s*height: 44px;[^}]*color: var\(--sub\)/)
  expect(css).toMatch(/\n\.ctx-icon\.near \{\s*color: var\(--you-text\)/)
})

it('what was being written is still there', async () => {
  mac['now'] = now(work('a'), work('b'))
  mac['page'] = pageOf([])
  const box = (): string => (screen.getByRole('textbox') as HTMLTextAreaElement).value
  await boot()
  await press('Work a')
  type('Half a')
  await goBack(() => history.back())
  await press('Work b')
  expect(box()).toBe('')
  // Closed and opened again, in the same conversation.
  cleanup()
  history.replaceState({ work: 'a' }, '', `/${OWN}`)
  render(<Phone />)
  await later(0)
  expect(box()).toBe('Half a')
  // Not sent, it stays and why is said.
  for (const [answer, why] of [
    [{ ok: { error: 'Its agent is gone.' } }, /^Its agent is gone\.$/],
    [{ ok: { changed: true } }, /^Ha cambiado mientras escribías/],
    [{ silent: true }, /no sé si ha llegado/]
  ] as const) {
    mac['write'] = answer
    await press('Enviar')
    expect(screen.getByRole('alert').textContent).toMatch(why)
    expect([box(), shown()]).toEqual(['Half a', []])
  }
  mac['write'] = { ok: { ok: true } }
  await press('Enviar')
  expect([box(), screen.getByRole('alert').textContent, Object.keys(localStorage)]).toEqual(['', '', []])
  cleanup()

  // The words for a question too, however one leaves it; and they go once they are sent.
  const q = asking([option('No'), option('Yes (Recommended)')])
  mac['now'] = waiting(q)
  mac['answer'] = { ok: { ok: true } }
  await boot()
  await press('Otra…')
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'By SMS' } })
  await press('Work a')
  expect(box()).toBe('By SMS')
  mac['now'] = waiting({ ...q, since: ago(0) })
  await later(3000)
  expect(box()).toBe('By SMS')
  await press('Contestar')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, other: 'By SMS' })
  expect(Object.keys(localStorage)).toEqual([])
  cleanup()
  history.replaceState({ work: 'a' }, '', `/${OWN}`)
  mac['now'] = now(work('a'), work('b'))

  // A phone that keeps nothing still writes.
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('refused')
  })
  render(<Phone />)
  await later(0)
  type('Go')
  expect(box()).toBe('Go')
  // It keeps again: what is written now is what is seen.
  vi.restoreAllMocks()
  type('Go on')
  expect(box()).toBe('Go on')
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('refused')
  })
  type('Again')
  expect(box()).toBe('')
})

it('a task is started from the phone', async () => {
  mac['now'] = now(work('a', { project: 'mail', at: ago(5) }), work('b', { project: 'shop' }))
  mac['page'] = pageOf([])
  mac['projects'] = { silent: true }
  await boot()
  await press('Nueva tarea')
  const start = (): HTMLButtonElement => screen.getByRole('button', { name: 'Empezar' })
  const what = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: '¿Qué hay que hacer?' })
  const projects = (): string[] => within(screen.getByRole('group', { name: 'En qué proyecto' })).getAllByRole('button').map((b) => b.textContent!).slice(0, -1)
  const project = (): string | undefined => screen.queryByRole('button', { pressed: true })?.textContent
  const why = (): string => screen.getByRole('alert').textContent!
  expect(why()).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.Volver a intentar')
  expect([projects(), start().disabled]).toEqual([[], true])
  mac['projects'] = { ok: { error: 'Damaged' } }
  await press('Volver a intentar')
  expect(why()).toMatch(/^Damaged/)
  mac['projects'] = { ok: [{ id: 'mail', ok: true }, { id: 'old', ok: false }, { id: 'shop', ok: true }] }
  await press('Volver a intentar')
  expect(screen.queryByRole('alert')).toBeNull()
  // That of the work that moved last, till another is picked.
  expect([project(), projects(), start().disabled]).toEqual(['shop', ['mail', 'shop'], true])
  fireEvent.change(what(), { target: { value: ' ' } })
  expect(start().disabled).toBe(true)
  fireEvent.change(what(), { target: { value: ' Say it in the cart ' } })
  await press('mail')

  mac['start'] = { ok: { error: 'Your copy has changes.', own: true } }
  await press('Empezar')
  expect(calls('start')).toEqual([[false, 'mail', 'Say it in the cart']])
  expect(why()).toBe('Your copy has changes.En su propia carpeta')
  mac['start'] = { ok: { error: 'Gone', own: false } }
  await settled()
  expect(fireEvent.submit(start())).toBe(false)
  await later(0)
  expect(why()).toBe('Gone')
  let started: (s: Said<unknown>) => void = () => undefined
  mac['start'] = () => new Promise((done) => (started = done))
  await press('Empezar')
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => started({ silent: true }))
  // Closed and opened again: nothing of it is lost.
  cleanup()
  render(<Phone />)
  await later(0)
  expect([what().value, project()]).toEqual([' Say it in the cart ', 'mail'])
  mac['start'] = { silent: true }
  await press('Empezar')
  expect(why()).toBe('Tu Mac no ha respondido: mira los trabajos antes de empezarla otra vez.')
  mac['start'] = { ok: { error: 'Your copy has changes.', own: true } }
  await press('Empezar')
  mac['start'] = { ok: { work: 'n' } }
  mac['now'] = now(work('n', { project: 'mail' }), work('b', { project: 'shop', at: ago(0) }))
  await press('En su propia carpeta')
  expect(calls('start').at(-1)).toEqual([true, 'mail', 'Say it in the cart'])
  await later(0)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Work n')
  // Back is the works, not the form.
  await goBack(() => history.back())
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Todo al día')
  await press('Nueva tarea')
  // Used: again that of the work that moved last.
  expect([what().value, project()]).toEqual(['', 'shop'])
  cleanup()
  localStorage.clear()

  // The only one is picked; one that is gone is not; and none is said.
  mac['now'] = now()
  for (const [ids, value] of [[['one'], 'one'], [['one', 'two'], undefined], [[], undefined]] as const) {
    mac['projects'] = { ok: ids.map((id) => ({ id, ok: true })) }
    render(<Phone />)
    await later(0)
    expect([project(), projects(), !!screen.queryByText(/^No hay proyectos/)]).toEqual([value, ids, !ids.length])
    cleanup()
  }
  // One that was picked and is gone gives its place to that of the latest work.
  localStorage.setItem('draft project', 'gone')
  mac['now'] = now(work('a', { project: 'two' }))
  mac['projects'] = { ok: ['one', 'two'].map((id) => ({ id, ok: true })) }
  render(<Phone />)
  await later(0)
  expect(project()).toBe('two')
})

it('who leaves while it is on its way finds it so', async () => {
  mac['now'] = now(work('a'), work('b'))
  mac['page'] = pageOf([])
  mac['projects'] = { ok: [{ id: 'shop-web', ok: true }] }
  let done: (s: Said<unknown>) => void = () => undefined
  const slow = () => new Promise<Said<unknown>>((r) => (done = r))
  mac['start'] = slow
  mac['write'] = slow
  mac['pause'] = slow
  const back = (): Promise<void> => goBack(() => history.back())
  const what = (): HTMLTextAreaElement => screen.getByRole('textbox') as HTMLTextAreaElement
  await boot()
  await press('Nueva tarea')
  fireEvent.change(what(), { target: { value: 'One' } })
  await press('Empezar')
  await back()
  await press('Nueva tarea')
  // Still starting: not again, nor other words over it.
  expect(['shop-web', 'Buscar otro repo'].map((name) => (screen.getByRole('button', { name }) as HTMLButtonElement).disabled)).toEqual([true, true])
  expect([(screen.getByRole('button', { name: 'Empezando…' }) as HTMLButtonElement).disabled, what().readOnly]).toEqual([true, true])
  await back()
  await press('Work b')
  await act(async () => done({ ok: { work: 'a' } }))
  await later(0)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Work b')

  type('Hi')
  await press('Enviar')
  await back()
  // Of that conversation, not of the others.
  await press('Work a')
  expect(what().readOnly).toBe(false)
  await back()
  await press('Work b')
  expect([(screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled, what().value, what().readOnly]).toEqual([true, 'Hi', true])
  await act(async () => done({ ok: { ok: true } }))
  expect([what().value, what().readOnly]).toEqual(['', false])
  expect(calls('write')).toHaveLength(1)

  await press('Pausar')
  await press('Pausar')
  expect(calls('pause')).toHaveLength(1)
  // Of that work, not of the others.
  await back()
  await press('Work a')
  const pause = (): boolean => (screen.getByRole('button', { name: 'Pausar' }) as HTMLButtonElement).disabled
  expect(pause()).toBe(false)
  await back()
  await press('Work b')
  expect(pause()).toBe(true)
  await settled()
  mac['now'] = () => new Promise(() => undefined)
  await act(async () => done({ ok: { ok: true } }))
  expect(pause()).toBe(false)
  mac['now'] = now(work('a'), work('b'))
  await back()
  await press('Nueva tarea')
  expect([what().value, calls('start').length]).toEqual(['', 1])
})

it('a conversation slow to read is not thrown away', async () => {
  mac['now'] = now(work('a'))
  let done: (s: Said<unknown>) => void = () => undefined
  mac['page'] = () => new Promise((r) => (done = r))
  await boot()
  await press('Work a')
  await later(9000)
  expect(calls('page')).toHaveLength(1)
  await act(async () => done(pageOf([said('1')])))
  expect(shown()).toEqual(['Text 1'])
  await later(3000)
  expect(calls('page')).toHaveLength(2)
})

it('what is seen of a conversation is what it says', async () => {
  const [tall, high] = [vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000), vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)]
  mac['now'] = now({ id: 'a', project: 'shop-web', title: 'Work a', alive: true, at: ago(1) })
  let read: (s: Said<unknown>) => void = () => undefined
  mac['page'] = () => new Promise((done) => (read = done))
  await boot()
  await press('Work a')
  expect(screen.getByText('shop-web')).toBeTruthy()
  expect([screen.getByText('Leyendo…').tagName, shown()]).toEqual(['P', []])
  await act(async () => read(pageOf([said('1', { kind: 'person', text: 'Look', asked: 'Which one?', shots: ['x', 'y'] }), said('2')], true, 'c1')))
  expect(shown()).toEqual(['Which one?Look2 imágenes', 'Text 2'])
  const list = screen.getByRole('main')
  expect(list.scrollTop).toBe(600)

  // Near the end it is followed; further, it is left where the person was.
  const more = async (height: number, ...ids: string[]): Promise<number> => {
    tall.mockReturnValue(height)
    mac['page'] = pageOf(ids.map((id) => said(id)), true, 'c1')
    await later(3000)
    return list.scrollTop
  }
  const scroll = (to: number): void => ((list.scrollTop = to), void fireEvent.scroll(list))
  scroll(521)
  expect(await more(1100, '2', '3')).toBe(700)
  expect(shown()).toEqual(['Which one?Look2 imágenes', 'Text 2', 'Text 3'])
  scroll(620)
  expect(await more(1200, '3', '4')).toBe(620)
  scroll(100)
  expect(await more(1300, '4', '5')).toBe(100)
  high.mockRestore()
  tall.mockRestore()

  // One that does not come leaves what there was; one that starts the same takes its place whole.
  mac['page'] = { silent: true }
  await later(3000)
  expect(shown()).toHaveLength(5)
  mac['page'] = pageOf([said('1'), said('9')])
  await later(3000)
  expect(shown()).toEqual(['Text 1', 'Text 9'])
  expect(screen.queryByRole('button', { name: 'Mensajes anteriores' })).toBeNull()
  mac['page'] = pageOf([said('20')], true, 'c9')
  await later(3000)
  expect(shown()).toEqual(['Text 20'])

  // It cannot be read by the time what was before comes; and it can again.
  mac['page'] = (_id, cursor) => (cursor ? new Promise((done) => (read = done)) : { ok: { unreadable: '' } })
  await press('Mensajes anteriores')
  await later(3000)
  await act(async () => read(pageOf([said('0')])))
  expect(screen.getByText('Esta conversación no se puede leer.')).toBeTruthy()
  mac['page'] = pageOf([])
  await later(3000)
  expect(screen.getByText('Aún no se ha dicho nada')).toBeTruthy()

  // What was sent is gone from there once the person says it, whoever else does.
  mac['write'] = { ok: { ok: true } }
  type('a b')
  await press('Enviar')
  expect(shown()).toEqual(['a b'])
  expect(screen.queryByText('Aún no se ha dicho nada')).toBeNull()
  mac['page'] = pageOf([said('1', { text: 'a b' }), said('2', { kind: 'person', text: 'ab' })])
  await later(3000)
  expect(shown()).toEqual(['a b', 'ab', 'a b'])
  mac['page'] = pageOf([said('1', { text: 'a b' }), said('2', { kind: 'person', text: 'ab' }), said('3', { kind: 'person', text: ' a\n b ' })])
  await later(3000)
  expect(shown()).toHaveLength(3)

  // What is put above moves the view by its height, also when more came below since the person last scrolled.
  const has = (id: string): number => (document.body.textContent!.includes(`Text ${id}`) ? 1 : 0)
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => 1300 + 100 * has('42') + 300 * has('40'))
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  mac['page'] = (...asked: unknown[]) => pageOf(asked[1] ? [said('40')] : [said('41')], true, 'c4')
  await later(3000)
  scroll(100)
  mac['page'] = (...asked: unknown[]) => pageOf(asked[1] ? [said('40')] : [said('41'), said('42')], true, 'c4')
  await later(3000)
  await press('Mensajes anteriores')
  expect([shown()[0], list.scrollTop]).toEqual(['Text 40', 400])
  // To the pixel, also from so near the end that what arrives below would be followed.
  mac['page'] = (...asked: unknown[]) => pageOf(asked[1] ? [said('40')] : [said('51')], true, 'c5')
  await later(3000)
  scroll(850)
  await press('Mensajes anteriores')
  expect([shown()[0], list.scrollTop]).toEqual(['Text 40', 1150])
  vi.restoreAllMocks()
})

it('two that wait do not share what is done with them', async () => {
  const q = asking([option('No'), option('Yes')])
  mac['now'] = now(work('a', { state: 'needs-you', wait: { ...q, since: ago(5) } }), work('b', { state: 'needs-you', wait: { ...q, questions: [{ ...q.questions[0]!, question: 'And by SMS?' }] } }))
  mac['answer'] = () => new Promise(() => undefined)
  await boot()
  await press(/^.+Más/)
  await settled()
  await tap(screen.getAllByRole('button', { name: 'Otra…' })[0]!)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Later' } })
  await tap(screen.getByRole('button', { name: 'Otra…' }))
  expect((screen.getAllByRole('textbox') as HTMLTextAreaElement[]).map((b) => b.value)).toEqual(['Later', ''])
  await tap(screen.getAllByRole('button', { name: 'Contestar' })[0]!)
  expect(screen.getAllByRole('group', { name: 'Lo que espera el agente' }).map((g) => g.getAttribute('aria-busy'))).toEqual(['true', 'false'])
})

it('it says how to have it as an app', async () => {
  const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Safari')
  const app = vi.fn(() => ({ matches: false }))
  vi.stubGlobal('matchMedia', app)
  const card = (): HTMLElement | null => screen.queryByRole('region', { name: 'Ten Atril como una app' })
  const names = (): (string | null)[] => screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
  kept(false)
  mac['now'] = () => new Promise(() => undefined)
  await boot()
  expect(card()).toBeNull()
  cleanup()

  // Above all the rest.
  mac['now'] = now(work('a'), work('b', { state: 'needs-you', wait: wait({ kind: 'turn-end' }) }))
  await boot()
  expect(names()).toEqual(['Ten Atril como una app', 'Work b', 'Trabajos'])
  expect(card()!.textContent).toContain('En Safari, pulsa Compartir')
  cleanup()
  agent.mockReturnValue('Mozilla/5.0 (Linux; Android 15) Chrome')
  await boot()
  expect(card()!.textContent).toContain('En el menú de Chrome (⋮)')
  cleanup()

  // Already an app.
  app.mockReturnValue({ matches: true })
  await boot()
  expect(card()).toBeNull()
  expect(app).toHaveBeenLastCalledWith('(display-mode: standalone)')
  cleanup()
  app.mockReturnValue({ matches: false })
  kept(true)
  await boot()
  expect(card()).toBeNull()
  cleanup()

  // Put away, for good.
  kept(false)
  await boot()
  await press('Ya lo tengo')
  expect(card()).toBeNull()
  cleanup()
  await boot()
  expect(card()).toBeNull()
  vi.unstubAllGlobals()
})

it('a work stopped by the limit is not told to go on', async () => {
  const until = new Date(Date.now() + 60_000).toISOString()
  mac['now'] = now(work('a', { state: 'needs-you', wait: wait({ kind: 'turn-end', why: 'limit', until, text: 'Se ha parado: has llegado al límite de Claude' }) }))
  await boot()
  const go = () => screen.queryByRole('button', { name: 'Sigue' })
  expect([go(), document.querySelector('.ph-balloon')!.textContent]).toEqual([null, expect.stringMatching(/No puede seguir hasta que se recargue el plan: (hoy|mañana)/)])
  await later(60_000)
  expect(go()).toBeTruthy()
})

it('a compact refusal waits for who went elsewhere', async () => {
  mac['now'] = now(work('c', { runs: {}, state: 'done' }), work('d', { runs: {}, state: 'done' }))
  mac['page'] = pageOf([])
  mac['context'] = { ok: null }
  let done: (s: Said<unknown>) => void = () => undefined
  mac['compact'] = () => new Promise((r) => (done = r))
  await boot()
  await press('Work c')
  fireEvent.click(screen.getByRole('button', { name: /^Compactar la conversación/ }))
  await press('Compactar')
  act(() => history.back())
  await later(500)
  await press('Work d')
  await act(async () => done({ ok: { error: 'Not now.' } }))
  expect(screen.getByRole('alert').textContent).toBe('')
  act(() => history.back())
  await later(500)
  await press('Work c')
  expect(screen.getByRole('alert').textContent).toBe('Not now.')
})

it('a refusal in one work is measured against its own reading', async () => {
  const context = (percent: number) => (mac['context'] = { ok: { percent, window: 200_000 } })
  mac['now'] = now(work('f', { runs: {}, state: 'done' }), work('g', { runs: {}, state: 'done' }))
  mac['page'] = pageOf([])
  mac['compact'] = { ok: { error: 'Not now.' } }
  await boot()
  const refuse = async (title: string, percent: number): Promise<void> => {
    context(percent)
    await press(title)
    fireEvent.click(screen.getByRole('button', { name: /^Compactar la conversación/ }))
    await press('Compactar')
    act(() => history.back())
    await later(500)
  }
  await refuse('Work f', 40)
  await refuse('Work g', 90)
  context(40)
  await press('Work f')
  await later(3000)
  expect(screen.getByRole('alert').textContent).toBe('Not now.')
})

it('what was picked for one question does not count for the next', async () => {
  const ask = (question: string) => (mac['now'] = waiting(asking([option('Yes', { preview: '[ y ]' }), option('No')], { question })))
  const picked = (): boolean[] => radios().map((r) => r[1])
  ask('Tell by mail too?')
  await boot()
  await tap(screen.getAllByRole('radio')[1]!)
  expect(picked()).toEqual([false, true])
  ask('And by SMS?')
  await later(3000)
  expect(picked()).toEqual([false, false])
})

it('a refused compaction goes once it was compacted or the agent works', async () => {
  const at = (state: 'done' | 'working') => (mac['now'] = now(work('e', { runs: {}, state })))
  at('done')
  mac['page'] = pageOf([])
  mac['context'] = { ok: { percent: 82, window: 200_000 } }
  mac['compact'] = { ok: { error: 'Not now.' } }
  await boot()
  await press('Work e')
  const refuse = async (): Promise<void> => {
    fireEvent.click(screen.getByRole('button', { name: /^Compactar la conversación/ }))
    await press('Compactar')
    await later(3000)
    expect(screen.getByRole('alert').textContent).toBe('Not now.')
  }
  const said = async (): Promise<string> => {
    await later(3000)
    await later(0)
    return screen.getByRole('alert').textContent!
  }
  // Compacted from the Mac: the reading drops, or there is none until the next answer.
  for (const after of [{ percent: 20, window: 200_000 }, null]) {
    mac['context'] = { ok: { percent: 82, window: 200_000 } }
    await later(3000)
    await refuse()
    mac['context'] = { ok: after }
    expect(await said()).toBe('')
  }
  mac['context'] = { ok: { percent: 82, window: 200_000 } }
  await later(3000)
  await refuse()
  at('working')
  expect(await said()).toBe('')
})
