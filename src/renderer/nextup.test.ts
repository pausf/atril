// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RepoView } from '../preload/api'
import { App } from './App'
import { issue, mockApi, mockSystemTheme, workspace } from './mockApi'

const repos: RepoView[] = [{ id: 'web', path: '/w', mode: 'worktree', reason: 'worktree: no signal found', health: 'ok' }]
const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const rules = (selector: string): string => {
  const start = css.indexOf(`\n${selector} {`)
  expect(start, selector).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('next up', () => {
  it('command enter opens the next item', async () => {
    // The stopped workspace: a live one would mount xterm, which jsdom cannot run.
    const agent = mockApi({
      workspaces: [workspace('aaaaaaa1', 'WEB-1', false)],
      nextup: [{ kind: 'agent', id: 'aaaaaaa1' }, { kind: 'task', key: 'WEB-10' }],
      issues: [issue('WEB-10', 'todo')],
      repos
    })
    render(createElement(App))
    await screen.findByRole('button', { name: 'WEB-1 te necesita' })
    const setNext = vi.mocked(agent.menuApi.setNext)
    await vi.waitFor(() => expect(setNext).toHaveBeenLastCalledWith(true))

    // Away from Trabajo and Tareas the menu item is disabled.
    await userEvent.setup().click(rail(/Ajustes/))
    await vi.waitFor(() => expect(setNext).toHaveBeenLastCalledWith(false))
    await userEvent.setup().click(rail(/Tareas/))
    await vi.waitFor(() => expect(setNext).toHaveBeenLastCalledWith(true))

    act(() => agent.menu({ kind: 'next' }))
    expect(await screen.findByRole('heading', { name: 'WEB-1' })).toBeTruthy()
    expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page')
    expect(screen.queryByRole('dialog')).toBeNull()

    // With only a task waiting, the first item is its Start dialog.
    cleanup()
    const task = mockApi({ nextup: [{ kind: 'task', key: 'WEB-10' }], issues: [issue('WEB-10', 'todo')], repos })
    render(createElement(App))
    await screen.findByRole('button', { name: '1 tarea por empezar ›' })
    await vi.waitFor(() => expect(vi.mocked(task.menuApi.setNext)).toHaveBeenLastCalledWith(true))
    act(() => task.menu({ kind: 'next' }))
    expect((await screen.findByRole('dialog')).textContent).toContain('Empezar WEB-10')

    // A task not loaded yet in the renderer falls back to Tareas instead of doing nothing.
    cleanup()
    const stale = mockApi({ nextup: [{ kind: 'task', key: 'WEB-11' }], repos })
    render(createElement(App))
    await vi.waitFor(() => expect(vi.mocked(stale.menuApi.setNext)).toHaveBeenLastCalledWith(true))
    act(() => stale.menu({ kind: 'next' }))
    await vi.waitFor(() => expect(rail(/Tareas/).getAttribute('aria-current')).toBe('page'))
    expect(screen.queryByRole('dialog')).toBeNull()

    // An empty list disables it.
    cleanup()
    const none = mockApi({ repos })
    render(createElement(App))
    await vi.waitFor(() => expect(vi.mocked(none.menuApi.setNext)).toHaveBeenLastCalledWith(false))
  })

  it('one click starts a remembered task', async () => {
    const api = mockApi({
      issues: [issue('PF-10', 'todo')],
      repos,
      proposal: { repoId: 'web', branch: 'PF-10', mode: 'worktree', reason: '', command: 'claude' }
    })
    render(createElement(App))
    const user = userEvent.setup()
    await user.click(rail(/Tareas/))

    await user.click(await screen.findByRole('button', { name: 'Empezar PF-10' }))

    await vi.waitFor(() => expect(api.jira.start).toHaveBeenCalledTimes(1))
    expect(vi.mocked(api.jira.start).mock.calls[0]?.[0]).toEqual({ key: 'PF-10', summary: 'Resumen de PF-10', components: [], group: 'todo', repoId: 'web', branch: 'PF-10', model: 'default' })
    expect(screen.queryByRole('dialog')).toBeNull()
    await vi.waitFor(() => expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page'))
  })

  it('option click or unknown project opens the dialog', async () => {
    const user = userEvent.setup()
    const known = mockApi({
      issues: [issue('PF-10', 'todo')],
      repos,
      proposal: { repoId: 'web', branch: 'PF-10', mode: 'worktree', reason: '', command: 'claude' }
    })
    render(createElement(App))
    await user.click(rail(/Tareas/))
    await user.keyboard('{Alt>}')
    await user.click(await screen.findByRole('button', { name: 'Empezar PF-10' }))
    await user.keyboard('{/Alt}')
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(known.jira.start).not.toHaveBeenCalled()

    // First task of a project: nothing remembered yet.
    cleanup()
    const unknown = mockApi({ issues: [issue('PF-10', 'todo')], repos })
    render(createElement(App))
    await user.click(rail(/Tareas/))
    await user.click(await screen.findByRole('button', { name: 'Empezar PF-10' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(unknown.jira.start).not.toHaveBeenCalled()

    // The proposed branch is taken: the repo is known but PF-10 needs a suffix.
    cleanup()
    const taken = mockApi({
      issues: [issue('PF-10', 'todo')],
      repos,
      proposal: { repoId: 'web', branch: 'PF-10B', mode: 'worktree', reason: '', command: 'claude', note: '«PF-10» ya existe en este repo: se propone «PF-10B»' }
    })
    render(createElement(App))
    await user.click(rail(/Tareas/))
    await user.click(await screen.findByRole('button', { name: 'Empezar PF-10' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(taken.jira.start).not.toHaveBeenCalled()
  })

  it('the strip shows agents first and one chip for the tasks', async () => {
    const ids = ['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3', 'aaaaaaa4']
    mockApi({
      workspaces: ids.map((id, n) => workspace(id, `WEB-${n + 1}`, false)),
      nextup: [...ids.map((id) => ({ kind: 'agent' as const, id })), { kind: 'task', key: 'WEB-10' }, { kind: 'task', key: 'WEB-11' }, { kind: 'task', key: 'WEB-12' }],
      issues: [issue('WEB-10', 'todo')],
      repos
    })
    render(createElement(App))
    const strip = await screen.findByRole('navigation', { name: 'Qué me toca' })
    await within(strip).findByRole('button', { name: 'WEB-1 te necesita' })
    // The count is N1's tasks, not the ones the window has loaded (only WEB-10 here).
    expect(within(strip).getAllByRole('button').map((b) => b.textContent)).toEqual(['WEB-1 te necesita', 'WEB-2 te necesita', 'WEB-3 te necesita', '3 tareas por empezar ›'])
    expect(strip.textContent).toContain('+1')
    expect(strip.textContent).not.toContain('WEB-10')
    expect(strip.textContent!.indexOf('+1')).toBeLessThan(strip.textContent!.indexOf('3 tareas'))
    expect(strip.textContent!.trim().endsWith('⌘↩ siguiente')).toBe(true)

    // No tasks: no tasks chip. Nothing at all: no strip.
    cleanup()
    mockApi({ workspaces: [workspace('aaaaaaa1', 'WEB-1', false)], nextup: [{ kind: 'agent', id: 'aaaaaaa1' }], repos })
    render(createElement(App))
    const alone = await screen.findByRole('navigation', { name: 'Qué me toca' })
    expect(within(alone).getAllByRole('button').map((b) => b.textContent)).toEqual(['WEB-1 te necesita'])
    cleanup()
    // An agent the window has no workspace for is neither drawn nor counted; with nothing drawable, no strip.
    mockApi({ workspaces: [workspace('aaaaaaa1', 'WEB-1', false)], nextup: [{ kind: 'agent', id: 'gone0001' }], repos })
    render(createElement(App))
    await screen.findAllByText('WEB-1')
    expect(screen.queryByRole('navigation', { name: 'Qué me toca' })).toBeNull()
    cleanup()
    mockApi({ workspaces: [workspace('aaaaaaa1', 'WEB-1', false)], repos })
    render(createElement(App))
    await screen.findAllByText('WEB-1')
    expect(screen.queryByRole('navigation', { name: 'Qué me toca' })).toBeNull()
  })

  it('approvals come first as one chip', async () => {
    const ids = ['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3', 'aaaaaaa4', 'aaaaaaa5', 'aaaaaaa6']
    mockApi({
      workspaces: ids.map((id, n) => workspace(id, `WEB-${n + 1}`, false)),
      nextup: [
        { kind: 'agent', id: 'aaaaaaa2', stop: true },
        { kind: 'agent', id: 'aaaaaaa1', stop: true },
        { kind: 'agent', id: 'gone0001', stop: true },
        ...['aaaaaaa3', 'aaaaaaa4', 'aaaaaaa5', 'aaaaaaa6'].map((id) => ({ kind: 'agent' as const, id })),
        { kind: 'task', key: 'WEB-10' }
      ],
      repos
    })
    render(createElement(App))
    const strip = await screen.findByRole('navigation', { name: 'Qué me toca' })
    // Two known approvals (the gone one is not counted), then W760 for the others: 3 chips and «+1».
    await within(strip).findByRole('button', { name: '2 por aprobar ›' })
    expect(within(strip).getAllByRole('button').map((b) => b.textContent)).toEqual(['2 por aprobar ›', 'WEB-3 te necesita', 'WEB-4 te necesita', 'WEB-5 te necesita', '1 tarea por empezar ›'])
    expect(strip.textContent).toContain('+1')
    expect(strip.textContent).not.toContain('WEB-1 te necesita')

    // The chip opens the first approval: the oldest.
    await userEvent.setup().click(within(strip).getByRole('button', { name: '2 por aprobar ›' }))
    expect(await screen.findByRole('heading', { name: 'WEB-2' })).toBeTruthy()
    cleanup()

    mockApi({ workspaces: [workspace('aaaaaaa1', 'WEB-1', false)], nextup: [{ kind: 'agent', id: 'aaaaaaa1', stop: true }], repos })
    render(createElement(App))
    const one = await screen.findByRole('navigation', { name: 'Qué me toca' })
    await within(one).findByRole('button', { name: '1 por aprobar ›' })
    expect(within(one).getAllByRole('button').map((b) => b.textContent)).toEqual(['1 por aprobar ›'])
  })

  it('the tasks chip opens tareas', async () => {
    mockApi({ nextup: [{ kind: 'task', key: 'WEB-10' }], issues: [issue('WEB-10', 'todo')], repos })
    render(createElement(App))
    await userEvent.setup().click(await screen.findByRole('button', { name: '1 tarea por empezar ›' }))
    await vi.waitFor(() => expect(rail(/Tareas/).getAttribute('aria-current')).toBe('page'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('up next is in the top bar on every screen', async () => {
    mockApi({ workspaces: [workspace('aaaaaaa1', 'WEB-1', false), workspace('aaaaaaa2', 'WEB-2', false)], nextup: [{ kind: 'agent', id: 'aaaaaaa2' }], repos })
    render(createElement(App))
    const user = userEvent.setup()
    await screen.findByRole('navigation', { name: 'Qué me toca' })
    for (const name of [/Trabajo/, /Tareas/, /MR/, /Libretto/, /QA/, /Avisos/, /Skills/, /Ajustes/]) {
      await user.click(rail(name))
      const strips = screen.getAllByRole('navigation', { name: 'Qué me toca' })
      expect(strips).toHaveLength(1)
      expect(strips[0]!.parentElement!.matches('header.bar')).toBe(true)
      // The hint shows only where ⌘↩ answers (N2).
      expect(strips[0]!.textContent!.includes('⌘↩')).toBe(['Trabajo', 'Tareas'].some((s) => name.test(s)))
    }
    await user.click(screen.getByRole('button', { name: 'WEB-2 te necesita' }))
    expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page')
    expect(await screen.findByRole('heading', { name: 'WEB-2' })).toBeTruthy()

    // Focus mode puts its own bar in the same place.
    await user.click(screen.getByRole('button', { name: 'Modo foco' }))
    expect(document.querySelector('header.bar > .focusbar')).not.toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Qué me toca' })).toBeNull()
  })

  it('the strip can be pressed and shrinks inside the bar', () => {
    expect(rules('.nextup button,\n.focusbar button')).toContain('-webkit-app-region: no-drag')
    expect(rules('.bar > .nextup,\n.bar > .focusbar')).toMatch(/flex: 1;\s+min-width: 0;/)
    expect(rules('.bar > .nextup ~ .sp,\n.bar > .focusbar ~ .sp')).toContain('display: none')
  })

  it('the strip never wraps', async () => {
    expect(rules('.nextup,\n.focusbar')).toContain('flex-wrap: nowrap')
    // Room for the keyboard's ring (2px, 2px away) around the buttons.
    expect(rules('.nextup,\n.focusbar')).toMatch(/overflow: clip;\s+overflow-clip-margin: 4px;/)
    expect(rules('.focusbar .back')).toMatch(/min-width: 0;\s+overflow: hidden;\s+text-overflow: ellipsis;/)
    for (const decl of ['text-overflow: ellipsis', 'min-width: 0', 'max-width:', 'white-space: nowrap', 'overflow: hidden']) expect(rules('.nx')).toContain(decl)
    expect(rules('.nextup > b,\n.nx.count,\n.nextup .more,\n.nextup .hint-key')).toContain('flex-shrink: 0')
    expect(rules('.nx.count')).toContain('max-width: none')

    // A chip that may be cut keeps its full text to hover.
    mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/a-very-long-branch-name-that-will-not-fit', false)], nextup: [{ kind: 'agent', id: 'aaaaaaa1' }], repos })
    render(createElement(App))
    const chip = await screen.findByRole('button', { name: 'feat/a-very-long-branch-name-that-will-not-fit te necesita' })
    expect(chip.getAttribute('title')).toBe('feat/a-very-long-branch-name-that-will-not-fit te necesita')
  })
})
