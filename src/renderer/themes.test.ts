// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { UiState } from '../preload/api'
import { blockOf, contrast, oklab, PAIRS, tokensOf } from '../../test/colours'
import { FACE_COLOURS } from '../preload/bot-faces'
import { PALETTES, sideOf } from '../preload/themes'
import { App } from './App'
import { mockApi, mockSystemTheme } from './mockApi'

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const SIDES = {
  vaudeville: 'light', nocturne: 'dark', meadow: 'light', voxel: 'dark', harvest: 'light',
  sumi: 'light', lagoon: 'dark', dune: 'light', fog: 'dark', heist: 'dark'
} as const
const base = { light: tokensOf(css, ':root'), dark: tokensOf(css, "[data-theme='dark']") }
const own = (id: string) => tokensOf(css, `[data-palette='${id}']`)
const worn = (id: keyof typeof SIDES) => ({ ...base[SIDES[id]], ...own(id) })
const ids = Object.keys(SIDES) as (keyof typeof SIDES)[]
const root = document.documentElement

beforeEach(() => {
  delete root.dataset['theme']
  delete root.dataset['palette']
})
afterEach(cleanup)

const settings = async (user: ReturnType<typeof userEvent.setup>) => {
  render(createElement(App))
  await screen.findByText('Atril')
  await user.click(screen.getByRole('button', { name: 'Ajustes' }))
  await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(5)')!)
  return screen.getByRole('group', { name: 'Tema' })
}
const stored = (over: Partial<UiState> = {}): UiState => ({ tutorialSeen: true, theme: 'light', folded: {}, ...over })

