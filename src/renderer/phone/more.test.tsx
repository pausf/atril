// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrItem } from '../../preload/api'
import type { PhoneMore, PhoneNotice, PhonePodCount, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { closesDialogs } from './test-helpers'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const T0 = new Date('2026-12-28T10:00:00').getTime()

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
let hidden = false
const work = (id: string, over: Partial<PhoneWork> = {}): PhoneWork => ({ id, project: 'shop-web', title: `Work ${id}`, alive: true, state: 'working', at: T0 / 1000 - 60, ...over })
const now = (...works: PhoneWork[]) => ({ ok: { works, bots: [], lang: 'es' } })
const at = (day: string): string => new Date(`${day}:00`).toISOString()
const WELL: PhoneMore = {
  notices: { unread: 2 },
  tests: { works: 2, pass: 12, fail: 0 },
  board: { at: { a: 'doing', b: 'test', c: 'doing', d: 'done' } },
  plan: { now: { pct: 34, resetsAt: at('2026-12-28T21:00') }, week: { pct: 141, resetsAt: null } }
}
const UP: PhonePodCount = { well: 18, down: 1 }
closesDialogs()
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  hidden = false
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  mac = {
    now: now(work('a'), work('b'), work('c'), work('d')),
    more: { ok: WELL },
    'pods-count': { ok: UP },
    mrs: { ok: { lists: { connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] }, scores: {} } },
    projects: { ok: [{ id: 'shop-web', ok: true, own: true }, { id: 'mail', ok: true, own: false }, { id: 'old', ok: false, own: true }] },
    repos: { ok: { repos: [] } },
    page: { ok: { messages: [], more: false, cursor: '' } },
    context: { ok: null },
    changes: { ok: [] }
  }
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
  // The home is under whatever a test begins on.
  history.pushState(null, '')
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const press = async (name: string | RegExp, on: Pick<typeof screen, 'getByRole'> = screen): Promise<void> => {
  await later(500)
  fireEvent.click(on.getByRole('button', { name }))
  await later(500)
}
const boot = async (state: object | null = null): Promise<void> => {
  history.replaceState(state, '')
  render(<Phone />)
  await later(500)
}
const goBack = async (): Promise<void> => {
  act(() => history.back())
  await later(500)
}
const title = (): string => screen.getAllByRole('heading', { level: 1 })[0]!.textContent!
const bar = () => within(screen.getByRole('navigation'))
const current = () => bar().getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page').map((b) => b.textContent)
const sheet = (): HTMLElement | null => screen.queryByRole('dialog', { name: 'Nueva tarea' })
const seenAgain = async (): Promise<void> => {
  hidden = true
  fireEvent(document, new Event('visibilitychange'))
  hidden = false
  fireEvent(document, new Event('visibilitychange'))
  await later(500)
}

