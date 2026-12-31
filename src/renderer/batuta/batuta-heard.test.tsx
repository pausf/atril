// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityKind, ActivityLine, Bot, SubagentEntry, TeamMember, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { issue, mockApi, mockSystemTheme, workspace } from '../mockApi'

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
const work = (id: string, title: string): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId: 'shop', title })
const repos = [{ id: 'shop', path: '/r/shop', mode: 'worktree' as const, reason: '', health: 'ok' as const }]
const seconds = (): number => Math.floor(Date.now() / 1000)
const line = (at: number, text: string, kind: ActivityKind = 'says'): ActivityLine => ({ at, kind, text })
const sub = (id: string, endedAt: number): SubagentEntry => ({ id, type: 'builder', description: `Do ${id}`, startedAt: 1, endedAt })
const member = (id: string, said: string): TeamMember => ({ id, ask: '', steps: [], said, tokens: 0, model: null })
const bot: Bot = { id: 'ada', name: 'Ada', waits: [], turns: [] }

async function open(o: Options = {}, bots = false, before: () => void = () => undefined) {
  const user = userEvent.setup()
  const api = mockApi({ repos, workspaces: [work('a', 'Prices')], ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  if (bots) vi.mocked(window.atril.bots).get.mockResolvedValue({ state: 'ok', bots: [bot] })
  before()
  render(<App />)
  await screen.findByRole('region', { name: 'Batuta' })
  if (!o.workspaces || o.workspaces.length) await screen.findAllByRole('article')
  return { user, api }
}
const button = (): HTMLElement => screen.getByRole('button', { name: 'Lo importante' })
const panel = (): HTMLElement | null => screen.queryByRole('region', { name: 'Lo importante' })
const lines = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.bt-heard-line')]
const said = (): (string | null | undefined)[] => lines().map((l) => l.querySelector('.bt-said')!.textContent)

it('what matters opens beside the bots', async () => {
  let get!: ReturnType<typeof vi.spyOn>
  const { user } = await open({ subagents: { a: [sub('s', 2)] } }, true, () => (get = vi.spyOn(window.atril.activity, 'get')))
  const foot = document.querySelector('footer.bt-foot')!
  const faces = await screen.findByRole('group', { name: 'Tus bots' })
  expect(foot.firstElementChild).toBe(button())
  expect(button().querySelector('svg.icon')).not.toBeNull()
  expect(button().nextElementSibling).toBe(faces)
  expect(faces.contains(button())).toBe(false)
  // Closed to start with, and nothing is asked for it.
  expect([panel(), button().getAttribute('aria-pressed')]).toEqual([null, 'false'])
  expect(get).not.toHaveBeenCalled()
  expect(window.atril.subagents.team).not.toHaveBeenCalled()

  const press = async (): Promise<HTMLElement> => {
    await user.click(button())
    return screen.getByRole('region', { name: 'Lo importante' })
  }
  const closed = (): void => {
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(button())
    expect(button().getAttribute('aria-pressed')).toBe('false')
  }
  const region = await press()
  expect(button().getAttribute('aria-pressed')).toBe('true')
  expect(region.closest('aside.bt-side')!.previousElementSibling!.className).toBe('bt-cols')
  expect(within(region).getByRole('heading', { name: 'Lo importante' })).toBeTruthy()
  // Reachable by a press, not a stop of Tab.
  expect(region.closest('aside')!.tabIndex).toBe(-1)
  await waitFor(() => expect(window.atril.subagents.team).toHaveBeenCalled())
  expect(get).toHaveBeenCalled()
  await user.click(button())
  closed()
  await user.click(within(await press()).getByRole('button', { name: 'Cerrar' }))
  closed()
  await press()
  fireEvent.keyDown(button(), { key: 'Escape', isComposing: true })
  expect(panel()).not.toBeNull()
  await user.keyboard('{Escape}')
  closed()
  // A press on its text keeps Escape.
  await user.click(within(await press()).getByRole('log'))
  await user.keyboard('{Escape}')
  closed()

  // One panel at the right.
  await press()
  await user.click(within(faces).getByRole('button', { name: /^Ada/ }))
  expect(panel()).toBeNull()
  expect(screen.getByRole('region', { name: 'Ada' })).toBeTruthy()
  await press()
  expect(screen.queryByRole('region', { name: 'Ada' })).toBeNull()
  expect(document.querySelectorAll('.bt-side')).toHaveLength(1)

  // Escape on the button of one that is not open leaves the one that is.
  act(() => within(faces).getByRole('button', { name: /^Ada/ }).focus())
  await user.keyboard('{Escape}')
  expect(panel()).not.toBeNull()
  await user.click(within(faces).getByRole('button', { name: /^Ada/ }))
  act(() => button().focus())
  await user.keyboard('{Escape}')
  expect(screen.getByRole('region', { name: 'Ada' })).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  await user.click(screen.getByRole('button', { name: 'Batuta' }))
  expect([panel(), button().getAttribute('aria-pressed')]).toEqual([null, 'false'])

  cleanup()
  await open()
  expect(document.querySelector('footer.bt-foot')!.firstElementChild).toBe(button())
  // With the last work gone it closes, and the focus does not go with it.
  cleanup()
  const { user: other, api } = await open({ workspaces: [work('a', 'Prices'), { ...work('m', 'Old'), merged: true }] })
  await other.click(button())
  within(panel()!).getByRole('button', { name: 'Cerrar' }).focus()
  window.atril.workspaces.list = async () => [{ ...work('m', 'Old'), merged: true }]
  await act(async () => api.pushHistory([]))
  await waitFor(() => expect(panel()).toBeNull())
  expect(document.activeElement).toBe(document.querySelector('.bt-none button'))

  // A focus that is somewhere else stays there.
  cleanup()
  const { user: fourth, api: away } = await open()
  await fourth.click(button())
  const elsewhere = screen.getByRole('button', { name: 'Trabajo' })
  act(() => elsewhere.focus())
  window.atril.workspaces.list = async () => []
  await act(async () => away.pushHistory([]))
  await waitFor(() => expect(panel()).toBeNull())
  expect(document.activeElement).toBe(elsewhere)

  // With a task held there is a place for it instead of «New task», and nothing to focus.
  cleanup()
  const { user: third, api: held } = await open({ issues: [{ ...issue('PF-1', 'todo'), repoId: 'shop' }] })
  await third.click(button())
  await third.click(await waitFor(() => document.querySelector<HTMLElement>('.bt-tray-top')!))
  fireEvent.dragStart(document.querySelector('.bt-tray li')!, { dataTransfer: { setData: () => {}, types: [] } })
  act(() => (document.activeElement as HTMLElement).blur())
  const wrong = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  window.atril.workspaces.list = async () => []
  await act(async () => held.pushHistory([]))
  await waitFor(() => expect(panel()).toBeNull())
  expect(document.querySelector('.bt-places')).not.toBeNull()
  expect(wrong).not.toHaveBeenCalled()

  cleanup()
  await open({ workspaces: [] }, true)
  await screen.findByRole('group', { name: 'Tus bots' })
  expect(screen.queryByRole('button', { name: 'Lo importante' })).toBeNull()
  // Nothing of this panel was open: the focus is not taken, neither at first nor when a bot's goes.
  await screen.findByText('Nada en marcha')
  expect(document.activeElement).toBe(document.body)
  fireEvent.click(await screen.findByRole('button', { name: /^Ada/ }))
  expect(screen.getByRole('region', { name: 'Ada' })).toBeTruthy()
  act(() => (document.activeElement as HTMLElement).blur())
  const bots = vi.mocked(window.atril.bots)
  bots.get.mockResolvedValue({ state: 'ok', bots: [] })
  await act(async () => bots.onChange.mock.calls.forEach(([cb]) => cb()))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Ada' })).toBeNull())
  expect(document.activeElement).toBe(document.body)
})

it('each line says who and takes to its conversation', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 18, 0))
  const now = seconds()
  const old = Math.floor(new Date(2026, 11, 28, 9, 5).getTime() / 1000)
  const long = 'one\ntwo\nthree\nfour\nfive'
  const { user } = await open({
    workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')],
    states: { a: 'needs-you', b: 'needs-you', c: 'working' },
    activity: {
      a: [line(now - 20, 'Se ha parado por un error', 'fail'), line(now - 30, 'Te pregunta: which one?', 'asks'), line(old, `Claude dice: ${long}`)],
      b: [line(now - 3, 'Le has escrito: wait', 'prompt'), line(now - 10, 'Decidió: the table'), line(now - 40, 'Le has escrito: go on', 'prompt')],
      c: [line(now - 5, 'Atascado en the tests', 'stuck')]
    },
    subagents: { a: [sub('s', now - 1)] },
    team: { a: [member('s', 'Found it\nmore')] }
  })
  await user.click(button())
  await waitFor(() => expect(lines()).toHaveLength(8))
  expect(within(panel()!).queryByText('Nadie ha dicho nada todavía')).toBeNull()
  expect(said()).toEqual([long, 'go on', 'which one?', 'Se ha parado por un error', 'Decidió: the table', 'Atascado en the tests', 'wait', 'Found it'])
  const all = lines()
  expect(all.map((l) => l.querySelector('.bt-said')!.getAttribute('title'))).toEqual(said())
  expect(readFileSync('src/renderer/styles.css', 'utf8')).toMatch(/\.bt-said \{[^}]*-webkit-line-clamp: 4;/)

  const names = (l: HTMLElement): (string | null)[] => within(l).queryAllByRole('button').map((b) => b.textContent)
  expect(all.map(names)).toEqual([['Prices'], ['Rates'], ['Prices'], ['Prices'], ['Rates'], ['Guide'], ['Rates'], ['Prices']])
  const who = all[7]!.querySelector('.bt-who')!
  expect(who.querySelector('svg.icon')).not.toBeNull()
  expect(who.textContent).toBe('Subagente Do s')
  expect(all[0]!.textContent).not.toContain('Subagente')

  const time = (l: HTMLElement): string | null => l.querySelector('time')!.textContent
  expect(time(all[1]!)).toBe('17:59')
  expect(time(all[0]!)).toBe('28 dic, 09:05')

  expect(all.map((l) => l.classList.contains('mine'))).toEqual([false, true, false, false, false, false, true, false])
  expect(all[1]!.querySelector('header')!.textContent).toBe('a Rates17:59')

  // Only the last thing a work that waits said itself, neither its subagent nor the person.
  expect(all.map((l) => l.dataset.kind)).toEqual([undefined, undefined, undefined, 'failed', 'question', undefined, undefined, undefined])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-heard-line\[data-kind='question'\] \{\s*--kind: var\(--you-text\);/)
  expect(css).toMatch(/\.bt-heard-line\[data-kind='failed'\] \{\s*--kind: var\(--bad-text\);/)

  // Its name opens it as its card's does, also in «to {work}».
  await user.click(within(all[1]!).getByRole('button', { name: 'Rates' }))
  expect(document.querySelector('.rail [aria-current]')!.textContent).toBe('Trabajo')
  expect(await screen.findByRole('heading', { name: 'Rates' })).toBeTruthy()
  expect(document.activeElement).not.toBe(document.body)

  // With one project there is nothing to tell apart; with more, each line says whose it is.
  expect(document.querySelector('.bt-place')).toBeNull()
  cleanup()
  await open({
    repos: [...['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((id) => ({ ...repos[0]!, id, path: `/r/${id}` })), ...repos, { ...repos[0]!, id: 'pay', path: '/r/pay' }],
    workspaces: [work('a', 'Prices'), { ...work('b', 'Rates'), repoId: 'pay' }],
    states: { a: 'needs-you' },
    activity: { a: [line(now - 9, 'one', 'stuck')], b: [line(now - 8, 'two'), line(now - 7, 'Le has escrito: go on', 'prompt')] },
    subagents: { a: [sub('s', now - 1)] },
    team: { a: [member('s', 'Found it')] }
  })
  await user.click(button())
  await waitFor(() => expect(lines()).toHaveLength(4))
  expect(lines().map((l) => l.querySelector('header')!.firstElementChild!.textContent)).toEqual(['shop', 'pay', 'pay', 'shop'])
  expect(document.querySelector('.bt-place')!.getAttribute('title')).toBe('shop')
  expect(lines()[0]!.dataset.kind).toBe('failed')
  // Its colour is that of its place among all, the first again after the seventh.
  expect([...document.querySelectorAll('.bt-place')].map((e) => e.className)).toEqual(['bt-place face-red', 'bt-place face-violet', 'bt-place face-violet', 'bt-place face-red'])

  // Past midnight, with nothing new said, today's are yesterday's.
  cleanup()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date(2026, 11, 30, 23, 59, 30))
  await open({ activity: { a: [line(seconds(), 'late')] } })
  fireEvent.click(button())
  await waitFor(() => expect(lines()).toHaveLength(1))
  expect(time(lines()[0]!)).toBe('23:59')
  await act(async () => vi.advanceTimersByTime(90_000))
  expect(time(lines()[0]!)).toBe('30 dic, 23:59')
  vi.useRealTimers()

  cleanup()
  await open()
  await user.click(button())
  expect(await within(panel()!).findByText('Nadie ha dicho nada todavía')).toBeTruthy()
})

it('it follows what is said only from the end', async () => {
  const answers: Record<string, { ok: (l: ActivityLine[]) => void; no: (e: Error) => void }> = {}
  const { user, api } = await open({ workspaces: [work('a', 'Prices'), work('b', 'Rates')] }, false, () => {
    vi.spyOn(window.atril.activity, 'get').mockImplementation((id) => new Promise((ok, no) => (answers[id] = { ok, no })))
  })
  const changed = vi.fn()
  const live = new MutationObserver(changed)
  live.observe(document.body, { subtree: true, attributeFilter: ['aria-live'] })
  await user.click(button())
  const log = within(panel()!).getByRole('log')
  expect(log.textContent).toBe('')
  // What was there is not told aloud, only what comes later.
  expect(log.getAttribute('aria-live')).toBe('off')
  // It was never otherwise.
  expect(changed).not.toHaveBeenCalled()
  live.disconnect()
  let height = 1000
  Object.defineProperty(log, 'scrollHeight', { configurable: true, get: () => height })
  Object.defineProperty(log, 'clientHeight', { configurable: true, get: () => 200 })
  Object.defineProperty(log, 'scrollTop', { configurable: true, writable: true, value: 0 })

  await act(async () => answers.a!.ok([line(1, 'first')]))
  // One work has not answered yet.
  expect([log.textContent, log.scrollTop]).toEqual(['', 0])
  await act(async () => answers.b!.no(new Error('x')))
  await waitFor(() => expect(said()).toEqual(['first']))
  expect(within(panel()!).getByRole('log')).toBe(log)
  expect(log.scrollTop).toBe(1000)
  expect(log.getAttribute('aria-live')).toBe('polite')

  const scrolled = (top: number): void => {
    log.scrollTop = top
    fireEvent.scroll(log)
  }
  const push = (at: number, text: string): void => {
    height += 100
    act(() => api.pushActivity('a', [line(at, text)]))
  }
  scrolled(height - 200 - 40)
  push(2, 'second')
  expect(log.scrollTop).toBe(1100)
  scrolled(height - 200 - 41)
  push(3, 'third')
  expect(log.scrollTop).toBe(859)
  scrolled(height - 200)
  // The newest is the same one: nothing moves.
  log.scrollTop = 990
  height += 100
  act(() => api.pushActivity('a', [line(3, 'third')]))
  expect(log.scrollTop).toBe(990)
  push(4, 'fourth')
  expect(log.scrollTop).toBe(height)

  // A line keeps its element when another comes before it, or it would be told again.
  const [fourth] = lines()
  act(() => api.pushActivity('a', [line(4, 'fourth'), line(1, 'first')]))
  expect(said()).toEqual(['first', 'fourth'])
  expect(lines()[1]).toBe(fourth)

  // The same words twice within one second, with others between.
  const wrong = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  act(() => api.pushActivity('a', [line(5, 'yes'), line(5, 'no'), line(5, 'yes')]))
  expect(said()).toEqual(['yes', 'no', 'yes'])
  expect(wrong).not.toHaveBeenCalled()
})
