// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityLine, SubagentEntry } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { gist, TALK_MS, type Talk } from './talks'
import { Threads } from './Threads'

const rest = { before: [], onHold: () => {}, onOpen: () => {} }

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const sub = (id: string, description: string, more: Partial<SubagentEntry> = {}): SubagentEntry => ({ id, type: 'general-purpose', description, startedAt: Math.floor(Date.now() / 1000) - 60, ...more })
const work = (id: string, title: string, repoId: string) => ({ ...workspace(id, `b-${id}`, true), repoId, title })
const told = (text: string, to: ActivityLine['to'], more: Partial<ActivityLine> = {}): ActivityLine => ({ at: Math.floor(Date.now() / 1000), kind: 'tells', text: `Le dice a otro agente: ${text}`, to, ...more })
async function open() {
  const api = mockApi(
    {
      repos: ['pay', 'sales'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })),
      workspaces: [work('p', 'Payments', 'pay'), work('s', 'Sales', 'sales')],
      states: { p: 'working', s: 'working' },
      subagents: { p: [sub('p1', 'Refunds'), sub('p2', 'Old', { endedAt: Math.floor(Date.now() / 1000) - 60 })], s: [sub('s1', 'Prices')] }
    },
    { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' }
  )
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('.bt-sub')).toHaveLength(2))
  return api
}
/** Whose card says what. */
const said = (): (string | null)[][] => [...document.querySelectorAll('.bt-tells')].map((e) => [e.closest('[data-end]')!.getAttribute('data-end'), e.textContent])

it('what an agent tells another is seen for a while', async () => {
  const api = await open()
  const hello = told('The refund has its tax apart.', { work: 's', sub: 's1' }, { by: 'p1' })
  act(() => api.pushActivity('p', [hello]))
  expect(said()).toEqual([['p/p1', 'a Prices The refund has its tax apart.']])
  // The same line read again is not said twice, and another one is.
  act(() => vi.advanceTimersByTime(1000))
  act(() => api.pushActivity('p', [told('Done.', { work: 's' }), hello]))
  expect(said()).toEqual([['p', 'a Sales Done.'], ['p/p1', 'a Prices The refund has its tax apart.']])
  act(() => vi.advanceTimersByTime(TALK_MS - 900))
  expect(said()).toEqual([['p', 'a Sales Done.']])
  act(() => vi.advanceTimersByTime(1000))
  expect(said()).toEqual([])
  // Within one work, by its name; to one that has ended or is not known, to the agent itself.
  act(() => api.pushActivity('p', [told('One.', { sub: 'Refunds' }), told('Three.', { sub: 'main' }, { by: 'p1' }), told('Two.', { sub: 'Old' }, { by: 'p1' })]))
  expect(said()).toEqual([['p', 'a Refunds One.'], ['p/p1', 'a Payments Two.'], ['p/p1', 'a Payments Three.']])
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  // Who tells it and finishes still says it, in its card.
  act(() => api.pushActivity('p', [told('Bye.', { sub: 'main' }, { by: 'p1' })]))
  act(() => api.pushSubagents('p', [sub('p1', 'Refunds', { endedAt: Math.floor(Date.now() / 1000) })]))
  expect(said()).toEqual([['p/p1', 'a Payments Bye.']])
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  // Old news, another kind of line, itself, a work that is not here, and one with nobody named.
  act(() => api.pushActivity('p', [told('Old.', { work: 's' }, { at: Math.floor(Date.now() / 1000) - 6 }), told('Kind.', { work: 's' }, { kind: 'says' }), told('Me.', { work: 'p' }), told('Far.', { work: 'z' }), told('None.', undefined)]))
  act(() => api.pushActivity('z', [told('From far.', { work: 's' })]))
  expect(said()).toEqual([])
  // The same words to two at once are two things said.
  act(() => api.pushActivity('p', [told('Same.', { work: 's' }), told('Same.', { work: 's', sub: 's1' })]))
  expect(said()).toEqual([['p', 'a Prices Same.'], ['p', 'a Sales Same.']])
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  // Four at most, the last ones; they come newest first.
  act(() => api.pushActivity('p', [5, 4, 3, 2, 1].map((n) => told(`n${n}`, { work: 's' }))))
  expect(said().map(([, t]) => t)).toEqual(['a Sales n2', 'a Sales n3', 'a Sales n4', 'a Sales n5'])
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  act(() => screen.getByRole('button', { name: 'Tareas' }).click())
  expect(clear.mock.calls.length).toBeGreaterThanOrEqual(5)
  act(() => api.pushActivity('p', [told('Away.', { work: 's' })]))
  act(() => screen.getByRole('button', { name: 'Batuta' }).click())
  expect(said()).toEqual([])
})