it('three places and a new task', async () => {
  mac['now'] = now(work('a', { state: 'needs-you' }), work('b'))
  await boot()
  expect(bar().getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Inicio1 te espera', 'MR', 'Más', 'Nueva tarea'])
  expect([current(), calls('more')]).toEqual([['Inicio1 te espera'], []])
  expect(bar().getAllByRole('button').filter((b) => !b.querySelector('svg')!.innerHTML)).toEqual([])
  const out = vi.spyOn(history, 'back')
  await press(/^Inicio/, bar())
  expect(out).not.toHaveBeenCalled()
  const steps = history.length
  await press('Más', bar())
  expect([current(), title(), history.length]).toEqual([['Más'], 'Más', steps + 1])
  // Where one already is, nothing; from one to the other, no step more.
  await press('Más', bar())
  await press('MR', bar())
  expect([current(), title(), history.length]).toEqual([['MR'], 'MR', steps + 1])
  await press('Más', bar())
  expect([current(), history.length]).toEqual([['Más'], steps + 1])
  await goBack()
  expect([current(), title()]).toEqual([['Inicio1 te espera'], '1 te espera'])
  await press('Más', bar())
  await press(/^Inicio/)
  expect([current(), history.state]).toEqual([['Inicio1 te espera'], null])
  await press(/^Inicio/)
  expect(current()).toEqual(['Inicio1 te espera'])

  // It finds as the home does.
  await press('Más', bar())
  await press('Buscar')
  expect([!!screen.getByRole('searchbox'), screen.queryByRole('navigation')]).toEqual([true, null])
  await goBack()
  for (const state of [{ work: 'a' }, { all: true }, { bot: 'x' }, { search: true }, { more: true, list: 'notices' }, { more: true, list: 'pods' }, { more: true, list: 'tests' }, { more: true, list: 'board' }]) {
    cleanup()
    mac = { ...mac, bot: { silent: true }, notices: { ok: [] }, pods: { silent: true }, tests: { ok: [] }, 'read-notices': { ok: true } }
    await boot(state)
    expect([state, screen.queryByRole('navigation')]).toEqual([state, null])
  }
})

it('a task is asked for over what was on screen', async () => {
  mac['now'] = now(work('a', { project: 'mail' }), work('b', { at: 1 }))
  await boot()
  await press('Más', bar())
  await press('Nueva tarea')
  // Over «More», that is still there.
  expect([!!sheet(), title(), (sheet() as HTMLDialogElement).open]).toEqual([true, 'Más', true])
  const on = within(sheet()!)
  const what = (): HTMLTextAreaElement => within(sheet()!).getByRole('textbox', { name: '¿Qué hay que hacer?' })
  const picked = () => within(sheet()!).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)
  const start = (): HTMLButtonElement => within(sheet()!).getByRole('button', { name: 'Empezar' })
  expect(within(on.getByRole('group', { name: 'En qué proyecto' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['shop-web', 'mail', 'Buscar otro repo'])
  expect([picked(), start().disabled]).toEqual([['mail'], true])
  const apart = 'Se hace aparte: no toca lo que tengas a medias.'
  expect(on.queryByText(apart)).toBeNull()
  // Another work moves meanwhile: what was picked is not changed under the finger.
  mac['now'] = now(work('b'), work('a', { project: 'mail', at: 1 }))
  await later(3000)
  expect(picked()).toEqual(['mail'])
  // Without the Mac it says so here too: what is under it is dimmed.
  act(() => void window.dispatchEvent(new Event('offline')))
  expect(sheet()!.querySelector('[role=status]')!.textContent).toMatch(/^Reconectando/)
  await later(3000)
  expect(sheet()!.querySelector('[role=status]')!.textContent).toBe('')
  await press('shop-web', on)
  expect([picked(), !!on.getByText(apart)]).toEqual([['shop-web'], true])
  fireEvent.change(what(), { target: { value: 'Say it' } })
  // What «Empezar» does, in grey.
  expect(within(sheet()!).getByText('Lo que empieces sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar').className).toBe('ph-hint')

  // Whatever closes it leaves what was written, and the focus where it was opened from.
  const shut = async (how: () => void): Promise<void> => {
    act(how)
    await later(500)
    expect([sheet(), title(), document.activeElement]).toEqual([null, 'Más', bar().getByRole('button', { name: 'Nueva tarea' })])
    await press('Nueva tarea')
    expect([what().value, picked()]).toEqual(['Say it', ['shop-web']])
  }
  await shut(() => void fireEvent.click(sheet()!))
  await shut(() => void fireEvent.click(within(sheet()!).getByRole('button', { name: 'Cancelar' })))
  await shut(() => void (sheet() as HTMLDialogElement).close())
  await shut(() => history.back())
  // A press inside is not one on the background.
  fireEvent.click(what())
  await later(500)
  expect(sheet()).toBeTruthy()
  // With the page.
  cleanup()
  render(<Phone />)
  await later(500)
  expect([what().value, picked(), title()]).toEqual(['Say it', ['shop-web'], 'Más'])

  // Another repo: the search, and back with it picked.
  mac['open'] = { ok: { id: 'docs' } }
  await press('Buscar otro repo')
  expect([sheet(), screen.getByRole<HTMLInputElement>('searchbox').value]).toEqual([null, ''])
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'https://github.com/acme/docs' } })
  mac['projects'] = { ok: ['shop-web', 'mail', 'docs'].map((id) => ({ id, ok: true, own: false })) }
  await press('Descargar este repo')
  expect([title(), what().value, picked()]).toEqual(['Más', 'Say it', ['docs']])

  // A refusal, in it; then its conversation, and back is where one was.
  mac['start'] = { ok: { error: 'Your copy has changes.', own: true } }
  await press('Empezar')
  expect(within(sheet()!).getByRole('alert').textContent).toBe('Your copy has changes.En su propia carpeta')
  mac['start'] = { ok: { work: 'a' } }
  await press('En su propia carpeta')
  expect(calls('start')).toEqual([[false, 'docs', 'Say it'], [true, 'docs', 'Say it']])
  expect([sheet(), title()]).toEqual([null, 'Work a'])
  await goBack()
  expect([sheet(), title()]).toEqual([null, 'Más'])
  // What was picked was started with: again that of the work that moved last.
  await press('Nueva tarea')
  expect([what().value, picked()]).toEqual(['', ['shop-web']])

  // Closed while it starts, nobody is brought anywhere.
  let started: (s: Said<unknown>) => void = () => undefined
  mac['start'] = () => new Promise((done) => (started = done))
  fireEvent.change(what(), { target: { value: 'Two' } })
  await press('Empezar')
  await goBack()
  await act(async () => started({ ok: { work: 'a' } }))
  await later(500)
  expect(title()).toBe('Más')
})

