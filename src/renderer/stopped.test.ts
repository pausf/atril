// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SubagentEntry } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const run = (id: string): SubagentEntry => ({ id, type: 'explorer', startedAt: 10 })
const done = (id: string): SubagentEntry => ({ id, type: 'explorer', startedAt: 10, endedAt: 20 })

// All stopped in tmux terms (jsdom cannot mount xterm); the state files say which one still works.
const data = () => {
  const now = Math.floor(Date.now() / 1000)
  return {
    workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false), workspace('aaaaaaa3', 'PF-3', false), { ...workspace('aaaaaaa4', 'PF-4', false), merged: true as const }],
    states: { aaaaaaa1: 'working', aaaaaaa2: 'stopped', aaaaaaa3: 'stopped' } as const,
    activity: {
      aaaaaaa1: [{ at: now - 60, kind: 'edit' as const, text: 'Editando src/a.ts' }],
      aaaaaaa2: [{ at: now - 300, kind: 'edit' as const, text: 'Editando src/b.ts' }]
    },
    subagents: { aaaaaaa1: [run('a'), run('b'), done('c')], aaaaaaa2: [run('d'), run('e'), done('f')], aaaaaaa3: [run('g')], aaaaaaa4: [run('h')] }
  }
}

const row = (branch: string): HTMLElement =>
  Array.from(document.querySelectorAll<HTMLElement>('.ws-item')).find((i) => i.querySelector('.ws-branch')?.textContent === branch)!
const card = (branch: string): HTMLElement =>
  Array.from(document.querySelectorAll<HTMLElement>('.ov-card')).find((c) => c.querySelector('.ov-branch')?.textContent === branch)!

describe('a stopped work', () => {
  it('a stopped row reads as stopped', async () => {
    mockApi(data())
    render(createElement(App))
    await screen.findByText('PF-3')
    await waitFor(() => expect(row('PF-2').querySelector('.ws-subs')?.textContent).toBe('2 subagentes cortados'))
    expect(row('PF-2').querySelector('.ws-subs')?.classList.contains('cut')).toBe(true)
    expect(row('PF-3').querySelector('.ws-subs')?.textContent).toBe('1 subagente cortado')
    // A merged work with no session reads «done», yet nothing runs there either.
    expect(row('PF-4').querySelector('.ws-subs')?.textContent).toBe('1 subagente cortado')
    const act = row('PF-2').querySelector('.ws-act')!
    expect(act.textContent).toBe('Lo último: Editando src/b.ts')
    expect(act.getAttribute('title')).toBe('Lo último: Editando src/b.ts')

    // The live row beside it keeps the running count and the bare line.
    expect(row('PF-1').querySelector('.ws-subs')?.textContent).toBe('2 subagentes')
    expect(row('PF-1').querySelector('.ws-subs')?.classList.contains('cut')).toBe(false)
    expect(row('PF-1').querySelector('.ws-act')?.textContent).toBe('Editando src/a.ts')
  })

  it('a stopped card reads as stopped', async () => {
    const user = userEvent.setup()
    mockApi(data())
    render(createElement(App))
    await screen.findByText('PF-3')
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await waitFor(() => expect(card('PF-2').querySelector('.ov-subs')?.textContent).toBe('2 subagentes cortados'))
    expect(card('PF-2').querySelector('.ov-subs')?.classList.contains('cut')).toBe(true)
    expect(card('PF-3').querySelector('.ov-subs')?.textContent).toBe('1 subagente cortado')
    expect(card('PF-2').querySelector('.ov-act-text')?.textContent).toBe('Lo último: Editando src/b.ts')
    expect(card('PF-2').querySelector('.ov-ago')?.textContent).toBe('hace 5 min')

    expect(card('PF-1').querySelector('.ov-subs')?.textContent).toBe('2 subagentes')
    expect(card('PF-1').querySelector('.ov-subs')?.classList.contains('cut')).toBe(false)
    expect(card('PF-1').querySelector('.ov-act-text')?.textContent).toBe('Editando src/a.ts')
  })
})
