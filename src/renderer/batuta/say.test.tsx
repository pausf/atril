// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, SubagentEntry, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { turn } from '../../../test/wait'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  cleanup()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, repoId = 'shop'): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId, title })
const repos = ['shop', 'api', 'docs'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))
const sub = (id: string, description: string): SubagentEntry => ({ id, type: 'builder', description, startedAt: Math.floor(Date.now() / 1000) })
const at = (n: number) => [{ kind: 'edit' as const, text: 'x', at: n }]
const question: AgentWait = { kind: 'question', questions: [], next: 0, idle: false }
const base: Options = {
  repos,
  workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Login', 'api'), work('d', 'Guide', 'docs')],
  states: { a: 'working', b: 'working', c: 'done', d: 'needs-you' },
  waits: { d: question },
  activity: { a: at(30), b: at(20), c: at(10) },
  subagents: { a: [sub('s1', 'Dates')] }
}

async function open(o: Options = {}) {
  const api = mockApi({ ...base, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  render(<App />)
  await screen.findByRole('button', { name: 'Prices', pressed: true })
  // The states, the waits and the subagents are readings of their own, and some hang from another.
  for (let i = 0; i < 3; i++) await act(turn)
  return { api, compose: vi.mocked(window.atril.status.compose), tell: vi.mocked(window.atril.status.tell) }
}
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe a tus agentes' })
const write = (text: string): void => void fireEvent.change(box(), { target: { value: text, selectionStart: text.length } })
const enter = (more: object = {}): void => void fireEvent.keyDown(box(), { key: 'Enter', ...more })
const later = (ms: number): Promise<unknown> => act(() => vi.advanceTimersByTimeAsync(ms))
const goes = (): (string | null)[][] => within(screen.getByRole('group', { name: 'Va a' })).queryAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])
const pressed = (): string | null => goes().find(([, p]) => p === 'true')?.[0] ?? null
const project = (): string | null => document.querySelector('.bt-project')!.textContent
const bar = (): string | null => document.querySelector('.bt-pending span')?.textContent ?? null
const press = (name: string): void => void fireEvent.click(screen.getByRole('button', { name }))
const pick = (name: string): void => void fireEvent.click(within(screen.getByRole('group', { name: 'Va a' })).getByRole('button', { name }))
const go = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))

it('the box says whom it goes to', async () => {
  await open()
  expect(project()).toBe('@shop')
  expect(goes()).toEqual([['Prices', 'true'], ['Dates · Prices', 'false'], ['Rates', 'false']])
  write('check the dates')
  expect(pressed()).toBe('Dates · Prices')
  write('the rates')
  expect(pressed()).toBe('Rates')
  // One pressed stays, whatever is written after.
  pick('Prices')
  write('the rates again')
  expect(pressed()).toBe('Prices')
  // Until it is sent.
  vi.useFakeTimers()
  enter()
  write('the rates')
  expect(pressed()).toBe('Rates')
})

it('a project is chosen by its name', async () => {
  await open()
  press('api')
  expect([project(), pressed(), document.activeElement]).toEqual(['@api', 'Login', box()])
  write('hello @sh')
  expect(project()).toBe('@shop')
  write('@zz')
  expect(project()).toBe('@shop')
  fireEvent.click(document.querySelector('.bt-project')!)
  const items = screen.getAllByRole('menuitemradio') as HTMLButtonElement[]
  expect(items.map((i) => [i.textContent, i.disabled])).toEqual([['shop', false], ['api', false], ['docsEspera tu respuesta', true], ['Todos los proyectos', false]])
  fireEvent.click(items[1]!)
  expect([screen.queryByRole('menu'), project()]).toEqual([null, '@api'])
  // The one that cannot take it is not chosen by its name either.
  press('docs')
  expect(project()).toBe('@api')
  // A project chosen lets go of the session pressed before.
  press('shop')
  pick('Rates')
  press('api')
  press('shop')
  expect(pressed()).toBe('Prices')
})

