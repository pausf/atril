// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RepoView, UiState } from '../preload/api'
import { App } from './App'
import { issue, mockApi, mockSystemTheme, workspace } from './mockApi'

const repos: RepoView[] = [{ id: 'web', path: '/w', mode: 'worktree', reason: 'worktree: no signal found', health: 'ok' }]
const data = {
  workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')],
  repos,
  issues: [issue('PF-10', 'todo'), issue('PF-11', 'todo'), issue('PF-12', 'review')]
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const section = (name: RegExp) => screen.getByRole('button', { name })

describe('foldable sections', () => {
  it('section title folds the section and keeps its count', async () => {
    const user = userEvent.setup()
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const api = mockApi(data, stored)
    const { unmount } = render(createElement(App))
    await screen.findByText('PF-2')

    const work = section(/^web\s*2$/)
    expect(work.tagName).toBe('BUTTON')
    expect(work.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: /^PF-2(?!\d)/ })).toBeTruthy()

    await user.click(work)
    expect(work.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: /^PF-2(?!\d)/ })).toBeNull()
    expect(work.textContent).toContain('2')
    expect(api.ui.set).toHaveBeenLastCalledWith({ folded: { 'project:web': true } })

    // Tasks groups: review starts folded with its count; the others start open.
    await user.click(screen.getByRole('button', { name: 'Tareas' }))
    const todo = section(/^Por empezar\s*2$/)
    const review = section(/^En revisión y despliegue\s*1$/)
    expect(todo.getAttribute('aria-expanded')).toBe('true')
    expect(review.getAttribute('aria-expanded')).toBe('false')
    await user.click(todo)
    expect(todo.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Empezar PF-10' })).toBeNull()
    expect(todo.textContent).toContain('2')
    await user.click(review)
    expect(screen.getByText('PF-12')).toBeTruthy()

    // A restart reads ui.json: the same sections come back folded.
    unmount()
    mockApi(data, stored)
    render(createElement(App))
    await screen.findByText('PF-2')
    expect(section(/^web/).getAttribute('aria-expanded')).toBe('false')
    await user.click(screen.getByRole('button', { name: 'Tareas' }))
    expect(section(/^Por empezar\s*2$/).getAttribute('aria-expanded')).toBe('false')
    expect(section(/^En revisión y despliegue\s*1$/).getAttribute('aria-expanded')).toBe('true')
  })

  it('sidebar offers a new task', async () => {
    const user = userEvent.setup()
    mockApi(data)
    render(createElement(App))
    await screen.findByText('PF-2')
    await user.click(screen.getByRole('button', { name: 'Nueva tarea' }))
    expect(await screen.findByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
  })
})

describe('merged works', () => {
  const merged = { ...workspace('aaaaaaa1', 'PF-1'), merged: true as const }
  const mixed = { workspaces: [merged, workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3')], repos }
  const inSection = (name: 'work' | 'history'): HTMLElement => document.querySelector(name === 'work' ? '.projects' : '[data-section="history"]')!

  it('a merged work leaves its project and its count', async () => {
    mockApi(mixed)
    render(createElement(App))
    await screen.findByText('PF-3')
    const work = section(/^web\s*2$/)
    expect(work.getAttribute('aria-expanded')).toBe('true')
    expect(inSection('work').textContent).not.toContain('PF-1')
    expect(inSection('work').textContent).toContain('PF-2')
    await userEvent.click(work)
    expect(work.textContent).toMatch(/2$/)
  })

  it('a merged work is a row in Finished', async () => {
    mockApi(mixed)
    render(createElement(App))
    await screen.findByText('PF-3')
    expect(section(/^Terminados\s*1$/).getAttribute('aria-expanded')).toBe('false')
    const row = inSection('history').querySelector('.ws-item')!
    expect(row.querySelector('.ws-branch')?.textContent).toBe('PF-1')
    expect(row.querySelector('.ws-meta')?.textContent).toContain('web')
    expect(row.querySelector('.state')?.textContent?.trim()).toBe('Fusionada')
    expect(row.querySelector('.ws-close')?.textContent).toBe('Cerrar trabajo…')
  })

  it('a merged work in Finished opens and is removed', async () => {
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const user = userEvent.setup()
    const api = mockApi(mixed)
    render(createElement(App))
    await screen.findByText('PF-3')
    await user.click(section(/^Terminados\s*1$/))
    const open = inSection('history').querySelector<HTMLButtonElement>('.ws-row')!
    await user.click(open)
    expect(open.getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    await user.click(await screen.findByRole('button', { name: 'Cerrar' }))
    expect(api.ws.remove).toHaveBeenCalledWith('aaaaaaa1')
    await waitFor(() => expect(inSection('history')).toBeNull())
  })

  it('with every work merged the projects are empty and no first steps show', async () => {
    mockApi({ workspaces: [merged, { ...workspace('aaaaaaa2', 'PF-2'), merged: true as const }], repos })
    render(createElement(App))
    await screen.findByRole('button', { name: /^Terminados\s*2$/ })
    expect(section(/^web$/)).toBeTruthy()
    expect(inSection('work').textContent).toContain('Sin tareas')
    expect(screen.queryByText('Primeros pasos')).toBeNull()
  })
})

describe('row and Jira', () => {
  it('a finished row names its model, never the agent', async () => {
    mockApi({
      workspaces: [
        { ...workspace('aaaaaaa1', 'PF-1'), model: 'claude-opus-5-5' as const },
        { ...workspace('aaaaaaa2', 'PF-2'), model: 'default' as const },
        workspace('aaaaaaa3', 'PF-3'),
        { ...workspace('aaaaaaa4', 'PF-4'), mode: 'review' as const, model: 'sonnet' as const, auto: true }
      ].map((w) => ({ ...w, merged: true as const })),
      repos
    })
    render(createElement(App))
    await screen.findByText('PF-4')
    const meta = (branch: string) =>
      Array.from(document.querySelectorAll('.ws-item')).find((r) => r.querySelector('.ws-branch')?.textContent === branch)!.querySelector('.ws-meta')!.textContent
    expect(meta('PF-1')).toBe('web · Opus 5.5')
    expect(meta('PF-2')).toBe('web')
    expect(meta('PF-3')).toBe('web')
    expect(meta('PF-4')).toBe('web · Revisión · Sonnet · Auto')
    for (const b of ['PF-1', 'PF-2', 'PF-3', 'PF-4']) expect(meta(b)).not.toContain('claude')
  })

  it('with Jira not connected the sidebar says it once', async () => {
    const user = userEvent.setup()
    mockApi({ ...data, noJira: true, jira: { saved: false } }, { tutorialSeen: true, theme: 'auto', folded: {} })
    const status = vi.spyOn(window.atril.settings.jira, 'status')
    render(createElement(App))
    await screen.findByText('PF-2')
    // The top bar has read the status (and drawn nothing for it) before the text is counted.
    await waitFor(() => expect(status).toHaveBeenCalled())
    await act(async () => await status.mock.results[0]!.value)
    const card = await screen.findByRole('button', { name: /Jira: sin conectar/ })
    expect(card.closest('.bar')).toBeNull()
    expect(document.body.textContent!.split('Jira: sin conectar').length - 1).toBe(1)
    await user.click(card)
    expect(await screen.findByRole('button', { name: 'Conecta Jira' })).toBeTruthy()
  })
})
