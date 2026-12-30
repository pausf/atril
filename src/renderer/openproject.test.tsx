// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CloneAnswer, ForgeRepos, RepoView } from '../preload/api'
import { App } from './App'
import { headingId } from './components/Projects'
import { issue, mockApi, mockSystemTheme } from './mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  cleanup()
})

const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const dialog = () => screen.findByRole('dialog', { name: 'Abrir proyecto' })
const tab = (name: string): HTMLElement => screen.getByRole('tab', { name })
const panel = (): HTMLElement => document.getElementById('open-panel')!

async function open(options: Parameters<typeof mockApi>[0] = {}) {
  const user = userEvent.setup()
  const api = mockApi({ repos: [repo('shop')], ...options })
  const o = window.atril.open
  vi.mocked(o.places).mockResolvedValue({ near: [{ name: 'api', path: '/r/api' }, { name: 'web', path: '/r/web' }], folder: '/r' })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Abrir proyecto' }))
  await dialog()
  return { user, api, o }
}

it('a project is opened from four places', async () => {
  const list: ForgeRepos = { repos: [{ name: 'acme/api', url: 'https://github.com/acme/api.git', sshUrl: 'git@github.com:acme/api.git', at: new Date(Date.now() - 2 * 86_400_000 - 5000).toISOString() }, { name: 'acme/old', url: 'https://github.com/acme/old.git', sshUrl: '', at: '' }] }
  const { user, api, o } = await open()
  const near = within(await screen.findByRole('list', { name: 'Carpetas junto a tus proyectos' }))
  expect(near.getAllByRole('button').map((b) => b.textContent)).toEqual(['api/r/api', 'web/r/web'])
  expect(screen.queryByText(/Se clona de fondo/)).toBeNull()
  const path = screen.getByLabelText('Ruta de un repo de git')
  await user.type(path, ' WEB')
  expect(near.getAllByRole('button')).toHaveLength(1)
  await user.type(path, 'x')
  expect(screen.queryByRole('list', { name: 'Carpetas junto a tus proyectos' })).toBeNull()

  // The arrows go round the four, one stop for Tab.
  expect(within(await dialog()).getAllByRole('tab').map((x) => [x.textContent, x.tabIndex])).toEqual([['Carpeta', 0], ['GitHub', -1], ['GitLab', -1], ['Pegar URL', -1]])
  tab('Carpeta').focus()
  await user.keyboard('{ArrowLeft}')
  const stops = () => within(screen.getByRole('tablist', { name: 'Dónde está el proyecto' })).getAllByRole('tab').map((x) => [x.getAttribute('aria-selected'), x.tabIndex])
  expect([document.activeElement, stops()]).toEqual([tab('Pegar URL'), [['false', -1], ['false', -1], ['false', -1], ['true', 0]]])
  expect([screen.getByRole('tabpanel', { name: 'Pegar URL' }), screen.queryByLabelText('Ruta de un repo de git')]).toEqual([panel(), null])
  await user.keyboard('{ArrowRight}{ArrowDown}')
  expect([document.activeElement, stops()[0]]).toEqual([tab('Carpeta'), ['true', 0]])
  // The arrows are the tabs', and do not scroll the dialog; the rest of the keys are not theirs.
  expect(fireEvent.keyDown(tab('Carpeta'), { key: 'ArrowDown' })).toBe(true)
  expect(fireEvent.keyDown(tab('Carpeta'), { key: 'ArrowRight' })).toBe(false)

  // Not connected, then failing, then its repos.
  await user.click(tab('GitHub'))
  expect(await screen.findByText('Conecta GitHub en Ajustes para ver aquí tus repos.')).toBeTruthy()
  let answer: (r: ForgeRepos) => void = () => undefined
  vi.mocked(o.repos).mockResolvedValueOnce({ error: 'GitLab está fallando ahora mismo.', detail: 'HTTP 500', fix: 'retry' }).mockRejectedValueOnce(new Error('pum')).mockReturnValueOnce(new Promise((ok) => (answer = ok)))
  await user.click(tab('GitLab'))
  expect(await screen.findByText('GitLab está fallando ahora mismo.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  expect(await screen.findByText('No se ha podido leer la lista de repos.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  expect([panel().querySelector('[role=status]')?.textContent, screen.queryByRole('alert')]).toEqual(['Leyendo tus repos…', null])
  await act(async () => answer(list))
  const search = await screen.findByRole('searchbox', { name: 'Buscar entre tus repositorios' })
  expect(['aria-label', 'placeholder', 'spellcheck'].map((a) => search.getAttribute(a))).toEqual(['Buscar entre tus repositorios', 'Buscar entre tus repositorios', 'false'])
  const rows = () => within(panel()).queryAllByRole('listitem').map((r) => r.textContent)
  expect(rows()).toEqual(['acme/apihace 2 d', 'acme/old'])
  expect(vi.mocked(o.repos).mock.calls.map(([f]) => f)).toEqual(['github', 'gitlab', 'gitlab', 'gitlab'])
  await user.type(search, ' OLD ')
  expect(rows()).toEqual(['acme/old'])

  // Where it goes, and a row with no SSH address.
  expect(screen.getByText('Se clona de fondo en /r')).toBeTruthy()
  vi.mocked(api.forgeApi.pickFolder).mockResolvedValueOnce(null).mockResolvedValueOnce('/else')
  await user.click(screen.getByRole('button', { name: 'Cambiar…' }))
  expect(screen.getByText('Se clona de fondo en /r')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Cambiar…' }))
  expect(await screen.findByText('Se clona de fondo en /else')).toBeTruthy()
  await user.type(search, 'zzz')
  expect(screen.getByText('No está entre tus 2 últimos: pega su URL.')).toBeTruthy()
  await user.click(within(panel()).getByRole('button', { name: 'Pegar URL' }))
  expect(document.activeElement).toBe(tab('Pegar URL'))
  vi.mocked(o.repos).mockResolvedValue(list)
  await user.click(tab('GitHub'))
  await user.click(await screen.findByRole('button', { name: 'acme/old' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(o.clone).toHaveBeenLastCalledWith('https://github.com/acme/old.git', '/else')
  await user.click(screen.getByRole('button', { name: 'Abrir proyecto' }))
  await user.click(tab('GitHub'))
  await user.click(await screen.findByRole('button', { name: /acme\/api/ }))
  expect(o.clone).toHaveBeenLastCalledWith('git@github.com:acme/api.git', '/r')

  // The way out of a forge that is not connected, or whose token is refused.
  vi.mocked(o.repos).mockResolvedValue({ unconnected: true })
  await user.click(screen.getByRole('button', { name: 'Abrir proyecto' }))
  await user.click(tab('GitHub'))
  await user.click(await screen.findByRole('button', { name: 'Abrir Ajustes' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: 'Trabajo' }))
  vi.mocked(o.repos).mockResolvedValue({ error: 'GitHub ha rechazado tu token.', detail: 'HTTP 401', fix: 'settings' })
  await user.click(screen.getByRole('button', { name: 'Abrir proyecto' }))
  await user.click(tab('GitHub'))
  await user.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Abrir Ajustes' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('a folder nearby is added with one press', async () => {
  const repos = [repo('shop')]
  const { user, api } = await open({ repos, addPath: async (path) => (repos.push(repo('web')), { repo: repo('web'), path }) })
  await user.click(await screen.findByRole('button', { name: /^web/ }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(vi.mocked(api.reposApi.addPath).mock.calls).toEqual([['/r/web']])
  expect(document.activeElement).toBe(document.getElementById(headingId('web')))
})

it('a clone goes on in the background', async () => {
  const repos = [repo('shop')]
  const { user, o } = await open({ repos, ui: { folded: { 'project:api': true, 'project:web': true } } })
  const ends: ((r: CloneAnswer) => void)[] = []
  vi.mocked(o.clone).mockImplementation(() => new Promise((r) => ends.push(r)))
  await user.click(tab('Pegar URL'))
  const field = screen.getByLabelText('URL de un repo de git')
  const send = screen.getByRole('button', { name: 'Clonar' }) as HTMLButtonElement
  expect(send.disabled).toBe(true)
  await user.type(field, ' ')
  expect([send.disabled, field.getAttribute('spellcheck')]).toEqual([true, 'false'])
  await user.clear(field)

  // Refused: nothing starts and the dialog stays.
  vi.mocked(o.address).mockResolvedValueOnce({ error: 'Eso no es la dirección de un repo.' })
  await user.type(field, 'shop')
  await user.click(send)
  expect(await screen.findByText('Eso no es la dirección de un repo.')).toBeTruthy()
  expect(screen.getByRole('alert').querySelector('details')).toBeNull()
  expect(o.clone).not.toHaveBeenCalled()
  await user.type(field, 's')
  expect(screen.queryByText('Eso no es la dirección de un repo.')).toBeNull()

  // Main does not answer: said too. And the form never leaves the page.
  vi.mocked(o.address).mockRejectedValueOnce(new Error('pum'))
  expect(fireEvent.submit(field)).toBe(false)
  expect((await screen.findByRole('alert')).textContent).toMatch(/^No se ha podido pedir el clon\..*pum$/)

  vi.mocked(o.address).mockResolvedValueOnce({ name: 'acme/api' })
  await user.clear(field)
  await user.type(field, 'https://github.com/acme/api{Enter}')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const bar = within(document.querySelector<HTMLElement>('header.bar')!)
  expect(bar.getByText('Clonando api…')).toBeTruthy()
  expect(o.clone).toHaveBeenLastCalledWith('https://github.com/acme/api', '/r')

  // The whole name, for two that end the same.
  expect(bar.getByText('Clonando api…').title).toBe('acme/api')

  // Another at once; it fails while the person is on another screen, where the bar still is.
  await user.click(screen.getByRole('button', { name: 'Abrir proyecto' }))
  await user.click(tab('Pegar URL'))
  vi.mocked(o.address).mockResolvedValueOnce({ name: 'acme/team/web' })
  await user.type(screen.getByLabelText('URL de un repo de git'), 'https://x/acme/web{Enter}')
  expect(await bar.findByText('Clonando web…')).toBeTruthy()
  const rail = within(screen.getByRole('navigation', { name: 'Pantallas' }))
  await user.click(rail.getByRole('button', { name: 'MR' }))
  // With the sidebar hidden, one that ends does not bring it back; going to it does.
  await user.click(bar.getByRole('button', { name: 'Barra lateral' }))
  const here = document.activeElement
  await act(async () => ends[1]!({ error: 'git no ha podido.', detail: 'fatal: no', command: 'git clone x' }))
  repos.push(repo('api'))
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await act(async () => ends[0]!({ id: 'api' }))
  expect([document.activeElement, screen.queryByRole('dialog')]).toEqual([here, null])
  expect(document.querySelector('.col.left')).toBeNull()
  expect(bar.getAllByRole('button').slice(1, 3).map((b) => b.textContent)).toEqual(['api está listo', 'No se ha podido clonar web'])

  // It goes to its group; it leaves by itself too.
  const clock = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  expect(rail.getByRole('button', { name: 'MR' }).getAttribute('aria-current')).toBe('page')
  await clock.click(bar.getByRole('button', { name: 'api está listo' }))
  expect(rail.getByRole('button', { name: /^Trabajo/ }).getAttribute('aria-current')).toBe('page')
  const heading = document.getElementById(headingId('api'))!
  expect([document.activeElement, heading.getAttribute('aria-expanded')]).toEqual([heading, 'true'])
  expect(bar.queryByText('api está listo')).toBeNull()

  // The failure stays until it is tried again or closed.
  act(() => void vi.advanceTimersByTime(60_000))
  await clock.click(bar.getByRole('button', { name: 'No se ha podido clonar web' }))
  const box = within(await dialog())
  expect(box.getByRole('alert').textContent).toMatch(/git no ha podido\.[\s\S]*fatal: no\s+git clone x/)
  await clock.click(box.getByRole('button', { name: 'Volver a intentar' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(o.clone).toHaveBeenLastCalledWith('https://x/acme/web', '/r')
  expect(bar.getByText('Clonando web…')).toBeTruthy()
  repos.push(repo('web'))
  await act(async () => ends[2]!({ id: 'web' }))
  expect(document.getElementById(headingId('web'))!.getAttribute('aria-expanded')).toBe('true')
  act(() => void vi.advanceTimersByTime(9_000))
  expect(bar.getByText('web está listo')).toBeTruthy()
  act(() => void vi.advanceTimersByTime(1_100))
  expect(bar.queryByText('web está listo')).toBeNull()

  // No answer at all is a failure too, and it can be closed.
  vi.mocked(o.clone).mockRejectedValueOnce(new Error('pum'))
  await clock.click(screen.getByRole('button', { name: 'Abrir proyecto' }))
  await clock.click(tab('Pegar URL'))
  await clock.type(screen.getByLabelText('URL de un repo de git'), 'https://x/acme/shop{Enter}')
  await clock.click(await bar.findByRole('button', { name: 'No se ha podido clonar shop' }))
  expect(within(await dialog()).getByRole('alert').textContent).toMatch(/^No se ha podido pedir el clon\..*pum$/)
  await clock.click(within(await dialog()).getByRole('button', { name: 'Cerrar aviso' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(bar.queryByText('No se ha podido clonar shop')).toBeNull()
}, 20_000)

it('a task goes to the project that was cloned for it', async () => {
  const repos = [repo('shop')]
  const { user, api, o } = await open({ repos, issues: [{ ...issue('PF-1', 'todo'), repoId: undefined }] })
  await user.keyboard('{Escape}')
  const rail = within(screen.getByRole('navigation', { name: 'Pantallas' }))
  await user.click(rail.getByRole('button', { name: /^Tareas/ }))
  vi.mocked(o.places).mockReturnValue(new Promise(() => undefined))
  await user.selectOptions(await screen.findByRole('combobox', { name: /PF-1/ }), 'Abrir otro proyecto…')
  await dialog()
  await user.click(tab('Pegar URL'))
  // It fails with nothing more to say: the task waits, and goes with the retry.
  vi.mocked(o.clone).mockResolvedValueOnce({ error: 'No.' })
  await user.type(screen.getByLabelText('URL de un repo de git'), 'https://x/acme/shop{Enter}')
  await user.click(await screen.findByRole('button', { name: 'No se ha podido clonar shop' }))
  expect(within(await dialog()).getByRole('alert').querySelector('details')).toBeNull()
  expect(api.jira.place).not.toHaveBeenCalled()
  let end: (r: CloneAnswer) => void = () => undefined
  vi.mocked(o.clone).mockImplementationOnce(() => new Promise((r) => (end = r)))
  await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
  // Sent before main said where it goes: where main says.
  await waitFor(() => expect(o.clone).toHaveBeenCalledWith('https://x/acme/shop', null))
  expect(api.jira.place).not.toHaveBeenCalled()
  await act(async () => end({ id: 'fresh' }))
  expect(vi.mocked(api.jira.place).mock.calls.map(([i, r]) => [i.key, r])).toEqual([['PF-1', 'fresh']])
})

it('the folder picker comes first', async () => {
  const { user } = await open()
  const buttons = within(panel()).getAllByRole('button').map((b) => b.textContent)
  expect(buttons.slice(0, 2)).toEqual(['Elegir una carpeta…', 'Añadir esta ruta'])
  expect(screen.queryByRole('button', { name: /Añadir repo/ })).toBeNull()
  expect([...(await dialog()).querySelectorAll('.btn.p')].map((b) => b.textContent)).toEqual(['Elegir una carpeta…'])
  const add = vi.spyOn(window.atril.repos, 'add')
  await user.click(screen.getByRole('button', { name: 'Elegir una carpeta…' }))
  expect(add).toHaveBeenCalledTimes(1)
  cleanup()

  const again = await open({ addPath: async () => ({ error: 'bad-path', what: 'Esa carpeta no existe.', detail: 'ENOENT', fix: 'pick' }) })
  await again.user.type(screen.getByLabelText('Ruta de un repo de git'), '/nope{Enter}')
  expect(within(await screen.findByRole('alert')).queryByRole('button')).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Elegir una carpeta…' })).toHaveLength(1)
})

it('a project opened from the first steps ticks its step', async () => {
  const o: Parameters<typeof mockApi>[0] = { doctor: [], repos: [] }
  const user = userEvent.setup()
  mockApi(o)
  window.atril.repos.add = async () => ((o.repos = [repo('shop')]), { repo: repo('shop'), path: '/r/shop' })
  render(<App />)
  const step = (): HTMLElement => screen.getByText('Abre un proyecto').closest('li')!
  await user.click(await waitFor(() => within(step()).getByRole('button', { name: 'Abrir proyecto' })))
  await user.click(within(await dialog()).getByRole('button', { name: 'Elegir una carpeta…' }))
  await waitFor(() => expect(within(step()).getByRole('img', { name: 'Hecho' })).toBeTruthy())
  expect(within(step()).queryByRole('button')).toBeNull()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('nothing chosen and nothing begun say what will be there', async () => {
  mockApi({ setupDismissed: true } as never)
  render(<App />)
  const title = await screen.findByRole('heading', { level: 2, name: 'Aquí saldrá la conversación con tu agente' })
  expect(title.parentElement!.textContent).toBe('Aquí saldrá la conversación con tu agenteElige un trabajo de la izquierda, o empieza uno con «Nueva tarea».')
  // On the page, not in the black box of a terminal.
  expect(title.closest('[data-tour="terminal"]')!.className).toBe('pane talk')
  expect(screen.queryByText('terminal')).toBeNull()
})
