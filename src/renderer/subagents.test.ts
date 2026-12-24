// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SubagentEntry } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const run = (id: string): SubagentEntry => ({ id, type: 'explorer', startedAt: 10 })
const done = (id: string): SubagentEntry => ({ id, type: 'explorer', startedAt: 10, endedAt: 20 })
const subs = (branch: string): string | null =>
  Array.from(document.querySelectorAll('.ov-card'))
    .find((i) => i.querySelector('.ov-branch')?.textContent === branch)
    ?.querySelector('.ov-subs')?.textContent ?? null

describe('subagents', () => {
  it('the card counts running subagents and the row does not', async () => {
    const api = mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false), workspace('aaaaaaa3', 'PF-3', false)],
      // Stopped in tmux terms (jsdom cannot mount xterm); the state files say they work (W700 covers stopped ones).
      states: { aaaaaaa1: 'working', aaaaaaa2: 'working', aaaaaaa3: 'working' },
      subagents: { aaaaaaa1: [run('a'), done('b'), run('c')], aaaaaaa2: [run('d')], aaaaaaa3: [done('e')] }
    })
    render(createElement(App))
    await screen.findByText('PF-3')
    await userEvent.click(screen.getByRole('button', { name: 'Todos' }))

    // `get` resolves after the cards render, so wait for it.
    await waitFor(() => expect([subs('PF-1'), subs('PF-2'), subs('PF-3')]).toEqual(['2 subagentes', '1 subagente', null]))

    // Live: the same ids ending (an endedAt flip) clears the count; a new run shows up.
    act(() => {
      api.pushSubagents('aaaaaaa1', [done('a'), done('b'), done('c')])
      api.pushSubagents('aaaaaaa3', [done('e'), run('f')])
    })
    expect([subs('PF-1'), subs('PF-2'), subs('PF-3')]).toEqual([null, '1 subagente', '1 subagente'])
    expect(document.querySelector('.col.left')!.textContent).not.toContain('subagente')
  })
})
