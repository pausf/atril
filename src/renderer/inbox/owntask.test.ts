// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RepoView } from '../../preload/api'
import { App } from '../App'
import { OwnTaskDialog } from './OwnTaskDialog'
import { mockApi, mockSystemTheme } from '../mockApi'

const repos: RepoView[] = [{ id: 'web', path: '/w', mode: 'worktree', reason: '', health: 'ok' }]
const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })

async function openDialog() {
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(rail(/Tareas/))
  await user.click(await screen.findByRole('button', { name: 'Nueva tarea' }))
  const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' })
  return { user, dialog, text: within(dialog).getByLabelText('¿Qué hay que hacer?'), branch: within(dialog).getByLabelText('Rama') as HTMLInputElement, go: within(dialog).getByRole('button', { name: 'Empezar' }) }
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('own task', () => {
  it('own task opens a workspace with its text', async () => {
    const api = mockApi({ repos })
    const { user, dialog, text, branch, go } = await openDialog()
    await user.type(text, 'Añadir filtro de laboratorios')
    await user.selectOptions(within(dialog).getByLabelText('Repo'), 'web')
    await user.selectOptions(within(dialog).getByLabelText('Modelo'), 'sonnet')
    await user.clear(branch)
    await user.type(branch, ' anadir-filtro-de-laboratorios ')
    await user.click(go)

    await vi.waitFor(() => expect(api.ws.open).toHaveBeenCalledWith('web', 'anadir-filtro-de-laboratorios', 'claude', 'sonnet', 'Añadir filtro de laboratorios', true))
    await vi.waitFor(() => expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('own task needs text', async () => {
    mockApi({ repos })
    const { user, dialog, text, go } = await openDialog()
    await user.selectOptions(within(dialog).getByLabelText('Repo'), 'web')
    expect(go.hasAttribute('disabled')).toBe(true)
    await user.type(text, '   ')
    expect(go.hasAttribute('disabled')).toBe(true)
    expect(text.getAttribute('maxlength')).toBe('2000')
    await user.type(text, 'x')
    expect(go.hasAttribute('disabled')).toBe(false)
  })

  it('own task needs a repo', async () => {
    const o: Parameters<typeof mockApi>[0] = { repos: [] }
    mockApi(o)
    window.atril.repos.add = async () => ((o.repos = [{ ...repos[0]!, id: 'api', path: '/a' }, ...repos]), { repo: repos[0]!, path: '/w' })
    const user = userEvent.setup()
    render(createElement(App))
    const opening = (): Promise<HTMLElement> => screen.findByRole('dialog', { name: 'Abrir proyecto' })
    // From Trabajo, where the text is optional, and from Tareas, where it is not.
    for (const [from, label] of [[/Tareas/, '¿Qué hay que hacer?'], [/Trabajo/, '¿Qué hay que hacer? (opcional)']] as const) {
      o.repos = []
      await user.click(rail(from))
      await user.click(screen.getAllByRole('button', { name: 'Nueva tarea' })[0]!)
      const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' })
      await user.type(within(dialog).getByLabelText(label), 'algo')
      expect((await within(dialog).findByText(/Una tarea necesita un proyecto\./)).textContent).toBe('Una tarea necesita un proyecto. Abrir proyecto')
      expect(within(dialog).getByRole('button', { name: 'Empezar' }).hasAttribute('disabled')).toBe(true)

      // Closed without one, or cloning: the dialog does not come back, and the next has what was written.
      await user.click(within(dialog).getByRole('button', { name: 'Abrir proyecto' }))
      await opening()
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
      if (from.test('Tareas')) await user.keyboard('{Escape}')
      else {
        vi.mocked(window.atril.open.address).mockResolvedValueOnce({ name: 'acme/api' })
        vi.mocked(window.atril.open.clone).mockResolvedValueOnce({ id: 'web' })
        await user.click(screen.getByRole('tab', { name: 'Pegar URL' }))
        await user.type(screen.getByLabelText('URL de un repo de git'), 'https://github.com/acme/api{Enter}')
        await screen.findByText(/está listo/)
      }
      expect(screen.queryByRole('dialog')).toBeNull()

      await user.click(screen.getAllByRole('button', { name: 'Nueva tarea' })[0]!)
      const again = await screen.findByRole('dialog', { name: 'Nueva tarea' })
      expect(within(again).getByLabelText<HTMLTextAreaElement>(label).value).toBe('algo')
      await user.type(within(again).getByLabelText(label), ' mejor')
      // From Tareas with what must stay fixed written too, from Trabajo without.
      const more = from.test('Tareas')
      if (more) {
        await user.click(within(again).getByText(/Afinar la petición/))
        await user.type(within(again).getByLabelText('¿Qué no entra?'), 'la app')
        await user.clear(within(again).getByLabelText('Rama'))
        await user.type(within(again).getByLabelText('Rama'), 'pay')
      }
      await user.click(await within(again).findByRole('button', { name: 'Abrir proyecto' }))
      await user.click(within(await opening()).getByRole('button', { name: 'Elegir una carpeta…' }))
      const back = await screen.findByRole('dialog', { name: 'Nueva tarea' })
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
      await vi.waitFor(() => expect(within(back).getByLabelText<HTMLSelectElement>('Repo').value).toBe('web'))
      expect(within(back).getByLabelText<HTMLTextAreaElement>(label).value).toBe('algo mejor')
      expect([within(back).getByLabelText<HTMLInputElement>('¿Qué no entra?').value, within(back).getByLabelText<HTMLInputElement>('Rama').value, back.querySelector('details')!.open]).toEqual(more ? ['la app', 'pay', true] : ['', 'algo-mejor', false])
      expect(within(back).queryByText(/Una tarea necesita un proyecto/)).toBeNull()
      expect(within(back).getByRole('button', { name: 'Empezar' }).hasAttribute('disabled')).toBe(false)
      // Closed by the person, it is let go.
      await user.keyboard('{Escape}')
      await user.click(screen.getAllByRole('button', { name: 'Nueva tarea' })[0]!)
      expect(within(await screen.findByRole('dialog', { name: 'Nueva tarea' })).getByLabelText<HTMLTextAreaElement>(label).value).toBe('')
      await user.keyboard('{Escape}')
    }
  })

  it('own task works without jira', async () => {
    mockApi({ repos, noJira: true })
    const { dialog } = await openDialog()
    expect(dialog).toBeTruthy()
  })

  it('branch follows the text until edited', async () => {
    mockApi({ repos })
    const { user, text, branch } = await openDialog()
    await user.type(text, 'fix: bug-in api, ya')
    expect(branch.value).toBe('fix-bug-in-api-ya')
    await user.clear(text)
    await user.type(text, 'Una frase bastante larga con muchísimas palabras')
    expect(branch.value).toBe('una-frase-bastante-larga-con-muchisimas')
    // Only a first word longer than 40 characters is cut, at 40.
    await user.clear(text)
    await user.type(text, 'a'.repeat(45) + ' b')
    expect(branch.value).toBe('a'.repeat(40))
    await user.clear(branch)
    await user.type(text, ' más')
    expect(branch.value).toBe('')
    await user.type(branch, 'mi-rama')
    await user.type(text, ' otra')
    expect(branch.value).toBe('mi-rama')
  })

  it('new work without text opens plain claude', async () => {
    const api = mockApi({ repos })
    const user = userEvent.setup()
    render(createElement(App))
    const start = async (text: string) => {
      // The sidebar's; the first steps have theirs.
      await user.click((await screen.findAllByRole('button', { name: 'Nueva tarea' }))[0]!)
      const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' })
      if (text) await user.type(within(dialog).getByLabelText(/¿Qué hay que hacer\?/), text)
      const branch = within(dialog).getByLabelText('Rama')
      await user.clear(branch)
      await user.type(branch, 'mi-rama')
      await vi.waitFor(() => expect((within(dialog).getByLabelText('Repo') as HTMLSelectElement).value).toBe('web'))
      await user.click(within(dialog).getByRole('button', { name: 'Empezar' }))
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }

    await start('')
    expect(vi.mocked(api.ws.open).mock.calls.at(-1)).toEqual(['web', 'mi-rama', 'claude', 'default'])
    await start('Arreglar el aviso')
    expect(vi.mocked(api.ws.open).mock.calls.at(-1)).toEqual(['web', 'mi-rama', 'claude', 'default', 'Arreglar el aviso', true])
  })

  it('a rejected call is a problem with a retry', async () => {
    const remote = (m: string): Error => new Error(`Error invoking remote method 'atril:x': Error: ${m}`)
    const list = vi.fn().mockRejectedValueOnce(remote('EACCES: no')).mockResolvedValue(repos)
    const api = mockApi({ repos }, undefined, { repos: { list } })
    const user = userEvent.setup()
    render(createElement(OwnTaskDialog, { onOpenProject: () => undefined, onClose: () => undefined, onStarted: async () => undefined }))
    const dialog = await screen.findByRole('dialog')
    const listed = await within(dialog).findByRole('alert')
    expect(listed.querySelector('b')!.textContent).toBe('No he podido leer tus repos.')
    expect(listed.textContent).toContain('No he creado el trabajo.')
    expect(listed.querySelector('code')!.textContent).toBe('EACCES: no')
    await user.click(within(listed).getByRole('button', { name: 'Volver a intentar' }))
    await within(dialog).findByRole('option', { name: 'web' })
    expect(within(dialog).queryByRole('alert')).toBeNull()

    vi.mocked(api.ws.open).mockRejectedValueOnce(remote('tmux died'))
    await user.type(within(dialog).getByLabelText('¿Qué hay que hacer?'), 'Arreglar')
    await user.click(within(dialog).getByRole('button', { name: 'Empezar' }))
    const failed = await within(dialog).findByRole('alert')
    expect(failed.querySelector('b')!.textContent).toBe('Atril no ha podido empezar el trabajo.')
    expect(failed.querySelector('code')!.textContent).toBe('tmux died')
    await user.click(within(failed).getByRole('button', { name: 'Volver a intentar' }))
    await vi.waitFor(() => expect(api.ws.open).toHaveBeenCalledTimes(2))
    expect(vi.mocked(api.ws.open).mock.calls[1]).toEqual(vi.mocked(api.ws.open).mock.calls[0])
  })
})
