// @vitest-environment jsdom
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { UiState } from '../preload/api'
import { blockOf, contrast, oklch, PAIRS, tokensOf } from '../../test/colours'
import { PALETTES, sideOf } from '../preload/themes'
import { App } from './App'
import { mockApi, mockSystemTheme } from './mockApi'

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const block = (selector: string): string => blockOf(css, selector)
const tokens = (selector: string): Record<string, string> => tokensOf(css, selector)
const light = tokens(':root')
const dark = tokens("[data-theme='dark']")
const GRAFITO = "[data-palette='graphite']"
const GRAFITO_DARK = "[data-palette='graphite'][data-theme='dark']"
// What the page really wears in Grafito: the original tokens with the Grafito overrides on top.
const grafitoLight = { ...light, ...tokens(GRAFITO) }
const grafitoDark = { ...dark, ...tokens(GRAFITO), ...tokens(GRAFITO_DARK) }

const near = (h: number, target: number, tol: number): boolean => Math.abs(((h - target + 540) % 360) - 180) <= tol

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
    await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(5)')!)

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
      const extra = Object.keys(tokens(b)).filter((k) => !(k in light))
      expect(extra, `${b} only overrides existing tokens`).toEqual([])
    }
    const rest = [':root', "[data-theme='dark']", GRAFITO_DARK, GRAFITO, ...PALETTES.filter(sideOf).map((id) => `[data-palette='${id}']`)].reduce((r, b) => r.replace(block(b) + '}', ''), css)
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
    // `ink`: what is drawn on a photo, whose colours are no theme's.
    const kept = /^(ink(-edge)?|ed-\d+|jira|jira-2|on-jira|face-\w+|own-\w+|who-\d|on-who)$/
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
    await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(5)')!)

    const group = screen.getByRole('group', { name: 'Tema' })
    const pick = (name: string) => within(group).getByRole('button', { name })
    const pressed = () => ['Original', 'Grafito'].filter((n) => pick(n).getAttribute('aria-pressed') === 'true')

    // Original is the default.
    expect(pressed()).toEqual(['Original'])
    await waitFor(() => expect(root.dataset['palette']).toBe('original'))

    await user.click(pick('Grafito'))
    expect(root.dataset['palette']).toBe('graphite')
    expect(pressed()).toEqual(['Grafito'])
    expect(api.ui.set).toHaveBeenLastCalledWith({ palette: 'graphite' })

    // It survives a restart.
    unmount()
    delete root.dataset['palette']
    mockApi({}, stored)
    render(createElement(App))
    await waitFor(() => expect(root.dataset['palette']).toBe('graphite'))
  })
  it('colour literals live only in the token blocks', () => {
    // W1305: walk the rules by brace depth; a colour is fine only when its innermost rule is a token block.
    const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g
    const TOKEN = String.raw`(:root|(\[data-(theme|palette)=[^\]]+\])+)`
    const TOKENS = new RegExp(`^${TOKEN}(,\\s*${TOKEN})*$`)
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
