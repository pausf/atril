// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Threads, type Sent } from './Threads'

let resized: () => void = () => undefined
let calm = false
let shift = 0
/** What the last observer watches; `null` once it is let go. */
let watched: Element[] | null = null
beforeEach(() => {
  calm = false
  shift = 0
  vi.stubGlobal('ResizeObserver', class {
    seen: Element[] = []
    constructor(cb: () => void) { resized = cb; watched = this.seen }
    observe(el: Element): void { this.seen.push(el) }
    disconnect(): void { if (watched === this.seen) watched = null }
  })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: calm && q.includes('reduced-motion') }))
  const boxes: Record<string, [number, number, number, number]> = { root: [0, 0, 600, 500], box: [100, 440, 400, 40], shop: [10, 0, 200, 400], api: [220, 0, 200, 400], far: [700, 0, 200, 400], fresh: [300, 0, 200, 400] }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, w, h] = boxes[this.getAttribute('data-col') ?? this.getAttribute('data-thread') ?? ''] ?? [0, 0, 0, 0]
    // The drawing is not at the window's corner.
    const left = (this.getAttribute('data-col') ? x - shift : x) + 50
    const top = y + 30
    return { left, top, width: w, height: h, right: left + w, bottom: top + h, x: left, y: top } as DOMRect
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

const ids = ['shop', 'api', 'far']
const stage = (chosen: string[] = [], sent: Sent | null = null, cols = ids, drawn = true) => (
  <div data-thread="root">
    <div className="bt-cols">
      {cols.map((id) => (
        <section key={id} data-col={id} />
      ))}
    </div>
    <form data-thread="box" />
    {drawn && <Threads chosen={chosen} sent={sent} />}
  </div>
)
const paths = (): [string | null, string | null, boolean][] => [...document.querySelectorAll('.bt-threads path')].map((p) => [p.getAttribute('data-to'), p.getAttribute('d'), p.classList.contains('on')])
const circles = (): SVGElement[] => [...document.querySelectorAll<SVGElement>('.bt-pulse')]
const dots = (): (string | null)[] => circles().map((c) => c.getAttribute('data-to'))
// jsdom has no AnimationEvent, so React listens for the prefixed name.
const arrive = (c: Element): void => void fireEvent(c, new Event('webkitAnimationEnd', { bubbles: true }))

it('a thread goes to each project', () => {
  render(stage(['api']))
  // Not to the one off screen.
  expect(paths()).toEqual([
    ['shop', 'M300 440C300 420 110 420 110 400', false],
    ['api', 'M300 440C300 420 320 420 320 400', true]
  ])
  expect(document.querySelector('.bt-threads')!.getAttribute('aria-hidden')).toBe('true')
  expect(readFileSync('src/renderer/styles.css', 'utf8')).toMatch(/\.bt-threads \{[^}]*pointer-events: none;/)
  // They follow the columns as they scroll or resize.
  shift = 100
  act(() => void fireEvent.scroll(document.querySelector('.bt-cols')!))
  expect(paths().map(([to]) => to)).toEqual(['shop', 'api'])
  expect(paths()[0]![1]).toBe('M300 440C300 420 10 420 10 400')
  shift = 400
  act(() => resized())
  expect(paths().map(([to]) => to)).toEqual(['far'])
  // A column whose middle is on either edge still has its thread.
  shift = 110
  act(() => resized())
  expect(paths().map(([, d]) => d!.split(' ').at(-1))).toEqual(['400', '400'])
  expect(paths()[0]![1]).toBe('M300 440C300 420 0 420 0 400')
  shift = 200
  act(() => resized())
  expect(paths().map(([to]) => to)).toEqual(['api', 'far'])
  // Before anything is measured there is none.
  expect(renderToStaticMarkup(<Threads chosen={[]} sent={null} />)).toBe('<svg class="bt-threads" aria-hidden="true"></svg>')
})

it('it watches what is there, and lets go when it leaves', () => {
  const { rerender } = render(stage())
  const there = (): Element[] => [...document.querySelectorAll('[data-thread="root"], [data-col], [data-thread="box"]')]
  expect(watched).toEqual(there())
  // As many threads as before, to other columns.
  rerender(stage([], null, ['shop', 'fresh']))
  expect(watched).toEqual(there())
  const errors: string[] = []
  const caught = (e: ErrorEvent): void => (e.preventDefault(), void errors.push(e.message))
  window.addEventListener('error', caught)
  rerender(stage([], null, ids, false))
  fireEvent.scroll(document.querySelector('.bt-cols')!)
  window.removeEventListener('error', caught)
  expect([watched, errors]).toEqual([null, []])
})

it('a dot runs once to each that gets it', () => {
  const { rerender } = render(stage())
  expect(dots()).toEqual([])
  rerender(stage([], { n: 1, to: ['shop', 'api', 'far'] }))
  expect(dots()).toEqual(['shop', 'api'])
  // Each along its own thread.
  const numbers = (d: string): string => d.match(/\d+/g)!.join()
  expect(circles().map((c) => numbers(c.style.offsetPath))).toEqual(paths().map(([, d]) => numbers(d!)))
  rerender(stage(['shop'], { n: 1, to: ['shop', 'api', 'far'] }))
  expect(dots()).toEqual(['shop', 'api'])
  // One whose column leaves the screen is dropped, and none that was off it runs late.
  shift = 200
  act(() => resized())
  expect(dots()).toEqual(['api'])
  shift = 0
  act(() => resized())
  expect(dots()).toEqual(['api'])
  rerender(stage([], { n: 1, to: ['shop'] }))
  expect(dots()).toEqual(['api'])
  rerender(stage([], { n: 2, to: ['api', 'shop'] }))
  expect(dots()).toEqual(['api', 'api', 'shop'])
  // Each goes when it arrives, and only it.
  arrive(circles()[0]!)
  expect(dots()).toEqual(['api', 'shop'])
  circles().forEach(arrive)
  expect(dots()).toEqual([])
})

it('with less motion nothing runs', () => {
  calm = true
  const { rerender } = render(stage())
  rerender(stage([], { n: 1, to: ['shop'] }))
  expect([dots(), paths().length]).toEqual([[], 2])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.bt-pulse \{\s*display: none;/)
})
