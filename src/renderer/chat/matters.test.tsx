// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
const at = (n: number): string => new Date(Date.parse('2026-12-31T10:00:00Z') + n * 60_000).toISOString()

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

let n = 0
async function boot(steps: boolean) {
  const id = `bbbbbbb${++n}`
  const messages: ChatMessage[] = [{ kind: 'agent', id: 'a', at: at(1), text: 'Vale.' }, ...(steps ? [{ kind: 'did' as const, id: 'd', at: at(2), steps: [{ name: 'Read', arg: 'a', failed: false }] }] : [])]
  mockApi({ workspaces: [workspace(id, 'PF-1', true)], states: { [id]: 'done' }, chat: { [id]: { messages, more: false, cursor: '' } } }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock', own: { corners: 'round' } })
  render(<App />)
  await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
  fireEvent.click(await waitFor(() => document.querySelector(`.works [data-work="${id}"] button, .works button[data-work="${id}"]`)!))
  await screen.findByText('Vale.')
}

it('only what matters is a choice of the look', async () => {
  await boot(true)
  const pressed = (): (string | null)[] => within(screen.getByRole('group', { name: 'Pasos en el chat' })).getAllByRole('button').map((b) => `${b.textContent} ${b.getAttribute('aria-pressed')}`)
  const root = (): (string | null)[] => ['steps', 'corners'].map((k) => document.documentElement.getAttribute(`data-own-${k}`))
  expect(pressed()).toEqual(['Todo true', 'Solo lo importante false'])
  expect(root()).toEqual([null, 'round'])
  fireEvent.click(screen.getByRole('button', { name: 'Solo lo importante' }))
  expect(pressed()).toEqual(['Todo false', 'Solo lo importante true'])
  // The rest of the look stays.
  expect(root()).toEqual(['matters', 'round'])
  expect(window.atril.ui.set).toHaveBeenLastCalledWith({ own: { corners: 'round', steps: 'matters' } })
  fireEvent.click(screen.getByRole('button', { name: 'Todo' }))
  expect(root()).toEqual([null, 'round'])
  cleanup()
  await boot(false)
  expect(screen.queryByRole('group', { name: 'Pasos en el chat' })).toBeNull()
  // The same, in Settings.
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /^Ajustes/ }))
  fireEvent.click(within(await screen.findByRole('navigation', { name: 'Secciones de Ajustes' })).getByText('A tu gusto'))
  fireEvent.click(within(await screen.findByRole('group', { name: 'Partes' })).getByRole('button', { name: 'Chat' }))
  await act(async () => fireEvent.click(within(screen.getByRole('group', { name: 'Pasos en el chat' })).getByRole('button', { name: 'Solo lo importante' })))
  expect(root()[0]).toBe('matters')
})

it('a stretch that has not ended stays', async () => {
  const id = `bbbbbbb${++n}`
  const did = (key: string, more = {}): ChatMessage => ({ kind: 'did', id: key, at: at(2), steps: [{ name: 'Read', arg: 'a', failed: false }, { name: 'Bash', arg: 'ls', command: 'ls', failed: false, ...more }] })
  const me = (key: string): ChatMessage => ({ kind: 'person', id: key, at: at(1), text: key })
  const draw = (messages: ChatMessage[], state: 'working' | 'needs-you' | 'done', steps?: 'matters') => {
    cleanup()
    mockApi({ workspaces: [workspace(id, 'PF-1', true)], states: { [id]: state }, chat: { [id]: { messages, more: false, cursor: '' } } }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock', ...(steps && { own: { steps } }) })
    render(<App />)
  }
  const open = async (): Promise<void> => {
    await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
    fireEvent.click(await waitFor(() => document.querySelector(`.works [data-work="${id}"] button, .works button[data-work="${id}"]`)!))
    await waitFor(() => expect(document.querySelector('.ch-did')).not.toBeNull())
  }
  const going = (): boolean[] => [...document.querySelectorAll('.ch-did, .con')].map((e) => e.classList.contains('going'))
  const heads = (): number => document.querySelectorAll('.ch-who').length
  for (const state of ['working', 'needs-you'] as const) {
    draw([did('d1'), me('one'), did('d2')], state, 'matters')
    await open()
    await waitFor(() => expect(going()).toEqual([false, false, true, true]))
    // The first turn is only steps that nobody sees; the last goes on.
    expect(heads()).toBe(1)
    expect(document.querySelector('.ch-me')!.compareDocumentPosition(document.querySelector('.ch-who')!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  }
  draw([did('d1'), me('one'), did('d2')], 'done', 'matters')
  await open()
  expect([going(), heads()]).toEqual([[false, false, false, false], 0])
  draw([did('d1'), me('one'), did('d2')], 'done')
  await open()
  expect(heads()).toBe(2)
  // What failed, what left a picture and what goes on talking keep theirs.
  draw([did('d1', { failed: true }), me('one'), { ...did('d2'), shots: [0] } as unknown as ChatMessage, me('two'), did('d3'), { kind: 'agent', id: 'a', at: at(3), text: 'Vale.' }], 'done', 'matters')
  await open()
  expect(heads()).toBe(3)
})
