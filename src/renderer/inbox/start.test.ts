// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { JiraIssue, WorkspaceView } from '../../preload/api'
import { StartDialog } from './StartDialog'
import { mockApi } from '../mockApi'

afterEach(cleanup)

const issue = (type: string): JiraIssue => ({ key: 'PF-1', summary: 'Añadir filtro de laboratorios', type, status: 'To Do', statusId: '1', project: 'PF', components: [], group: 'todo' })

function mount(type: string) {
  const proposeStart = vi.fn().mockResolvedValue({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command: 'claude' })
  const start = vi.fn().mockResolvedValue({ workspace: { id: 'w1', branch: 'PF-1' } as WorkspaceView })
  mockApi({}, undefined, { repos: { list: async () => [{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '' }] }, jira: { proposeStart, start } })
  render(createElement(StartDialog, { issue: issue(type), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined }))
  return { proposeStart, start }
}

describe('start dialog', () => {
  it('the start dialog suggests from the jira type', async () => {
    const { proposeStart, start } = mount('Bug')
    const user = userEvent.setup()
    const line = await screen.findByText(/Sugerido:/)
    expect(line.textContent).toMatch(/^Sugerido: Sonnet · Medio\. .+\S Usar$/)
    expect(line.textContent).toContain('Un arreglo acotado')
    expect(screen.getByLabelText<HTMLSelectElement>('Modelo').value).toBe('default')
    expect(screen.getByLabelText<HTMLSelectElement>('Esfuerzo').value).toBe('default')

    await user.click(screen.getByRole('button', { name: 'Usar' }))
    expect(screen.getByLabelText<HTMLSelectElement>('Modelo').value).toBe('sonnet')
    expect(screen.getByLabelText<HTMLSelectElement>('Esfuerzo').value).toBe('medium')
    expect(screen.queryByText(/Sugerido:/)).toBeNull()
    // The command shown follows the effort too.
    await waitFor(() => expect(proposeStart).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'PF-1' }), 'shop-web', 'sonnet', true, 'medium'))

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar' }).disabled).toBe(false))
    await user.click(screen.getByRole('button', { name: 'Empezar' }))
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-1', model: 'sonnet', effort: 'medium' }))
  })

  it('a copy with changes offers a worktree this time', async () => {
    const { start } = mount('Bug')
    start.mockResolvedValueOnce({ error: 'Tu copia tiene cambios.', fix: 'worktree' })
    const user = userEvent.setup()
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar' }).disabled).toBe(false))
    await user.type(screen.getByLabelText('Rama'), ' ')
    await user.click(screen.getByRole('button', { name: 'Empezar' }))
    const asked = { key: 'PF-1', summary: 'Añadir filtro de laboratorios', components: [], group: 'todo', repoId: 'shop-web', branch: 'PF-1', model: 'default', auto: true }
    expect(start.mock.calls).toStrictEqual([[asked]])
    await user.click(await screen.findByRole('button', { name: 'Usar un worktree esta vez' }))
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    expect(start.mock.calls[1]).toStrictEqual([{ ...asked, worktree: true }])
  })

  it('each refusal has its own way out', async () => {
    const { start } = mount('Bug')
    const terminal = vi.fn(async () => ({ ok: true as const }))
    window.atril.workspaces.terminal = terminal
    const reveal = vi.spyOn(window.atril, 'revealState').mockResolvedValue(true)
    start.mockResolvedValueOnce({ error: 'Dañado.', fix: 'reveal' }).mockResolvedValueOnce({ error: 'Dañado.', fix: 'reveal', file: 'workspaces' }).mockResolvedValueOnce({ error: 'tmux no ha podido.', fix: 'terminal' })
    const user = userEvent.setup()
    const refused = async (): Promise<void> => {
      await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar' }).disabled).toBe(false))
      await user.click(screen.getByRole('button', { name: 'Empezar' }))
      await user.click(within(await screen.findByRole('alert')).getAllByRole('button')[0]!)
    }
    await refused()
    await refused()
    expect([reveal.mock.calls, terminal.mock.calls]).toEqual([[['repos'], ['workspaces']], []])
    await refused()
    expect([reveal.mock.calls.length, terminal.mock.calls, start.mock.calls.length]).toEqual([2, [[{ repoId: 'shop-web' }]], 3])
  })

  it('a story with a plain summary suggests nothing', async () => {
    const { proposeStart } = mount('Story')
    await waitFor(() => expect(proposeStart).toHaveBeenCalled())
    expect(screen.queryByText(/Sugerido:/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Usar' })).toBeNull()
  })

  it('a rejected call is a problem with a retry', async () => {
    const remote = (m: string): Error => new Error(`Error invoking remote method 'atril:x': Error: ${m}`)
    const list = vi.fn().mockRejectedValueOnce(remote('EACCES: no')).mockResolvedValue([{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '' }])
    const proposeStart = vi.fn().mockResolvedValue({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command: 'claude' })
    const start = vi.fn().mockRejectedValueOnce(remote('tmux died')).mockResolvedValue({ workspace: { id: 'w1', branch: 'PF-1' } as WorkspaceView })
    mockApi({}, undefined, { repos: { list }, jira: { proposeStart, start } })
    const user = userEvent.setup()
    render(createElement(StartDialog, { issue: issue('Bug'), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined }))
    const listed = await screen.findByRole('alert')
    expect(listed.querySelector('b')!.textContent).toBe('No he podido leer tus repos.')
    expect(listed.textContent).toContain('No he creado el trabajo.')
    expect(listed.querySelector('code')!.textContent).toBe('EACCES: no')
    await user.click(within(listed).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())

    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar' }).disabled).toBe(false))
    await user.click(screen.getByRole('button', { name: 'Empezar' }))
    const failed = await screen.findByRole('alert')
    expect(failed.querySelector('b')!.textContent).toBe('Atril no ha podido empezar el trabajo.')
    expect(failed.querySelector('code')!.textContent).toBe('tmux died')
    await user.click(within(failed).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    expect(start.mock.calls[1]).toEqual(start.mock.calls[0])
  })

  it('the sentence of the command is on its own line, and a typed branch is asked about when its field is left', async () => {
    const answer = (note: string | undefined) => ({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command: note ? 'x\nThis branch is stacked on `PF-0`' : 'x', ...(note && { note }) })
    const proposeStart = vi.fn(async (...args: unknown[]) => answer(args[5] === 'mine' ? undefined : 'Va encima de PF-0'))
    mockApi({}, undefined, { repos: { list: async () => [{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '' }] }, jira: { proposeStart } })
    render(createElement(StartDialog, { issue: issue('Bug'), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined }))
    const user = userEvent.setup()
    await screen.findByText('Va encima de PF-0')
    const command = screen.getByLabelText('Comando que se ejecutará')
    expect(command.className).toBe('launch')
    const branch = screen.getByLabelText<HTMLInputElement>('Rama')
    await waitFor(() => expect(branch.value).toBe('PF-1'))
    // Once the repo is known it is asked again for it.
    await waitFor(() => expect(proposeStart).toHaveBeenCalledTimes(2))
    const asked = 2
    expect(branch.getAttribute('spellcheck')).toBe('false')
    // Spaces around the proposed one are still the proposed one.
    await user.type(branch, ' ')
    await user.tab()
    expect(proposeStart).toHaveBeenCalledTimes(asked)
    await user.clear(branch)
    await user.type(branch, ' mine ')
    // Not asked yet: what was said stays.
    screen.getByText('Va encima de PF-0')
    expect(proposeStart).toHaveBeenCalledTimes(asked)
    await user.tab()
    await waitFor(() => expect(screen.queryByText('Va encima de PF-0')).toBeNull())
    expect(proposeStart).toHaveBeenLastCalledWith(expect.anything(), 'shop-web', 'default', true, 'default', 'mine')
    expect(command.textContent).toBe('x')
    expect(branch.value).toBe(' mine ')
    // Left again with the same value: nothing new to ask.
    await user.click(branch)
    await user.tab()
    expect(proposeStart).toHaveBeenCalledTimes(asked + 1)
    await user.clear(branch)
    await user.type(branch, 'other')
    await user.tab()
    await screen.findByText('Va encima de PF-0')
    expect(command.textContent).toContain('stacked')
  })

  it('a press on the buttons takes no focus from the branch field', async () => {
    const proposeStart = vi.fn(async () => ({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command: 'x' }))
    const start = vi.fn(async () => ({ error: 'no' }))
    mockApi({}, undefined, { repos: { list: async () => [{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '' }] }, jira: { proposeStart, start } })
    render(createElement(StartDialog, { issue: issue('Bug'), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined }))
    const user = userEvent.setup()
    const branch = screen.getByLabelText<HTMLInputElement>('Rama')
    await waitFor(() => expect(branch.value).toBe('PF-1'))
    // Once the repo is known it is asked again for it.
    await waitFor(() => expect(proposeStart).toHaveBeenCalledTimes(2))
    const asked = 2
    await user.clear(branch)
    await user.type(branch, 'mine')
    await user.click(screen.getByRole('button', { name: 'Empezar' }))
    await waitFor(() => expect(start).toHaveBeenCalledWith(expect.objectContaining({ branch: 'mine' })))
    // Asked again, the note would come or go and move the button from under the press.
    expect(proposeStart).toHaveBeenCalledTimes(asked)
  })

  it('before an answer nothing is asked twice, and an answer that comes late says nothing', async () => {
    const answers: Array<(command: string) => void> = []
    const proposeStart = vi.fn<(...args: unknown[]) => Promise<unknown>>(() => new Promise((done) => answers.push((command) => done({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command }))))
    let listed: () => void = () => undefined
    const repo = (id: string) => ({ id, path: '/r', mode: 'worktree', reason: '' })
    const list = () => new Promise<unknown>((done) => (listed = () => done([repo('shop-web'), repo('acme')])))
    mockApi({}, undefined, { repos: { list: list as never }, jira: { proposeStart: proposeStart as never } })
    render(createElement(StartDialog, { issue: issue('Bug'), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined }))
    const user = userEvent.setup()
    const command = screen.getByLabelText('Comando que se ejecutará')
    const picker = screen.getByLabelText<HTMLSelectElement>('Repo')
    expect([command.textContent, picker.disabled]).toEqual(['…', true])
    await user.click(screen.getByLabelText('Rama'))
    await user.tab()
    expect(proposeStart).toHaveBeenCalledTimes(1)

    await act(async () => (listed(), answers[0]!('first')))
    expect([command.textContent, picker.disabled]).toEqual(['first', false])
    await user.selectOptions(picker, 'acme')
    expect(picker.value).toBe('acme')
    expect(proposeStart.mock.lastCall![1]).toBe('acme')
    const late = answers.at(-1)!
    await user.selectOptions(screen.getByLabelText('Modelo'), 'sonnet')
    await act(async () => answers.at(-1)!('new'))
    await act(async () => late('old'))
    expect(command.textContent).toBe('new')
  })

  it('the repo cannot be changed with none registered, nor once the work is running', async () => {
    const proposeStart = vi.fn(async () => ({ repoId: 'shop-web', branch: 'PF-1', mode: 'worktree', reason: '', command: 'x' }))
    const start = vi.fn(async () => ({ workspace: { id: 'w1', branch: 'PF-1' } as WorkspaceView, transitionError: 'Jira no responde' }))
    const list = vi.fn().mockResolvedValue([])
    mockApi({}, undefined, { repos: { list }, jira: { proposeStart, start } })
    const dialog = createElement(StartDialog, { issue: issue('Bug'), onClose: () => undefined, onStarted: async () => undefined, onOpenWorkspace: () => undefined })
    const user = userEvent.setup()
    render(dialog)
    await screen.findByText(/Abre su proyecto con «Abrir proyecto»/)
    expect(screen.getByLabelText<HTMLSelectElement>('Repo').disabled).toBe(true)
    cleanup()
    list.mockResolvedValue([{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '' }])

    render(dialog)
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Empezar' }).disabled).toBe(false))
    expect(screen.queryByText(/Abre su proyecto/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Empezar' }))
    await screen.findByRole('alert')
    expect(screen.getByLabelText<HTMLSelectElement>('Repo').disabled).toBe(true)
  })
})
