// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Workspace } from './Workspace'
import type { AgentState } from '../../preload/api'
import { App } from '../App'
import { issue, mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    open(): void {}
    loadAddon(): void {}
    write(): void {}
    dispose(): void {}
  }
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))

afterEach(cleanup)

describe('Workspace header', () => {
  it('a work says which ignored files it carried and which failed', async () => {
    mockApi()
    const ws = {
      ...workspace('c1', 'feat/carry', false),
      carried: {
        copied: ['.env', 'web/config.local'],
        failed: [
          { file: 'a.local', why: 'missing' as const },
          { file: 'b', why: 'not-a-file' as const },
          { file: 'c', why: 'outside' as const },
          { file: 'd', why: 'exists' as const },
          { file: 'e', why: 'not-ignored' as const },
          { file: 'f', why: 'failed' as const }
        ]
      }
    }
    const { container, rerender } = render(createElement(Workspace, { ws }))
    expect(await screen.findByText('Copiados: .env, web/config.local')).toBeTruthy()
    expect(
      screen.getByText(
        'No copiados: a.local (no encontrado), b (no es un archivo normal), c (fuera del repo), d (ya estaba), e (git no lo ignora), f (no se ha podido copiar)'
      )
    ).toBeTruthy()

    // Only failures: no «Copiados» line. Only copies: no «No copiados» line.
    rerender(createElement(Workspace, { ws: { ...ws, carried: { copied: [], failed: [{ file: '.env', why: 'missing' as const }] } } }))
    expect(screen.queryByText(/^Copiados:/)).toBeNull()
    expect(screen.getByText('No copiados: .env (no encontrado)')).toBeTruthy()
    rerender(createElement(Workspace, { ws: { ...ws, carried: { copied: ['.env'], failed: [] } } }))
    expect(screen.getByText('Copiados: .env')).toBeTruthy()
    expect(screen.queryByText(/^No copiados:/)).toBeNull()

    // A work without `carried` shows neither line.
    rerender(createElement(Workspace, { ws: workspace('c2', 'feat/plain', false) }))
    expect(container.querySelector('.carried')).toBeNull()
    expect(screen.queryByText(/Copiados:/)).toBeNull()
  })

  it('a work says what it sits on and offers the next one', async () => {
    const work = { ...workspace('c1', 'WEB-2'), jiraKey: 'WEB-2', on: { key: 'WEB-1', branch: 'WEB-1' } }
    const api = mockApi({
      issues: [{ ...issue('WEB-2', 'doing'), workspaceId: 'c1' }, { ...issue('WEB-3', 'todo'), next: { after: 'WEB-2', workId: 'c1' } }],
      workspaces: [work, workspace('c2', 'feat/plain')],
      states: { c1: 'working' },
      proposal: { repoId: 'web', branch: 'WEB-3', mode: 'worktree', reason: '', command: 'x', note: 'Va encima de WEB-2' }
    })
    const start = vi.spyOn(api.jira, 'start')
    const inbox = vi.spyOn(api.jira, 'inbox')
    const list = vi.spyOn(api.ws, 'list')
    const told = new Set<(id: string, state: AgentState) => void>()
    api.statusApi.onChange = (cb) => {
      told.add(cb)
      return () => void told.delete(cb)
    }
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByTitle('WEB-2'))
    const sits = (): string | undefined => screen.queryByText(/Esta rama sale de la de/)?.textContent ?? undefined
    await waitFor(() => expect(sits()).toBe('Esta rama sale de la de WEB-1'))
    // The one below is not open: nothing to press.
    expect(screen.queryByRole('button', { name: 'WEB-1' })).toBeNull()
    expect(screen.getByText('Siguiente: WEB-3 Resumen de WEB-3')).toBeTruthy()
    const [asked, listed] = [inbox.mock.calls.length, list.mock.calls.length]
    // A work with no task frees nothing.
    await act(async () => told.forEach((tell) => tell('c2', 'done')))
    expect([inbox.mock.calls.length, list.mock.calls.length]).toEqual([asked, listed])
    act(() => told.forEach((tell) => tell('c1', 'done')))
    await waitFor(() => expect([inbox.mock.calls.length > asked, list.mock.calls.length > listed]).toEqual([true, true]))
    // «Start» does what Tareas' does: here, the dialog with its sentence, and nothing starts without it.
    const offered = screen.getByRole('button', { name: 'Empezar WEB-3' })
    expect(offered.textContent).toBe('Empezar')
    await user.click(offered)
    expect(within(await screen.findByRole('dialog', { name: /Empezar WEB-3/ })).getByText('Va encima de WEB-2')).toBeTruthy()
    expect(start).not.toHaveBeenCalled()
    cleanup()

    mockApi()
    render(createElement(Workspace, { ws: workspace('c2', 'feat/plain', false) }))
    expect(screen.queryByText(/^Esta rama sale|^Siguiente:/)).toBeNull()
  })

  it('«Start» starts at once when nothing is to be asked, and a refusal is said in Tareas', async () => {
    const work = { ...workspace('c1', 'WEB-2'), jiraKey: 'WEB-2' }
    const api = mockApi({
      issues: [{ ...issue('WEB-3', 'todo'), next: { after: 'WEB-2', workId: 'c1' } }],
      workspaces: [work],
      proposal: { repoId: 'web', branch: 'WEB-3', mode: 'worktree', reason: '', command: 'x' }
    })
    const start = vi.spyOn(api.jira, 'start').mockResolvedValueOnce({ error: 'tmux no ha podido.' })
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
    const user = userEvent.setup()
    render(createElement(App))
    const press = async (): Promise<void> => {
      // The sidebar's row: elsewhere the branch is named too.
      await user.click((await screen.findAllByTitle('WEB-2')).find((e) => e.className === 'ws-branch')!)
      await user.click(await screen.findByRole('button', { name: 'Empezar WEB-3' }))
    }
    const tasks = (): HTMLElement | null => document.querySelector('.tasks-screen')
    await press()
    expect(await screen.findByText('tmux no ha podido.')).toBeTruthy()
    expect(tasks()).toBeTruthy()
    await press()
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    await act(async () => undefined)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(tasks()).toBeNull()
  })

  it('the key of the work below opens it while it is open', async () => {
    const below = { ...workspace('b1', 'WEB-1'), jiraKey: 'WEB-1', on: { key: 'WEB-0', branch: 'WEB-0' } }
    // The same branch, but not the work below: a review of it, and another repo's.
    const review = { ...workspace('r1', 'WEB-1'), mode: 'review' as const }
    const elsewhere = { ...workspace('o1', 'WEB-1'), repoId: 'other' }
    const above = { ...workspace('a1', 'WEB-2'), jiraKey: 'WEB-2', on: { key: 'WEB-1', branch: 'WEB-1' } }
    mockApi({ workspaces: [above, review, elsewhere, below] })
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByTitle('WEB-2'))
    const key = await screen.findByRole('button', { name: 'WEB-1' })
    expect(key.className).toBe('linklike')
    await user.click(key)
    await waitFor(() => expect(screen.getByText(/Esta rama sale/).textContent).toBe('Esta rama sale de la de WEB-0'))
  })
})

