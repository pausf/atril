// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait } from '../../preload/api'
import type { PhoneNow, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const HEX = (c: string, n: number): string => c.repeat(n)
const OWN = `#${HEX('a', 32)}.${HEX('b', 64)}`
const CODE = `#c.${HEX('c', 32)}.${HEX('d', 64)}`
const T0 = new Date('2026-12-27T10:00:00').getTime()
const ago = (min: number): number => T0 / 1000 - min * 60

/** What the Mac answers to each thing; a function is asked each time. */
let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
let hidden = false
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  hidden = false
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  mac = { now: { ok: { works: [], lang: 'es' } } }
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
const now = (...works: PhoneWork[]): { ok: PhoneNow } => ({ ok: { works, lang: 'es' } })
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
  expect(screen.getByRole('status').textContent).toBe('Tu Mac no responde. ¿Está encendido, con Atril abierto y en esta misma Wi-Fi?')
  mac['hello'] = { ok: { id: HEX('a', 32), key: HEX('b', 64) } }
  await later(3000)
  expect(screen.getByText('Work a')).toBeTruthy()
  cleanup()

  mac['hello'] = { late: 0 }
  await boot(CODE)
  expect(screen.getByRole('status').textContent).toMatch(/^El reloj de este móvil/)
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
    work('new', { state: 'needs-you', wait: wait({ kind: 'question', since: ago(2), questions: [q], next: 0 }), at: ago(90) }),
    work('old', { state: 'needs-you', wait: wait({ kind: 'permission', since: ago(5), permission: { tool: 'Bash', summary: 'npm i' } }), at: ago(1) }),
    work('gone', { state: 'stopped', alive: false, at: ago(3) }),
    work('fast', { at: ago(0) })
  )
  await boot()
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Te esperan', 'En marcha', 'El resto'])
  expect(titles('Te esperan')).toEqual(['Work oldhace 5 min', 'Work newhace 2 min'])
  expect(titles('En marcha')).toEqual(['Work fastahora', 'Work runhace 9 min'])
  expect(titles('El resto')).toEqual(['Work gonehace 3 min', 'Work donehace 50 min'])
  expect(screen.getByText('Tell by mail too?')).toBeTruthy()
  expect(screen.getByText('Quiere usar Bash')).toBeTruthy()
  expect(screen.getByText('npm i').tagName).toBe('PRE')
  expect(screen.getByText('Edits cart.ts')).toBeTruthy()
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
  expect(screen.queryByRole('region', { name: 'Te esperan' })).toBeNull()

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
  cleanup()
  await later(10_000)
  expect(calls('now')).toHaveLength(n + 3)
})

it('without the Mac it says how old this is', async () => {
  mac['now'] = now(work('a'))
  await boot()
  const line = (): string => screen.getByRole('status').textContent!
  expect(line()).toBe('')
  mac['now'] = { silent: true }
  await later(3000)
  expect(line()).toMatch(/^Tu Mac no responde\. Esto es de las 10:00/)
  expect(screen.getByText('Work a')).toBeTruthy()
  // Just opened again, the Mac may be some seconds ahead: that is no clock to put right.
  mac['now'] = () => ({ late: Date.now() + 60_000 })
  await later(3000)
  expect(line()).toMatch(/^Tu Mac no responde/)
  mac['now'] = () => ({ late: Date.now() - 60_001 })
  await later(3000)
  expect(line()).toMatch(/^El reloj de este móvil y el del Mac no van a la par/)
  mac['now'] = now(work('b'))
  await later(3000)
  expect(line()).toBe('')
  expect(screen.queryByText('Work a')).toBeNull()
})

const option = (label: string, over = {}) => ({ label, description: '', ...over })
const asking = (options: ReturnType<typeof option>[], over = {}) => wait({ kind: 'question', since: ago(1), questions: [{ question: 'Tell by mail too?', header: '', options, multiSelect: false, ...over }] })
const waiting = (w: AgentWait): { ok: PhoneNow } => now(work('a', { state: 'needs-you', wait: w }))
const press = async (name: string): Promise<void> => (fireEvent.click(screen.getByRole('button', { name })), void (await later(0)))
const buttons = (): (string | null)[] => screen.queryAllByRole('button').map((b) => b.textContent)
const radios = (): [string | null, boolean][] => (screen.queryAllByRole('radio') as HTMLInputElement[]).map((r) => [r.closest('label')!.textContent, r.checked])

