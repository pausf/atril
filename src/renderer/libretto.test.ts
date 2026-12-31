// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LessonsState, LibrettoState, RepoView, UiState, SpecCheck } from '../preload/api'
import { turn } from '../../test/wait'
import { App } from './App'
import { blankSays, drawn, mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })
const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const repos = [repo('web'), repo('api')]
const web: LibrettoState = {
  queued: [
    { name: 'add-discounts', date: '2026-11-01', ask: 'Descuentos relativos\nsegunda línea', reading: 'Descuentos relativos', started: false },
    { name: 'add-export', date: '2026-11-02', ask: 'Exportar', started: true }
  ],
  inFlight: [
    { name: 'fix-login', closed: 1, total: 3, firstOpen: 'write the tests' },
    { name: 'tidy-css', closed: 2, total: 2 },
    { name: 'no-list', closed: 0, total: 0 }
  ]
}
const lib = (a: ReturnType<typeof mockApi>) => vi.mocked(a.librettoApi)
const onApi = (): UiState => ({ tutorialSeen: true, theme: 'auto', folded: {}, librettoRepo: 'api' })
const row = (name: string): HTMLElement => screen.getByText(name).closest('li') as HTMLElement
const board = { saved: true, account: 'Pau', site: 'https://x.atlassian.net', board: { id: 7, name: 'TEAM' } }

