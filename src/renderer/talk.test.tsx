// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RepoView, WorkspaceResult, WorkspaceView } from '../preload/api'
import { App } from './App'
import { OwnTaskDialog } from './inbox/OwnTaskDialog'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const repo = (id: string, health: RepoView['health'] = 'ok'): RepoView => ({ id, path: `/r/${id}`, health }) as RepoView

it('a project is talked with and a task comes out', async () => {
  const user = userEvent.setup()
  const review: WorkspaceView = { ...workspace('aaaaaaa1', 'feat/theirs'), repoId: 'shop', mode: 'review', title: 'Their MR' }
  const talk: WorkspaceView = { ...workspace('aaaaaaa2', 'main'), repoId: 'shop', mode: 'review', talk: true, title: 'Conversación' }
  mockApi({ chat: {}, workspaces: [review], repos: [repo('shop'), repo('gone', 'missing')] })
  render(<App />)
  const button = await screen.findByRole<HTMLButtonElement>('button', { name: 'Hablar con shop' })
  expect(button.nextElementSibling!.getAttribute('aria-label')).toBe('Nueva tarea en shop')
  expect(screen.queryByRole('button', { name: 'Hablar con gone' })).toBeNull()
  expect([button.title, button.getAttribute('aria-label')]).toEqual(['Hablar con shop', 'Hablar con shop'])
  const box = (): HTMLElement => document.querySelector<HTMLElement>('[data-project="shop"]')!

  // Not yet: Claude has to be told once that the folder is trusted.
  let answer: (r: WorkspaceResult) => void = () => undefined
  vi.mocked(window.atril.open.talk).mockImplementation(() => new Promise((ok) => (answer = ok)))
  await user.click(button)
  // Not `disabled`: the focus would be lost, and the refusal is read from here.
  expect([button.ariaDisabled, document.activeElement]).toEqual(['true', button])
  await user.click(button)
  expect(window.atril.open.talk).toHaveBeenCalledTimes(1)
  answer({ error: 'Claude no conoce la carpeta', fix: 'trust' })
  const alert = await within(box()).findByRole('alert')
  expect([alert.querySelector('b')!.textContent, button.ariaDisabled]).toEqual(['Claude no conoce la carpeta', 'false'])
  expect(alert.querySelector('details')).toBeNull()
  await user.click(within(alert).getByRole('button', { name: 'Abrir Claude en Terminal' }))
  expect(window.atril.open.claude).toHaveBeenCalledWith('shop')
  await waitFor(() => expect(within(box()).queryByRole('alert')).toBeNull())

  // A call that is rejected says so, and can be closed.
  vi.mocked(window.atril.open.talk).mockRejectedValueOnce(new Error('no answer'))
  await user.click(button)
  const failed = await within(box()).findByRole('alert')
  expect(failed.textContent).toContain('No he podido abrir la conversación de shop.')
  expect(failed.querySelector('code')!.textContent).toBe('no answer')
  await user.click(within(failed).getByRole('button', { name: 'Cerrar aviso' }))
  expect(within(box()).queryByRole('alert')).toBeNull()

  // Open: selected, and ready to write in.
  vi.mocked(window.atril.open.talk).mockResolvedValue({ workspace: talk })
  window.atril.workspaces.list = vi.fn(async () => [review, talk])
  await user.click(button)
  expect(window.atril.open.talk).toHaveBeenLastCalledWith('shop')
  await waitFor(() => expect(document.activeElement!.id).toBe('composer-aaaaaaa2'))
  const head = (): string => document.querySelector('.whead .m')!.textContent!
  expect([document.querySelector('.whead h1')!.textContent, head()]).toEqual(['Conversación', 'shop'])
  expect(await screen.findByText(/Aquí Claude solo puede leer/)).toBeTruthy()
  expect(document.querySelector('.eff')).toBeNull()

  // What was said goes with the new task, in the same project.
  vi.mocked(window.atril.open.request).mockResolvedValue('Pagar con tarjeta')
  await user.click(screen.getByRole('button', { name: 'Convertir en tarea' }))
  const dialog = await screen.findByRole('dialog')
  expect(window.atril.open.request).toHaveBeenCalledWith('aaaaaaa2')
  expect(within(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /^¿Qué hay que hacer\?/ }).value).toBe('Pagar con tarjeta')
  expect(within(dialog).getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).value).toBe('shop')
  // Nothing was refined yet: its fields stay folded.
  expect(dialog.querySelector<HTMLDetailsElement>('.refine')!.open).toBe(false)
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

  // What cannot be read opens it empty.
  vi.mocked(window.atril.open.request).mockRejectedValueOnce(new Error('gone'))
  await user.click(screen.getByRole('button', { name: 'Convertir en tarea' }))
  const empty = await screen.findByRole('dialog')
  expect(within(empty).getByRole<HTMLTextAreaElement>('textbox', { name: /^¿Qué hay que hacer\?/ }).value).toBe('')
  await user.click(within(empty).getByRole('button', { name: 'Cancelar' }))

  // A review of an MR keeps its own word, and is no place for tasks.
  await user.click(screen.getByText('Their MR', { selector: '.ws-branch' }))
  expect(head()).toBe('shop · Revisión')
  expect(screen.queryByRole('button', { name: 'Convertir en tarea' })).toBeNull()
  expect(await screen.findByText('Aún no se ha dicho nada')).toBeTruthy()
})