it('a question is answered from the list', async () => {
  const q = asking([option('No'), option('Yes (Recommended)', { description: 'In the cart too' })])
  mac['now'] = waiting(q)
  mac['answer'] = { ok: { ok: true } }
  await boot()
  expect(radios()).toEqual([['No', false], ['YesRecomendadaIn the cart too', true], ['Otra…', false]])
  await press('Contestar')
  expect(calls('answer')).toEqual([['a', q, { question: 0, option: 1 }]])
  expect(screen.getByText('Enviado')).toBeTruthy()
  cleanup()

  // Another option, and the person's own words, that are not sent empty.
  await boot()
  fireEvent.click(screen.getAllByRole('radio')[0]!)
  await press('Contestar')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, option: 0 })
  cleanup()
  await boot()
  fireEvent.click(screen.getAllByRole('radio')[2]!)
  const send = (): HTMLButtonElement => screen.getByRole('button', { name: 'Contestar' })
  expect(send().disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: '  ' } })
  expect(send().disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Tu respuesta' }), { target: { value: ' Only by SMS ' } })
  await press('Contestar')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 0, other: 'Only by SMS' })
  cleanup()

  // With none recommended nothing is picked, and one with sketches shows that of the one picked and takes no words.
  mac['now'] = waiting(asking([option('A', { preview: '[ box ]' }), option('B')]))
  await boot()
  expect(radios()).toEqual([['A', false], ['B', false]])
  expect(send().disabled).toBe(true)
  expect(screen.queryByText('[ box ]')).toBeNull()
  fireEvent.click(screen.getAllByRole('radio')[0]!)
  expect(screen.getByText('[ box ]')).toBeTruthy()
  cleanup()

  for (const w of [asking([option('A')], { multiSelect: true }), asking([])]) {
    mac['now'] = waiting(w)
    await boot()
    expect([screen.getByText('Esta se contesta en tu Mac.').tagName, buttons()]).toEqual(['P', []])
    cleanup()
  }
  // The second of a call; and with all of them answered there is nothing to press.
  const two = { ...q, questions: [...q.questions, { ...q.questions[0]!, question: 'And by SMS?' }], next: 1 }
  mac['now'] = waiting(two)
  await boot()
  expect(screen.getByText('And by SMS?')).toBeTruthy()
  await press('Contestar')
  expect(calls('answer').at(-1)![2]).toEqual({ question: 1, option: 1 })
  mac['now'] = waiting({ ...two, next: 2 })
  await later(3000)
  expect([screen.getByText('Enviado').tagName, buttons()]).toEqual(['P', []])
  cleanup()

  const may = wait({ kind: 'permission', permission: { tool: 'Bash', summary: 'npm i\nnpm test' } })
  mac['now'] = waiting(may)
  await boot()
  expect(screen.getByText(/npm test/).textContent).toBe('npm i\nnpm test')
  expect(buttons()).toEqual(['Denegar', 'Permitir'])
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

it('an answer that does not land is said', async () => {
  const q = asking([option('No'), option('Yes')])
  mac['now'] = waiting(q)
  let done: (s: Said<unknown>) => void = () => undefined
  mac['answer'] = () => new Promise((r) => (done = r))
  await boot()
  fireEvent.click(screen.getAllByRole('radio')[0]!)
  await press('Contestar')
  // On its way: not twice.
  expect(screen.getByRole('group', { name: 'Lo que espera el agente' }).getAttribute('aria-busy')).toBe('true')
  expect((screen.getByRole('button', { name: 'Enviando…' }) as HTMLButtonElement).matches(':disabled')).toBe(true)
  const n = calls('now').length
  await act(async () => done({ ok: { error: 'Its agent is gone.' } }))
  expect(calls('now')).toHaveLength(n + 1)
  expect(screen.getByRole('alert').textContent).toBe('Its agent is gone.Volver a intentar')
  expect(radios().map((r) => r[1])).toEqual([true, false, false])
  await press('Volver a intentar')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(calls('answer')).toHaveLength(2)
  await act(async () => done({ silent: true }))
  expect(screen.getByRole('alert').textContent).toMatch(/^Tu Mac no ha respondido: no sé si ha llegado/)
  await press('Volver a intentar')
  await act(async () => done({ error: 'Odd' }))
  expect(screen.getByRole('alert').textContent).toMatch(/^Odd/)

  // It waits for something else by now: that is shown, with nothing picked for it.
  mac['now'] = waiting(asking([option('Yes'), option('No')], { question: 'Delete it all?' }))
  await press('Contestar')
  await act(async () => done({ ok: { changed: true } }))
  const told = 'Ha cambiado mientras mirabas: esto es lo que pide ahora.'
  expect(screen.getByText(told)).toBeTruthy()
  expect(screen.getByText('Delete it all?')).toBeTruthy()
  expect(radios().map((r) => r[1])).toEqual([false, false, false])
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(screen.getAllByRole('radio')[1]!)
  // Reminded of it is not another question: what was picked stays.
  mac['now'] = waiting({ ...asking([option('Yes'), option('No')], { question: 'Delete it all?' }), idle: true })
  await later(3000)
  expect(radios().map((r) => r[1])).toEqual([false, true, false])
  await press('Contestar')
  expect(screen.queryByText(told)).toBeNull()

  // It lands: the work leaves those that wait as soon as the Mac says so.
  mac['now'] = now(work('a', { line: 'Goes on' }))
  await act(async () => done({ ok: { ok: true } }))
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['En marcha'])
})