it('the project picked is in sight', async () => {
  const seen = vi.fn()
  Element.prototype.scrollIntoView = function (o) {
    seen(this.textContent, o)
    return Promise.resolve() as never
  }
  await boot()
  await press('Nueva tarea')
  expect(seen.mock.calls).toEqual([['shop-web', { block: 'nearest' }]])
  await press('mail')
  expect([seen.mock.calls.length, !!sheet()]).toEqual([2, true])
})

it('the sheet says that it reads the projects, and is not there without a key', async () => {
  let land: (s: Said<unknown>) => void = () => undefined
  mac['projects'] = () => new Promise((done) => (land = done))
  await boot({ fresh: true })
  const reads = (): boolean => !!within(sheet()!).queryByText('Leyendo…')
  expect(reads()).toBe(true)
  await act(async () => land({ silent: true }))
  expect([reads(), !!within(sheet()!).getByRole('alert')]).toEqual([false, true])
  mac['projects'] = { ok: [{ id: 'mail', ok: true, own: false }] }
  await press('Volver a intentar')
  expect([reads(), within(sheet()!).queryByRole('alert')]).toEqual([false, null])
  cleanup()
  history.replaceState(null, '', '/')
  localStorage.clear()
  await boot({ fresh: true })
  expect(sheet()).toBeNull()
})

const row = (name: string): HTMLElement => screen.getByRole('heading', { level: 3, name }).closest('li')!
const says = (name: string): string => [...row(name).querySelectorAll('p')].map((p) => p.textContent).join(' / ')
const opens = (name: string): boolean => !!within(row(name)).queryByRole('button')

