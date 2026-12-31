// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityLine } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const line = (text: string): ActivityLine => ({ at: Math.floor(Date.now() / 1000), kind: 'asks', text })
const WHERE = [
  ['the chat', '.ch-doing', {}],
  ['Batuta', '.bt-act > span', { view: 'batuta' }],
  ['the works of the dock', '.wk-says', { look: 'dock' }],
  ['«All»', '.ov-act-text', {}]
] as const

it('an answered work says it works wherever its line is', async () => {
  for (const [where, at, ui] of WHERE) {
    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart')], states: { aaaaaaa1: 'working' }, chat: { aaaaaaa1: { messages: [], more: false, cursor: '' } }, activity: { aaaaaaa1: [line('Te pregunta: ¿Se acumula?')] } }, { tutorialSeen: true, theme: 'auto', folded: {}, ...ui })
    render(<App />)
    const mine = await screen.findAllByText('feat/cart')
    if (where === 'the chat') await userEvent.setup().click(mine[0]!)
    if (where === '«All»') act(() => api.menu({ kind: 'overview' }))
    await waitFor(() => expect(document.querySelector(at)?.textContent, where).toBe('Trabajando'))
    act(() => api.pushActivity('aaaaaaa1', [line('Claude dice: **Ya** está')]))
    await waitFor(() => expect(document.querySelector(at)?.textContent, where).toBe('Claude dice: Ya está'))
    // One that has ended is told as it was, question or not.
    if (where === 'the works of the dock' || where === '«All»') {
      act(() => {
        api.pushState('aaaaaaa1', 'done')
        api.pushActivity('aaaaaaa1', [line('Te pregunta: ¿Se acumula?')])
      })
      await waitFor(() => expect(document.querySelector(at)?.textContent, where).toBe('Te pregunta: ¿Se acumula?'))
    }
    cleanup()
  }
})