describe('libretto screen', () => {
  it('with no repo it says what libretto is for', async () => {
    const user = userEvent.setup()
    mockApi({ repos: [] })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    const block = (await screen.findByRole('heading', { level: 2, name: 'Sigue cada idea hasta que aterrice' })).closest('.blank')!
    expect(blankSays(block)).toEqual({
      icon: drawn('libretto'),
      words: ['Sigue cada idea hasta que aterrice', 'Abre un proyecto y verás las ideas en cola, las que están en marcha y lo que enseñó cada una.'],
      buttons: ['Abrir proyecto .btn p'],
      rows: []
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(within(block as HTMLElement).getByRole('button', { name: 'Abrir proyecto' }))
    expect(await screen.findByRole('dialog', { name: 'Abrir proyecto' })).toBeTruthy()
  })

  it('a damaged list of repos is not an empty one', async () => {
    mockApi({ repos: [], reposProblem: { error: 'No puedo leer repos.json: está dañado.', detail: 'x', fix: 'reveal', file: 'repos' } })
    render(createElement(App))
    await userEvent.setup().click(rail(/Libretto/))
    expect(await screen.findByRole('heading', { level: 1, name: 'Libretto' })).toBeTruthy()
    for (let i = 0; i < 3; i++) await act(turn)
    expect(document.querySelector('.blank')).toBeNull()
  })

  it('the Libretto screen shows the queue and queues an idea', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } } })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')
    expect(document.querySelector('.blank')).toBeNull()

    // The queue, oldest first, with Empezar only where nothing started.
    expect(within(row('add-discounts')).getByText('01/11 · Descuentos relativos')).toBeTruthy()
    expect(within(row('add-discounts')).getByRole('button', { name: 'Empezar' })).toBeTruthy()
    expect(within(row('add-export')).queryByRole('button', { name: 'Empezar' })).toBeNull()
    expect(within(row('add-export')).getByText('Empezada · feat/add-export')).toBeTruthy()
    // What «Empezar» does, said once.
    expect(screen.getByText('Lo que empieces sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar').className).toBe('lbhint')
    // In flight: the count and the first open box, or «Lista para aterrizar».
    expect(within(row('fix-login')).getByText('1/3')).toBeTruthy()
    expect(within(row('fix-login')).getByText('Siguiente: write the tests')).toBeTruthy()
    expect(within(row('tidy-css')).getByText('2/2')).toBeTruthy()
    expect(within(row('tidy-css')).getByText('Lista para aterrizar')).toBeTruthy()
    expect(within(row('no-list')).getByText('Sin checklist')).toBeTruthy()

    // Encolar is disabled while the text is blank.
    const queue = screen.getByRole('button', { name: 'Encolar' }) as HTMLButtonElement
    expect(queue.disabled).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Nueva idea' }), '   ')
    expect(queue.disabled).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Nueva idea' }), 'Filtros en Tareas')
    expect(queue.disabled).toBe(false)
    const reads = lib(api).state.mock.calls.length
    await user.click(queue)
    expect(lib(api).queue).toHaveBeenCalledWith('web', '   Filtros en Tareas')
    // Read again afterwards, and the box is emptied.
    await waitFor(() => expect(lib(api).state.mock.calls.length).toBe(reads + 1))
    expect((screen.getByRole('textbox', { name: 'Nueva idea' }) as HTMLTextAreaElement).value).toBe('')

    // A failed queue keeps the text and says what caused it, under the box.
    lib(api).queue.mockResolvedValueOnce({ error: 'git commit failed' })
    await user.type(screen.getByRole('textbox', { name: 'Nueva idea' }), 'Otra')
    await user.click(screen.getByRole('button', { name: 'Encolar' }))
    expect((await screen.findByRole('alert')).querySelector('b')!.textContent).toBe('git commit failed')
    expect((screen.getByRole('textbox', { name: 'Nueva idea' }) as HTMLTextAreaElement).value).toBe('Otra')

    // A failed start says why under its idea.
    lib(api).start.mockResolvedValueOnce({ error: 'La copia principal tiene cambios' })
    await user.click(within(row('add-discounts')).getByRole('button', { name: 'Empezar' }))
    expect(lib(api).start).toHaveBeenCalledWith('web', 'add-discounts')
    expect((await within(row('add-discounts')).findByRole('alert')).querySelector('b')!.textContent).toBe('La copia principal tiene cambios')

    // A start that works goes to the new work.
    await user.click(within(row('add-discounts')).getByRole('button', { name: 'Empezar' }))
    await waitFor(() => expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page'))
  })

  it('a repo without Libretto says so and offers no text box', async () => {
    const user = userEvent.setup()
    mockApi({ repos, libretto: { web: { none: true } } })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    expect(await screen.findByText('Este repo no usa Libretto')).toBeTruthy()
    expect(screen.queryByRole('textbox', { name: 'Nueva idea' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Encolar' })).toBeNull()
  })

  it('a repo without Libretto offers to start it', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } } }, onApi())
    render(createElement(App))
    await user.click(rail(/Libretto/))
    expect(await screen.findByText('Este repo no usa Libretto')).toBeTruthy()
    expect(screen.getByText('Crea .agents/ con specs/, changes/ y lessons.md en la raíz del repo, sin hacer commit.')).toBeTruthy()
    expect(screen.queryByRole('textbox', { name: 'Nueva idea' })).toBeNull()
    expect(screen.getByRole('button', { name: /^api/ }).textContent).toBe('apisin Libretto')

    // While main runs it: «Iniciando…», disabled; one call with the picked repo.
    let answer: () => void = () => undefined
    const real = lib(api).init.getMockImplementation()!
    lib(api).init.mockImplementationOnce((id: string) => new Promise((r) => (answer = () => r(real(id)))))
    await user.click(screen.getByRole('button', { name: 'Iniciar Libretto' }))
    const busy = screen.getByRole('button', { name: 'Iniciando…' }) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    expect(lib(api).init).toHaveBeenCalledTimes(1)
    expect(lib(api).init).toHaveBeenLastCalledWith('api')
    const reads = lib(api).state.mock.calls.length
    const counts = lib(api).repos.mock.calls.length
    await act(async () => answer())

    // Read again: the box and «En cola» show, the button is gone, the chip has Libretto.
    expect(await screen.findByRole('textbox', { name: 'Nueva idea' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /En cola/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Iniciar Libretto' })).toBeNull()
    expect(lib(api).state.mock.calls.length).toBeGreaterThan(reads)
    expect(lib(api).repos.mock.calls.length).toBeGreaterThan(counts)
    await waitFor(() => expect(screen.getByRole('button', { name: /^api/ }).textContent).toBe('apinada en marcha'))
  })

  it('an Iniciar Libretto answer after a repo change is dropped', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos: [repo('web'), repo('api'), repo('ops')], libretto: { web, api: { none: true }, ops: { none: true } } }, onApi())
    render(createElement(App))
    await user.click(rail(/Libretto/))
    let answer: (v: { error: string; detail: string; fix: 'terminal' }) => void = () => undefined
    lib(api).init.mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await user.click(await screen.findByRole('button', { name: 'Iniciar Libretto' }))
    expect(screen.getByRole('button', { name: 'Iniciando…' })).toBeTruthy()
    // Another repo before the answer: not busy there, and the late refusal shows nowhere.
    await user.click(screen.getByRole('button', { name: /^ops/ }))
    const fresh = (await screen.findByRole('button', { name: 'Iniciar Libretto' })) as HTMLButtonElement
    expect(fresh.disabled).toBe(false)
    const reads = lib(api).state.mock.calls.length
    await act(async () => answer({ error: 'Libretto no ha podido empezar en este repo.', detail: 'x', fix: 'terminal' }))
    expect(lib(api).init.mock.calls).toEqual([['api']])
    expect(screen.queryByRole('alert')).toBeNull()
    expect(lib(api).state.mock.calls.length).toBe(reads)

    // Back to the first repo before its answer: still a stale answer, dropped.
    let again: (v: { error: string; detail: string; fix: 'terminal' }) => void = () => undefined
    lib(api).init.mockImplementationOnce(() => new Promise((r) => (again = r)))
    await user.click(screen.getByRole('button', { name: /^api/ }))
    await user.click(await screen.findByRole('button', { name: 'Iniciar Libretto' }))
    await user.click(screen.getByRole('button', { name: /^ops/ }))
    await user.click(screen.getByRole('button', { name: /^api/ }))
    expect(((await screen.findByRole('button', { name: 'Iniciar Libretto' })) as HTMLButtonElement).disabled).toBe(false)
    await act(async () => again({ error: 'Libretto no ha podido empezar en este repo.', detail: 'x', fix: 'terminal' }))
    expect(screen.queryByRole('alert')).toBeNull()

    // A Problem already on screen goes when another repo is picked.
    lib(api).init.mockResolvedValueOnce({ error: 'Libretto no ha podido empezar en este repo.', detail: 'x', fix: 'terminal' })
    await user.click(screen.getByRole('button', { name: 'Iniciar Libretto' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /^ops/ }))
    await screen.findByRole('button', { name: 'Iniciar Libretto' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a failed Iniciar Libretto is a problem with its fix', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } } }, onApi())
    const terminal = vi.mocked(api.ws.terminal)
    render(createElement(App))
    await user.click(rail(/Libretto/))
    lib(api).init.mockResolvedValueOnce({ error: 'Libretto no ha podido empezar en este repo.', detail: 'libretto: this project already consolidates elsewhere: specs/', fix: 'terminal' })
    await user.click(await screen.findByRole('button', { name: 'Iniciar Libretto' }))
    const p = await screen.findByRole('alert')
    expect(p.querySelector('b')!.textContent).toBe('Libretto no ha podido empezar en este repo.')
    expect(p.textContent).toContain('El repo sigue sin Libretto.')
    expect(within(p).getByText('Ver detalle')).toBeTruthy()
    expect(p.querySelector('code')!.textContent).toBe('libretto: this project already consolidates elsewhere: specs/')
    // Under the button, which stays.
    const button = screen.getByRole('button', { name: 'Iniciar Libretto' })
    expect(button.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(within(p).getByRole('button', { name: 'Abrir en Terminal' }))
    expect(terminal).toHaveBeenLastCalledWith({ repoId: 'api' })

    // A rejected call: its own sentence, «Volver a intentar» calls init again, the rejection folded.
    lib(api).init.mockRejectedValueOnce(new Error("Error invoking remote method 'atril:libretto:init': Error: gone"))
    await user.click(screen.getByRole('button', { name: 'Iniciar Libretto' }))
    await waitFor(() => expect(screen.getByRole('alert').querySelector('b')!.textContent).toBe('No he podido iniciar Libretto.'))
    const r = screen.getByRole('alert')
    expect(r.textContent).toContain('El repo sigue sin Libretto.')
    expect(r.querySelector('code')!.textContent).toBe('gone')
    lib(api).init.mockResolvedValueOnce({ error: 'No encuentro el comando libretto en este Mac.', detail: 'spawn libretto ENOENT', fix: 'terminal' })
    const calls = lib(api).init.mock.calls.length
    await user.click(within(r).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(lib(api).init.mock.calls.length).toBe(calls + 1))
    expect(lib(api).init).toHaveBeenLastCalledWith('api')
    await waitFor(() => expect(screen.getByRole('alert').querySelector('b')!.textContent).toBe('No encuentro el comando libretto en este Mac.'))
    expect(screen.getByRole('button', { name: 'Iniciar Libretto' })).toBeTruthy()
  })

  it('with every idea started nothing says what a start does', async () => {
    mockApi({ repos, libretto: { web: { ...web, queued: web.queued.filter((q) => q.started) }, api: { none: true } } })
    render(createElement(App))
    await userEvent.click(rail(/Libretto/))
    await waitFor(() => expect(screen.getByRole('heading', { name: /^En cola/ }).textContent).toBe('En cola1'))
    expect(screen.queryByText(/^Sigue solo con las respuestas/)).toBeNull()
  })

  it('the Libretto screen is reachable and keeps its repo', async () => {
    const user = userEvent.setup()
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const first = mockApi({ repos, libretto: { web, api: { queued: [], inFlight: [{ name: 'only-api', closed: 0, total: 0 }] } } }, stored)
    const { unmount } = render(createElement(App))

    // From the palette.
    act(() => first.menu({ kind: 'palette' }))
    await user.type(await screen.findByRole('combobox', { name: 'Buscar en Atril' }), 'libretto{Enter}')
    expect(rail(/Libretto/).getAttribute('aria-current')).toBe('page')
    await screen.findByText('add-discounts')
    expect(lib(first).state).toHaveBeenLastCalledWith('web')

    // Changing the repo reads its state and stores the choice.
    await user.click(screen.getByRole('button', { name: /^api/ }))
    await screen.findByText('only-api')
    expect(lib(first).state).toHaveBeenLastCalledWith('api')
    expect(stored.librettoRepo).toBe('api')

    // «Actualizar» reads again; leaving and coming back reads again.
    const before = lib(first).state.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(lib(first).state.mock.calls.length).toBe(before + 1))
    await user.click(rail(/Trabajo/))
    await user.click(rail(/Libretto/))
    await waitFor(() => expect(lib(first).state.mock.calls.length).toBe(before + 2))

    // A restart: the same ui.json, the repo is still api.
    unmount()
    cleanup()
    const second = mockApi({ repos, libretto: { web, api: { queued: [], inFlight: [] } } }, stored)
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await waitFor(() => expect(lib(second).state).toHaveBeenCalledWith('api'))
    expect(screen.getByRole('button', { name: /^api/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('the Libretto screen shows each repo with its counts', async () => {
    const user = userEvent.setup()
    mockApi({ repos: [...repos, repo('ops')], libretto: { web, api: { queued: [], inFlight: [{ name: 'only-api', closed: 0, total: 0 }] }, ops: { none: true } } })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')

    // A button per repo with its counts, the picked one pressed; no select.
    const web$ = screen.getByRole('button', { name: /^web/ })
    expect(web$.textContent).toBe('web2 en cola · 3 en curso')
    expect(web$.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /^api/ }).textContent).toBe('api1 en curso')
    expect(screen.getByRole('button', { name: /^api/ }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: /^ops/ }).textContent).toBe('opssin Libretto')
    expect(screen.queryByRole('combobox')).toBeNull()

    // The one-line box with Encolar above the queue, then both lists with their counts.
    const box = screen.getByRole('textbox', { name: 'Nueva idea' })
    expect(box.getAttribute('placeholder')).toMatch(/^Apunta una idea…/)
    const queueButton = screen.getByRole('button', { name: 'Encolar' })
    const queued = screen.getByRole('heading', { name: /^En cola/ })
    expect(box.compareDocumentPosition(queued) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(queueButton.compareDocumentPosition(queued) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(queued.textContent).toBe('En cola2')
    // W730: what ⌘↩ does and what queuing commits, under the box.
    expect(screen.getByText('⌘↩ encola la idea. Hace un commit solo de su archivo, en la rama actual del repo.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: /^En curso/ }).textContent).toBe('En curso3')
  })

  it('a missing repo folder points to Settings, not to Iniciar Libretto', async () => {
    const user = userEvent.setup()
    const gone: LibrettoState = { error: 'La carpeta de docs ya no existe (/r/docs).', fix: 'settings' }
    mockApi({
      repos: [repo('web'), { ...repo('docs'), health: 'missing' }, { ...repo('notes'), health: 'not-git' }],
      libretto: { web, docs: gone, notes: { none: true } },
      lessons: { docs: { groups: [] } }
    })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')
    expect(screen.getByRole('button', { name: /^docs/ }).textContent).toBe('docscarpeta no encontrada')
    expect(screen.getByRole('button', { name: /^notes/ }).textContent).toBe('notesno es un repo git')

    await user.click(screen.getByRole('button', { name: /^docs/ }))
    const p = await screen.findByRole('alert')
    expect(p.querySelector('b')!.textContent).toBe('La carpeta de docs ya no existe (/r/docs).')
    expect(p.textContent).toContain('No puedo enseñarte su cola.')
    expect(screen.queryByRole('button', { name: 'Iniciar Libretto' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Comprobar specs' })).toBeNull()
    expect(screen.queryByRole('heading', { name: /^Lecciones/ })).toBeNull()
    await user.click(within(p).getByRole('button', { name: 'Abrir Ajustes' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ajustes' })).toBeTruthy()
  })

  it('an uncommitted .agents folder is said with a Terminal button', async () => {
    const user = userEvent.setup()
    mockApi({ repos, libretto: { web: { ...web, untracked: true }, api: { queued: [], inFlight: [] } } })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')
    const line = screen.getByText('.agents/ aún no está en git: los trabajos nuevos salen de la rama por defecto y no lo verán hasta que hagas commit.')
    expect(line.compareDocumentPosition(screen.getByRole('button', { name: 'Comprobar specs' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Abrir en Terminal' }))
    expect(vi.mocked(window.atril.workspaces.terminal)).toHaveBeenCalledWith({ repoId: 'web' })
    // Without the flag, neither shows.
    await user.click(screen.getByRole('button', { name: /^api/ }))
    await screen.findByText('Nada en cola.')
    expect(screen.queryByText(/^\.agents\/ aún no está en git/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abrir en Terminal' })).toBeNull()
  })

  describe('queued ideas', () => {
    const open = async (jira: typeof board | undefined = board) => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, ...(jira && { jira }) })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      await screen.findByText('add-discounts')
      return { user, api }
    }
    const btn = (name: string, label: string): HTMLButtonElement => within(row(name)).getByRole('button', { name: label }) as HTMLButtonElement

    it('a queued idea can be edited, deleted or sent to Jira', async () => {
      const { user, api } = await open()
      // Only a queued, not started idea offers them.
      await waitFor(() => expect(within(row('add-discounts')).getByRole('button', { name: 'Pasar a Jira' })).toBeTruthy())
      for (const label of ['Editar', 'Borrar', 'Pasar a Jira']) expect(within(row('add-export')).queryByRole('button', { name: label })).toBeNull()

      // Editar: a box with the request, Cancelar leaves it alone, Guardar sends the new text.
      await user.click(btn('add-discounts', 'Editar'))
      const box = within(row('add-discounts')).getByRole('textbox', { name: 'Editar petición' }) as HTMLTextAreaElement
      expect(box.value).toBe('Descuentos relativos\nsegunda línea')
      await user.click(btn('add-discounts', 'Cancelar'))
      expect(lib(api).edit).not.toHaveBeenCalled()
      await user.click(btn('add-discounts', 'Editar'))
      const again = within(row('add-discounts')).getByRole('textbox', { name: 'Editar petición' })
      await user.clear(again)
      await user.type(again, 'Nuevo texto')
      const reads = lib(api).state.mock.calls.length
      await user.click(btn('add-discounts', 'Guardar'))
      expect(lib(api).edit).toHaveBeenCalledWith('web', 'add-discounts', 'Nuevo texto')
      await waitFor(() => expect(lib(api).state.mock.calls.length).toBe(reads + 1))
      expect(within(row('add-discounts')).queryByRole('textbox')).toBeNull()

      // A failed edit stays open, shows the error in the row and keeps the text.
      lib(api).edit.mockResolvedValueOnce({ error: 'git commit failed' })
      await user.click(btn('add-discounts', 'Editar'))
      await user.click(btn('add-discounts', 'Guardar'))
      expect((await within(row('add-discounts')).findByRole('alert')).querySelector('b')!.textContent).toBe('git commit failed')
      expect(within(row('add-discounts')).getByRole('textbox', { name: 'Editar petición' })).toBeTruthy()
      await user.click(btn('add-discounts', 'Cancelar'))

      // Borrar asks in the row, focus on «No»; No does nothing, Sí drops it.
      await user.click(btn('add-discounts', 'Borrar'))
      expect(within(row('add-discounts')).getByText('¿Borrar add-discounts?')).toBeTruthy()
      expect(document.activeElement).toBe(btn('add-discounts', 'No'))
      await user.click(btn('add-discounts', 'No'))
      expect(lib(api).drop).not.toHaveBeenCalled()
      await user.click(btn('add-discounts', 'Borrar'))
      lib(api).drop.mockResolvedValueOnce({ error: 'git rm failed' })
      await user.click(btn('add-discounts', 'Sí'))
      expect(lib(api).drop).toHaveBeenCalledWith('web', 'add-discounts')
      expect((await within(row('add-discounts')).findByRole('alert')).querySelector('b')!.textContent).toBe('git rm failed')
      // The row keeps asking; confirming again goes through.
      const before = lib(api).state.mock.calls.length
      await user.click(btn('add-discounts', 'Sí'))
      await waitFor(() => expect(lib(api).state.mock.calls.length).toBeGreaterThan(before))

      // Pasar a Jira: a pending row has its buttons disabled; then «Creada KEY» and no second Pasar a Jira.
      let finish: (r: { key: string }) => void = () => undefined
      lib(api).jira.mockReturnValueOnce(new Promise((res) => (finish = res)))
      await user.click(btn('add-discounts', 'Pasar a Jira'))
      expect(lib(api).jira).toHaveBeenCalledWith('web', 'add-discounts')
      for (const label of ['Editar', 'Borrar', 'Pasar a Jira', 'Empezar']) expect(btn('add-discounts', label).disabled).toBe(true)
      await act(async () => finish({ key: 'WEB-9' }))
      expect(await within(row('add-discounts')).findByText('Creada WEB-9')).toBeTruthy()
      expect(within(row('add-discounts')).queryByRole('button', { name: 'Pasar a Jira' })).toBeNull()

    })

    it('a failed Jira call keeps the idea and says why', async () => {
      const { user, api } = await open()
      lib(api).jira.mockResolvedValueOnce({ error: 'Jira respondió 400.' })
      await user.click(await within(row('add-discounts')).findByRole('button', { name: 'Pasar a Jira' }))
      expect((await within(row('add-discounts')).findByRole('alert')).querySelector('b')!.textContent).toBe('Jira respondió 400.')
      expect(within(row('add-discounts')).getByRole('button', { name: 'Pasar a Jira' })).toBeTruthy()

      // Created but not removed: «Creada KEY» plus the error, and no second offer.
      lib(api).jira.mockResolvedValueOnce({ key: 'WEB-10', error: 'git commit failed' })
      await user.click(within(row('add-discounts')).getByRole('button', { name: 'Pasar a Jira' }))
      expect(await within(row('add-discounts')).findByText('Creada WEB-10')).toBeTruthy()
      expect(within(row('add-discounts')).getByRole('alert').querySelector('b')!.textContent).toBe('git commit failed')
      expect(within(row('add-discounts')).queryByRole('button', { name: 'Pasar a Jira' })).toBeNull()
    })

    it('Pasar a Jira only shows with Jira saved and a board', async () => {
      await open({ saved: true, account: 'Pau', site: 'https://x.atlassian.net' } as typeof board)
      expect(within(row('add-discounts')).getByRole('button', { name: 'Editar' })).toBeTruthy()
      expect(within(row('add-discounts')).queryByRole('button', { name: 'Pasar a Jira' })).toBeNull()
    })
  })

  it('libretto errors are problems with their fix', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } } })
    const remote = (m: string): Error => new Error(`Error invoking remote method 'atril:x': Error: ${m}`)
    const terminal = vi.mocked(api.ws.terminal)
    // A state read that rejects: its own sentence and a retry that reads again.
    lib(api).state.mockRejectedValueOnce(remote('EACCES'))
    render(createElement(App))
    await user.click(rail(/Libretto/))
    const load = await screen.findByRole('alert')
    expect(load.querySelector('b')!.textContent).toBe('No he podido leer el Libretto de este repo.')
    expect(load.textContent).toContain('No puedo enseñarte su cola.')
    expect(load.querySelector('code')!.textContent).toBe('EACCES')
    await user.click(within(load).getByRole('button', { name: 'Volver a intentar' }))
    await screen.findByText('add-discounts')
    expect(screen.queryByRole('alert')).toBeNull()

    // A git refusal from main: its sentence, «La idea no está en la cola.», Terminal at the repo, git's words folded.
    lib(api).queue.mockResolvedValueOnce({ error: 'git no ha podido poner la idea en la cola.', detail: 'fatal: boom', fix: 'terminal' })
    await user.type(screen.getByRole('textbox', { name: 'Nueva idea' }), 'Otra')
    await user.click(screen.getByRole('button', { name: 'Encolar' }))
    const q = await screen.findByRole('alert')
    expect(q.querySelector('b')!.textContent).toBe('git no ha podido poner la idea en la cola.')
    expect(q.textContent).toContain('La idea no está en la cola.')
    expect(q.querySelector('code')!.textContent).toBe('fatal: boom')
    await user.click(within(q).getByRole('button', { name: 'Abrir en Terminal' }))
    expect(terminal).toHaveBeenLastCalledWith({ repoId: 'web' })
    // The queue call rejects: a retry queues the same text again.
    lib(api).queue.mockRejectedValueOnce(remote('gone'))
    await user.click(screen.getByRole('button', { name: 'Encolar' }))
    await waitFor(() => expect(screen.getByRole('alert').querySelector('b')!.textContent).toBe('No he podido poner la idea en la cola.'))
    expect(screen.getByRole('alert').textContent).toContain('Tu texto sigue en el cuadro.')
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(lib(api).queue).toHaveBeenLastCalledWith('web', 'Otra'))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())

    // A row action: main's git refusal keeps the idea as it was; a rejection retries the same call.
    lib(api).start.mockResolvedValueOnce({ error: 'git no ha podido marcar la idea como empezada.', detail: 'fatal: x', fix: 'terminal' })
    await user.click(within(row('add-discounts')).getByRole('button', { name: 'Empezar' }))
    const s = await within(row('add-discounts')).findByRole('alert')
    expect(s.textContent).toContain('No he creado el trabajo.')
    expect(within(s).getByRole('button', { name: 'Abrir en Terminal' })).toBeTruthy()
    lib(api).start.mockRejectedValueOnce(remote('x'))
    await user.click(within(row('add-discounts')).getByRole('button', { name: 'Empezar' }))
    await waitFor(() => expect(within(row('add-discounts')).getByRole('alert').querySelector('b')!.textContent).toBe('No he podido hacer eso con la idea.'))
    expect(within(row('add-discounts')).getByRole('alert').textContent).toContain('La idea sigue como estaba.')
    const starts = lib(api).start.mock.calls.length
    await user.click(within(within(row('add-discounts')).getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(lib(api).start.mock.calls.length).toBe(starts + 1))
  })
  describe('lessons', () => {
    const ledger: LessonsState = {
      groups: [
        {
          seam: '6→7',
          lessons: [
            { date: '2026-11-04', change: 'add-d', seam: '6→7', text: 'Second.\nWith a break.', resolved: false },
            { date: '2026-11-01', change: 'add-a', seam: '6→7', text: 'First.', resolved: true }
          ]
        },
        { seam: 'real app', lessons: [{ date: '2026-11-02', change: 'add-b', seam: 'real app', text: 'Seen live.', resolved: false }] },
        { seam: '', lessons: [{ date: 'someday', change: 'odd', seam: '', text: 'No seam.', resolved: false }] }
      ]
    }
    const section = (): HTMLElement => screen.getByRole('region', { name: /^Lecciones/ })

    it("the Libretto screen shows the repo's lessons grouped by seam", async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: ledger, api: ledger } })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      await screen.findByText('add-discounts')
      await waitFor(() => expect(lib(api).lessons).toHaveBeenLastCalledWith('web'))

      // After «En curso», a heading with the count.
      const heading = await screen.findByRole('heading', { name: /^Lecciones/ })
      expect(heading.textContent).toBe('Lecciones4')
      expect(screen.getByRole('heading', { name: /^En curso/ }).compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      // One folded group per seam, «Sin fase» for the empty one.
      const groups = [...section().querySelectorAll('details')]
      expect(groups.map((d) => d.querySelector('summary')!.textContent)).toEqual(['6→72', 'real app1', 'Sin fase1'])
      expect(groups.every((d) => !d.open)).toBe(true)
      // Opened: date and change, the text with its breaks, «resuelta» only where resolved.
      await user.click(groups[0]!.querySelector('summary')!)
      expect(groups[0]!.open).toBe(true)
      const items = [...groups[0]!.querySelectorAll('li')]
      expect(items[0]!.textContent).toContain('04/11 · add-d')
      expect(items[0]!.querySelector('p')!.textContent).toBe('Second.\nWith a break.')
      expect(within(items[0]!).queryByText('resuelta')).toBeNull()
      expect(within(items[1]!).getByText('resuelta')).toBeTruthy()
      // A date that is not YYYY-MM-DD shows as written.
      await user.click(groups[2]!.querySelector('summary')!)
      expect(groups[2]!.querySelector('li')!.textContent).toContain('someday · odd')

      // Read again on «Actualizar», on changing repo and on coming back: the repo without Libretto shows them too.
      const before = lib(api).lessons.mock.calls.length
      await user.click(screen.getByRole('button', { name: 'Actualizar' }))
      await waitFor(() => expect(lib(api).lessons.mock.calls.length).toBe(before + 1))
      await user.click(screen.getByRole('button', { name: /^api/ }))
      const none = await screen.findByText('Este repo no usa Libretto')
      await waitFor(() => expect(lib(api).lessons).toHaveBeenLastCalledWith('api'))
      const again = await screen.findByRole('heading', { name: /^Lecciones/ })
      expect(again.textContent).toBe('Lecciones4')
      expect(none.compareDocumentPosition(again) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      await user.click(rail(/Trabajo/))
      await user.click(rail(/Libretto/))
      await waitFor(() => expect(lib(api).lessons.mock.calls.length).toBe(before + 3))
    })

    it('a repo without lessons says so and offers no retro', async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } } })
      // The section does not wait on the queue: it shows under a queue that failed to load.
      lib(api).state.mockRejectedValueOnce(new Error("Error invoking remote method 'atril:x': Error: EACCES"))
      render(createElement(App))
      await user.click(rail(/Libretto/))
      expect(await within(await screen.findByRole('region', { name: /^Lecciones/ })).findByText('Este repo aún no tiene lecciones.')).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Retro' })).toBeNull()
      const failed = screen.getAllByRole('alert')[0]!
      expect(failed.querySelector('b')!.textContent).toBe('No he podido leer el Libretto de este repo.')
      expect(failed.compareDocumentPosition(screen.getByRole('region', { name: /^Lecciones/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('no lessons section while the ledger is still being read', async () => {
      const api = mockApi({ repos, libretto: { web, api: { none: true } } })
      lib(api).lessons.mockReturnValue(new Promise(() => undefined))
      render(createElement(App))
      await userEvent.setup().click(rail(/Libretto/))
      await screen.findByText('add-discounts')
      expect(screen.queryByRole('heading', { name: /^Lecciones/ })).toBeNull()
    })

    it('a repo without Libretto shows no lessons section', async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web: { queued: [], inFlight: [] }, api: { none: true } } })
      // While the state has not answered, an empty ledger shows nothing yet.
      let answer: () => void = () => undefined
      const real = lib(api).state.getMockImplementation()!
      lib(api).state.mockImplementationOnce((id: string) => new Promise((r) => (answer = () => r(real(id)))))
      render(createElement(App))
      await user.click(rail(/Libretto/))
      await waitFor(() => expect(lib(api).lessons).toHaveBeenCalledWith('web'))
      await act(async () => undefined)
      expect(screen.queryByRole('heading', { name: /^Lecciones/ })).toBeNull()
      await act(async () => answer())
      // A Libretto repo with no ledger keeps its empty section: the control.
      expect(await within(await screen.findByRole('region', { name: /^Lecciones/ })).findByText('Este repo aún no tiene lecciones.')).toBeTruthy()
      await user.click(screen.getByRole('button', { name: /^api/ }))
      await screen.findByText('Este repo no usa Libretto')
      await waitFor(() => expect(lib(api).lessons).toHaveBeenLastCalledWith('api'))
      expect(screen.queryByRole('heading', { name: /^Lecciones/ })).toBeNull()
      expect(screen.queryByText('Este repo aún no tiene lecciones.')).toBeNull()
    })

    it('Retro opens a retro work only when pressed', async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: ledger }, workspaces: [workspace('other01', 'feat/other', false), workspace('retro001', 'retro/2026-12-14', false)] })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      const retro = (await screen.findByRole('button', { name: 'Retro' })) as HTMLButtonElement
      expect(within(section()).getByText('Retro abre un trabajo nuevo que lanza /libretto:libretto-retro sobre estas lecciones.')).toBeTruthy()
      // Nothing starts it but the press.
      await user.click(screen.getByRole('button', { name: 'Actualizar' }))
      expect(lib(api).retro).not.toHaveBeenCalled()

      // A refusal: W653's problem under the heading, with its fix.
      lib(api).retro.mockResolvedValueOnce({ error: 'git no ha podido crear la carpeta del trabajo.', detail: 'fatal: x', fix: 'terminal' })
      await user.click(retro)
      const p = await within(section()).findByRole('alert')
      expect(p.querySelector('b')!.textContent).toBe('git no ha podido crear la carpeta del trabajo.')
      expect(p.textContent).toContain('No he creado el trabajo.')
      expect(within(p).getByRole('button', { name: 'Abrir en Terminal' })).toBeTruthy()
      // «Actualizar» takes a refusal away.
      await user.click(screen.getByRole('button', { name: 'Actualizar' }))
      await waitFor(() => expect(within(section()).queryByRole('alert')).toBeNull())
      lib(api).retro.mockResolvedValueOnce({ error: 'git no ha podido crear la carpeta del trabajo.', detail: 'fatal: x', fix: 'terminal' })
      await user.click(retro)
      await within(section()).findByRole('alert')

      // A rejected call: its own sentence and a retry that calls again.
      lib(api).retro.mockRejectedValueOnce(new Error("Error invoking remote method 'atril:x': Error: gone"))
      await user.click(retro)
      await waitFor(() => expect(within(section()).getByRole('alert').querySelector('b')!.textContent).toBe('No he podido empezar la retro.'))
      const rejected = within(section()).getByRole('alert')
      expect(rejected.textContent).toContain('No he creado el trabajo.')
      lib(api).retro.mockResolvedValueOnce({ error: 'otra vez no' })
      await user.click(within(rejected).getByRole('button', { name: 'Volver a intentar' }))
      await waitFor(() => expect(within(section()).getByRole('alert').querySelector('b')!.textContent).toBe('otra vez no'))

      // Disabled until the answer, called once, then to the new work.
      let finish: (r: Awaited<ReturnType<typeof api.librettoApi.retro>>) => void = () => undefined
      lib(api).retro.mockReturnValueOnce(new Promise((res) => (finish = res)))
      await user.click(retro)
      expect(retro.disabled).toBe(true)
      await user.click(retro)
      expect(lib(api).retro).toHaveBeenCalledTimes(5)
      expect(lib(api).retro).toHaveBeenLastCalledWith('web')
      await act(async () => finish({ workspace: workspace('retro001', 'retro/2026-12-14', false) }))
      await waitFor(() => expect(rail(/Trabajo/).getAttribute('aria-current')).toBe('page'))
      // The work selected is the retro's, not the first in the list.
      expect((await screen.findByRole('heading', { level: 1, name: 'retro/2026-12-14' })).textContent).toBe('retro/2026-12-14')
    })

    it("a retro answer for a repo left meanwhile is dropped", async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: ledger, api: ledger } })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      let finish: (r: Awaited<ReturnType<typeof api.librettoApi.retro>>) => void = () => undefined
      lib(api).retro.mockReturnValueOnce(new Promise((res) => (finish = res)))
      await user.click(await screen.findByRole('button', { name: 'Retro' }))
      await user.click(screen.getByRole('button', { name: /^api/ }))
      await waitFor(() => expect(lib(api).lessons).toHaveBeenLastCalledWith('api'))
      // The new repo's Retro is free at once; the old answer neither jumps nor shows.
      await waitFor(() => expect((screen.getByRole('button', { name: 'Retro' }) as HTMLButtonElement).disabled).toBe(false))
      await act(async () => finish({ error: 'tarde' }))
      expect(rail(/Libretto/).getAttribute('aria-current')).toBe('page')
      expect(within(section()).queryByRole('alert')).toBeNull()
    })

    it('unreadable lessons read as a problem with try again', async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: { error: 'No he podido leer las lecciones de este repo.', detail: 'EACCES' } } })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      const p = await within(await screen.findByRole('region', { name: /^Lecciones/ })).findByRole('alert')
      expect(p.querySelector('b')!.textContent).toBe('No he podido leer las lecciones de este repo.')
      expect(p.textContent).toContain('No puedo enseñarte sus lecciones.')
      expect(p.querySelector('code')!.textContent).toBe('EACCES')
      lib(api).lessons.mockResolvedValueOnce(ledger)
      await user.click(within(p).getByRole('button', { name: 'Volver a intentar' }))
      await waitFor(() => expect(within(section()).queryByRole('alert')).toBeNull())
      expect(screen.getByRole('heading', { name: /^Lecciones/ }).textContent).toBe('Lecciones4')

      // A rejected call: the same sentence, the rejection folded, and a retry.
      lib(api).lessons.mockRejectedValueOnce(new Error("Error invoking remote method 'atril:x': Error: gone"))
      await user.click(screen.getByRole('button', { name: 'Actualizar' }))
      const r = await within(section()).findByRole('alert')
      expect(r.querySelector('b')!.textContent).toBe('No he podido leer las lecciones de este repo.')
      expect(r.querySelector('code')!.textContent).toBe('gone')
      lib(api).lessons.mockResolvedValueOnce(ledger)
      await user.click(within(r).getByRole('button', { name: 'Volver a intentar' }))
      await waitFor(() => expect(within(section()).queryByRole('alert')).toBeNull())
    })

    const some = (flags: boolean[]): LessonsState => ({
      groups: [{ seam: '6', lessons: flags.map((noCheck, i) => ({ date: '2026-12-20', change: `c${i}`, seam: '6', text: `t${i}`, resolved: false, ...(noCheck ? { noCheck } : {}) })) }]
    })

    it('how many lessons have no check is said over the list', async () => {
      const user = userEvent.setup()
      const api = mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: some([true, false, true]) } })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      const line = await within(await screen.findByRole('region', { name: /^Lecciones/ })).findByText('2 de 3 lecciones aún no tienen comprobación')
      expect(line.compareDocumentPosition(section().querySelector('details')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      for (const [flags, said] of [
        [[false, true, false], '1 de 3 lecciones aún no tiene comprobación'],
        [[true], 'La única lección aún no tiene comprobación'],
        [[true, true], '2 de 2 lecciones aún no tienen comprobación'],
        [[false, false], null],
        [[false], null]
      ] as const) {
        lib(api).lessons.mockResolvedValueOnce(some([...flags]))
        await user.click(screen.getByRole('button', { name: 'Actualizar' }))
        await waitFor(() => expect(section().querySelector('.lbles-head .n')!.textContent).toBe(String(flags.length)))
        await waitFor(() => expect(within(section()).queryByText(/aún no tiene/)?.textContent ?? null).toBe(said))
      }
    })

    it('a lesson with no check carries a grey mark', async () => {
      const user = userEvent.setup()
      mockApi({ repos, libretto: { web, api: { none: true } }, lessons: { web: some([true, false]) } })
      render(createElement(App))
      await user.click(rail(/Libretto/))
      await screen.findByRole('heading', { name: /^Lecciones/ })
      const [words, held] = [...section().querySelectorAll('li')]
      expect(within(words!).getByText('sin comprobación').className).toBe('k lbles-words')
      expect(within(held!).queryByText('sin comprobación')).toBeNull()
      const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
      expect(css).toMatch(/\.lbles-words \{[^}]*color: var\(--sub\);/)
    })

    it('the lessons styles use only colour tokens', () => {
      const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
      const rules = [...css.matchAll(/\.lbles[\w-]*[^{]*\{([^}]*)\}/g)].map((m) => m[1]!)
      expect(rules.length).toBeGreaterThan(0)
      expect(rules.join('\n')).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
      // Every colour a rule sets is a token.
      const colours = rules.flatMap((r) => [...r.matchAll(/(?:^|;)\s*(?:color|background(?:-color)?|border(?:-[a-z]+)?-color|fill|stroke)\s*:\s*([^;]+)/g)].map((m) => m[1]!.trim()))
      expect(colours.length).toBeGreaterThan(0)
      for (const c of colours) expect(c).toMatch(/^var\(--[\w-]+\)$/)
    })
  })
})