type Box = [number, number, number, number]
const talk = (from: Talk['from'], to: Talk['to']): Talk => ({ key: `${from.work}${from.sub}${to.work}${to.sub}`, from, to, name: '', text: 'Hello', by: '', held: false })
function draw(at: Record<string, Box>, talks: Talk[]) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, w, h] = at[this.getAttribute('data-end') ?? this.getAttribute('data-col') ?? this.getAttribute('data-thread') ?? ''] ?? [0, 0, 0, 0]
    return { left: x + 50, top: y + 30, right: x + 50 + w, bottom: y + 30 + h, width: w, height: h } as DOMRect
  })
  const ends = (work: string) => [work, `${work}/1`, `${work}/2`].filter((e) => at[e]).map((e) => <div key={e} data-end={e} />)
  const view = render(
    <div data-thread="root">
      {['A', 'B', 'C'].map((c) => (
        <section key={c} data-col={c}>
          {ends(c.toLowerCase())}
          {c === 'A' && at['a2'] && <div data-end="a2" />}
        </section>
      ))}
      <form data-thread="box" />
      <Threads chosen={[]} sent={null} talks={talks} {...rest} />
    </div>
  )
  const col = (work: string): string => (work === 'a2' ? 'A' : work.toUpperCase())
  const lines = [...view.container.querySelectorAll('.bt-dashes')].map((p) => p.getAttribute('d'))
  // What is told stands on each between two works; within one project, only its card says it.
  const flights = [...view.container.querySelectorAll<HTMLElement>('.bt-flights button')]
  expect(flights.map((f) => [f.textContent, f.className])).toEqual(talks.filter((x) => col(x.from.work) !== col(x.to.work)).slice(0, lines.length).map(() => ['Hello', '']))
  view.unmount()
  return lines
}

it('news is what is a few seconds old, and nothing is heard once Batuta is left', async () => {
  const api = await open()
  vi.setSystemTime(Math.ceil(Date.now() / 1000) * 1000)
  act(() => api.pushActivity('p', [told('Just.', { work: 's' }, { at: Date.now() / 1000 - 4 })]))
  expect(said()).toEqual([['p', 'a Sales Just.']])
  act(() => screen.getByRole('button', { name: 'Tareas' }).click())
  const waits = vi.spyOn(globalThis, 'setTimeout')
  act(() => api.pushActivity('p', [told('Away.', { work: 's' })]))
  expect(waits.mock.calls.filter((c) => c[1] === TALK_MS)).toEqual([])
})

it('what goes along the line is short and whole', async () => {
  expect(gist('I use your format of dates.')).toBe('I use your format of dates.')
  expect(gist('x'.repeat(56))).toBe('x'.repeat(56))
  expect(gist('The refund gives back the taxes. Look at the test of the partial ones too.')).toBe('The refund gives back the taxes.')
  expect(gist('These are the cases that fail: the partial ones and those of last year')).toBe('These are the cases that fail')
  // One that says nothing by itself is not enough, and no word is cut.
  expect(gist('Fine. I use your format of dates, and I change it in the queue also')).toBe('Fine. I use your format of dates, and I change it in the…')
  expect(gist('I have changed the refund and the taxes of the partials, and more')).toBe('I have changed the refund and the taxes of the partials…')
  // A colon inside what is kept stays, a first line is not left out, and of what is cut nothing hangs.
  expect(gist('Two things: the taxes go apart. And the dates use your format.')).toBe('Two things: the taxes go apart.')
  expect(gist('Done\nThe refund gives back the taxes now. And the partial ones too, all')).toMatch(/^Done\n/)
  expect(gist('I have changed the refund and the taxes of the par  tials, and more')).toBe('I have changed the refund and the taxes of the par…')
  expect(gist('I have changed the refund and the taxes of the partia., and more')).toBe('I have changed the refund and the taxes of the partia…')
  // Who tells it says it better.
  const api = await open()
  act(() => api.pushActivity('p', [told('Look at refund.ts, it has changed.', { sub: 'p1' }, { brief: 'The refund changed' })]))
  expect(said()).toEqual([['p', 'a Refunds The refund changed']])
})