it('more says how each thing is', async () => {
  let land: (s: Said<unknown>) => void = () => undefined
  let count: (s: Said<unknown>) => void = () => undefined
  mac['more'] = () => new Promise((done) => (land = done))
  mac['pods-count'] = () => new Promise((done) => (count = done))
  await boot({ more: true })
  expect([calls('more'), calls('pods-count')]).toEqual([[[]], [[]]])
  const rows = ['Avisos', 'Pods', 'Tests', 'Tablero']
  expect(rows.map((r) => [says(r), opens(r)])).toEqual(rows.map(() => ['Leyendo…', true]))
  const plan = (): HTMLElement => screen.getByRole('region', { name: 'Tu plan de Claude' })
  expect(plan().textContent).toBe('Tu plan de ClaudeLeyendo…')
  await act(async () => land({ ok: WELL }))
  // The pods come apart: a cluster that does not answer keeps nothing else waiting.
  expect(rows.map(says)).toEqual(['2 sin leer', 'Leyendo…', '12 pasan / 0 fallan', '2 en progreso · 1 en test'])
  await act(async () => count({ ok: UP }))
  expect(rows.map(says)).toEqual(['2 sin leer', '18 bien / 1 caído', '12 pasan / 0 fallan', '2 en progreso · 1 en test'])
  expect(rows.map((r) => row(r).querySelector('p + p, .ph-bad')?.className)).toEqual([undefined, 'ph-bad', '', undefined])
  // What is left, never less than nothing, and when it fills up again.
  expect([...plan().querySelectorAll('li')].map((l) => l.textContent)).toEqual(['AhoraQueda 66 %se recarga hoy 21:00', 'SemanaQueda 0 %'])
  expect([...plan().querySelectorAll<HTMLElement>('li i')].map((i) => i.style.width)).toEqual(['34%', '100%'])
  expect(says('Tu Mac')).toBe('Conectado · Atril abierto')

  // Each 30 s, on coming back, and only while it is looked at.
  mac['pods-count'] = { ok: { well: 1, down: 2 } }
  mac['more'] = { ok: { ...WELL, notices: { unread: 0 }, tests: { works: 1, pass: 1, fail: 1 }, plan: { ...WELL.plan, since: new Date('2026-12-28T09:40:00').getTime() } } }
  await later(29_999)
  expect(calls('more')).toHaveLength(1)
  await later(1)
  expect(calls('more')).toHaveLength(2)
  expect(rows.slice(0, 3).map(says)).toEqual(['Todo leído', '1 bien / 2 caídos', '1 pasa / 1 falla'])
  expect(['Pods', 'Tests'].map((r) => row(r).querySelector('p + p')!.className)).toEqual(['ph-bad', 'ph-bad'])
  expect(plan().textContent).toMatch(/Es de hace 20 min\.$/)
  mac['pods-count'] = { ok: { well: 1, down: 0 } }
  await seenAgain()
  expect([calls('more').length, row('Pods').querySelector('p + p')!.className]).toEqual([3, ''])
  hidden = true
  await later(60_000)
  expect(calls('more')).toHaveLength(3)
  hidden = false
  mac['tests'] = { ok: [] }
  await press('Tests')
  const n = calls('more').length
  await later(60_000)
  expect(calls('more')).toHaveLength(n)
  mac['more'] = () => new Promise((done) => (land = done))
  await press('Volver')
  // What was known stays till there is something newer.
  expect([calls('more').length, says('Avisos')]).toEqual([n + 1, 'Todo leído'])
  await press(/^Inicio/)
  await act(async () => land({ ok: WELL }))
  await later(60_000)
  expect(calls('more')).toHaveLength(n + 1)

  // Why not, each in its own row.
  cleanup()
  const why = (w: string) => ({ why: w })
  mac['more'] = { ok: { notices: why('N'), tests: why('T'), board: why('B'), plan: why('P') } }
  mac['pods-count'] = { ok: why('one no responde.') }
  await boot({ more: true })
  expect(rows.map((r) => [says(r), opens(r)])).toEqual([['N', true], ['one no responde.', true], ['T', true], ['B', true]])
  expect(plan().textContent).toBe('Tu plan de ClaudeP')
  // With nothing to open.
  cleanup()
  mac['pods-count'] = { ok: { none: 'No cluster' } }
  mac['more'] = { ok: { ...WELL, tests: { works: 0, pass: 0, fail: 0 } } }
  await boot({ more: true })
  expect(rows.map((r) => [says(r), opens(r)]).slice(1, 3)).toEqual([['No cluster', false], ['Todavía no se ha probado nada', false]])

  // Before the first answer it is not known.
  cleanup()
  const known = mac['now']!
  mac['now'] = () => new Promise(() => undefined)
  await boot({ more: true })
  expect(says('Tu Mac')).toBe('Leyendo…')
  mac['now'] = known

  // Without the Mac it says so, and asks again as soon as it is back.
  cleanup()
  mac['more'] = { silent: true }
  await boot({ more: true })
  act(() => void window.dispatchEvent(new Event('offline')))
  expect([says('Tu Mac'), says('Avisos')]).toEqual(['No responde', 'Leyendo…'])
  mac['more'] = { ok: WELL }
  await later(3000)
  expect([says('Tu Mac'), says('Avisos')]).toEqual(['Conectado · Atril abierto', '2 sin leer'])
})

const mr = (url: string): MrItem => ({ forge: 'github', url, title: `MR ${url}`, project: 'acme/shop-web', author: 'marta', updatedAt: new Date(T0).toISOString() })
const notice = (id: string, over: Partial<PhoneNotice> = {}): PhoneNotice => ({ id, at: T0 - 60_000 * Number(id), read: true, tag: 'Tag', words: `Words ${id}`, ...over })
const listed = (region: string): string[] => within(screen.getByRole('region', { name: region })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent!)

