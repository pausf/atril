// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowBoxes, FlowStage } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

// jsdom cannot run xterm: a stand-in with the one thing the window relies on, xterm's own textarea.
vi.mock('./components/Terminal', async () => {
  const { createElement } = await import('react')
  return { Terminal: () => createElement('div', { className: 'xterm-host' }, createElement('textarea', { className: 'xterm-helper-textarea', 'aria-label': 'Terminal' })) }
})

// jsdom lays nothing out and loads no stylesheet: these tests read the rules from styles.css as text
// (the way W337's does); what the rules produce is watched in the real-app drive.
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

interface Rule {
  media: string | null
  selectors: string[]
  body: string
}

function parse(text: string, media: string | null = null): Rule[] {
  const out: Rule[] = []
  let i = 0
  while (i < text.length) {
    const open = text.indexOf('{', i)
    if (open < 0) break
    let depth = 1
    let j = open + 1
    while (j < text.length && depth > 0) {
      depth += text[j] === '{' ? 1 : text[j] === '}' ? -1 : 0
      j++
    }
    const head = text.slice(i, open).trim()
    const inner = text.slice(open + 1, j - 1)
    if (head.startsWith('@media')) out.push(...parse(inner, head.slice(6).trim()))
    else if (!head.startsWith('@')) out.push({ media, selectors: head.split(',').map((s) => s.trim()), body: inner })
    i = j
  }
  return out
}

const rules = parse(css)
const NARROW = '(max-width: 1239px)'

const file = (path: string) => ({ path, status: 'M' as const, added: 3, removed: 1 })
const boxes: FlowBoxes = {
  total: 3,
  boxes: [
    { index: 0, text: 'first', state: 'closed', commit: 'a1b2c3d', files: [file('src/a.ts')] },
    { index: 1, text: 'second', state: 'current', files: [file('src/b.ts')] },
    { index: 2, text: 'third', state: 'pending' }
  ]
}
const building: FlowStage = { stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 1, total: 3, firstOpen: 'second' } }

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

/** The declarations of `selector` inside `media` (null: outside any @media), later rules winning. */
function decl(selector: string, media: string | null = null): Record<string, string> {
  const merged: Record<string, string> = {}
  for (const r of rules) {
    if (r.media !== media || !r.selectors.includes(selector)) continue
    for (const m of r.body.matchAll(/([a-z-]+)\s*:\s*([^;]+);?/g)) merged[m[1]!] = m[2]!.trim()
  }
  return merged
}

