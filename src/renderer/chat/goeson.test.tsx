// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, ChatMessage } from '../../preload/api'
import { App } from '../App'
import { openTune } from '../components/Effort'
import { setDraft } from '../given'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
const NOW = new Date(2026, 11, 31, 12, 0)
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
  vi.unstubAllGlobals()
})

let n = 0
const says = (text: string): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'agent', text })
const cmd = (text: string): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'person', text, command: true })
const limit = (hours: number): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'event', what: 'limit', text: 'You hit your limit', until: new Date(NOW.getTime() + hours * 3_600_000).toISOString() })
async function boot(messages: ChatMessage[], state: AgentState, more: (id: string) => Parameters<typeof mockApi>[0] = () => ({}), work: object = {}) {
  const id = `f${++n}`
  const api = mockApi({ workspaces: [{ ...workspace(id, 'PF-1'), ...work }], states: { [id]: state }, chat: { [id]: { messages, more: false, cursor: '' } }, ...more(id) })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByRole('region', { name: 'Conversación' })
  await act(async () => undefined)
  return { api, user, id }
}
const problem = (): HTMLElement => document.querySelector<HTMLElement>('.chat .problem')!
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const goal = (): HTMLElement | null => screen.queryByRole('group', { name: 'Meta' })
const ALONE = /sigue solo a esa hora si lo dejas como está/, OTHER = /Con otro modelo puede seguir ya/

it('a used up plan says when it goes on and offers another model', async () => {
  const { user } = await boot([says('a'), limit(24)], 'needs-you')
  expect(problem().textContent).toMatch(/hasta que se recargue el plan/)
  expect(problem().textContent).toMatch(/\. Claude Code sigue/)
  expect(problem().textContent).toMatch(ALONE)
  expect(problem().textContent).toMatch(OTHER)
  await user.click(within(problem()).getByRole('button', { name: 'Usar otro modelo' }))
  expect(screen.getByRole('dialog', { name: 'Modelo y esfuerzo' }).contains(document.activeElement)).toBe(true)
  expect(box().value).toBe('')
  cleanup()
  // Too far for Claude Code to wait.
  await boot([limit(24.1)], 'needs-you')
  expect(problem().textContent).not.toMatch(ALONE)
  expect(problem().textContent).toMatch(OTHER)
  cleanup()
  // Where its model is not chosen, nothing is offered.
  await boot([limit(2)], 'needs-you', undefined, { mode: 'review' })
  expect(problem().textContent).toMatch(ALONE)
  expect(problem().textContent).not.toMatch(OTHER)
  expect(within(problem()).queryByRole('button')).toBeNull()
  cleanup()
  // Nobody is there to go on.
  await boot([limit(2)], 'stopped')
  expect(problem().textContent).toMatch(/hasta que se recargue el plan/)
  expect(problem().textContent).not.toMatch(ALONE)
  expect(problem().textContent).not.toMatch(OTHER)
  cleanup()
  await boot([limit(-1)], 'needs-you')
  expect(problem().textContent).not.toMatch(ALONE)
  expect(problem().textContent).not.toMatch(OTHER)
  expect(within(problem()).getByRole('button', { name: 'Dile que siga' })).toBeTruthy()
})

it('the goal stands over the box until it is removed', async () => {
  const { api, user, id } = await boot([cmd('/goal que pasen las pruebas'), says('Voy')], 'working')
  expect(within(goal()!).getByTitle('que pasen las pruebas').textContent).toBe('que pasen las pruebas')
  expect(goal()!.querySelector('b')!.textContent).toBe('Meta')
  // Its own words out of what is read: it is still known.
  await act(async () => api.pushChat(id, { page: { messages: [says('Sigo')], more: false, cursor: '' } }))
  expect(goal()).toBeTruthy()
  const remove = (): HTMLButtonElement => within(goal()!).getByRole('button', { name: 'Quitar meta' })
  vi.mocked(window.atril.status.compose).mockResolvedValueOnce({ error: 'El agente no está' })
  await user.click(remove())
  expect(window.atril.status.compose).toHaveBeenCalledWith(id, '/goal clear')
  expect(within(goal()!).getByRole('alert').textContent).toBe('El agente no está')
  vi.mocked(window.atril.status.compose).mockRejectedValueOnce(new Error('x'))
  await user.click(remove())
  expect(within(goal()!).getByRole('alert').textContent).toBe('No he podido escribir al agente.')
  // What was said of one goal is not of the next.
  await act(async () => api.pushChat(id, { messages: [cmd('/goal otra')] }))
  expect(within(goal()!).queryByRole('alert')).toBeNull()
  await act(async () => api.pushChat(id, { messages: [cmd('/goal que pasen las pruebas')] }))
  let sent: () => void = () => undefined
  vi.mocked(window.atril.status.compose).mockImplementationOnce(() => new Promise((r) => (sent = () => r({ ok: true }))))
  await user.click(remove())
  expect(remove().disabled).toBe(true)
  await act(async () => sent())
  expect(within(goal()!).queryByRole('alert')).toBeNull()
  expect(remove().disabled).toBe(false)
  await act(async () => api.pushChat(id, { messages: [cmd('/goal clear')] }))
  expect(goal()).toBeNull()
  cleanup()
  // With its turn over there is no goal to be after.
  await boot([cmd('/goal x')], 'done')
  expect(goal()).toBeNull()
  cleanup()
  await boot([cmd('/goal x')], 'paused')
  expect(goal()).toBeTruthy()
  cleanup()
  // Sending would answer the permission that waits.
  await boot([cmd('/goal x')], 'needs-you', (w) => ({ waits: { [w]: { kind: 'permission', questions: [], next: 0, idle: false } as never } }))
  expect(goal()).toBeTruthy()
  expect(within(goal()!).queryByRole('button')).toBeNull()
})

