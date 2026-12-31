// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationRun, Automations, NotifyTarget, RepoView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

const scrolled = vi.fn()
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.useFakeTimers({ toFake: ['Date'], now: at('2026-12-31T12:30') })
  mockSystemTheme(false, true)
  Element.prototype.scrollIntoView = scrolled
  scrolled.mockClear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function at(s: string): number {
  return new Date(s).getTime()
}
const repo: RepoView = { id: 'shop', path: '/r/shop', mode: 'worktree', reason: '', health: 'ok' }
const auto = (id: string, more: Partial<Automation> = {}): Automation => ({ id, name: `A ${id}`, kind: 'repo', repoId: 'shop', when: { every: 'weekdays', at: 9 }, on: true, since: 0, ...more })
const run = (id: string, automationId: string, when: string, more: Partial<AutomationRun> = {}): AutomationRun => ({ id, automationId, name: `A ${automationId}`, repoId: 'shop', at: at(when), ms: 10, state: 'fine', lines: [], ...more })

async function open(data: Partial<Automations>, dock = true, onChanged: (cb: () => void) => void = () => undefined) {
  mockApi({ repos: [repo], workspaces: [workspace('w1', 'shop')] }, { tutorialSeen: true, theme: 'light', folded: {}, ...(dock && { look: 'dock' }) })
  const a = vi.mocked(window.atril.automations)
  const listeners: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (cb) => (listeners.push(cb), () => undefined)
  a.get.mockResolvedValue({ items: [], runs: [], limit: 50, week: 10, ...data })
  window.atril.automations.onChange = (cb) => (onChanged(cb), () => undefined)
  render(<App />)
  if (dock) await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
  fireEvent.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  await waitFor(() => expect(document.querySelector('.autos h1')).not.toBeNull())
  await screen.findByText(/activas?$/)
  return { a, notice: (id: string) => act(async () => listeners.forEach((cb) => cb({ kind: 'auto', id }))) }
}
const views = (): string[] => [...document.querySelectorAll('.auto-views button')].map((b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`)
const view = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.auto-views')!).getByRole('button', { name }))
/** Each row: its hour and what each day has. */
const table = (): string[][] => [...document.querySelectorAll('.auto-days tbody tr')].map((r) => [...r.children].map((c) => [...(c.querySelectorAll('button').length ? c.querySelectorAll('button') : [c])].map((b) => b.textContent).join('|')))
const loose = (): (string | null)[] => [...document.querySelectorAll('.auto-loose button')].map((b) => [...b.children].map((c) => c.textContent).join(' · '))
const panel = (): HTMLElement => document.querySelector<HTMLElement>('#auto-panel')!

it('with the dock it opens on the week', async () => {
  await open({ items: [auto('a')], runs: [run('r1', 'a', '2026-12-30T09:00')] })
  expect(views()).toEqual(['Semana*', 'Lista', 'Todas las ejecuciones'])
  expect(screen.getByRole('group', { name: 'Cómo verlas' })).toBeTruthy()
  expect(within(screen.getByRole('region', { name: 'Semana' })).getByRole('heading', { level: 1 }).textContent).toBe('Automatizaciones')
  expect(document.querySelector('.auto-side')).toBeNull()
  expect(document.querySelector('.auto-week .where')!.textContent).toBe('1 activa')
  expect(panel().hidden).toBe(true)
  view('Lista')
  expect(views()).toEqual(['Semana', 'Lista*', 'Todas las ejecuciones'])
  expect(document.activeElement!.textContent).toBe('Lista')
  expect(document.querySelector('.auto-week')).toBeNull()
  expect(document.querySelector('.auto-side')).not.toBeNull()
  expect(document.querySelector('.autos.flat')).toBeNull()
  expect(panel().hidden).toBe(false)
  view('Todas las ejecuciones')
  expect(views()).toEqual(['Semana', 'Lista', 'Todas las ejecuciones*'])
  expect(within(panel()).getByRole('heading', { level: 2 }).textContent).toBe('Todas las ejecuciones')
  view('Lista')
  expect(within(panel()).getByRole('heading', { level: 2 }).textContent).toBe('A a')
  view('Todas las ejecuciones')
  view('Semana')
  expect(document.activeElement!.textContent).toBe('Semana')
  expect(views()).toEqual(['Semana*', 'Lista', 'Todas las ejecuciones'])
  expect(panel().hidden).toBe(true)
  cleanup()
  // With none, or in the usual design, as always.
  await open({})
  expect(views()).toEqual([])
  expect(document.querySelector('.auto-week')).toBeNull()
  expect(panel().hidden).toBe(false)
  cleanup()
  await open({ items: [auto('a'), auto('b')] }, false)
  expect(views()).toEqual([])
  expect(document.querySelector('.auto-week')).toBeNull()
  expect(panel().hidden).toBe(false)
})

it('a notice opens its run in the list', async () => {
  const { notice } = await open({ items: [auto('a'), auto('b')], runs: [run('r2', 'b', '2026-12-31T09:00', { state: 'found', lines: ['Red'] })] })
  await notice('r2')
  expect(views()).toEqual(['Semana', 'Lista*', 'Todas las ejecuciones'])
  expect(within(panel()).getByRole('heading', { level: 2 }).textContent).toBe('A b')
  expect(panel().querySelector('li.lit')!.textContent).toContain('Red')
})

it('the week holds what ran and what will run', async () => {
  const every = vi.spyOn(globalThis, 'setInterval')
  await open({
    items: [
      auto('a'),
      auto('b', { when: { every: 'week', day: 0, at: 18 } }),
      // Counted from its last run, not from now.
      auto('c', { kind: 'disk', when: { every: 'days', days: 3, at: 9 } }),
      auto('d', { kind: 'disk', when: { every: 'days', days: 2, at: 12 }, since: at('2026-12-31T08:00') }),
      auto('h', { when: { every: 'hour' } }),
      auto('off', { on: false })
    ],
    runs: [
      run('r6', 'a', '2026-12-31T09:40', { state: 'failed' }),
      run('r5', 'a', '2026-12-31T09:01'),
      run('r4', 'h', '2026-12-31T08:00'),
      run('r3', 'gone', '2026-12-30T09:00'),
      run('r2', 'a', '2026-12-30T09:00', { state: 'found', lines: ['Red', 'Clash'] }),
      run('r1', 'c', '2026-12-29T09:30'),
      run('r7', 'off', '2026-12-28T00:00'),
      // Of last week.
      run('r0', 'a', '2026-12-27T23:59')
    ]
  })
  expect([...document.querySelectorAll('.auto-days thead th')].map((h) => [h.textContent, h.getAttribute('aria-current')])).toEqual([
    ['lun 28', null],
    ['mar 29', null],
    ['mié 30', null],
    ['jue 31', 'date'],
    ['vie 1', null],
    ['sáb 2', null],
    ['dom 3', null]
  ])
  expect(table()).toEqual([
    ['0:00', 'A offtodo bien', '', '', '', '', '', ''],
    ['9:00', '', 'A ctodo bien', 'A a2 cosas que mirar', 'A atodo bien|A ano ha podido acabar', 'A apor venir|A cpor venir', '', ''],
    ['12:00', '', '', '', '', '', 'A dpor venir', ''],
    ['18:00', '', '', '', '', '', '', 'A bpor venir']
  ])
  expect([...document.querySelectorAll('.auto-ev')].map((b) => b.className.replace('auto-ev ', ''))).toEqual(['fine', 'fine', 'look', 'fine', 'look', 'next', 'next', 'next', 'next'])
  expect([...document.querySelectorAll('.auto-days td.today')].length).toBe(4)
  expect(document.querySelector('.auto-week .lead')!.textContent).toBe('Hechas esta semana: 5. Por venir: 4.')
  expect(document.querySelector('.auto-week .where')!.textContent).toBe('5 activas')
  // It is told again as time goes by.
  vi.setSystemTime(at('2027-01-01T10:00'))
  act(() => every.mock.calls.filter(([, ms]) => ms === 60_000).forEach(([tick]) => (tick as () => void)()))
  every.mockRestore()
  expect(document.querySelector('.auto-days th[aria-current]')!.textContent).toBe('vie 1')
  expect(document.querySelector('.auto-week .lead')!.textContent).toBe('Hechas esta semana: 5. Por venir: 2.')
  // The first moment of Monday is of the next week.
  cleanup()
  vi.setSystemTime(at('2026-12-31T12:30'))
  await open({ items: [auto('z', { when: { every: 'weekdays', at: 0 } })] })
  expect(document.querySelector('.auto-week .lead')!.textContent).toBe('Hechas esta semana: 0. Por venir: 1.')
  // One that is due this very moment is not to come.
  cleanup()
  vi.setSystemTime(at('2026-12-31T09:00'))
  await open({ items: [auto('z', { kind: 'disk', when: { every: 'days', days: 1, at: 9 }, since: at('2026-12-30T08:00') })] })
  expect(document.querySelector('.auto-week .lead')!.textContent).toBe('Hechas esta semana: 0. Por venir: 3.')
})

it('the week is told again when something runs', async () => {
  const stop = vi.spyOn(globalThis, 'clearInterval')
  const every = vi.spyOn(globalThis, 'setInterval')
  const changed: (() => void)[] = []
  const { a } = await open({ items: [auto('a'), auto('b')] }, true, (cb) => void changed.push(cb))
  const lead = (): string | null => document.querySelector('.auto-week .lead')!.textContent
  expect(lead()).toBe('Hechas esta semana: 0. Por venir: 2.')
  vi.setSystemTime(at('2027-01-01T09:00'))
  a.get.mockResolvedValue({ items: [auto('a'), auto('b')], runs: [run('r1', 'a', '2027-01-01T09:00')], limit: 50, week: 10 })
  await act(async () => changed.forEach((cb) => cb()))
  expect(lead()).toBe('Hechas esta semana: 1. Por venir: 0.')
  view('Lista')
  every.mockClear()
  view('Semana')
  const mine = every.mock.results.filter((_, i) => every.mock.calls[i]![1] === 60_000).map((r) => r.value as unknown)
  view('Lista')
  expect(mine.length).toBeGreaterThan(0)
  expect(mine.filter((timer) => !stop.mock.calls.some(([x]) => x === timer))).toEqual([])
  every.mockRestore()
  stop.mockRestore()
})

it('what has no hour is over the days', async () => {
  await open({
    items: [
      auto('a'),
      auto('h', { when: { every: 'hour' } }),
      auto('ci', { when: { on: 'ci' } }),
      auto('free', { kind: 'disk', when: { free: 20 } }),
      auto('off', { on: false }),
      auto('script', { kind: 'script', on: false }),
      auto('far', { kind: 'disk', when: { every: 'days', days: 30, at: 9 }, since: at('2026-12-31T08:00') })
    ],
    runs: [run('r1', 'h', '2026-12-31T12:00', { state: 'failed' }), run('r2', 'ci', '2026-12-30T10:00')]
  })
  expect(screen.getByRole('list', { name: 'Sin sitio en los días' })).toBeTruthy()
  expect(loose()).toEqual([
    'A h · Cada hora · no ha podido acabar',
    'A ci · Cuando el CI pase a rojo · todo bien',
    'A free · Cuando queden menos de 20 GB libres · Sin estrenar',
    'A off · De lunes a viernes a las 9:00 · Apagada',
    'A script · De lunes a viernes a las 9:00 · Espera tu aprobación',
    'A far · Cada 30 días a las 9:00 · Sin estrenar'
  ])
  expect(document.querySelectorAll('.auto-loose .wrong').length).toBe(1)
  // One of an event also shows where it ran.
  expect(table().map((r) => r[0])).toEqual(['9:00', '10:00'])
  cleanup()
  await open({ items: [auto('h', { when: { every: 'hour' } })] })
  expect(document.querySelector('.auto-days')).toBeNull()
  cleanup()
  await open({ items: [auto('w', { when: { every: 'week', day: 5, at: 9 } })] })
  expect(document.querySelector('.auto-loose')).toBeNull()
})

it('what is pressed shows below', async () => {
  const { a } = await open({
    items: [auto('a'), auto('b', { when: { every: 'week', day: 0, at: 18 } }), auto('h', { when: { every: 'hour' } })],
    runs: [run('r2', 'a', '2026-12-31T09:00'), run('r1', 'a', '2026-12-29T09:00', { state: 'found', lines: ['Red'] })]
  })
  const marked = (): (string | null)[] => [...document.querySelectorAll('.auto-week button[aria-current]')].map((b) => b.querySelector('b')!.textContent)
  const press = (text: string): void => void fireEvent.click([...document.querySelectorAll('.auto-week button')].find((b) => b.textContent!.includes(text))!)
  const title = (): string | null => panel().querySelector('.auto-head h2')!.textContent
  expect(marked()).toEqual([])
  press('1 cosa que mirar')
  expect(panel().hidden).toBe(false)
  expect(title()).toBe('A a')
  expect(panel().querySelector('li.lit')!.textContent).toContain('Red')
  expect(scrolled).toHaveBeenCalled()
  expect(marked()).toEqual(['A a', 'A a', 'A a'])
  scrolled.mockClear()
  press('A b')
  // With no run to show, it is the panel that comes in sight.
  expect(scrolled).toHaveBeenCalledTimes(1)
  expect(title()).toBe('A b')
  expect(panel().querySelector('li.lit')).toBeNull()
  expect(marked()).toEqual(['A b'])
  press('A h')
  expect(marked()).toEqual(['A h'])
  press('Nueva automatización')
  expect(title()).toBe('Nueva automatización')
  expect(marked()).toEqual([])
  expect(views()[0]).toBe('Semana*')
  // What goes wrong is said over the week.
  press('A b')
  a.turn.mockResolvedValue({ error: 'Broken' })
  fireEvent.click(within(panel()).getByRole('switch'))
  expect((await within(document.querySelector<HTMLElement>('.auto-week')!).findByText('Broken')).closest('.auto-pane')).toBeNull()
  expect(document.querySelector('.auto-pane')!.textContent).not.toContain('Broken')
  press('Nueva automatización')
  // Once it is kept, it is the one below.
  a.save.mockResolvedValue({ ok: true, id: 'n' } as never)
  a.get.mockResolvedValue({ items: [auto('a'), auto('n')], runs: [], limit: 50, week: 10 })
  fireEvent.click(within(panel()).getByRole('button', { name: /^Salud del repo/ }))
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(title()).toBe('A n'))
  expect(document.querySelector('.auto-week')).not.toBeNull()
})