it('a dashed line goes from one to the other', () => {
  const at: Record<string, Box> = { root: [0, 0, 700, 500], box: [100, 440, 400, 40], A: [10, 20, 200, 380], B: [230, 20, 200, 380], C: [450, 20, 200, 380], a: [10, 40, 200, 40], 'a/1': [10, 100, 140, 40], 'a/2': [70, 200, 140, 40], b: [230, 40, 200, 40], 'b/1': [230, 300, 140, 40], c: [450, 60, 200, 40] }
  const [a, a1, a2, b1] = [{ work: 'a' }, { work: 'a', sub: '1' }, { work: 'a', sub: '2' }, { work: 'b', sub: '1' }]
  // Two works of one project are in one column too.
  expect(draw({ ...at, a2: [10, 160, 200, 30] }, [talk(a, { work: 'a2' })])).toHaveLength(1)
  // To the next column, by the sides that face each other, either way.
  expect(draw(at, [talk(a2, b1)])).toEqual(['M210 220C220 220 220 320 230 320'])
  expect(draw(at, [talk(b1, a2)])).toEqual(['M230 320C220 320 220 220 210 220'])
  // In one column, out by the right and back.
  expect(draw(at, [talk(a1, a2)])).toEqual(['M150 120H207Q215 120 215 128V212Q215 220 210 220H210'])
  // Also when a wide column leaves them apart; and side by side, over the two.
  expect(draw({ ...at, 'a/1': [10, 100, 60, 40] }, [talk(a1, a2)])).toEqual(['M70 120H207Q215 120 215 128V212Q215 220 210 220H210'])
  expect(draw({ ...at, 'a/1': [10, 100, 60, 40], 'a/2': [80, 104, 60, 40] }, [talk(a1, a2)])).toEqual(['M40 100C40 82 110 82 110 104'])
  expect(draw({ ...at, 'a/2': [70, 140, 140, 10] }, [talk(a1, a2)])).toEqual(['M150 120H207Q215 120 215 128V137Q215 145 210 145H210'])
  expect(draw(at, [talk(a2, a1)])).toEqual(['M210 220H210Q215 220 215 212V128Q215 120 207 120H150'])
  // Past another column, by the gaps and over the names.
  expect(draw(at, [talk(a, { work: 'c' })])).toEqual(['M210 60H210Q215 60 215 52V22Q215 14 223 14H437Q445 14 445 22V72Q445 80 450 80H450'])
  expect(draw(at, [talk({ work: 'c' }, a)])).toEqual(['M450 80H450Q445 80 445 72V22Q445 14 437 14H223Q215 14 215 22V52Q215 60 210 60H210'])
  // The gap is that of its column: a small card is well inside it.
  expect(draw(at, [talk(a1, { work: 'c' })])).toEqual(['M150 120H207Q215 120 215 112V22Q215 14 223 14H437Q445 14 445 22V72Q445 80 450 80H450'])
  // To what is seen of a card that its column cuts; to one out of sight, or not there, none.
  expect(draw({ ...at, 'b/1': [230, 380, 140, 60] }, [talk(a2, b1)])).toEqual(['M210 220C220 220 220 390 230 390'])
  expect(draw({ ...at, 'b/1': [230, -20, 140, 60] }, [talk(a2, b1)])).toEqual(['M210 220C220 220 220 30 230 30'])
  for (const [end, box] of [['b/1', [230, 400, 140, 40]], ['b/1', [230, -20, 140, 40]], ['b/1', [700, 300, 140, 40]], ['a/2', [-140, 200, 140, 40]]] as [string, Box][]) expect(draw({ ...at, [end]: box }, [talk(a2, b1)])).toEqual([])
  expect(draw(at, [talk(a, { work: 'b', sub: '9' })])).toEqual([])
  // Neighbours further on are still neighbours.
  expect(draw(at, [talk(b1, { work: 'c' })])).toEqual(['M370 320C410 320 410 80 450 80'])
  // One right under the other, touching, is not side by side.
  expect(draw({ ...at, 'a/2': [70, 140, 140, 40] }, [talk(a1, a2)])).toEqual(['M150 120H207Q215 120 215 128V152Q215 160 210 160H210'])
  expect(draw({ ...at, 'a/2': [70, 140, 140, 40] }, [talk(a2, a1)])).toEqual(['M210 160H210Q215 160 215 152V128Q215 120 207 120H150'])
  // Turns that are tighter where there is no room for them.
  expect(draw({ ...at, 'a/1': [10, 100, 140, 10], 'a/2': [70, 110, 140, 10] }, [talk(a1, a2)])).toEqual(['M150 105H207Q215 105 215 110V110Q215 115 210 115H210'])
  expect(draw({ ...at, a: [10, 20, 200, 10] }, [talk(a, { work: 'c' })])).toEqual(['M210 25H210Q215 25 215 19.5V22Q215 14 223 14H437Q445 14 445 22V72Q445 80 450 80H450'])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-talk \.bt-dashes \{[^}]*stroke-dasharray: 2 7;/)
  // What is told stands in the middle of the line, still.
  expect(css).toMatch(/\.bt-flights button \{[^}]*offset-distance: 50%;/)
  expect(/@keyframes bt-fly \{([\s\S]*?)\n\}/.exec(css)![1]).not.toMatch(/offset|transform/)
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.bt-talk,\s*\.bt-talk \.bt-dashes,\s*\.bt-talk \.bt-draw,\s*\.bt-work \.bt-tells \{\s*animation: none;\s*\}\s*\.bt-flights \{\s*display: none;/)
})