it('what runs in the background is listed and can be asked to stop', async () => {
  const two = [{ id: 'b1', text: 'pnpm dev' }, { id: 'b2', text: 'Long tests' }]
  const every = vi.spyOn(window, 'setInterval')
  const { api, user, id } = await boot([says('0'), says('a')], 'done', (w) => ({ background: { [w]: two } }))
  const list = (): HTMLElement => screen.getByText('2 cosas de fondo').closest('details')!
  expect(within(list()).getByText('2 cosas de fondo').nextElementSibling!.textContent).toBe('pnpm dev')
  await user.click(screen.getByText('2 cosas de fondo'))
  expect(within(list()).getAllByRole('listitem').map((l) => l.querySelector('span')!.textContent)).toEqual(['pnpm dev', 'Long tests'])
  const stops = within(list()).getAllByRole('button', { name: 'Pídele que lo pare' })
  expect(stops.map((b) => document.getElementById(b.getAttribute('aria-describedby')!)!.textContent)).toEqual(['pnpm dev', 'Long tests'])
  await user.click(stops[1]!)
  expect(box().value).toBe('Para lo que tienes de fondo: «Long tests» (b2)')
  expect(window.atril.status.compose).not.toHaveBeenCalled()
  // It would write over what is there.
  expect(within(list()).queryByRole('button')).toBeNull()
  for (const [draft, buttons] of [[{ text: ' ' }, 2], [{ text: '', files: [{ id: 1, name: 'a.png' }] }, 0], [{ files: [] }, 2]] as const) {
    act(() => setDraft(id, { ...draft, files: [...('files' in draft ? draft.files : [])] }))
    expect(within(list()).queryAllByRole('button')).toHaveLength(buttons)
  }
  vi.mocked(window.atril.status.background).mockResolvedValue([two[0]!])
  await act(async () => api.pushChat(id, { messages: [says('b')] }))
  expect(await screen.findByText('1 cosa de fondo')).toBeTruthy()
  vi.mocked(window.atril.status.background).mockResolvedValue([])
  await act(async () => api.pushState(id, 'working'))
  expect(screen.queryByText(/de fondo$/)).toBeNull()
  // The hook writes after the last words, and nothing else changes.
  vi.mocked(window.atril.status.background).mockResolvedValue(two)
  await act(async () => every.mock.calls.filter(([, ms]) => ms === 5000).forEach(([f]) => (f as () => void)()))
  expect(screen.getByText('2 cosas de fondo')).toBeTruthy()
  // What was asked before is not told after.
  let late: () => void = () => undefined
  vi.mocked(window.atril.status.background).mockImplementationOnce(() => new Promise((r) => (late = () => r(two)))).mockResolvedValue([])
  await act(async () => api.pushChat(id, { messages: [says('c')] }))
  await act(async () => api.pushChat(id, { messages: [says('d')] }))
  await act(async () => late())
  expect(screen.queryByText(/de fondo$/)).toBeNull()
  cleanup()
  // Its session took them with it.
  await boot([says('a')], 'stopped', (w) => ({ background: { [w]: two } }))
  expect(screen.queryByText(/de fondo$/)).toBeNull()
})

it('only the work that is seen opens its card', async () => {
  const { user } = await boot([says('a')], 'done', () => ({ workspaces: [workspace('one1', 'PF-1'), workspace('two2', 'PF-2')], states: { one1: 'done', two2: 'done' } }))
  const card = (): HTMLElement | null => screen.queryByRole('dialog', { name: 'Modelo y esfuerzo' })
  act(() => openTune('two2'))
  expect(card()).toBeNull()
  await user.click(screen.getByRole('button', { name: /^PF-2/ }))
  act(() => openTune('one1'))
  expect(card()).toBeNull()
  act(() => openTune('two2'))
  expect(card()).not.toBeNull()
  const gone = vi.spyOn(window, 'removeEventListener')
  cleanup()
  expect(gone).toHaveBeenCalledWith('atril-tune', expect.any(Function))
})

it('an automation made in the chat opens its screen', async () => {
  const step = (more: object) => ({ name: 'mcp__atril__save_automation', arg: '', failed: false, ...more })
  const { user } = await boot([{ id: 'd1', at: NOW.toISOString(), kind: 'did', steps: [step({ automation: 'Payments in Safari' }), step({ failed: true }), step({})] }, says('Ya')], 'done')
  const cards = screen.getAllByRole('group', { name: 'Automatización' })
  expect(cards.map((c) => c.querySelector('small')!.textContent)).toEqual(['Payments in Safari'])
  expect([cards[0]!.querySelector('b')!.textContent, cards[0]!.nextSibling?.nodeName]).toEqual(['Ha guardado una automatización', 'SPAN'])
  await user.click(within(cards[0]!).getByRole('button', { name: 'Verla en Automatizaciones' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Automatizaciones' })).toBeTruthy()
})
