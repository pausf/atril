// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Talk } from './talks'
import { Threads, type Sent } from './Threads'

let resized: () => void = () => undefined
let calm = false
let shift = 0
/** What the last observer watches; `null` once it is let go. */
let watched: Element[] | null = null
const rest = { before: [], onHold: () => {}, onOpen: () => {} }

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
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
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
    {drawn && <Threads chosen={chosen} sent={sent} talks={[]} {...rest} />}
  </div>
)
const paths = (): [string | null, string | null, boolean][] => [...document.querySelectorAll('.bt-threads path[data-to]')].map((p) => [p.getAttribute('data-to'), p.getAttribute('d'), p.classList.contains('on')])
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
  expect(renderToStaticMarkup(<Threads chosen={[]} sent={null} talks={[]} {...rest} />)).toBe('<svg class="bt-threads" aria-hidden="true"></svg><div class="bt-flights" aria-hidden="true"></div>')
})

it('the baton points at whom it is written to', () => {
  // Its disc is 200,440 to 600,480 in the window: the middle, from the drawing's corner, is 300,460.
  const baton = (): string => document.querySelector<SVGElement>('.bt-aims')!.style.transform
  const beat = (): boolean => document.querySelector('.bt-beat') !== null
  const { rerender } = render(stage())
  expect(document.querySelector('.bt-baton')!.getAttribute('transform')).toBe('translate(300 460)')
  expect([baton(), beat()]).toEqual(['rotate(0deg)', false])
  rerender(stage(['shop']))
  expect(baton()).toBe('rotate(-72deg)')
  rerender(stage(['api']))
  expect(baton()).toBe('rotate(18deg)')
  // To several, and to one off screen, up.
  rerender(stage(['shop', 'api']))
  expect(baton()).toBe('rotate(0deg)')
  rerender(stage(['far']))
  expect(baton()).toBe('rotate(0deg)')
  // A message that leaves is conducted to who gets it, and then it goes back to the chosen one.
  rerender(stage(['api'], { n: 1, to: ['shop'] }))
  expect([baton(), beat()]).toEqual(['rotate(-72deg)', true])
  arrive(circles()[0]!)
  expect([baton(), beat()]).toEqual(['rotate(18deg)', false])
  expect(document.querySelector('.bt-trace')).toBeNull()
  // To several it conducts a bar of four, and they leave with its last beat.
  rerender(stage(['shop', 'api'], { n: 2, to: ['shop', 'api'] }))
  const four = (): unknown[] => [baton(), document.querySelector('.bt-four') !== null, document.querySelector('.bt-trace') !== null, circles().map((c) => c.getAttribute('class'))]
  expect(four()).toEqual(['rotate(0deg)', true, true, ['bt-pulse last', 'bt-pulse last']])
  expect(beat()).toBe(false)
  for (const c of circles()) arrive(c)
  expect(four()).toEqual(['rotate(0deg)', false, false, []])
  rerender(stage(['api'], { n: 2, to: ['shop', 'api'] }))
  // One to a single project while that to several is on its way: each dot goes as it left, and the baton follows the last.
  rerender(stage([], { n: 3, to: ['shop', 'far'] }))
  expect(four()).toEqual(['rotate(0deg)', true, true, ['bt-pulse last']])
  rerender(stage([], { n: 4, to: ['shop'] }))
  expect(four()).toEqual(['rotate(-72deg)', false, false, ['bt-pulse last', 'bt-pulse']])
  rerender(stage([], { n: 5, to: ['shop'] }))
  expect([four(), beat()]).toEqual([['rotate(-72deg)', false, false, ['bt-pulse last', 'bt-pulse', 'bt-pulse']], true])
  for (const c of circles()) arrive(c)
  rerender(stage(['api'], { n: 5, to: ['shop'] }))
  // It moves with the window.
  shift = 100
  act(() => resized())
  expect(baton()).toBe('rotate(-53deg)')
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-threads path \{[^}]*stroke-linecap: round;\n {2}stroke-dasharray: 2 7;/)
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.bt-pulse \{\s*display: none;\s*\}\s*\.bt-aims \{\s*transition: none;/)
})

