// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

const watchers = new Set<{ seen: Element[]; look: () => void }>()
beforeEach(() => {
  mockSystemTheme(false, true)
  start = 100
  watchers.clear()
  vi.stubGlobal('ResizeObserver', class {
    seen: Element[] = []
    constructor(readonly look: () => void) {}
    observe(x: Element): void {
      this.seen.push(x)
      watchers.add(this)
    }
    disconnect(): void {
      watchers.delete(this)
    }
  })
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const asks = (since: number): AgentWait => ({ kind: 'question', since, next: 0, idle: false, questions: [{ question: `Q${since}`, header: '', multiSelect: false, options: [{ label: 'Yes', description: '' }, { label: 'No', description: '' }] }] })
const work = (id: string) => ({ ...workspace(id, id), repoId: 'shop' })
/** Where the end of each work's card is, over a column that ends at 500. */
let ends: Record<string, number>
let start = 100
async function open(waits: Record<string, AgentWait>, states: Record<string, 'working' | 'needs-you'>) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const says = this.matches('.ask') ? Object.keys(ends).find((q) => this.textContent!.includes(q)) : undefined
    return (says ? new DOMRect(0, start, 200, ends[says]! - start) : new DOMRect(0, 20, 200, 480)) as DOMRect
  })
  const api = mockApi(
    { repos: [{ id: 'shop', path: '/r/shop', mode: 'worktree', reason: '', health: 'ok' }], workspaces: [work('a'), work('b')], states, waits } as never,
    { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' }
  )
  render(<App />)
  await screen.findAllByRole('article')
  return api
}
const top = (): number => document.querySelector('.bt-col')!.scrollTop

it('what asks comes into sight once', async () => {
  ends = { Q1: 600, Q2: 900 }
  await open({ a: asks(1), b: asks(2) }, { a: 'needs-you', b: 'needs-you' })
  await waitFor(() => expect(document.querySelectorAll('.bt-col .ask')).toHaveLength(2))
  // Only as much as the first needs, over the fade; the second does not take it away.
  expect(top()).toBe(134)
  // It is the person's from then on.
  document.querySelector('.bt-col')!.scrollTop = 0
  await act(async () => void window.dispatchEvent(new Event('focus')))
  expect(top()).toBe(0)
  cleanup()
  vi.restoreAllMocks()
  // One that fits moves nothing.
  ends = { Q1: 300 }
  await open({ a: asks(1) }, { a: 'needs-you', b: 'working' })
  await waitFor(() => expect(document.querySelector('.bt-col .ask')).toBeTruthy())
  expect(top()).toBe(0)
})

it('what grows under it does not hide it again', async () => {
  const col = (): HTMLElement => document.querySelector('.bt-col')!
  const grow = (to: number): void => {
    ends = { Q1: to }
    for (const w of [...watchers]) if (w.seen.some((x) => x.matches('.bt-note'))) w.look()
  }
  const begin = async (): Promise<void> => {
    cleanup()
    vi.restoreAllMocks()
    ends = { Q1: 600 }
    await open({ a: asks(1) }, { a: 'needs-you', b: 'working' })
    await waitFor(() => expect(top()).toBe(134))
    ends = {}
  }
  await begin()
  grow(510)
  expect(top()).toBe(178)
  // Gone above, it comes down under the heading; a tall one keeps its buttons in sight.
  start = -60
  grow(300)
  expect(top()).toBe(58)
  grow(466)
  expect(top()).toBe(58)
  grow(456)
  expect(top()).toBe(48)
  start = 100
  // Answered a moment before the column hears of it.
  const card = document.querySelector('.bt-col .ask')!
  card.removeAttribute('data-kind')
  grow(900)
  expect(top()).toBe(48)
  card.setAttribute('data-kind', 'question')
  // Settled: from then on it is left alone.
  await act(async () => void (await vi.advanceTimersByTimeAsync(3000)))
  grow(700)
  expect(top()).toBe(48)
  for (const by of ['wheel', 'pointerDown', 'keyDown'] as const) {
    await begin()
    fireEvent[by](col())
    grow(700)
    expect(top(), by).toBe(134)
  }
  // Answered, nothing follows it.
  await begin()
  cleanup()
  expect([...watchers].some((w) => w.seen.some((x) => x.matches('.bt-note')))).toBe(false)
})