it('the one pressed is not lost on the way', async () => {
  const { api, compose } = await open()
  pick('Rates')
  write('about the prices')
  // Its turn ends: until it is read whether it asks, nothing goes to another.
  let tell: (w: AgentWait | null) => void = () => undefined
  vi.spyOn(window.atril.status, 'wait').mockImplementationOnce(() => new Promise((r) => (tell = r)))
  act(() => api.pushState('b', 'needs-you'))
  expect(pressed()).toBeNull()
  enter()
  expect([box().value, bar()]).toEqual(['about the prices', null])
  await act(async () => tell({ kind: 'turn-end', idle: false } as AgentWait))
  expect(pressed()).toBe('Rates')
  // Nor by going elsewhere and coming back.
  go('Trabajo')
  go('Batuta')
  await screen.findByRole('group', { name: 'Va a' })
  await vi.waitFor(() => expect(pressed()).toBe('Rates'))
  expect(box().value).toBe('about the prices')
  press('api')
  go('Trabajo')
  go('Batuta')
  expect(project()).toBe('@api')
  // One that asks is let go of, and does not come back by itself.
  press('shop')
  await screen.findByRole('button', { name: 'Dates · Prices' })
  pick('Dates · Prices')
  go('Trabajo')
  go('Batuta')
  await vi.waitFor(() => expect(pressed()).toBe('Dates · Prices'))
  act(() => api.pushState('a', 'stopped'))
  expect(pressed()).toBe('Rates')
  act(() => api.pushState('a', 'working'))
  expect(pressed()).toBe('Prices')
  expect(compose).not.toHaveBeenCalled()
})

it('a project of that very name goes before a longer one', async () => {
  await open({ repos: [{ ...repos[0]!, id: 'shop-web' }, ...repos], workspaces: [work('w', 'Front', 'shop-web'), ...base.workspaces!] })
  write('@shop fix it')
  write('@shop')
  expect(project()).toBe('@shop')
  write('@shop-')
  expect(project()).toBe('@shop-web')
})

it('nothing leaves until it can no longer be undone', async () => {
  const { api, compose, tell } = await open()
  vi.useFakeTimers()
  write('  check the dates  ')
  enter({ shiftKey: true })
  expect(bar()).toBeNull()
  press('Enviar')
  expect([box().value, bar()]).toEqual(['', 'A Dates · Prices'])
  write('and more')
  await later(4499)
  expect(tell).not.toHaveBeenCalled()
  press('Deshacer')
  expect([box().value, bar()]).toEqual(['  check the dates  \nand more', null])
  await later(10_000)
  expect([compose.mock.calls, tell.mock.calls]).toEqual([[], []])
  write('check the dates')
  enter()
  // Whom is fixed when it is sent.
  act(() => api.pushActivity('b', at(99)))
  await later(4500)
  expect(tell.mock.calls).toEqual([['a', 's1', 'check the dates']])
  expect(bar()).toBeNull()
  write('@sh the rates')
  enter({ metaKey: true })
  await later(4500)
  expect(compose.mock.calls).toEqual([['b', 'the rates']])
  for (const text of ['/compact', '  !rm x']) {
    write(text)
    enter()
    expect([box().value, bar(), screen.getByRole('alert').textContent]).toEqual([text, null, 'Eso se escribe en su conversación.'])
  }
  write('   ')
  enter()
  expect(bar()).toBeNull()
})

it('a second message lets the first go', async () => {
  const { compose } = await open()
  vi.useFakeTimers()
  write('the prices')
  enter()
  write('the rates')
  enter()
  await later(0)
  expect([compose.mock.calls, bar()]).toEqual([[['a', 'the prices']], 'A Rates'])
  press('Deshacer')
  await later(10_000)
  expect([compose.mock.calls.length, box().value]).toEqual([1, 'the rates'])
})

