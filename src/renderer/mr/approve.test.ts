// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrActResult, MrItem, MrListName, MrLists, MrPage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const URL_ = 'https://github.com/acme/web/pull/2'
const MR: MrItem = { forge: 'github', url: URL_, title: 'Nuevo filtro', project: 'acme/web', author: 'ana', updatedAt: new Date().toISOString() }
const PAGE: MrPage = { files: [], head: 'h1', reviewers: [] }

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

async function open(page: MrPage = PAGE, list: MrListName = 'review') {
  const lists: MrLists = { connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], [list]: [MR] }
  const api = mockApi({ mrs: lists, pages: { [URL_]: page } })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Nuevo filtro/ }))
  const view = await screen.findByRole('region', { name: 'Nuevo filtro' })
  await waitFor(() => expect(within(view).queryByText('No te puedo enseñar')).toBeNull())
  await within(view).findByText('Sin comentarios.')
  const button = (name: string) => within(view).queryByRole('button', { name })
  const ask = async () => {
    await user.click(button('Aprobar')!)
    return screen.getByRole('dialog', { name: '¿Aprobar «Nuevo filtro»?', description: 'Lo verá todo el mundo.' })
  }
  return { api: api.mrApi, user, view, button, ask }
}

it('approving asks first', async () => {
  const s = await open()
  await waitFor(() => expect(s.button('Aprobar')).toBeTruthy())
  let dialog = await s.ask()
  expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(dialog.tabIndex).toBe(-1)
  await s.user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await s.user.click(within(await s.ask()).getByRole('button', { name: 'Cancelar' }))
  expect(s.api.approve).not.toHaveBeenCalled()

  // Refused: it is said under the header, with its button, and «Aprobar» stays.
  vi.mocked(s.api.approve).mockResolvedValueOnce({ error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.', detail: 'HTTP 409', fix: 'retry' })
  await s.user.click(within(await s.ask()).getByRole('button', { name: 'Aprobar' }))
  let alert = await within(s.view).findByRole('alert')
  expect(alert.textContent).toContain('La MR ha cambiado desde que la abriste')
  expect(alert.textContent).toContain('La MR sigue sin tu aprobación.')
  expect(alert.textContent).toContain('HTTP 409')
  // «Volver a comprobar» reads the page, its threads and the listing again.
  vi.mocked(s.api.page).mockResolvedValue({ ...PAGE, head: 'h2' } as MrPage)
  const before = [s.api.page, s.api.threads, s.api.list].map((f) => vi.mocked(f as () => unknown).mock.calls.length)
  await s.user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect([s.api.page, s.api.threads, s.api.list].map((f) => vi.mocked(f as () => unknown).mock.calls.length)).toEqual(before.map((n) => n + 1)))

  vi.mocked(s.api.approve).mockResolvedValueOnce({ error: 'GitHub no ha dejado aprobar esta MR.', fix: 'forge' })
  await s.user.click(within(await s.ask()).getByRole('button', { name: 'Aprobar' }))
  await within(s.view).findByText('GitHub no ha dejado aprobar esta MR.')
  alert = within(s.view).getByRole('alert')
  await s.user.click(within(alert).getByRole('button', { name: 'Abrir en GitHub ↗' }))
  expect(s.api.open).toHaveBeenCalledWith(URL_)

  vi.mocked(s.api.approve).mockRejectedValueOnce(new Error('x'))
  await s.user.click(within(await s.ask()).getByRole('button', { name: 'Aprobar' }))
  await within(s.view).findByText('Atril no ha podido hacerlo. Prueba otra vez.')

  // With the yes, once, at the head on screen; the refusal goes and the listing is left alone.
  let answer!: (r: MrActResult) => void
  vi.mocked(s.api.approve).mockReturnValueOnce(new Promise((r) => (answer = r)))
  const [pages, lists, asked] = [vi.mocked(s.api.page).mock.calls.length, vi.mocked(s.api.list).mock.calls.length, vi.mocked(s.api.approve).mock.calls.length]
  dialog = await s.ask()
  const yes = within(dialog).getByRole('button', { name: 'Aprobar' }) as HTMLButtonElement
  await s.user.dblClick(yes)
  expect(yes.disabled).toBe(true)
  expect(vi.mocked(s.api.approve).mock.calls.slice(asked)).toEqual([[URL_, 'h2', true]])
  expect(within(s.view).queryByRole('alert')).toBeNull()
  answer({ done: true })
  expect(await within(s.view).findByText('Aprobada')).toBeTruthy()
  expect([s.button('Aprobar'), screen.queryByRole('dialog')]).toEqual([null, null])
  await waitFor(() => expect(s.api.page).toHaveBeenCalledTimes(pages + 1))
  expect(s.api.list).toHaveBeenCalledTimes(lists)
})

it('approving is offered only where it can be done', async () => {
  let s = await open({ ...PAGE, approved: true } as MrPage)
  expect(await within(s.view).findByText('Aprobada')).toBeTruthy()
  expect(s.button('Aprobar')).toBeNull()
  for (const [page, list] of [[{ files: [], reviewers: [] }, 'review'], [PAGE, 'mine'], [PAGE, 'following'], [{ error: 'x' }, 'review']] as Array<[MrPage, MrListName]>) {
    cleanup()
    s = await open(page, list)
    await waitFor(() => expect(s.api.page).toHaveBeenCalled())
    expect([s.button('Aprobar'), within(s.view).queryByText('Aprobada')], list).toEqual([null, null])
  }
})