describe('spec check', () => {
  const finds: SpecCheck = {
    orphans: ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts', 'f.ts', 'g.ts', 'h.ts', 'i.ts', 'j.ts'],
    unproven: [{ capability: 'mr', file: '.agents/specs/mr/spec.md', criteria: ['M2 Hace algo.', 'M3 Hace otra cosa.'] }],
    notEars: [{ capability: 'foo', file: '.agents/changes/foo/proposal.md', criteria: ['F1 it opens…'] }]
  }
  const remote = (m: string): Error => new Error(`Error invoking remote method 'atril:x': Error: ${m}`)
  const start = async (o: Parameters<typeof mockApi>[0] = {}) => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } }, ...o })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')
    return { user, api }
  }
  const check = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Comprobar specs' }))

  it('the check specs button is only for a repo that follows Libretto', async () => {
    const { user } = await start({ libretto: { web, api: { none: true }, empty: { queued: [], inFlight: [] } }, repos: [...repos, repo('empty')] })
    expect(screen.getByRole('button', { name: 'Comprobar specs' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /^empty/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Comprobar specs' })).toBeTruthy())
    await user.click(screen.getByRole('button', { name: /^api/ }))
    await screen.findByText('Este repo no usa Libretto')
    expect(screen.queryByRole('button', { name: 'Comprobar specs' })).toBeNull()
  })

  it('the spec check says its findings in words', async () => {
    const { user, api } = await start({ librettoSpecs: finds })
    await check(user)
    await screen.findByText('Archivos que ninguna spec gobierna: 10')
    expect(lib(api).specs).toHaveBeenCalledWith('web')
    expect(screen.getByRole('button', { name: 'Mostrar h.ts en Finder' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Mostrar i.ts en Finder' })).toBeNull()
    expect(screen.getByText('y 2 más')).toBeTruthy()
    expect(screen.getByText('Criterios sin Proof: 2')).toBeTruthy()
    expect(screen.getByText('mr')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mostrar .agents/specs/mr/spec.md en Finder' })).toBeTruthy()
    expect(screen.getByText('M3 Hace otra cosa.')).toBeTruthy()
    expect(screen.getByText('Criterios que no se pueden fallar: 1')).toBeTruthy()
    expect(screen.getByText('F1 it opens…')).toBeTruthy()
    expect(screen.queryByText('Las specs están al día')).toBeNull()
    // Only the kinds that have entries.
    lib(api).specs.mockResolvedValueOnce({ orphans: [], unproven: [], notEars: finds.notEars })
    await check(user)
    await waitFor(() => expect(screen.queryByText(/^Archivos que ninguna/)).toBeNull())
    expect(screen.queryByText(/^Criterios sin Proof/)).toBeNull()
    expect(screen.getByText('Criterios que no se pueden fallar: 1')).toBeTruthy()
    lib(api).specs.mockResolvedValueOnce({ clear: true })
    await check(user)
    await screen.findByText('Las specs están al día')
    lib(api).specs.mockResolvedValueOnce({ none: true })
    await check(user)
    await screen.findByText('Este repo todavía no tiene specs que comprobar.')
    expect(screen.queryByText('Las specs están al día')).toBeNull()
  })

  it('a file in the spec check is revealed from main', async () => {
    const { user, api } = await start({ librettoSpecs: finds })
    await check(user)
    await user.click(await screen.findByRole('button', { name: 'Mostrar .agents/specs/mr/spec.md en Finder' }))
    expect(lib(api).openFile).toHaveBeenCalledWith('web', '.agents/specs/mr/spec.md')
  })

  it('each file in the spec check has a Finder button', async () => {
    const { user, api } = await start({ librettoSpecs: finds })
    await check(user)
    await screen.findByText('Archivos que ninguna spec gobierna: 10')
    for (const f of ['a.ts', '.agents/specs/mr/spec.md', '.agents/changes/foo/proposal.md']) {
      // The path is text, not a button; the visible button beside it says what it does.
      expect(screen.getByText(f).tagName, f).not.toBe('BUTTON')
      expect(screen.queryByRole('button', { name: f })).toBeNull()
      const b = screen.getByRole('button', { name: `Mostrar ${f} en Finder` })
      expect(b.textContent, f).toBe('Mostrar en Finder')
    }
    await user.click(screen.getByRole('button', { name: 'Mostrar .agents/changes/foo/proposal.md en Finder' }))
    expect(lib(api).openFile).toHaveBeenCalledWith('web', '.agents/changes/foo/proposal.md')
  })

  it('a missing ripgrep offers to install it', async () => {
    const { user, api } = await start({ librettoSpecs: { error: 'No puedo comprobar las specs: falta ripgrep.', cant: 'spec-drift lo necesita para leer el repo.', detail: 'rg missing', fix: 'ripgrep' } })
    await check(user)
    const p = await screen.findByRole('alert')
    expect(p.querySelector('b')!.textContent).toBe('No puedo comprobar las specs: falta ripgrep.')
    expect(p.textContent).toContain('spec-drift lo necesita para leer el repo.')
    await user.click(within(p).getByRole('button', { name: 'Instalar ripgrep' }))
    expect(vi.mocked(window.atril.installTool)).toHaveBeenCalledWith('rg')
    // Terminal refusing to open is said, not swallowed.
    vi.mocked(window.atril.installTool).mockResolvedValueOnce({ error: 'osascript failed' })
    await user.click(within(p).getByRole('button', { name: 'Instalar ripgrep' }))
    await waitFor(() => expect(screen.getByRole('alert').querySelector('code')!.textContent).toBe('osascript failed'))
    lib(api).specs.mockResolvedValueOnce({ error: 'No puedo comprobar las specs: falta ripgrep.', cant: 'x', fix: 'ripgrep' })
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Volver a comprobar' })).toBeTruthy())
    lib(api).specs.mockResolvedValueOnce({ clear: true })
    await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
    await screen.findByText('Las specs están al día')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a failed spec check is a problem with a retry', async () => {
    const { user, api } = await start({ librettoSpecs: { error: 'spec-drift ha fallado.', cant: 'Las specs siguen sin comprobar.', detail: 'boom', fix: 'retry' } })
    await check(user)
    const p = await screen.findByRole('alert')
    expect(p.textContent).toContain('Las specs siguen sin comprobar.')
    expect(p.querySelector('code')!.textContent).toBe('boom')
    lib(api).specs.mockResolvedValueOnce({ clear: true })
    await user.click(within(p).getByRole('button', { name: 'Volver a intentar' }))
    await screen.findByText('Las specs están al día')
  })

  it('a rejected spec check retries', async () => {
    const { user, api } = await start()
    lib(api).specs.mockRejectedValueOnce(remote('EPIPE'))
    await check(user)
    const p = await screen.findByRole('alert')
    expect(p.querySelector('b')!.textContent).toBe('No he podido comprobar las specs.')
    expect(p.textContent).toContain('Las specs siguen sin comprobar.')
    expect(p.querySelector('code')!.textContent).toBe('EPIPE')
    await user.click(within(p).getByRole('button', { name: 'Volver a intentar' }))
    await screen.findByText('Las specs están al día')
    expect(lib(api).specs).toHaveBeenCalledTimes(2)
  })

  it('the spec check waits while it runs', async () => {
    let done: (r: SpecCheck) => void = () => undefined
    const { user } = await start({ librettoSpecs: () => new Promise<SpecCheck>((r) => (done = r)) })
    await check(user)
    const busy = await screen.findByRole('button', { name: 'Comprobando specs…' })
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    await act(async () => done({ clear: true }))
    await screen.findByText('Las specs están al día')
    expect((screen.getByRole('button', { name: 'Comprobar specs' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('the spec check forgets on another repo', async () => {
    let done: (r: SpecCheck) => void = () => undefined
    const apiLib: LibrettoState = { queued: [], inFlight: [] }
    const { user } = await start({ libretto: { web, api: apiLib }, librettoSpecs: (id) => (id === 'web' ? Promise.resolve(finds) : new Promise<SpecCheck>((r) => (done = r))) })
    await check(user)
    await screen.findByText('Criterios sin Proof: 2')
    await user.click(screen.getByRole('button', { name: /^api/ }))
    await waitFor(() => expect(screen.queryByText('Criterios sin Proof: 2')).toBeNull())
    // A check still running for api answers after the person went back to web: it never shows.
    await check(user)
    await user.click(screen.getByRole('button', { name: /^web/ }))
    await screen.findByText('add-discounts')
    await act(async () => done({ none: true }))
    expect(screen.queryByText('Este repo todavía no tiene specs que comprobar.')).toBeNull()
    expect(screen.queryByText('Criterios sin Proof: 2')).toBeNull()
  })
})
