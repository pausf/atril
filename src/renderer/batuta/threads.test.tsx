// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Threads, type Sent } from './Threads'

let resized: () => void = () => undefined
let calm = false
let shift = 0
beforeEach(() => {
  calm = false
  shift = 0
  vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { resized = cb } observe(): void {} disconnect(): void {} })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: calm && q.includes('reduced-motion') }))
  const boxes: Record<string, [number, number, number, number]> = { root: [0, 0, 600, 500], box: [100, 440, 400, 40], shop: [10, 0, 200, 400], api: [220, 0, 200, 400], far: [700, 0, 200, 400] }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, w, h] = boxes[this.getAttribute('data-col') ?? this.getAttribute('data-thread') ?? ''] ?? [0, 0, 0, 0]
    const left = this.getAttribute('data-col') ? x - shift : x
    return { left, top: y, width: w, height: h, right: left + w, bottom: y + h, x: left, y } as DOMRect
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

const ids = ['shop', 'api', 'far']
const stage = (chosen: string[] = [], sent: Sent | null = null) => (
  <div data-thread="root">
    <div className="bt-cols">
      {ids.map((id) => (
        <section key={id} data-col={id} />
      ))}
    </div>
    <form data-thread="box" />
    <Threads chosen={chosen} sent={sent} />
  </div>
)
const paths = (): [string | null, string | null, boolean][] => [...document.querySelectorAll('.bt-threads path')].map((p) => [p.getAttribute('data-to'), p.getAttribute('d'), p.classList.contains('on')])
const dots = (): (string | null)[] => [...document.querySelectorAll('.bt-pulse')].map((c) => c.getAttribute('data-to'))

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
})

it('a dot runs once to each that gets it', () => {
  const { rerender } = render(stage())
  expect(dots()).toEqual([])
  rerender(stage([], { n: 1, to: ['shop', 'api', 'far'] }))
  expect(dots()).toEqual(['shop', 'api'])
  rerender(stage(['shop'], { n: 1, to: ['shop', 'api', 'far'] }))
  expect(dots()).toEqual(['shop', 'api'])
  // One that was off screen does not run late.
  shift = 400
  act(() => resized())
  expect(dots()).not.toContain('far')
  shift = 0
  act(() => resized())
  // jsdom has no AnimationEvent, so React listens for the prefixed name.
  for (const c of document.querySelectorAll('.bt-pulse')) fireEvent(c, new Event('webkitAnimationEnd', { bubbles: true }))
  expect(dots()).toEqual([])
  rerender(stage([], { n: 1, to: ['shop'] }))
  expect(dots()).toEqual([])
  rerender(stage([], { n: 2, to: ['api'] }))
  expect(dots()).toEqual(['api'])
})

it('with less motion nothing runs', () => {
  calm = true
  const { rerender } = render(stage())
  rerender(stage([], { n: 1, to: ['shop'] }))
  expect([dots(), paths().length]).toEqual([[], 2])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.bt-pulse \{\s*display: none;/)
})
