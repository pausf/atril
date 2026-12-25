// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AddRepoResult, RepoView } from '../../preload/api'
import { mockApi } from '../mockApi'
import { AddRepo } from './AddRepo'
import { turn } from '../../../test/wait'

afterEach(cleanup)

const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
/** Main sends the folder with every answer. */
type Answer = AddRepoResult & { path: string }
const taken: Answer = { error: 'id-taken', suggested: 'web-2', path: '/x' }
const NOTE = 'Ya hay otro repo con ese nombre. Elige otro id.'
const NOT_GIT = 'Esa carpeta no es un repositorio git.'
const BAD_ID = 'No se pudo derivar un id válido: usa solo a-z, 0-9 y guiones.'

function mount() {
  const add = vi.fn<() => Promise<Answer | null>>().mockResolvedValue(null)
  const addPath = vi.fn<(text: string) => Promise<unknown>>()
  const addWithId = vi.fn(async (path: string, id: string): Promise<Answer> => ({ repo: repo(id), path }))
  mockApi({}, undefined, { repos: { add, addPath, addWithId } as never })
  const onAdded = vi.fn()
  const onProblem = vi.fn()
  render(createElement(AddRepo, { onAdded, onProblem }))
  const user = userEvent.setup()
  const pick = (): Promise<void> => user.click(screen.getByRole('button', { name: /Añadir repo/ }))
  return { add, addPath, addWithId, onAdded, onProblem, user, pick }
}
const path = (): HTMLInputElement => screen.getByLabelText('Ruta de un repo de git')

describe('adding a repo', () => {
  it('each answer clears what the one before left', async () => {
    const { add, onAdded, onProblem, pick } = mount()
    const damaged = { error: 'dañado', detail: '', fix: 'reveal' as const, file: 'repos' as const }

    expect(document.querySelector('.bad')).toBeNull()
    expect(path().getAttribute('spellcheck')).toBe('false')
    add.mockResolvedValueOnce({ error: 'not-a-git-repo', path: '/x' })
    await pick()
    expect((await screen.findByText(NOT_GIT)).className).toBe('bad')
    // Closing the picker is no failure.
    await pick()
    expect(screen.queryByRole('alert')).toBeNull()
    add.mockResolvedValueOnce({ repo: repo('web'), path: '/r/web' })
    await pick()
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith('web'))
    expect(screen.queryByText(NOT_GIT)).toBeNull()

    for (const next of [{ repo: repo('api'), path: '/r/api' }, damaged as never, { error: 'not-a-git-repo', path: '/x' }] as Answer[]) {
      add.mockResolvedValueOnce(taken)
      await pick()
      expect(await screen.findByLabelText(NOTE)).toBeTruthy()
      add.mockResolvedValueOnce(next)
      await pick()
      await waitFor(() => expect(screen.queryByLabelText(NOTE)).toBeNull())
    }
    expect(onProblem).toHaveBeenCalledWith(damaged)

    add.mockResolvedValueOnce({ error: 'invalid-id', path: '/x' })
    await pick()
    expect(await screen.findByText(BAD_ID)).toBeTruthy()
    expect(screen.queryByText(NOT_GIT)).toBeNull()
  })

  it('a failure goes when it is tried again, by the picker or by the path', async () => {
    const { add, addPath, pick, user } = mount()
    add.mockRejectedValueOnce(new Error('picker died'))
    await pick()
    await screen.findByRole('alert')
    await pick()
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())

    addPath.mockRejectedValueOnce(new Error('path died')).mockReturnValueOnce(new Promise(() => undefined))
    await user.type(path(), '/x{Enter}')
    await user.click(await screen.findByRole('button', { name: 'Volver a intentar' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('an id that is not valid is told and never sent', async () => {
    const { add, addWithId, onAdded, pick, user } = mount()
    const hint = 'Solo minúsculas, números y guiones.'
    add.mockResolvedValueOnce(taken)
    await pick()
    const id = await screen.findByLabelText<HTMLInputElement>(NOTE)
    expect([id.getAttribute('aria-invalid'), screen.queryByText(hint)]).toEqual(['false', null])
    await user.type(id, ' X')
    expect(id.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText(hint).className).toBe('bad')
    // The browser never sends the form by itself, valid or not.
    expect(fireEvent.submit(id.form!)).toBe(false)
    expect(addWithId).not.toHaveBeenCalled()
    await user.clear(id)
    await user.type(id, 'shop{Enter}')
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith('shop'))
    expect(addWithId).toHaveBeenCalledWith('/x', 'shop')
    expect(fireEvent.submit(path().form!)).toBe(false)
  })

  it('an answer for a path edited since is dropped', async () => {
    const { addPath, onAdded, user } = mount()
    let first!: { ok: (r: unknown) => void; no: (e: Error) => void }
    const pending = (): Promise<unknown> => new Promise((ok, no) => (first = { ok, no }))
    for (const late of ['answers', 'fails'] as const) {
      addPath.mockImplementationOnce(pending).mockReturnValueOnce(new Promise(() => undefined))
      await user.clear(path())
      await user.type(path(), '/a{Enter}')
      const old = first
      // One edit and one send: neither may bring the first one's ticket back.
      await user.type(path(), 'b{Enter}')
      expect(addPath).toHaveBeenLastCalledWith('/ab')
      if (late === 'answers') old.ok({ repo: repo('a'), path: '/a' })
      else old.no(new Error('late'))
      await act(turn)
      expect(onAdded).not.toHaveBeenCalled()
      expect(screen.queryByRole('alert')).toBeNull()
    }
  })
})
