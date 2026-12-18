// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowBoxes, FlowDocs, FlowStage, NewTests } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { WARN_AT } from './warn'

vi.mock('../components/Terminal', async () => {
  const { createElement } = await import('react')
  return { Terminal: () => createElement('div', { className: 'xterm-host' }, createElement('textarea', { className: 'xterm-helper-textarea', 'aria-label': 'Terminal' })) }
})

const log = (...qs: string[]): string => ['## Decision log', ...qs.map((q) => `- Q: ${q}? → A: yes (assumed).`), ''].join('\n')
const docs = (text: string): FlowDocs => ({ change: 'add-x', files: [{ name: 'proposal.md', text, mtimeMs: 1 }] })
const build: FlowStage = { stage: 'construir', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'T1' } }
const BOXES: FlowBoxes = { total: WARN_AT + 1, boxes: [{ index: 0, text: 'the main part', state: 'current', files: [] }] }
const TESTS: NewTests = { files: [{ path: 'src/a.test.ts', seen: 'green' }, { path: 'src/b.test.ts', seen: null }] }

const count = (sel: string): number => document.querySelectorAll(sel).length

async function boot() {
  const api = mockApi(
    {
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false)],
      states: { aaaaaaa1: 'working', aaaaaaa2: 'working' },
      flow: build,
      boxes: BOXES,
      tests: TESTS,
      docs: docs(log('First one', 'Second one'))
    },
    { tutorialSeen: true, theme: 'auto', folded: {} }
  )
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return { api, user }
}

/** The agent writes again: same stage announced, the document rewritten, the boxes read on their 3-s tick. */
async function refresh(api: Awaited<ReturnType<typeof boot>>['api'], text: string): Promise<void> {
  vi.mocked(api.flowApi.docs).mockResolvedValue(docs(text))
  act(() => api.pushFlow('aaaaaaa1', { ...build }))
  await act(() => vi.advanceTimersByTimeAsync(3000))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  mockSystemTheme(false)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('sibling sections keep one key each', () => {
  it('the assumed decisions section stays single across refreshes', async () => {
    // W1130
    const { api } = await boot()
    await screen.findByText('2 decisiones asumidas')
    expect(count('.fassumed')).toBe(1)
    for (let i = 0; i < 5; i++) {
      await refresh(api, log('First one', 'Second one'))
      expect(count('.fassumed')).toBe(1)
      expect(document.querySelectorAll('.fassumed li')).toHaveLength(2)
    }
  })

  it('the sections stay single and follow the work after switching and back', async () => {
    // W1131: PF-2's change holds another decision.
    const { api, user } = await boot()
    await screen.findByText('2 decisiones asumidas')
    vi.mocked(api.flowApi.docs).mockResolvedValue(docs(log('Only in the second')))
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await screen.findByText('1 decisión asumida')
    expect(count('.fassumed')).toBe(1)
    expect(document.querySelector('.fassumed')?.textContent).toMatch(/Only in the second/)
    expect(document.querySelector('.fassumed')?.textContent).not.toMatch(/First one/)

    vi.mocked(api.flowApi.docs).mockResolvedValue(docs(log('First one', 'Second one')))
    await user.click(screen.getByRole('button', { name: /^PF-1/ }))
    await screen.findByText('2 decisiones asumidas')
    expect(count('.fassumed')).toBe(1)
    expect(count('.ftests')).toBe(1)
    expect(document.querySelector('.fassumed')?.textContent).not.toMatch(/Only in the second/)
  })
})