it('each list is read, and leads where it can', async () => {
  vi.spyOn(console, 'error')
  const lists = { connected: ['github'], mine: [], review: [mr('u1')], following: [], more: { mine: [], review: [], following: [] }, errors: [] }
  mac['mrs'] = { ok: { lists, scores: {} } }
  mac['mr'] = { silent: true }
  mac['notices'] = { ok: [notice('1', { read: false, work: 'a', detail: 'Said so' }), notice('2', { read: false, mr: 'u1' }), notice('3', { work: 'closed' }), notice('4', { mr: 'gone' }), notice('5')] }
  let marked: (s: Said<unknown>) => void = () => undefined
  mac['read-notices'] = () => new Promise((done) => (marked = done))
  await boot({ more: true })
  await press('Avisos')
  expect([title(), calls('notices'), calls('read-notices')]).toEqual(['Avisos', [[]], []])
  const all = (): HTMLElement[] => screen.getAllByRole('article')
  expect(all().map((a) => a.textContent)).toEqual(['Words 1sin leerhace 1 minTag · Said so', 'Words 2sin leerhace 2 minTag', 'Words 3hace 3 minTag', 'Words 4hace 4 minTag', 'Words 5hace 5 minTag'])
  expect(all().map((a) => within(a).queryByRole('button')?.textContent)).toEqual(['Words 1', 'Words 2', undefined, undefined, undefined])
  expect(all().map((a) => a.className)).toEqual(['ph-work new', 'ph-work new', 'ph-work', 'ph-work', 'ph-work'])
  // Read on leaving, whatever way; and then counted again.
  await press('Words 1')
  expect([title(), calls('read-notices')]).toEqual(['Work a', [[['1', '2']]]])
  await goBack()
  mac['notices'] = { ok: [notice('2', { mr: 'u1' })] }
  await press('Words 2')
  expect(title()).toBe('MR u1')
  await goBack()
  expect([title(), calls('read-notices').length]).toEqual(['Avisos', 2])
  let land: (s: Said<unknown>) => void = () => undefined
  mac['more'] = () => new Promise((done) => (land = done))
  await press('Volver')
  const n = calls('more').length
  // Counted again once what was on its way, that may be of before, has come.
  await act(async () => marked({ ok: true }))
  await later(0)
  expect(calls('more')).toHaveLength(n)
  mac['more'] = { ok: WELL }
  await act(async () => land({ ok: WELL }))
  // Nothing unread was shown the last time: nothing to mark.
  expect([calls('read-notices').length, calls('more').length]).toEqual([2, n + 1])

  const pod = (name: string, ns: string, over = {}) => ({ ns, name, state: 'well', words: 'Bien', restarts: 0, ...over })
  mac['pods'] = { silent: true }
  await press('Pods')
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.Volver a intentar')
  mac['pods'] = { ok: { cluster: 'one', pods: [pod('b', 'shop'), pod('x', 'web', { state: 'down', words: 'Se reinicia sin parar', restarts: 3 }), pod('a', 'shop'), pod('w', 'mail', { state: 'down', words: 'Error', restarts: 1 }), pod('m', 'mail')] } }
  await press('Volver a intentar')
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Caídos', 'mail', 'shop'])
  expect(screen.getAllByRole('article').map((a) => a.textContent)).toEqual(['wmail · Error · 1 reinicio', 'xweb · Se reinicia sin parar · 3 reinicios', 'mBien', 'aBien', 'bBien'])
  expect(screen.getAllByRole('article').map((a) => a.className)).toEqual(['ph-work bad', 'ph-work bad', 'ph-work', 'ph-work', 'ph-work'])
  expect([title(), within(screen.getByRole('main')).queryByRole('button'), screen.getByText('one').tagName]).toEqual(['Pods', null, 'P'])
  await press('Volver')

  const entry = (id: string, status: string, note = '') => ({ id, status, text: `It does ${id}`, note })
  mac['tests'] = { ok: [{ work: 'b', title: 'Late', project: 'mail', on: [], entries: [entry('W3', 'pass')] }, { work: 'a', title: 'The cart', project: 'shop-web', on: ['chrome', 'ios'], entries: [entry('W2', 'fail', 'It said 0'), entry('W4', 'untested'), entry('W1', 'pass')] }] }
  await press('Tests')
  expect([title(), screen.getAllByRole('article').map((a) => a.className), document.querySelectorAll('.ph-of').length]).toEqual(['Tests', ['ph-work fail', 'ph-work untested', 'ph-work pass', 'ph-work pass'], 3])
  // First the work with something that fails.
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['The cart', 'Late'])
  expect(screen.getByRole('region', { name: 'The cart' }).textContent).toBe('The cartshop-web · Chrome · iOSFallaIt does W2It said 0Sin probarIt does W4PasaIt does W1')
  expect(screen.getByRole('region', { name: 'Late' }).textContent).toBe('LatemailPasaIt does W3')
  await press('Volver')

  await press('Tablero')
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['En progreso', 'Test', 'Completado'])
  expect([listed('En progreso'), listed('Test'), listed('Completado')]).toEqual([['Work a', 'Work c'], ['Work b'], ['Work d']])
  // It is looked at again as «More» is: a work moves on under it, and the pods are not asked for.
  const [asked, counted] = [calls('more').length, calls('pods-count').length]
  mac['more'] = { ok: { ...WELL, board: { at: { a: 'test', b: 'test', c: 'doing', d: 'done' } } } }
  await later(30_000)
  expect([listed('Test'), calls('more').length, calls('pods-count').length]).toEqual([['Work a', 'Work b'], asked + 1, counted])
  expect(console.error).not.toHaveBeenCalled()
  await press('Work b')
  expect(title()).toBe('Work b')
  await goBack()
  expect(title()).toBe('Tablero')
})

