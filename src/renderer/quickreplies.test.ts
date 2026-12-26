// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('quick replies', () => {
  it('the question card reads in every theme', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const block = (selector: string): Record<string, string> => {
      const start = css.indexOf(`${selector} {`)
      const body = css.slice(start, css.indexOf('}', start))
      return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
    }
    const light = block(':root')
    const dark = block("[data-theme='dark']")
    const grafito = block("[data-palette='graphite']")
    const grafitoDark = block("[data-palette='graphite'][data-theme='dark']")
    const sets = {
      'original light': light,
      'original dark': { ...light, ...dark },
      'grafito light': { ...light, ...grafito },
      'grafito dark': { ...light, ...dark, ...grafito, ...grafitoDark }
    }
    const channel = (v: number): number => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const lum = (hex: string): number => {
      const n = parseInt(hex.slice(1), 16)
      return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
    }
    const ratio = (a: string, b: string): number => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]
      return (hi + 0.05) / (lo + 0.05)
    }
    for (const [name, set] of Object.entries(sets)) {
      expect(set['ask-bg'], `${name} defines --ask-bg`).toMatch(/^#[0-9a-f]{6}$/i)
      // W1569: what an option shows is written on the chip's grey, in every theme.
      expect(ratio(set['text']!, set['chip']!), `${name}: --text on --chip`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(set['card']!, set['sub']!), `${name}: --card on --sub`).toBeGreaterThanOrEqual(4.5)
      expect(ratio(set['text']!, set['ask-bg']!), `${name}: --text on --ask-bg`).toBeGreaterThanOrEqual(4.5)
    }
    expect(css).toMatch(/^\.ask-look \{[^}]*color: var\(--text\);/m)
    expect(css).toMatch(/^pre\.ask-look \{[^}]*background: var\(--chip\);/m)
    expect(css).toMatch(/^\.ask-look \.sk-btn \{\s*fill: var\(--sub\);/m)
    expect(css).toMatch(/^\.ask-look \.sk-on \{\s*fill: var\(--card\);/m)
    // Each theme and palette block owns its own tint.
    for (const b of [light, dark, grafito, grafitoDark]) expect(b['ask-bg']).toBeTruthy()
  })

  it('a tall card scrolls inside itself and the terminal keeps its height', () => {
    // W337: in the column of `.pane`, the card's place shrinks to one option and scrolls; the terminal never gives up its last rows (issue #6).
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const rule = (selector: string): Record<string, string> =>
      Object.assign(
        {},
        ...[...css.matchAll(new RegExp(`^${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`, 'gm'))].map((m) =>
          Object.fromEntries([...m[1]!.matchAll(/([a-z-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()]))
        )
      )
    expect(rule('.term-ask')).toMatchObject({ 'min-height': '64px', 'max-height': '44vh', 'overflow-y': 'auto' })
    expect(rule('.xterm-host')).toMatchObject({ flex: '1', 'min-height': '180px' })
    // A 3 KB command scrolls in its own box, so «Permitir» and a problem stay in view under it.
    expect(rule('.term-ask .ask-q')).toMatchObject({ 'max-height': '8lh', 'overflow-y': 'auto' })
  })

  it('in a short window the terminal gives way to the card', () => {
    // W1435: only with a card in the strip; the block holds nothing else, so nothing else changes in a short window.
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const block = /@media \(max-height: 799px\) \{\n([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''
    const rules = [...block.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!.trim()])
    expect(rules).toEqual([
      ['.panes:has(+ .term-ask .ask) .xterm-host', 'min-height: 96px;'],
      ['.panes:has(+ .term-ask .ask)', 'min-height: 138px;']
    ])
    expect(css).toMatch(/^\.panes:has\(\+ \.term-ask \.ask\) \{\s*min-height: 222px;\s*\}/m)
  })
})