it('every theme keeps its texts readable', () => {
  expect(PALETTES).toEqual(['original', 'graphite', ...ids])
  for (const id of ids) {
    expect(sideOf(id)).toBe(SIDES[id])
    expect(Object.keys(own(id)).filter((k) => !(k in base.light)), `${id} only overrides`).toEqual([])
    const set = worn(id)
    for (const [fg, bg] of [...PAIRS, ['on-main', 'main']] as [string, string][]) expect(contrast(set[fg]!, set[bg]!), `${id}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
  }
  expect(sideOf('original')).toBeUndefined()
  expect(sideOf('graphite')).toBeUndefined()
})

it('the colour of a project reads in every theme', () => {
  const place = blockOf(css, '.bt-place')
  const part = (rule: RegExp): number => Number(rule.exec(place)![1]) / 100
  const [ground, ink] = [part(/background: color-mix\(in srgb, var\(--face\) (\d+)%, var\(--card\)\)/), part(/\scolor: color-mix\(in srgb, var\(--face\) (\d+)%, var\(--text\)\)/)]
  const mix = (a: string, b: string, k: number): string =>
    `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`
  for (const set of [base.light, base.dark, ...ids.map(worn)])
    for (const c of FACE_COLOURS) expect(contrast(mix(set[`face-${c}`]!, set['text']!, ink), mix(set[`face-${c}`]!, set['card']!, ground)), c).toBeGreaterThanOrEqual(4.5)
})

it('the four states stay apart in every theme', () => {
  const states = ['run', 'you', 'ok', 'bad']
  for (const id of ids) {
    const set = worn(id)
    for (const [i, a] of states.entries()) {
      for (const ground of ['win', 'card', 'rail']) expect(contrast(set[a]!, set[ground]!), `${id}: ${a} on ${ground}`).toBeGreaterThanOrEqual(3)
      for (const b of states.slice(i + 1)) {
        const [p, q] = [oklab(set[a]!), oklab(set[b]!)]
        expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), `${id}: ${a} and ${b}`).toBeGreaterThanOrEqual(0.08)
      }
    }
  }
})

it('a theme is worn on one press and remembered', async () => {
  const user = userEvent.setup()
  mockSystemTheme(false)
  const ui = stored()
  const api = mockApi({}, ui)
  const group = await settings(user)
  const cards = within(group).getAllByRole('button')
  expect(cards.map((c) => c.textContent)).toEqual(['Original', 'Grafito', 'Vodevil', 'Nocturno', 'Pradera', 'Vóxel', 'Cosecha', 'Sumi', 'Laguna', 'Duna', 'Niebla', 'Golpe'])
  expect(cards.map((c) => c.dataset['palette'])).toEqual([...PALETTES])
  expect(cards.map((c) => c.dataset['theme'])).toEqual(['light', 'light', ...ids.map((id) => SIDES[id])])
  for (const c of cards) expect([c.querySelectorAll('.th-side i').length, c.querySelectorAll('.th-sheet b').length]).toEqual([3, 1])
  const on = () => cards.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent)
  expect(on()).toEqual(['Original'])

  await user.click(within(group).getByRole('button', { name: 'Nocturno' }))
  expect(root.dataset['palette']).toBe('nocturne')
  expect(root.dataset['theme']).toBe('dark')
  expect(on()).toEqual(['Nocturno'])
  expect(api.ui.set).toHaveBeenLastCalledWith({ palette: 'nocturne' })
  expect(document.querySelector('.set-index button:nth-child(5)')!.textContent).toContain('Nocturno')

  cleanup()
  delete root.dataset['palette']
  mockApi({}, ui)
  render(createElement(App))
  await waitFor(() => expect(root.dataset['palette']).toBe('nocturne'))
})

it('a one-sided theme ignores light and dark', async () => {
  const user = userEvent.setup()
  const system = mockSystemTheme(false)
  mockApi({}, stored({ theme: 'auto', palette: 'dune' }))
  const group = await settings(user)
  expect(root.dataset['theme']).toBe('light')
  act(() => system.setDark(true))
  expect(root.dataset['theme']).toBe('light')
  expect(screen.getByText('Duna es siempre claro.')).toBeTruthy()
  expect(screen.queryByRole('group', { name: 'Claro u oscuro' })).toBeNull()
  // The two-sided cards show the side they would be worn with.
  expect(within(group).getByRole('button', { name: 'Original' }).dataset['theme']).toBe('dark')

  await user.click(within(group).getByRole('button', { name: 'Niebla' }))
  expect(root.dataset['theme']).toBe('dark')
  expect(screen.getByText('Niebla es siempre oscuro.')).toBeTruthy()

  await user.click(within(group).getByRole('button', { name: 'Grafito' }))
  expect(root.dataset['theme']).toBe('dark')
  expect(screen.getByRole('group', { name: 'Claro u oscuro' })).toBeTruthy()
  expect(screen.getByText('Claro u oscuro')).toBeTruthy()
  expect(screen.getByText(/^Automático sigue/)).toBeTruthy()
  act(() => system.setDark(false))
  expect(root.dataset['theme']).toBe('light')
})

it('light and dark from the palette leave a one-sided theme', async () => {
  const user = userEvent.setup()
  mockSystemTheme(false)
  const api = mockApi({}, stored({ palette: 'heist' }))
  render(createElement(App))
  await waitFor(() => expect(root.dataset['palette']).toBe('heist'))
  act(() => api.menu({ kind: 'palette' }))
  await user.type(await screen.findByRole('combobox'), 'tema claro{Enter}')
  expect(api.ui.set).toHaveBeenLastCalledWith({ theme: 'light', palette: 'original' })
  expect(root.dataset['palette']).toBe('original')
  expect(root.dataset['theme']).toBe('light')
})

it('the main button wears the theme', () => {
  for (const selector of ['.send', '.btn.p', '.code-l button']) {
    const rule = blockOf(css, `\n${selector}`)
    expect(rule, selector).toMatch(/background: var\(--main\);[\s\S]*color: var\(--on-main\);/)
  }
  expect(blockOf(css, '\n.btn.p')).toContain('border-color: var(--main);')
  for (const set of Object.values(base)) expect([set['main'], set['on-main']]).toEqual(['var(--text)', 'var(--on-text)'])
})

it('the focus on a card is drawn in the colour of the window', () => {
  // The card redefines --ring for itself, and its outline falls outside it.
  expect(blockOf(css, '\n.themes')).toContain('--focus: var(--ring);')
  expect(blockOf(css, '\n.th-card:focus-visible')).toContain('outline-color: var(--focus);')
})

it('the counts of a change are read on light themes', () => {
  const text = { '.fst.A': 'ok-text', '.fst.M': 'you-text', '.fst.D': 'bad-text', '.fa': 'ok-text', '.fd': 'bad-text', '.score-stale': 'you-text' }
  for (const [selector, token] of Object.entries(text)) expect(blockOf(css, `\n${selector}`), selector).toContain(`color: var(--${token});`)
  // The big view of the code is dark in every theme, and keeps the editor's own.
  for (const [selector, token] of Object.entries({ '.fst.A': 'add', '.fst.M': 'mod', '.fst.D': 'del', '.fa': 'add', '.fd': 'del' })) {
    expect(blockOf(css, `\n.bigcode ${selector}`), selector).toContain(`color: var(--chg-${token});`)
  }
})

it('until what was kept is read, the window follows the Mac', async () => {
  for (const dark of [true, false]) {
    mockSystemTheme(dark)
    mockApi()
    vi.mocked(window.atril.ui.get).mockReturnValue(new Promise(() => undefined))
    render(createElement(App))
    expect([root.dataset['theme'], root.dataset['palette']]).toEqual([dark ? 'dark' : 'light', 'original'])
    cleanup()
  }
})
