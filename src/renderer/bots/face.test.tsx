// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Bot, Bots as Data } from '../../preload/api'
import { CHARACTERS, FACE_COLOURS, faceOf } from '../../preload/bot-faces'
import { mockApi } from '../mockApi'
import { BotFace } from './BotFace'
import { Bots } from './Bots'
import shapes from './bot-shapes.json'

afterEach(cleanup)
const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
const turn = (state: 'queued' | 'running' | 'done') => ({ id: state, at: 1, by: 'me', text: 'x', state }) as Bot['turns'][number]
const wait = { id: 'w' } as Bot['waits'][number]
const draw = (o: Partial<Bot>): HTMLElement => {
  cleanup()
  return render(<BotFace bot={{ id: 'ada', waits: [], turns: [], ...o }} />).container.querySelector('.bot-face')!
}
const eyes = (el: Element): (string | null)[] => [...el.querySelectorAll('.eye')].map((e) => e.parentElement!.getAttribute('transform'))

it('a face says how its bot is', () => {
  const cases: [Partial<Bot>, keyof typeof shapes.eyes][] = [
    [{}, 'awake'],
    [{ turns: [turn('done')] }, 'awake'],
    [{ turns: [turn('done'), turn('queued')] }, 'busy'],
    [{ turns: [turn('running')] }, 'busy'],
    [{ waits: [wait], turns: [turn('running')] }, 'waits']
  ]
  for (const [bot, state] of cases) {
    const el = draw(bot)
    expect([el.className, el.getAttribute('aria-hidden')]).toEqual([`bot-face ${state}`, 'true'])
    expect(eyes(el)).toEqual(shapes.eyes[state].map((e) => `matrix(${e.at}) rotate(${e.turn})`))
    // Each eye about its own middle, with round ends.
    for (const [i, r] of [...el.querySelectorAll('.eye')].entries()) {
      const { w, h } = shapes.eyes[state][i]!
      const [x, y, width, height, rx] = ['x', 'y', 'width', 'height', 'rx'].map((k) => Number(r.getAttribute(k)))
      expect([x! + width! / 2, y! + height! / 2, width, height, rx! * 2]).toEqual([0, 0, w, h, Math.min(w, h)])
    }
  }
  expect(new Set(Object.values(shapes.eyes).map((e) => JSON.stringify(e))).size).toBe(4)
  // A picture has no eyes, only the hop.
  const image = draw({ face: { character: 'drop', colour: 'red', image: 'data:image/png;base64,AAAA' }, waits: [wait] })
  expect([image.className, image.querySelector('img')!.getAttribute('src'), image.querySelector('svg')]).toEqual(['bot-face waits', 'data:image/png;base64,AAAA', null])

  // Each its own movement, and only for who has not asked for less of it.
  const moving = /@media \(prefers-reduced-motion: no-preference\) \{\n {2}\.bot-face[\s\S]*?\n\}/.exec(css)![0]
  const moves = [...moving.matchAll(/\.bot-face\.(\w+) ([^{]+) \{\n {4}animation: ([\w-]+)/g)].map((m) => m.slice(1))
  expect(moves).toEqual([['awake', '.eye', 'bot-blink'], ['busy', '.look', 'bot-look'], ['waits', ':is(svg, img)', 'bot-hop']])
  expect(css.match(/animation: bot-(blink|look|hop)/g)).toHaveLength(3)
  for (const m of ['blink', 'look', 'hop']) expect(css).toContain(`@keyframes bot-${m} {`)
})

it('nobody home sleeps', async () => {
  for (const data of [{ state: 'missing' }, { state: 'missing', installed: true }, { state: 'off' }, { state: 'error', detail: 'x' }] as Data[]) {
    cleanup()
    mockApi()
    window.atril.bots.get = async () => data
    render(<Bots shown={{}} listed={false} onShown={() => undefined} onNew={() => undefined} onTask={() => undefined} />)
    await screen.findByRole('button', { name: /OpenBot/ })
    const face = document.querySelector('.bot-face')!
    expect([face.className, face.querySelector('svg')!.getAttribute('class'), face.querySelector('path')!.getAttribute('d')]).toEqual(['bot-face asleep', 'face-asleep', shapes.shapes.cloud.d])
  }
})

it('the characters are told apart', () => {
  expect(Object.keys(shapes.shapes)).toEqual([...CHARACTERS])
  expect(new Set(Object.values(shapes.shapes).map((s) => s.d)).size).toBe(12)
  for (const character of CHARACTERS) {
    const el = draw({ face: { character, colour: 'pink' } })
    const { d, round, down } = shapes.shapes[character]
    const path = el.querySelector('path')!
    expect([path.getAttribute('d'), path.getAttribute('stroke-width'), el.querySelector('svg > g')!.getAttribute('transform'), el.querySelector('svg')!.getAttribute('class')]).toEqual([d, String(round), `translate(0 ${down})`, 'face-pink'])
  }
  // White eyes read on every colour, grey included.
  const light = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const seen = [...FACE_COLOURS, 'asleep'].map((c) => {
    expect(css).toContain(`.face-${c} {\n  --face: var(--face-${c});\n}`)
    return new RegExp(`--face-${c}: (#[0-9a-f]{6});`).exec(css)![1]!
  })
  expect(new Set(seen).size).toBe(9)
  for (const c of seen) expect(1.05 / (light(c) + 0.05), c).toBeGreaterThanOrEqual(3)
  // Whoever draws them says so.
  expect(readFileSync(join(__dirname, 'bot-shapes.LICENSE'), 'utf8')).toContain('MIT')

  // Undressed: the same always, and not all alike.
  expect(faceOf('ada')).toEqual({ character: 'drop', colour: 'green' })
  const twenty = Array.from({ length: 20 }, (_, i) => faceOf(`agent-${i}`))
  expect(new Set(twenty.map((f) => f.character)).size).toBeGreaterThan(5)
  expect(new Set(twenty.map((f) => f.colour)).size).toBeGreaterThan(1)
  expect(draw({}).querySelector('path')!.getAttribute('d')).toBe(shapes.shapes[faceOf('ada').character].d)
})