it('leaving sends it', async () => {
  const { compose } = await open()
  vi.useFakeTimers()
  write('the prices')
  enter()
  go('Trabajo')
  await later(0)
  expect(compose.mock.calls).toEqual([['a', 'the prices']])
  await later(10_000)
  expect(compose).toHaveBeenCalledTimes(1)
  go('Batuta')
  write('the rates')
  enter()
  // A window that closes waits for nothing.
  fireEvent(window, new Event('pagehide'))
  expect(compose.mock.calls[1]).toEqual(['b', 'the rates'])
})

it('to all is one of each project', async () => {
  const { compose, tell } = await open()
  fireEvent.click(document.querySelector('.bt-project')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Todos los proyectos' }))
  write('dates and login')
  expect(document.querySelector('.bt-aim')!.textContent).toBe('Va a Dates · Prices, Login. Se quedan fuera: docs')
  vi.useFakeTimers()
  enter()
  expect(bar()).toBe('A Dates · Prices, Login. Se quedan fuera: docs')
  await later(4500)
  expect([tell.mock.calls, compose.mock.calls]).toEqual([[['a', 's1', 'dates and login']], [['c', 'dates and login']]])
})

it('what does not arrive is told', async () => {
  const { api, compose, tell } = await open()
  const missed = (): string | null => screen.queryByRole('group', { name: 'No ha llegado' })?.querySelector('ul')!.textContent ?? null
  vi.useFakeTimers()
  write('the rates')
  enter()
  // By the time it leaves, its work asks.
  const wait = vi.spyOn(window.atril.status, 'wait').mockResolvedValue(question)
  await later(4500)
  expect([compose.mock.calls.length, missed()]).toEqual([0, 'Rates: Espera tu respuesta'])
  expect(screen.getByRole('group', { name: 'No ha llegado' }).querySelector('blockquote')!.textContent).toBe('the rates')
  press('Descartar')
  expect(missed()).toBeNull()
  wait.mockResolvedValue(null)
  write('the rates')
  enter()
  act(() => api.pushState('b', 'stopped'))
  await later(4500)
  expect([compose.mock.calls.length, missed()]).toEqual([0, 'Rates: Ahora no trabaja nadie aquí'])
  press('Descartar')
  tell.mockResolvedValueOnce({ error: 'Ese subagente ya ha terminado.', ended: true })
  write('the dates')
  enter()
  await later(4500)
  expect(missed()).toBe('Dates · Prices: Ese subagente ya ha terminado.Dáselo a Prices')
  press('Dáselo a Prices')
  expect([missed(), bar()]).toEqual([null, 'A Prices'])
  await later(4500)
  expect(compose.mock.calls).toEqual([['a', 'the dates']])
})

it('trying again leaves out who got it', async () => {
  const { compose, tell } = await open()
  fireEvent.click(document.querySelector('.bt-project')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Todos los proyectos' }))
  compose.mockRejectedValueOnce(new Error('gone'))
  vi.useFakeTimers()
  write('dates and login')
  enter()
  await later(4500)
  const failed = screen.getByRole('group', { name: 'No ha llegado' })
  expect(failed.querySelector('ul')!.textContent).toBe('Login: Atril no ha podido hacerlo. Prueba otra vez.')
  press('Volver a intentar')
  await later(4500)
  expect([tell.mock.calls.length, compose.mock.calls]).toEqual([1, [['c', 'dates and login'], ['c', 'dates and login']]])
  expect(screen.queryByRole('group', { name: 'No ha llegado' })).toBeNull()
})

it('what failed after leaving is there on coming back', async () => {
  const { compose } = await open()
  compose.mockResolvedValueOnce({ error: 'no llegó' })
  vi.useFakeTimers()
  write('the prices')
  enter()
  go('Trabajo')
  await later(0)
  go('Batuta')
  expect(screen.getByRole('group', { name: 'No ha llegado' }).querySelector('ul')!.textContent).toBe('Prices: no llegó')
  go('Trabajo')
  go('Batuta')
  expect(screen.getByRole('group', { name: 'No ha llegado' })).toBeTruthy()
})
