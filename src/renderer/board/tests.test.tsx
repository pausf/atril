// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaStatus } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const status = (live: boolean): QaStatus => ({ target: null, live, shots: [] }) as unknown as QaStatus

it('hidden, it does not ask for the tests that run', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const work = (id: string, title: string) => ({ ...workspace(id, `b-${id}`, false), title })
  const api = mockApi({ workspaces: [work('live', 'Live'), work('still', 'Still')], qa: { live: status(true) } })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Tablero' }))
  const asked = (): number[] => ['live', 'still'].map((id) => vi.mocked(window.atril.qa.status).mock.calls.filter(([x]) => x === id).length)
  const pass = (ms: number): Promise<unknown> => act(() => vi.advanceTimersByTimeAsync(ms))
  const look = (hidden: boolean): Promise<void> => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    return act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  }
  await waitFor(() => expect(screen.getByRole('region', { name: 'Test' }).textContent).toContain('Live'))
  expect(asked()).toEqual([1, 1])
  await look(true)
  await pass(20_000)
  expect(asked()).toEqual([1, 1])
  // A work that moves is read all the same.
  await act(async () => api.pushState('still', 'working'))
  expect(asked()).toEqual([1, 2])
  // Back in sight: at once, only the one that runs, and then every 5 s.
  await look(false)
  expect(asked()).toEqual([2, 2])
  await pass(5000)
  expect(asked()).toEqual([3, 2])
  // It ended meanwhile: nothing runs, so nothing is asked again.
  await look(true)
  api.setQa('live', status(false))
  await look(false)
  expect(asked()).toEqual([4, 2])
  await look(true)
  await look(false)
  await pass(20_000)
  expect(asked()).toEqual([4, 2])
  // Another screen in front: nobody asks.
  api.setQa('live', status(true))
  await act(async () => api.pushState('live', 'working'))
  expect(asked()).toEqual([5, 2])
  fireEvent.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await look(true)
  await look(false)
  await pass(20_000)
  expect(asked()).toEqual([5, 2])
})