it('a column that does not fit is made to', () => {
  const needs: Record<string, number> = { '': 500, rows: 470, 'rows cards': 440, 'rows cards plan': 400, 'rows cards plan last': 380, 'rows cards plan last over': 380 }
  let room = 600
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) { return needs[this.getAttribute('data-tight') ?? ''] ?? 0 })
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => room)
  const { container, rerender } = render(<div />)
  const show = (n: number): void => rerender(<div><section data-col="a" /><form data-thread="box" /><Threads chosen={[`${n}`]} sent={null} talks={[]} {...rest} /></div>)
  const tight = (at: number): string | null => { room = at; show(at); return container.querySelector('section')!.getAttribute('data-tight') }
  expect([600, 500, 499, 470, 469, 440, 439, 400, 399, 380, 379].map(tight)).toEqual(['', '', 'rows', 'rows', 'rows cards', 'rows cards', 'rows cards plan', 'rows cards plan', 'rows cards plan last', 'rows cards plan last', 'rows cards plan last over'])
  // With room again, all is back; and where it was scrolled to stays.
  const col = container.querySelector('section')!
  let top = 30
  Object.defineProperty(col, 'scrollTop', { get: () => top, set: (v: number) => (top = v), configurable: true })
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => { top = 0; return 100 })
  expect([tight(600), top]).toEqual(['', 30])
})

it('what two tell each other stands one under the other, and none moves', () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const x: number | undefined = { a: 10, A: 10, b: 230, B: 230, c: 450, C: 450 }[this.getAttribute('data-end') ?? this.getAttribute('data-col') ?? '']
    const [left, width] = x === undefined ? [0, 700] : [x, 200]
    return { left, top: 0, right: left + width, bottom: 400, width, height: 400 } as DOMRect
  })
  const say = (text: string, from: string, to: string): Talk => ({ ...talk({ work: from }, { work: to }), key: text, text })
  const stage = (talks: Talk[]) => (
    <div data-thread="root">
      {['a', 'b', 'c'].map((c) => (
        <section key={c} data-col={c.toUpperCase()}>
          <div data-end={c} />
        </section>
      ))}
      <form data-thread="box" />
      <Threads chosen={[]} sent={null} talks={talks} {...rest} />
    </div>
  )
  const [one, two, other, three] = [say('one', 'a', 'b'), say('two', 'b', 'a'), say('other', 'b', 'c'), say('three', 'a', 'b')]
  const { container, rerender } = render(stage([one, two, other]))
  const slots = (): string[][] => [...container.querySelectorAll<HTMLElement>('.bt-flights button')].map((b) => [b.textContent!, b.style.getPropertyValue('--slot')])
  expect(slots()).toEqual([['one', '0'], ['two', '1'], ['other', '0']])
  rerender(stage([two, other]))
  expect(slots()).toEqual([['two', '1'], ['other', '0']])
  rerender(stage([two, other, three]))
  expect(slots()).toEqual([['two', '1'], ['other', '0'], ['three', '0']])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-flights button \{[^}]*translate: 0 calc\(var\(--slot\) \* \(100% \+ 4px\)\);/)
})
