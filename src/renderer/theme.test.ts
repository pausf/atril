// @vitest-environment jsdom
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { UiState } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme } from './mockApi'

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const block = (selector: string): string => {
  const start = css.indexOf(`${selector} {`)
  return css.slice(start, css.indexOf('}', start))
}
const tokens = (b: string): Record<string, string> =>
  Object.fromEntries([...b.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
const light = tokens(block(':root'))
const dark = tokens(block("[data-theme='dark']"))
const GRAFITO = "[data-palette='grafito']"
const GRAFITO_DARK = "[data-palette='grafito'][data-theme='dark']"
// What the page really wears in Grafito: the original tokens with the Grafito overrides on top.
const grafitoLight = { ...light, ...tokens(block(GRAFITO)) }
const grafitoDark = { ...dark, ...tokens(block(GRAFITO)), ...tokens(block(GRAFITO_DARK)) }

// WCAG 2.x relative luminance and contrast ratio.
const channel = (v: number): number => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// sRGB (hex or rgba) to OKLCH, after Björn Ottosson's OKLab matrices.
const rgb = (c: string): [number, number, number] => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c)
  if (m) return [+m[1]!, +m[2]!, +m[3]!]
  const h = c.slice(1).length === 3 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1, 7)
  const n = parseInt(h, 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const oklch = (c: string): { l: number; c: number; h: number } => {
  const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}
const near = (h: number, target: number, tol: number): boolean => Math.abs(((h - target + 540) % 360) - 180) <= tol

// Every text colour next to the background it is really drawn on.
const PAIRS: ReadonlyArray<[string, string]> = [
  ['text', 'win'], ['text', 'card'], ['text', 'bg'], ['text', 'chip'], ['text', 'ok-bg'],
  ['sub', 'win'], ['sub', 'card'], ['sub', 'rail'], ['sub', 'chip'], ['sub', 'hover'],
  ['run-text', 'card'], ['run-text', 'win'], ['you-text', 'card'], ['you-text', 'win'], ['ok-text', 'card'], ['ok-text', 'win'],
  ['bad-text', 'card'], ['bad-text', 'win'], ['bad-text', 'bad-bg'],
  ['mode-text', 'mode-bg'], ['ip-text', 'ip-bg'],
  ['on-text', 'text'], ['on-jira', 'jira'],
  ['term-fg', 'term-bg'], ['term-sub', 'term-bg']
]

beforeEach(() => {
  delete document.documentElement.dataset['theme']
  delete document.documentElement.dataset['palette']
})
afterEach(cleanup)

describe('theme', () => {
  it('the skills repo select follows the theme', () => {
    const b = block('.sk-bar select')
    expect(b).toMatch(/border:\s*1px solid var\(--[a-z-]+\)/)
    expect(b).toMatch(/background:\s*var\(--card\)/)
    expect(b).toMatch(/color:\s*var\(--text\)/)
    expect(b).not.toMatch(/#[0-9a-f]{3,8}\b|rgb|hsl/i)
  })

  it('theme follows the choice and the system', async () => {
    const user = userEvent.setup()
    const system = mockSystemTheme(false)
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const api = mockApi({}, stored)
    const root = document.documentElement
    const { unmount } = render(createElement(App))
    await screen.findByText('Atril')
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(4)')!)

    const pick = (name: string) => screen.getByRole('button', { name })
    const pressed = () => ['Claro', 'Oscuro', 'Automático'].filter((n) => pick(n).getAttribute('aria-pressed') === 'true')

    // Automático is the default and follows the system live.
    expect(pressed()).toEqual(['Automático'])
    expect(root.dataset['theme']).toBe('light')
    act(() => system.setDark(true))
    expect(root.dataset['theme']).toBe('dark')
    act(() => system.setDark(false))
    expect(root.dataset['theme']).toBe('light')

    // An explicit choice ignores the system and is written to ui.json.
    await user.click(pick('Oscuro'))
    expect(root.dataset['theme']).toBe('dark')
    expect(pressed()).toEqual(['Oscuro'])
    expect(api.ui.set).toHaveBeenLastCalledWith({ theme: 'dark' })
    act(() => system.setDark(true))
    act(() => system.setDark(false))
    expect(root.dataset['theme']).toBe('dark')
    await user.click(pick('Claro'))
    act(() => system.setDark(true))
    expect(root.dataset['theme']).toBe('light')
    expect(stored.theme).toBe('light')

    // Back to Automático with the system dark: it follows again.
    await user.click(pick('Automático'))
    expect(root.dataset['theme']).toBe('dark')
    act(() => system.setDark(false))
    expect(root.dataset['theme']).toBe('light')

    // The choice survives a restart.
    await user.click(pick('Oscuro'))
    unmount()
    delete root.dataset['theme']
    mockApi({}, stored)
    render(createElement(App))
    await waitFor(() => expect(root.dataset['theme']).toBe('dark'))

    // Both themes define the same tokens, and no colour lives outside them.
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort())
    for (const b of [GRAFITO, GRAFITO_DARK]) {
      const extra = Object.keys(tokens(block(b))).filter((k) => !(k in light))
      expect(extra, `${b} only overrides existing tokens`).toEqual([])
    }
    const rest = [':root', "[data-theme='dark']", GRAFITO, GRAFITO_DARK].reduce((r, b) => r.replace(block(b) + '}', ''), css)
    expect(rest.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g)).toBeNull()

    // Body text keeps 4.5:1 in both.
    for (const [name, set] of [['light', light], ['dark', dark]] as const) {
      for (const [fg, bg] of PAIRS) {
        const ratio = contrast(set[fg]!, set[bg]!)
        expect(ratio, `${name}: ${fg} on ${bg} (${set[fg]} / ${set[bg]})`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('grafito tells needs-you from working', () => {
    for (const [name, pal] of [['light', grafitoLight], ['dark', grafitoDark]] as const) {
      expect(oklch(pal['working']!).c, `${name} --working`).toBeLessThan(0.03)
      // The accent stays wherever --run marks something live (unread dots, selection, the current step).
      expect(oklch(pal['run']!).c, `${name} --run`).toBeGreaterThanOrEqual(0.03)
      for (const k of ['you', 'you-text']) expect(near(oklch(pal[k]!).h, 255, 15) && oklch(pal[k]!).c >= 0.03, `${name} --${k}`).toBe(true)
    }
  })
  it('the grafito palette has one accent and keeps contrast', () => {
    expect(css).toContain(`${GRAFITO} {`)
    expect(css).toContain(`${GRAFITO_DARK} {`)
    const kept = /^(ed-\d+|jira|jira-2|on-jira|who-\d|on-who)$/
    for (const [name, set] of [['light', grafitoLight], ['dark', grafitoDark]] as const) {
      for (const [token, value] of Object.entries(set)) {
        if (kept.test(token) || !/^(#|rgba?\()/.test(value)) continue
        const { c, h } = oklch(value)
        const ok = c < 0.03 || (near(h, 255, 15) || ((near(h, 150, 20) || near(h, 25, 20)) && c <= 0.13))
        expect(ok, `grafito ${name}: --${token} ${value} is chroma ${c.toFixed(3)} hue ${h.toFixed(0)}`).toBe(true)
      }
    }
    const sets = [['original light', light], ['original dark', dark], ['grafito light', grafitoLight], ['grafito dark', grafitoDark]] as const
    for (const [name, set] of sets) {
      for (const [fg, bg] of PAIRS) {
        const ratio = contrast(set[fg]!, set[bg]!)
        expect(ratio, `${name}: ${fg} on ${bg} (${set[fg]} / ${set[bg]})`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('the palette is chosen in appearance and remembered', async () => {
    const user = userEvent.setup()
    mockSystemTheme(false)
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const api = mockApi({}, stored)
    const root = document.documentElement
    const { unmount } = render(createElement(App))
    await screen.findByText('Atril')
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(4)')!)

    const group = screen.getByRole('group', { name: 'Paleta' })
    const pick = (name: string) => within(group).getByRole('button', { name })
    const pressed = () => ['Original', 'Grafito'].filter((n) => pick(n).getAttribute('aria-pressed') === 'true')

    // Original is the default.
    expect(pressed()).toEqual(['Original'])
    await waitFor(() => expect(root.dataset['palette']).toBe('original'))

    await user.click(pick('Grafito'))
    expect(root.dataset['palette']).toBe('grafito')
    expect(pressed()).toEqual(['Grafito'])
    expect(api.ui.set).toHaveBeenLastCalledWith({ palette: 'grafito' })

    // It survives a restart.
    unmount()
    delete root.dataset['palette']
    mockApi({}, stored)
    render(createElement(App))
    await waitFor(() => expect(root.dataset['palette']).toBe('grafito'))
  })
  it('colour literals live only in the token blocks', () => {
    // W1305: walk the rules by brace depth; a colour is fine only when its innermost rule is a token block.
    const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g
    const TOKENS = /^(:root|(\[data-(theme|palette)=[^\]]+\])+)$/
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    const leaks: string[] = []
    const stack: string[] = []
    let from = 0
    for (let i = 0; i < plain.length; i++) {
      const ch = plain[i]
      if (ch !== '{' && ch !== '}' && ch !== ';') continue
      const chunk = plain.slice(from, i)
      if (ch === '{') stack.push(chunk.trim())
      else {
        const inner = stack.at(-1) ?? ''
        if (COLOUR.test(chunk) && !TOKENS.test(inner)) leaks.push(`styles.css:${plain.slice(0, i).split('\n').length}: ${inner} ${chunk.trim()}`)
        COLOUR.lastIndex = 0
        if (ch === '}') stack.pop()
      }
      from = i + 1
    }
    expect(leaks).toEqual([])
    // main paints the window before any CSS exists; xterm takes plain strings.
    const allowed = new Set(['src/main/index.ts #fbfbfd', 'src/renderer/components/Terminal.tsx #16161a', 'src/renderer/components/Terminal.tsx #d1d1d6'])
    const ts = globSync('src/**/*.{ts,tsx}').filter((f) => !/\.test\.tsx?$/.test(f))
    const hex = ts.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/['"`]#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})['"`]/g)].map((m) => `${f} #${m[1]}`))
    expect(hex.filter((h) => !allowed.has(h))).toEqual([])
  })
})
