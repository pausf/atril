// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: () => null }))

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(cleanup)

const WORKS = [workspace('aaaaaaa1', 'feat/cart'), workspace('aaaaaaa2', 'feat/login'), { ...workspace('aaaaaaa3', 'feat/old'), merged: true as const }]
const open = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('.works [aria-current="true"]')].map((b) => b.closest<HTMLElement>('[data-work]')?.dataset['work'])

it('the work that was open comes back', async () => {
  mockSystemTheme(false, true)
  const lastOpen = vi.fn(async () => 'aaaaaaa2')
  const stored = { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' } as const
  mockApi({ workspaces: WORKS, lastOpen }, stored)
  render(<App />)
  await waitFor(() => expect(open()).toEqual(['aaaaaaa2']))
  // Of those that go on.
  expect(lastOpen.mock.calls).toEqual([[['aaaaaaa1', 'aaaaaaa2']]])
  expect(vi.mocked(window.atril.workspaces.reopen)).not.toHaveBeenCalled()
  cleanup()
  // The section is the one chosen in Settings.
  mockApi({ workspaces: WORKS, lastOpen }, { ...stored, own: { opens: 'tasks' } })
  render(<App />)
  await waitFor(() => expect(lastOpen).toHaveBeenCalledTimes(2))
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toMatch(/^Tareas/)
  cleanup()
  // None ever open.
  mockApi({ workspaces: WORKS }, stored)
  render(<App />)
  await waitFor(() => expect(vi.mocked(window.atril.away.last)).toHaveBeenCalled())
  expect(open()).toEqual([])
  cleanup()
  // A list that cannot be read chooses none, nor when it can.
  const api = mockApi({ workspaces: WORKS, lastOpen }, stored)
  const list = vi.fn().mockResolvedValueOnce({ problem: { error: 'damaged', detail: '', fix: 'reveal', file: 'workspaces.json' } }).mockResolvedValue(WORKS)
  window.atril.workspaces.list = list
  render(<App />)
  await waitFor(() => expect(list).toHaveBeenCalled())
  await act(async () => api.pushHistory([]))
  await waitFor(() => expect(document.querySelectorAll('.works [data-work]').length).toBe(2))
  expect(open()).toEqual([])
  expect(lastOpen).toHaveBeenCalledTimes(2)
})

it('what is chosen meanwhile stays', async () => {
  mockSystemTheme(false, true)
  let answer: (id: string) => void
  mockApi({ workspaces: WORKS, lastOpen: () => new Promise<string>((r) => (answer = r)) }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' })
  render(<App />)
  await waitFor(() => expect(vi.mocked(window.atril.away.last)).toHaveBeenCalled())
  await waitFor(() => expect(document.querySelector('.works [data-work="aaaaaaa1"] .wk-open')).not.toBeNull())
  fireEvent.click(document.querySelector('.works [data-work="aaaaaaa1"] .wk-open')!)
  expect(open()).toEqual(['aaaaaaa1'])
  await act(async () => answer!('aaaaaaa2'))
  await waitFor(() => expect(open()).toEqual(['aaaaaaa1']))
})