it('a thread goes on to each small card', () => {
  const at: Record<string, [number, number, number, number]> = { root: [0, 0, 600, 500], box: [100, 440, 400, 40], col: [10, 0, 200, 400], head: [10, 0, 200, 60], note: [10, 60, 200, 40], one: [10, 130, 140, 70], two: [70, 210, 140, 70], cut: [10, 370, 140, 70], under: [10, 420, 140, 70] }
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const [x, y, w, h] = at[this.id] ?? [0, 0, 0, 0]
    return { left: x + 50, top: y + 30, width: w, height: h, bottom: y + 30 + h } as DOMRect
  })
  const draw = (cards: string[], kind?: string) => (
    <div id="root" data-thread="root">
      <div className="bt-cols">
        <section id="col" data-col="shop">
          <div id="head" className="bt-head" />
          <div id="note" className="bt-note">
            {kind && kind.split(' ').map((k) => <div key={k} className="ask" data-kind={k} />)}
          </div>
          {cards.map((c) => (
            <div key={c} id={c} className="bt-sub" />
          ))}
        </section>
      </div>
      <form id="box" data-thread="box" />
      <Threads chosen={[]} sent={null} talks={[]} {...rest} />
    </div>
  )
  const twigs = (): (string | null)[] => [...document.querySelectorAll('.bt-threads g:not(.bt-baton *) > path:not([data-to])')].map((p) => p.getAttribute('d'))
  const nodes = (): string[] => [...document.querySelectorAll('.bt-node')].map((c) => `${c.getAttribute('cx')},${c.getAttribute('cy')}`)
  const { unmount } = render(draw(['one', 'two', 'cut', 'under'], 'question'))
  // Out of what is over them, into each, and from each to the foot; from one cut by the foot, nothing; to one under it, none.
  expect(twigs()).toEqual([
    'M110 100C110 118 80 112 80 130', 'M80 200C80 246 110 376 110 400',
    'M110 100C110 140 140 170 140 210', 'M140 280C140 326 110 376 110 400',
    'M110 100C110 140 80 330 80 370'
  ])
  expect(nodes()).toEqual(['110,400', '110,100', '80,130', '140,210', '80,370'])
  expect(document.querySelector('.bt-threads g')!.getAttribute('data-kind')).toBe('question')
  // Scrolled: what is over the column's top is not drawn, and a card it cuts only goes down.
  Object.assign(at, { col: [10, 20, 200, 380], head: [10, -200, 200, 60], note: [10, -140, 200, 40], one: [10, -70, 140, 70], two: [70, 10, 140, 70], cut: [10, 90, 140, 70] })
  act(() => void fireEvent.scroll(document.querySelector('#col')!))
  expect(twigs()).toEqual(['M140 80C140 126 110 376 110 400', 'M110 20C110 60 80 50 80 90', 'M80 160C80 206 110 376 110 400'])
  expect(nodes()).toEqual(['110,400', '110,20', '80,90'])
  Object.assign(at, { col: [10, 0, 200, 400], head: [10, 0, 200, 60], note: [10, 60, 200, 40] })
  unmount()
  // With no card it goes straight down.
  const straight = render(draw([]))
  expect(twigs()).toEqual(['M110 100V400'])
  expect(document.querySelector('.bt-threads g')!.hasAttribute('data-kind')).toBe(false)
  straight.unmount()
  // A failure first, whatever comes before it; the end of a turn has no colour.
  for (const [asks, kind] of [['done question', 'question'], ['permission failed', 'failed'], ['done', null], ['permission', 'permission']] as const) {
    const { unmount: away } = render(draw([], asks))
    expect(document.querySelector('.bt-threads g')!.getAttribute('data-kind')).toBe(kind)
    away()
  }
  // On the limits: a card that starts at the foot, or that ends right at the top, has no thread; two that touch have no line between them.
  Object.assign(at, { one: [10, 100, 140, 70], two: [70, 210, 140, 190], cut: [10, 388, 140, 70], under: [10, 395, 140, 70] })
  const edge = render(draw(['one', 'two', 'cut', 'under']))
  expect(twigs()).toEqual(['M80 170C80 216 110 376 110 400', 'M110 100C110 140 140 170 140 210'])
  expect(nodes()).toEqual(['110,400', '110,100', '140,210'])
  Object.assign(at, { one: [10, -70, 140, 70] })
  act(() => void fireEvent.scroll(document.querySelector('#col')!))
  expect(twigs()).toEqual(['M110 100C110 140 140 170 140 210'])
  edge.unmount()
  // Nothing under a column already full.
  at['note'] = [10, 60, 200, 340]
  render(draw([]))
  expect([twigs(), nodes()]).toEqual([[], ['110,400']])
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

it('what a project gains is watched too', () => {
  const crew = (more: boolean) => (
    <div data-thread="root">
      <section data-col="shop">
        <div className="bt-head" />
        {more && <div className="bt-crew" />}
      </section>
      <form data-thread="box" />
      <Threads chosen={[]} sent={null} talks={[]} {...rest} />
    </div>
  )
  const { rerender } = render(crew(false))
  expect(watched!.some((e) => e.className === 'bt-crew')).toBe(false)
  rerender(crew(true))
  expect(watched!.some((e) => e.className === 'bt-crew')).toBe(true)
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

it('what is told later is drawn, each line with its own mask', () => {
  const at: Record<string, [number, number, number, number]> = { a: [10, 40, 100, 40], b: [230, 40, 100, 40] }
  vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
    const [x, y, w, h] = at[this.getAttribute('data-end') ?? ''] ?? [0, 0, 600, 500]
    return { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h } as DOMRect
  })
  const told = (talks: Talk[]) => (
    <div data-thread="root">
      {['a', 'b'].map((c) => (
        <section key={c} data-col={c}>
          <div data-end={c} />
        </section>
      ))}
      <form data-thread="box" />
      <Threads chosen={[]} sent={null} talks={talks} before={[]} onHold={() => {}} onOpen={() => {}} />
    </div>
  )
  const { rerender } = render(told([]))
  rerender(told([{ key: 'one', from: { work: 'a' }, to: { work: 'b' }, by: '', name: '', text: 'Hello', held: false }]))
  const d = 'M110 60C170 60 170 60 230 60'
  const dashes = document.querySelector('.bt-dashes')!
  expect([dashes.getAttribute('d'), dashes.getAttribute('mask'), document.querySelector('mask')!.id]).toEqual([d, 'url("#bt-one")', 'bt-one'])
  // What is told rides on the same way.
  const way = document.querySelector<HTMLElement>('.bt-flights button')!.style.offsetPath
  expect([way.slice(0, 6), way.match(/\d+/g)!.join()]).toEqual(['path("', d.match(/\d+/g)!.join()])
})

it('with less motion nothing runs', () => {
  calm = true
  const { rerender } = render(stage())
  rerender(stage([], { n: 1, to: ['shop'] }))
  expect([dots(), paths().length]).toEqual([[], 2])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.bt-pulse \{\s*display: none;/)
})