it('a list with nothing says so, and one that could not be read, why', async () => {
  mac = { ...mac, notices: { ok: [] }, tests: { ok: [] }, pods: { ok: { cluster: 'one', pods: [] } }, more: { ok: { ...WELL, board: { at: {} } } } }
  for (const list of ['notices', 'pods', 'tests', 'board']) {
    cleanup()
    await boot({ more: true, list })
    expect([list, screen.getByRole('main').textContent]).toEqual([list, 'Aquí no hay nada'])
    act(() => void window.dispatchEvent(new Event('offline')))
    expect(document.querySelector('[role=status].ph-lost')!.textContent, list).toMatch(/^Reconectando/)
  }
  // Read again with the page open on it, the board still knows where each one is.
  expect(calls('more')).toHaveLength(1)
  cleanup()
  mac['more'] = { ok: { ...WELL, board: { why: 'Damaged' } } }
  await boot({ more: true, list: 'board' })
  expect(screen.getByRole('alert').textContent).toMatch(/^Damaged/)
  mac['more'] = { ok: WELL }
  await press('Volver a intentar')
  expect(listed('Test')).toEqual(['Work b'])
  cleanup()
  mac['pods'] = { ok: { none: 'No cluster' } }
  await boot({ more: true, list: 'pods' })
  expect([screen.getByRole('main').textContent, screen.queryAllByRole('article')]).toEqual(['No cluster', []])
  cleanup()
  // The Mac's words, and nothing yet.
  mac['tests'] = { error: 'The list is damaged' } as never
  await boot({ more: true, list: 'tests' })
  expect(screen.getByRole('alert').textContent).toMatch(/^The list is damaged/)
  cleanup()
  mac['notices'] = () => new Promise(() => undefined)
  await boot({ more: true, list: 'notices' })
  expect(screen.getByRole('main').textContent).toBe('Leyendo…')
  cleanup()
  expect(calls('read-notices')).toEqual([])
  // The MRs are still on their way: nothing to open.
  mac['mrs'] = () => new Promise(() => undefined)
  mac['notices'] = { ok: [notice('1', { mr: 'u1' })] }
  await boot({ more: true, list: 'notices' })
  expect([screen.getByText('Words 1').tagName, title()]).toEqual(['SPAN', 'Avisos'])
  cleanup()
  mac['more'] = () => new Promise(() => undefined)
  await boot({ more: true, list: 'board' })
  expect(screen.getByRole('main').textContent).toBe('Leyendo…')
})
