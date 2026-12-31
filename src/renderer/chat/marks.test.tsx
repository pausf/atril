// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
const at = (n: number): string => new Date(Date.parse('2026-12-31T10:00:00Z') + n * 60_000).toISOString()

const gone = vi.fn()
/** Each message is 100 px under the one before; the conversation is 300 px high and starts at 50. */
let scrolled = 0
const resized = new Set<() => void>()
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { constructor(private on: () => void) {} observe(el: Element): void { if (el.className === 'ch-in') resized.add(this.on) } disconnect(): void { resized.delete(this.on) } })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => (f(), 0))
  scrolled = 0
  gone.mockClear()
  Element.prototype.scrollIntoView = function (this: Element, how?: unknown) {
    gone(this.previousElementSibling?.getAttribute('data-message'), how)
  }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const id = this.previousElementSibling?.getAttribute('data-message')
    return (this.classList.contains('ch-box') ? { top: 50, height: 300 } : { top: id ? 50 + 100 * Number(id.slice(1)) - scrolled : 0, height: 0 }) as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

let n = 0
let push: ReturnType<typeof mockApi>['pushChat']
async function boot(messages: ChatMessage[]) {
  const id = `ccccccc${++n}`
  ;({ pushChat: push } = mockApi({ workspaces: [workspace(id, 'PF-1', true)], states: { [id]: 'done' }, chat: { [id]: { messages, more: false, cursor: '' } } }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' }))
  render(<App />)
  await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
  fireEvent.click(await waitFor(() => document.querySelector(`.works [data-work="${id}"] button, .works button[data-work="${id}"]`)!))
  await waitFor(() => expect(document.querySelectorAll('.ch-me').length).toBeGreaterThan(0))
}
const mine = (i: number, text = `Say ${i}`, more = {}): ChatMessage => ({ kind: 'person', id: `m${i}`, at: at(i), text, ...more })
const rail = (): HTMLElement | null => screen.queryByRole('navigation', { name: 'Lo que has dicho tú' })
const marks = (): HTMLElement[] => within(rail()!).getAllByRole('button')

it('the rail has what the person said', async () => {
  const answer = mine(9, 'Red', { asked: 'Colour?' })
  await boot([mine(0), mine(1), mine(2), answer])
  expect(rail()).toBeNull()
  cleanup()
  await boot([0, 1, 2, 3].map((i) => mine(i)))
  expect(marks()).toHaveLength(4)
  cleanup()
  await boot([mine(0, ' Do it\n\nlike   this'), { kind: 'agent', id: 'm1', at: at(1), text: 'Vale.' }, mine(2, 'x'.repeat(90)), mine(3, '\n\n- /home/given/w/1.png\n- ./docs/a.pdf'), mine(4), mine(5, '', { shots: [0] }), answer])
  expect(marks().map((b) => b.getAttribute('aria-label'))).toEqual(['Do it like this', 'x'.repeat(80), '1.png, a.pdf', 'Say 4', 'Tu imagen'])
  cleanup()
  await boot(Array.from({ length: 45 }, (_, i) => mine(i)))
  expect(marks().map((b) => b.getAttribute('aria-label'))).toEqual(Array.from({ length: 40 }, (_, i) => `Say ${i + 5}`))
})

it('the marks follow what comes', async () => {
  const messages = [0, 1, 2, 3].map((i) => mine(i))
  await boot(messages)
  // Where one is is looked at once it is drawn.
  await waitFor(() => expect(marks()[1]!.getAttribute('aria-current')).toBe('true'))
  scrolled = 400
  fireEvent.scroll(document.querySelector('.ch-box')!)
  expect(marks().at(-1)!.getAttribute('aria-current')).toBe('true')
  await act(async () => push(`ccccccc${n}`, { messages: [...messages, mine(4)] }))
  await waitFor(() => expect(marks()).toHaveLength(5))
  scrolled = 500
  await waitFor(() => {
    fireEvent.scroll(document.querySelector('.ch-box')!)
    expect(marks().map((b) => b.getAttribute('aria-current'))).toEqual([null, null, null, null, 'true'])
  })
})

it('a mark brings its message', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(at(9)) })
  await boot([0, 1, 2, 3, 4].map((i) => mine(i)))
  const now = (): (string | null)[] => marks().filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.getAttribute('aria-label'))
  // The middle is at 200: the second is at 150.
  await waitFor(() => expect(now()).toEqual(['Say 1']))
  scrolled = 150
  fireEvent.scroll(document.querySelector('.ch-box')!)
  expect(now()).toEqual(['Say 3'])
  // What is unfolded moves them, and nobody scrolls.
  scrolled = 50
  act(() => resized.forEach((on) => on()))
  expect(now()).toEqual(['Say 2'])
  scrolled = -900
  fireEvent.scroll(document.querySelector('.ch-box')!)
  expect(now()).toEqual([])
  const [first, second] = marks()
  expect(rail()!.textContent).toBe('')
  fireEvent.mouseEnter(first!)
  expect(rail()!.textContent).toBe('Say 0hace 9 min')
  fireEvent.mouseLeave(first!)
  expect(rail()!.textContent).toBe('')
  // The keyboard's stays while the pointer goes by; the one of a press does not.
  const matches = vi.spyOn(second!, 'matches').mockReturnValue(true)
  fireEvent.focus(second!)
  fireEvent.mouseEnter(first!)
  fireEvent.mouseLeave(first!)
  expect(rail()!.textContent).toBe('Say 1hace 8 min')
  expect(matches).toHaveBeenLastCalledWith(':focus-visible')
  fireEvent.blur(second!)
  expect(rail()!.textContent).toBe('')
  matches.mockReturnValue(false)
  fireEvent.focus(second!)
  expect(rail()!.textContent).toBe('')
  gone.mockClear()
  fireEvent.click(second!)
  expect(gone).toHaveBeenCalledWith('m1', { block: 'start', behavior: 'smooth' })
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
  fireEvent.click(second!)
  expect(gone).toHaveBeenLastCalledWith('m1', { block: 'start', behavior: 'auto' })
  vi.useRealTimers()
  // Nothing goes on looking once it has left.
  const ask = vi.fn(() => 0)
  const cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', ask)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const box = document.querySelector('.ch-box')!
  fireEvent.scroll(box)
  expect(ask).toHaveBeenCalledTimes(1)
  cleanup()
  expect([resized.size, cancel.mock.calls]).toEqual([0, [[0]]])
  fireEvent.scroll(box)
  expect(ask).toHaveBeenCalledTimes(1)
})