describe('the work screen layout (responsive-work-layout)', () => {
  it('the right panel grows with the window from a floor of 330 px', () => {
    // W520: the last track is clamp(330px, 26vw, 560px) in the normal grid and in focus mode.
    expect(decl('.body')['grid-template-columns']).toBe('288px 1fr clamp(330px, 26vw, 560px)')
    expect(decl('.body.no-side')['grid-template-columns']).toBe('1fr clamp(330px, 26vw, 560px)')
  })

  it('the work header keeps its tools on one line', () => {
    // W524: the id ends in an ellipsis, the tools never shrink or wrap, the terminal header stays on one line.
    expect(decl('.whead h1')).toMatchObject({ 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '120px' })
    expect(decl('.whead .m')).toMatchObject({ 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '56px' })
    // With little room the repo's text goes under the title, never away.
    expect(decl('.wname', NARROW)['flex-direction']).toBe('column')
    expect(decl('.whead .m', NARROW)).toEqual({})
    expect(decl('.wtools').flex).toBe('none')
    expect(decl('.wtools')['flex-wrap']).not.toBe('wrap')
    expect(decl('.ph')['white-space']).toBe('nowrap')
    expect(decl('.ph span')).toMatchObject({ overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '0' })
  })

  it('below 1240 px the right panel leaves the grid and opens over the centre', () => {
    // W521, and W77's folded clause. The aside is a child of .one-work (display: contents), so the selectors are descendants.
    expect(decl('.body', NARROW)).toMatchObject({ 'grid-template-columns': '288px 1fr', position: 'relative' })
    expect(decl('.body.no-side', NARROW)['grid-template-columns']).toBe('1fr')
    expect(decl('.body .col.right', NARROW).display).toBe('none')
    expect(decl('.body.panel-open .col.right', NARROW)).toMatchObject({ display: 'block', position: 'absolute', width: 'min(330px, 100%)', inset: '48px 0 0 auto' })
    expect(Number(decl('.body.panel-open .col.right', NARROW)['z-index'])).toBeGreaterThan(0)
    // Nothing outside the media block folds the panel: at 1240 px and up it is in the grid.
    expect(decl('.body .col.right').display).toBeUndefined()
    expect(decl('.body.panel-open .col.right').display).toBeUndefined()
  })

  it('the steps are six bars with only the current name', async () => {
    // W523 and F29: at any width; the other names stay in the accessibility tree.
    expect(decl('.seg6')['grid-template-columns']).toBe('repeat(6, minmax(0, 1fr))')
    expect(decl('.stp-line')['grid-column']).toBe('1 / -1')
    expect(rules.filter((r) => r.media === NARROW && r.selectors.some((x) => /\.(seg6|stp)/.test(x)))).toEqual([])

    // The markup the rules act on: six steps, one current, each with a status text a screen reader keeps.
    mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)], states: { aaaaaaa1: 'working' }, flow: building, boxes })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
    await screen.findByRole('group', { name: 'Pasos de Libretto' })
    const steps = [...document.querySelectorAll('.seg6 > .stp')]
    expect(steps).toHaveLength(6)
    expect(document.querySelectorAll('.seg6 > .stp.c')).toHaveLength(1)
    expect(steps.every((s) => s.querySelector('.sr-only')?.textContent?.trim())).toBe(true)
  })

  it('the panel button sits in the header, over no strip of its own', () => {
    // W1157: the drawer starts where the 48 px header ends, so the button that closes it is never covered.
    expect(decl('.body .col.center', NARROW)['padding-top']).toBeUndefined()
    expect(decl('.panel-toggle', NARROW)).toEqual({})
    expect(decl('.whead')['min-height']).toBe('48px')
    expect(decl('.body.panel-open .col.right', NARROW).inset?.split(' ')[0]).toBe('48px')
  })

  it('the terminal box has its own edge in dark themes', () => {
    // W1156: a 1 px border of --term-edge, transparent in the light palettes and a colour in the dark ones.
    expect(decl('.pane').border).toBe('1px solid var(--term-edge)')
    const token = (sel: string): string | undefined => decl(sel)['--term-edge']
    expect([token(':root'), token("[data-palette='graphite']")]).toEqual(['transparent', 'transparent'])
    for (const dark of ["[data-theme='dark']", "[data-palette='graphite'][data-theme='dark']"]) expect(token(dark)).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('the panel button folds and opens the Libretto panel', async () => {
    // W522: shown at any width, aria-expanded and aria-controls naming the aside, panel-open toggles, a box's code closes it.
    expect(decl('.panel-toggle').display).toBeUndefined()
    expect(decl('.panel-toggle', NARROW).display).not.toBe('none')
    expect(decl('.wtools', NARROW)).toEqual({})

    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)], states: { aaaaaaa1: 'working' }, flow: building, boxes })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    const body = document.querySelector('.body')!
    const button = screen.getByRole('button', { name: 'Panel de Libretto' })
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!

    // Folded or not, the panel stays mounted: the button points at the real aside.
    expect(panel.tagName).toBe('ASIDE')
    expect(panel.classList.contains('right')).toBe(true)
    expect(panel.closest('[hidden]')).toBeNull()
    expect([button.getAttribute('aria-expanded'), body.classList.contains('panel-open')]).toEqual(['false', false])
    await user.click(button)
    expect([button.getAttribute('aria-expanded'), body.classList.contains('panel-open')]).toEqual(['true', true])
    await user.click(button)
    expect([button.getAttribute('aria-expanded'), body.classList.contains('panel-open')]).toEqual(['false', false])

    // Opening a box's code closes the drawer, so the code is not covered.
    await user.click(button)
    expect(body.classList.contains('panel-open')).toBe(true)
    act(() => api.menu({ kind: 'bigCode' }))
    await screen.findByRole('region', { name: 'Código ampliado' })
    expect([button.getAttribute('aria-expanded'), body.classList.contains('panel-open')]).toEqual(['false', false])
  })
})
