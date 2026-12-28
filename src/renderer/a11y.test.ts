// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { RepoView } from '../preload/api'
import { App } from './App'
import { issue, mockApi, mockSystemTheme, workspace } from './mockApi'

const repos: RepoView[] = [
  { id: 'web', path: '/w', mode: 'worktree', reason: 'worktree: no signal found', health: 'ok' },
  { id: 'api', path: '/a', mode: 'in-place', reason: 'in-place: build reads an ignored file', health: 'ok' }
]

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

async function boot() {
  const api = mockApi({
    workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3', false)],
    states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you', aaaaaaa3: 'stopped' },
    issues: [issue('PF-10', 'todo'), issue('PF-11', 'doing')],
    repos,
    flow: { stage: 'spec', change: 'add-x', others: [] }
  })
  render(createElement(App))
  await screen.findByText('PF-3')
  return api
}

describe('keyboard and labels', () => {
  it('states have text labels and controls are focusable', async () => {
    const user = userEvent.setup()
    const api = await boot()

    // Every agent state shows its colour AND a word.
    const labels = (): (string | undefined)[] => Array.from(document.querySelectorAll('.ws-row .mark')).map((e) => e.textContent?.trim())
    await waitFor(() => expect(labels()).toEqual(['trabajando', 'te necesita', 'parado']))
    for (const m of document.querySelectorAll('.mode')) expect(m.textContent).toMatch(/worktree|in-place/)
    // The steps show above the work that is open.
    await user.click(screen.getByRole('button', { name: /^PF-3/ }))
    await screen.findByRole('group', { name: 'Pasos de Libretto' })
    const stages = Array.from(document.querySelectorAll('.seg6 .stp')).map((e) => e.textContent ?? '')
    expect(stages).toHaveLength(6)
    for (const s of stages) expect(s).toMatch(/hecho|ahora|pendiente/)
    expect(stages.filter((s) => /ahora/.test(s))).toHaveLength(1)

    // Tasks rows: every tag is text; the type tag always shows, the status one only where its section does not say it (W765).
    await user.click(screen.getByRole('button', { name: 'Tareas' }))
    for (const t of document.querySelectorAll('.task')) {
      expect(t.querySelectorAll('.tag').length).toBeGreaterThanOrEqual(1)
      for (const tag of t.querySelectorAll('.tag')) expect(tag.textContent?.trim()).not.toBe('')
    }
    await user.click(screen.getByRole('button', { name: 'Trabajo' }))

    // Controls are real elements, named, and never taken out of the tab order.
    expect(document.querySelectorAll('[role="button"], [role="link"], [onclick]')).toHaveLength(0)
    const controls = Array.from(document.querySelectorAll<HTMLElement>('button, input, select, a[href]'))
    expect(controls.length).toBeGreaterThan(10)
    // A list of tabs is one stop, and its arrows go through the rest.
    for (const l of screen.getAllByRole('tablist')) expect(within(l).getAllByRole('tab').some((x) => x.tabIndex === 0)).toBe(true)
    for (const c of controls.filter((x) => !x.matches('[role="tab"]'))) expect(c.tabIndex).toBeGreaterThanOrEqual(0)
    const buttons = screen.getAllByRole('button')
    expect(screen.getAllByRole('button', { name: /\S/ })).toHaveLength(buttons.length)

    // The ring exists for everything the keyboard reaches.
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/button:focus-visible[\s\S]*?\{[^}]*outline: 2px solid var\(--ring\)/)

    // Tab walks the real controls.
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(document.activeElement?.matches('button, input, select')).toBe(true)
    }

    // ⌘L and ⌘J (menu actions) land focus on a real element of each column.
    act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
    expect(document.activeElement).toBe(within(document.querySelector<HTMLElement>('.col.left')!).getByRole('button', { name: /Jira/ }))
    act(() => api.menu({ kind: 'focus', target: 'flow' }))
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Libretto' }))
    expect(document.activeElement?.closest('.col.right')).not.toBeNull()
  })

  it('the J shortcut opens a folded Libretto panel before it takes focus', async () => {
    // W22: ⌘J sets panel-open whatever the width (the class only matters below 1240 px) and only then focuses the panel.
    const api = await boot()
    const body = document.querySelector('.body')!
    expect(body.classList.contains('panel-open')).toBe(false)
    // ⌘L leaves a folded panel folded.
    act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
    expect(body.classList.contains('panel-open')).toBe(false)
    let openAtFocus: boolean | null = null
    const watch = (e: Event): void => {
      openAtFocus ??= (e.target as HTMLElement).closest('.col.right') ? body.classList.contains('panel-open') : null
    }
    document.addEventListener('focusin', watch)
    act(() => api.menu({ kind: 'focus', target: 'flow' }))
    document.removeEventListener('focusin', watch)
    expect(openAtFocus).toBe(true)
    expect(body.classList.contains('panel-open')).toBe(true)
    expect(document.activeElement?.closest('.col.right')).not.toBeNull()
    act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
    expect(document.activeElement?.closest('.col.left')).not.toBeNull()
  })

  it('notification click opens the workspace from any screen', async () => {
    const user = userEvent.setup()
    const api = await boot()
    await user.click(screen.getByRole('button', { name: /Ajustes/ }))
    expect(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Trabajo/ }).getAttribute('aria-current')).toBeNull()

    // The stopped workspace: a live one would mount xterm, which jsdom cannot run.
    act(() => api.clickNotification('aaaaaaa3'))

    expect(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Trabajo/ }).getAttribute('aria-current')).toBe('page')
    expect(await screen.findByRole('heading', { name: 'PF-3' })).toBeTruthy()
  })
})