it('a talk that was stopped opens ready to write in', async () => {
  const user = userEvent.setup()
  const talk: WorkspaceView = { ...workspace('aaaaaaa2', 'main'), repoId: 'shop', mode: 'review', talk: true, title: 'Conversación', openedAt: 1 }
  const api = mockApi({ chat: {}, workspaces: [{ ...talk, alive: false }], repos: [repo('shop')], states: { aaaaaaa2: 'stopped' } })
  render(<App />)
  const back = { ...talk, alive: true, openedAt: 2 }
  vi.mocked(window.atril.open.talk).mockResolvedValue({ workspace: back })
  const button = await screen.findByRole('button', { name: 'Hablar con shop' })
  window.atril.workspaces.list = vi.fn(async () => [back])
  await user.click(button)
  // The status poll has not seen the new start yet.
  await waitFor(() => expect(document.activeElement!.id).toBe('composer-aaaaaaa2'))
  expect(document.querySelector('.ws-stopped')).toBeNull()
  // Once it has, a new «stopped» is one.
  act(() => api.pushState('aaaaaaa2', 'working'))
  expect(document.querySelector('.ch-doing')).not.toBeNull()
  act(() => api.pushState('aaaaaaa2', 'needs-you'))
  expect(document.querySelector('.ch-doing')).toBeNull()
  act(() => api.pushState('aaaaaaa2', 'stopped'))
  expect(document.querySelector('.ws-stopped')).not.toBeNull()
})

it('a talk that dies as it opens says that it stopped', async () => {
  const user = userEvent.setup()
  const talk: WorkspaceView = { ...workspace('aaaaaaa2', 'main'), repoId: 'shop', mode: 'review', talk: true, title: 'Conversación', openedAt: 1 }
  const api = mockApi({ chat: {}, workspaces: [talk], repos: [repo('shop')] })
  render(<App />)
  vi.mocked(window.atril.open.talk).mockResolvedValue({ workspace: talk })
  await user.click(await screen.findByRole('button', { name: 'Hablar con shop' }))
  await waitFor(() => expect(document.activeElement!.id).toBe('composer-aaaaaaa2'))
  act(() => api.pushState('aaaaaaa2', 'stopped'))
  expect(document.querySelector('.ws-stopped')).not.toBeNull()
})

it('a task that brings its answers opens showing them', async () => {
  mockApi({ repos: [repo('shop')] })
  render(<OwnTaskDialog seed={{ text: 'Pagar', fixed: ['Se paga', '', '', ''] }} onOpenProject={() => undefined} onClose={() => undefined} onStarted={async () => undefined} />)
  const dialog = await screen.findByRole('dialog')
  expect(dialog.querySelector<HTMLDetailsElement>('.refine')!.open).toBe(true)
})
