// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaEntry, QaLive, QaPlatform, QaReport, QaScreen, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { newQaSeen, QaOnBatuta, Testing } from './Testing'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId: 'shop', title, ...more })
const repos = ['shop', 'api'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))

interface Qa {
  run: string
  since: number
  screens: QaScreen[]
  /** The pictures that can be taken, by platform. */
  pictures?: Partial<Record<QaPlatform, string>>
}
const chrome: QaScreen = { platform: 'chrome' }
const android: QaScreen = { platform: 'android', device: 'Pixel 8' }
const qaOf = (more: Partial<Qa> = {}): Qa => ({ run: '%7', since: Date.now() - 1000, screens: [chrome], pictures: { chrome: 'data:,chrome' }, ...more })
const entry = (id: string, status: QaEntry['status'] = 'pass'): QaEntry => ({ id, status, note: '', steps: [] })
const report = (at: number, entries: QaEntry[], ids = ['W1', 'W2', 'W3']): QaReport => ({ change: 'c', criteria: ids.map((id) => ({ id, text: id })), entries, at, target: null, targets: [], note: null, branch: 'b', head: '' })
const all = (status: QaEntry['status'] = 'pass'): QaEntry[] => ['W1', 'W2', 'W3'].map((id) => entry(id, status))

/** What main would answer, and what was asked of it and when. */
function open(o: Options = {}, qa: Record<string, Qa | null> = {}, reports: Record<string, QaReport | null> = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const api = mockApi({ repos, workspaces: [work('a', 'Prices')], ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  const asked: Array<{ id: string; only: string | undefined; at: number }> = []
  const read: string[] = []
  vi.mocked(window.atril.qa.live).mockImplementation(async (id: string, only?: string): Promise<QaLive | null> => {
    asked.push({ id, only, at: Date.now() })
    const q = qa[id]
    if (!q) return null
    return { run: q.run, since: q.since, held: false, screens: q.screens.map((s) => ({ ...s, ...(only === s.platform && q.pictures?.[s.platform] && { src: q.pictures[s.platform] }) })) }
  })
  vi.mocked(window.atril.qa.report).mockImplementation(async (id: string) => (read.push(id), structuredClone(reports[id] ?? report(0, []))))
  render(<App />)
  const of = (id: string) => asked.filter((a) => a.id === id)
  return { user, api, qa, reports, asked, of, read }
}
const pass = (ms: number): Promise<unknown> => act(() => vi.advanceTimersByTimeAsync(ms))
const card = (name: string): Promise<HTMLElement> => screen.findByRole('article', { name })
const box = (a: HTMLElement): HTMLElement | null => a.querySelector('.bt-qa')
/** What the QA of a card says, one line each. */
const says = (a: HTMLElement): string[] => [...(box(a)?.querySelectorAll('.bt-qa-words') ?? [])].map((e) => e.textContent!)
const picture = (a: HTMLElement): string | null => box(a)?.querySelector('img')?.getAttribute('src') ?? null
const waits = (a: HTMLElement): string | null => box(a)?.querySelector('.bt-qa-wait')?.textContent ?? null
const until = (of: () => unknown, what: unknown): Promise<void> => waitFor(() => expect(of()).toEqual(what), { timeout: 8000 })

it('a work being tested shows its device', async () => {
  const s = open(
    {
      workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')],
      states: { a: 'needs-you', b: 'working' },
      activity: { a: [{ kind: 'edit', text: 'cart.ts', at: Math.floor(Date.now() / 1000) }] }
    },
    { a: qaOf({ screens: [chrome, android], pictures: {} }), b: qaOf() },
    // Written before this run began: nothing of it is counted.
    { a: report(Date.now() - 60_000, all()) }
  )
  const [a, b, c] = [await card('Prices'), await card('Rates'), await card('Guide')]
  await until(() => says(a), ['Probando', 'Chrome', 'Android · Pixel 8'])
  expect(waits(a)).toBe('Arrancando…')
  const order = [...a.querySelector('.bt-note')!.children].map((e) => e.className.split(' ')[0])
  expect(order.indexOf('bt-qa')).toBeGreaterThan(order.indexOf('bt-see'))
  expect(a.querySelector('.bt-note')!.nextElementSibling!.className).toBe('bt-crew')
  // The others say how they go, without a picture.
  await until(() => says(b), ['Probando', 'Chrome'])
  expect([picture(b), waits(b)]).toEqual([null, null])
  expect(box(c)).toBeNull()
  s.qa['a'] = qaOf({ screens: [chrome, android] })
  // Chrome gave none, so Android is asked, that gives none either, and Chrome again.
  await pass(9000)
  await until(() => picture(a), 'data:,chrome')
  // What was not tried is not a result: it goes on being tested.
  s.reports['a'] = report(Date.now(), [entry('W1', 'fail'), entry('W2', 'untested')])
  await pass(5000)
  await until(() => says(a), ['Probando', 'Chrome', 'Android · Pixel 8', '1 de 3'])
})

it('a QA that ends says how it went', async () => {
  const s = open(
    { workspaces: [work('a', 'Prices'), work('b', 'Rates')], states: { a: 'idle', b: 'working' } },
    { a: qaOf(), b: qaOf() },
    // It had ended before Batuta was opened.
    { b: report(Date.now(), all()) }
  )
  const [a, b] = [await card('Prices'), await card('Rates')]
  await until(() => says(b), ['QA pasada · 3 pruebas'])
  await until(() => says(a), ['Probando', 'Chrome'])
  s.reports['a'] = report(Date.now(), all())
  await pass(5000)
  await until(() => says(a), ['QA pasada · 3 pruebas'])
  expect([picture(a), box(a)!.className]).toEqual([null, 'bt-qa pass'])
  expect(s.of('b').every((x) => x.only === 'none')).toBe(true)
  // Tested again in the same pane: the card follows its report.
  s.reports['a'] = report(Date.now() + 1, [entry('W1')])
  await pass(5000)
  await until(() => says(a), ['Probando', 'Chrome', '1 de 3'])
  s.reports['a'] = report(Date.now(), [entry('W1'), entry('W2', 'fail'), entry('W3', 'fail')])
  await pass(5000)
  await until(() => says(a), ['QA: 2 no pasan'])
  expect(box(a)!.className).toBe('bt-qa fail')
  s.reports['a'] = report(Date.now(), [entry('W1'), entry('W2'), entry('W3', 'fail')])
  await pass(5000)
  await until(() => says(a), ['QA: 1 no pasa'])
  // The agent goes back to work while the person is elsewhere, and ends its turn there.
  await s.user.click(screen.getByRole('button', { name: 'Tareas' }))
  await pass(1000)
  act(() => s.api.pushState('a', 'working'))
  act(() => s.api.pushState('a', 'idle'))
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  const back = await card('Prices')
  expect(box(back)).toBeNull()
  await pass(6000)
  expect(box(back)).toBeNull()
  // One that was working all along has not gone back.
  expect(says(await card('Rates'))).toEqual(['QA pasada · 3 pruebas'])
  // Tested again after that work, it says its result again.
  s.reports['a'] = report(Date.now(), all())
  await pass(5000)
  await until(() => says(back), ['QA pasada · 3 pruebas'])
  act(() => s.api.pushState('a', 'working'))
  await until(() => box(back), null)
  // Another run takes its place, the pane's id the same.
  await pass(1000)
  s.qa['a'] = qaOf()
  await pass(5000)
  await until(() => says(back), ['Probando', 'Chrome'])
  // Its pane dies before all were tried, the report rewritten since it was last read.
  s.reports['a'] = report(Date.now(), [entry('W1')])
  await pass(5000)
  await until(() => says(back), ['Probando', 'Chrome', '1 de 3'])
  s.reports['a'] = report(Date.now() + 1, [entry('W1'), entry('W2'), entry('W3', 'untested')])
  s.qa['a'] = null
  await pass(5000)
  await until(() => says(back), ['QA: 1 no pasa'])
  const reads = s.read.filter((id) => id === 'a').length
  await pass(15_000)
  expect(s.read.filter((id) => id === 'a').length).toBe(reads)
  expect(says(back)).toEqual(['QA: 1 no pasa'])
  // One with no report of its own says nothing when it dies.
  await pass(1000)
  s.qa['a'] = qaOf()
  await pass(5000)
  await until(() => says(back), ['Probando', 'Chrome'])
  s.qa['a'] = null
  await pass(5000)
  await until(() => box(back), null)
})

it('one device live at a time', async () => {
  const s = open(
    { workspaces: [work('b', 'Rates', { repoId: 'api' }), work('a', 'Prices'), work('c', 'Guide'), work('d', 'Old', { merged: true })] },
    { a: qaOf({ screens: [chrome, android], pictures: { android: 'data:,android' } }), b: qaOf() }
  )
  const [a, b] = [await card('Prices'), await card('Rates')]
  const last = (id: string): string | undefined => s.of(id).at(-1)!.only
  // The first in its order, one device at a time until one gives its picture.
  await pass(9000)
  await until(() => picture(a), 'data:,android')
  expect(s.of('a').map((x) => x.only).slice(0, 3)).toEqual(['none', 'chrome', 'android'])
  await pass(3000)
  await until(() => last('a'), 'android')
  const gaps = (id: string): number[] => s.of(id).slice(1).map((x, i) => x.at - s.of(id)[i]!.at)
  expect(gaps('a').slice(1).every((g) => g >= 3000 && g < 3500)).toBe(true)
  expect(s.of('b').every((x) => x.only === 'none')).toBe(true)
  expect(s.of('c').every((x) => x.only === 'none')).toBe(true)
  expect([...gaps('b'), ...gaps('c')].every((g) => g >= 5000 && g < 5500)).toBe(true)
  expect([s.of('d'), s.read.includes('c'), s.read.includes('d')]).toEqual([[], false, false])
  // The one pressed last: by its project's name.
  await s.user.click(screen.getByRole('button', { name: 'api' }))
  await pass(9000)
  await until(() => picture(b), 'data:,chrome')
  expect([picture(a), last('a')]).toEqual([null, 'none'])
  // A run that is over gives the picture up, though pressed, and is asked every 5 s without one.
  s.reports['b'] = report(Date.now(), all())
  await pass(5000)
  await until(() => says(b), ['QA pasada · 3 pruebas'])
  await pass(5000)
  await until(() => picture(a), 'data:,android')
  const from = s.of('b').length
  const read = s.read.filter((id) => id === 'b').length
  await pass(15_000)
  await waitFor(() => expect(s.of('b').length).toBeGreaterThanOrEqual(from + 3))
  expect(s.of('b').slice(from).every((x) => x.only === 'none')).toBe(true)
  expect(gaps('b').slice(from).every((g) => g >= 5000 && g < 5500)).toBe(true)
  expect(s.read.filter((id) => id === 'b').length).toBeGreaterThan(read)
  // Hidden, nothing is asked.
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const n = s.asked.length
  await pass(12_000)
  expect(s.asked.length).toBe(n)
  hidden.mockReturnValue(false)
  await pass(6000)
  await waitFor(() => expect(s.asked.length).toBeGreaterThan(n))
  // Nor with Batuta away.
  await s.user.click(screen.getByRole('button', { name: 'Tareas' }))
  const m = s.asked.length
  await pass(12_000)
  expect(s.asked.length).toBe(m)
  // A question not answered yet is not asked again, not even after leaving and coming back.
  const held: string[] = []
  vi.mocked(window.atril.qa.live).mockImplementation((id: string) => (held.push(id), new Promise(() => undefined)))
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  await until(() => [...held].sort(), ['a', 'b', 'c'])
  await s.user.click(screen.getByRole('button', { name: 'Tareas' }))
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  await pass(12_000)
  expect([...held].sort()).toEqual(['a', 'b', 'c'])
})

it('what it knew is there on coming back', async () => {
  const s = open({ workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')], states: { b: 'needs-you' } }, { a: qaOf(), b: qaOf(), c: qaOf() })
  let b = await card('Rates')
  await until(() => says(b), ['Probando', 'Chrome'])
  s.reports['c'] = report(Date.now(), all())
  await pass(5000)
  const c = await card('Guide')
  await until(() => says(c), ['QA pasada · 3 pruebas'])
  await s.user.click(within(b).getByRole('button', { name: 'Ver su conversación' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Batuta' })).toBeNull())
  // Its report changed while away, and main is not asked before the card says what it knew.
  s.reports['a'] = report(Date.now(), [entry('W1')])
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  expect(says(await card('Guide'))).toEqual(['QA pasada · 3 pruebas'])
  b = await card('Rates')
  await until(() => picture(b), 'data:,chrome')
  expect(picture(await card('Prices'))).toBeNull()
  const a = await card('Prices')
  await until(() => says(a), ['Probando', 'Chrome', '1 de 3'])
  // By its name, another is the one pressed last.
  await s.user.click(within(a).getByRole('button', { name: 'Prices' }))
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  const prices = await card('Prices')
  await until(() => picture(prices), 'data:,chrome')
  expect(picture(await card('Rates'))).toBeNull()
})

it('its QA opens from the card', async () => {
  const s = open({ workspaces: [work('a', 'Prices'), work('b', 'Rates')] }, { a: qaOf(), b: qaOf() })
  const b = await card('Rates')
  await until(() => says(b), ['Probando', 'Chrome'])
  const live = within(b).getByRole('button', { name: 'Rates Probando Chrome' })
  // The one that is seen says that it is starting up, until it has its picture.
  s.qa['a'] = qaOf({ pictures: {} })
  expect(await within(await card('Prices')).findByRole('button', { name: 'Prices Arrancando… Probando Chrome' })).toBeTruthy()
  expect(box(b)).toBe(live)
  await s.user.click(live)
  await screen.findByRole('heading', { level: 1, name: /QA/ })
  await waitFor(() => expect(document.querySelector('.qa-bar')).not.toBeNull())
  expect(screen.queryByRole('region', { name: 'Batuta' })).toBeNull()
  expect(vi.mocked(window.atril.qa.status).mock.calls.at(-1)).toEqual(['b'])
  // Its button went away with Batuta.
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'QA' }))
  await s.user.click(screen.getByRole('button', { name: 'Batuta' }))
  // Pressing it made it the one that is seen.
  const again = await card('Rates')
  await until(() => picture(again), 'data:,chrome')
  s.reports['b'] = report(Date.now(), all())
  await pass(5000)
  const over = await within(again).findByRole('button', { name: 'Rates QA pasada · 3 pruebas' })
  await s.user.click(over)
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Batuta' })).toBeNull())
})

it('a task is made from its project', async () => {
  const { user } = open({
    repos: [...repos, { id: 'gone', path: '/r/gone', mode: 'worktree', reason: '', health: 'missing' }],
    workspaces: [work('a', 'Prices'), work('b', 'Rates', { repoId: 'api' }), work('c', 'Lost', { repoId: 'gone' }), work('d', 'Alien', { repoId: 'unknown' })]
  })
  await card('Lost')
  const s = screen.getByRole('region', { name: 'Batuta' })
  await waitFor(() => expect(within(s).getAllByRole('button', { name: /^Nueva tarea en / }).map((b) => b.getAttribute('aria-label'))).toEqual(['Nueva tarea en shop', 'Nueva tarea en api']))
  const plus = within(s).getByRole('button', { name: 'Nueva tarea en api' })
  expect(plus.title).toBe('Nueva tarea en api')
  expect([plus.textContent, plus.querySelector('svg') !== null, plus.closest('h2')]).toEqual(['', true, within(s).getByRole('region', { name: 'api' }).querySelector('h2')])
  await user.click(plus)
  const dialog = await screen.findByRole('dialog', { name: /Nueva tarea/ })
  await waitFor(() => expect((within(dialog).getByRole('combobox', { name: 'Repo' }) as HTMLSelectElement).value).toBe('api'))
})

it('what is known of each run', () => {
  const seen = newQaSeen()
  const tell = vi.fn()
  const stop = seen.subscribe(tell)
  const run = { id: '%7', since: 100, screens: [chrome], turn: 0, at: 0, done: 0, passed: 0, total: 0, dead: false }
  seen.put('a', run)
  seen.put('a', { ...run })
  expect(tell).toHaveBeenCalledTimes(1)
  // A report with nothing to check ends nothing; one written as the run began is its own.
  seen.put('a', { ...run, at: 200 })
  expect(seen.picked(['a'])).toBe('a')
  seen.put('a', { ...run, at: 100, total: 1, done: 1 })
  expect(seen.picked(['a'])).toBeUndefined()
  // The one pressed before is still known when the last one is not tested.
  for (const id of ['x', 'b', 'c']) seen.put(id, run)
  tell.mockClear()
  seen.press(['c'])
  expect(tell).toHaveBeenCalledTimes(1)
  seen.press(['a'])
  expect(seen.picked(['x', 'a', 'b', 'c'])).toBe('c')
  // The first state seen is no change, nor is any that is not going back to work.
  seen.states({ a: 'working', b: 'idle' })
  seen.states({ a: 'idle', b: 'done' })
  expect(seen.back.size).toBe(0)
  seen.states({ b: 'working' })
  expect([...seen.back.keys()]).toEqual(['b'])
  tell.mockClear()
  stop()
  seen.press(['b'])
  expect(tell).not.toHaveBeenCalled()
})

/** One card alone, that answers what `live` says. */
function alone(live: (only?: string) => Promise<QaLive | null>) {
  mockApi({})
  const seen = newQaSeen()
  const asked: string[] = []
  vi.mocked(window.atril.qa.live).mockImplementation((id: string, only?: string) => (asked.push(`${id} ${only}`), live(only)))
  const at: { report: QaReport | null } = { report: null }
  vi.mocked(window.atril.qa.report).mockImplementation(async () => at.report as QaReport)
  const shown = (id = 'a') => (
    <QaOnBatuta.Provider value={{ seen, order: ['a', 'b'], open: () => undefined }}>
      <Testing w={work(id, 'Prices')} />
    </QaOnBatuta.Provider>
  )
  const view = render(shown())
  const image = (): HTMLImageElement | null => view.container.querySelector('img')
  const words = (): string[] => [...view.container.querySelectorAll('.bt-qa-words')].map((e) => e.textContent!)
  return { seen, asked, at, view, shown, image, words }
}

it('a picture stays until its device gives another', async () => {
  let run = '%7'
  let gives: Record<string, string> = { chrome: 'data:,one' }
  const s = alone(async (only) => ({ run, since: 100, held: false, screens: [chrome, android].map((x) => ({ ...x, ...(only === x.platform && gives[only] && { src: gives[only] }) })) }))
  const src = (): string | null => s.image()?.getAttribute('src') ?? null
  await pass(3100)
  expect([src(), s.image()!.draggable]).toEqual(['data:,one', false])
  // Chrome fails and Android gives its own; when that one fails, the last of Chrome is there.
  gives = { android: 'data:,two' }
  await pass(3000)
  expect([src(), s.seen.runs.get('a')!.turn]).toEqual([null, 1])
  await pass(3000)
  expect(src()).toBe('data:,two')
  gives = {}
  await pass(3000)
  expect([src(), s.seen.runs.get('a')!.turn]).toEqual(['data:,one', 2])
  // Another run begins with the first device, and without the pictures of the one before.
  run = '%8'
  await pass(3000)
  expect([src(), s.seen.runs.get('a')!.turn]).toEqual([null, 0])
  gives = { chrome: 'data:,three' }
  await pass(3000)
  expect(src()).toBe('data:,three')
  gives = {}
  await pass(3000)
  expect([src(), s.seen.runs.get('a')!.turn]).toEqual([null, 1])
})

it('an answer that fails or comes late changes nothing', async () => {
  let fail = true
  let answer: ((r: QaLive | null) => void) | undefined
  let hold = false
  const live = { run: '%7', since: 100, held: false, screens: [chrome] }
  const s = alone(() => (fail ? Promise.reject(new Error('gone')) : hold ? new Promise((done) => (answer = done)) : Promise.resolve(live)))
  await pass(5100)
  expect([s.asked.length, s.words()]).toEqual([2, []])
  fail = false
  // Nor does a report that cannot be read.
  vi.mocked(window.atril.qa.report).mockRejectedValueOnce(new Error('gone'))
  await pass(5000)
  expect(s.words()).toEqual(['Probando', 'Chrome'])
  // The card is now of another work.
  s.view.rerender(s.shown('b'))
  await pass(0)
  expect(s.asked.at(-1)).toBe('b none')
  hold = true
  await pass(5000)
  const n = s.asked.length
  s.view.unmount()
  await act(async () => answer!({ ...live, run: '%9' }))
  await pass(12_000)
  expect([s.asked.length, s.seen.runs.get('b')!.id]).toEqual([n, '%7'])
})

it('a run with nothing checked ends in silence, and one check is one', async () => {
  let live: QaLive | null = { run: '%7', since: 100, held: false, screens: [chrome] }
  const s = alone(async () => live)
  s.at.report = report(200, [], [])
  await pass(3100)
  expect(s.words()).toEqual(['Probando', 'Chrome', '0 de 0'])
  live = null
  await pass(3000)
  expect(s.words()).toEqual([])
  live = { run: '%8', since: 300, held: false, screens: [chrome] }
  s.at.report = report(400, [entry('W1')], ['W1'])
  await pass(5000)
  expect(s.words()).toEqual(['QA pasada · 1 prueba'])
  // The agent went back to work at the very moment of that report, not after it.
  s.seen.back.set('a', 400)
  s.view.rerender(s.shown())
  expect(s.words()).toEqual(['QA pasada · 1 prueba'])
})
