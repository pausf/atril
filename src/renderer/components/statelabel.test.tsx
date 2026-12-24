// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { StateLabel } from './StateLabel'

afterEach(cleanup)

describe('StateLabel', () => {
  it('a done agent reads terminado', () => {
    const { container } = render(createElement(StateLabel, { state: 'done' }))
    expect(container.textContent?.trim()).toBe('terminado')
    expect(container.querySelector('.state.done svg')).toBeTruthy()
    const merged = render(createElement(StateLabel, { state: 'working', merged: true })).container.querySelector('span')!
    expect([merged.className, merged.title]).toEqual(['state done', 'Fusionada'])
    // Its own icon, not one of the other states'.
    const icon = (state: 'done' | 'working' | 'needs-you' | 'paused' | 'stopped'): string => {
      const r = render(createElement(StateLabel, { state }))
      const html = r.container.querySelector('svg')?.innerHTML ?? ''
      r.unmount()
      return html
    }
    const done = icon('done')
    for (const other of ['working', 'needs-you', 'paused', 'stopped'] as const) expect(icon(other)).not.toBe(done)
  })
  it('an agent at its prompt reads en espera', () => {
    const { container } = render(createElement(StateLabel, { state: 'idle' }))
    expect(container.textContent?.trim()).toBe('en espera')
    const label = container.querySelector('span.state.idle')!
    expect(label).toBeTruthy()
    // Its own icon (a circle with three dots), not spinning, not another state's.
    const svg = label.querySelector('svg')!
    expect(svg.getAttribute('class') ?? '').not.toContain('spin')
    expect(svg.innerHTML).toContain('circle')
    for (const other of ['working', 'needs-you', 'done', 'paused', 'stopped'] as const) {
      const r = render(createElement(StateLabel, { state: other }))
      expect(r.container.querySelector('svg')?.innerHTML).not.toBe(svg.innerHTML)
      r.unmount()
    }
    // `.state.idle` adds no colour of its own: it keeps `.state`'s --sub.
    const css = readFileSync(join(__dirname, '..', 'styles.css'), 'utf8')
    expect(css).not.toMatch(/\.state\.idle[^{]*\{[^}]*color/)
    expect(css).toMatch(/\n\.state \{[^}]*color: var\(--sub\)/)
  })
})
