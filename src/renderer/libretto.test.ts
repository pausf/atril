// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LessonsState, LibrettoState, RepoView, UiState } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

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
const row = (name: string): HTMLElement => screen.getByText(name).closest('li') as HTMLElement
const board = { saved: true, account: 'Pau', site: 'https://x.atlassian.net', board: { id: 7, name: 'TEAM' } }

describe('libretto screen', () => {
  it('the Libretto screen shows the queue and queues an idea', async () => {
    const user = userEvent.setup()
    const api = mockApi({ repos, libretto: { web, api: { none: true } } })
    render(createElement(App))
    await user.click(rail(/Libretto/))
    await screen.findByText('add-discounts')

    // The queue, oldest first, with Empezar only where nothing started.
    expect(within(row('add-discounts')).getByText('01/11 · Descuentos relativos')).toBeTruthy()
    expect(within(row('add-discounts')).getByRole('button', { name: 'Empezar' })).toBeTruthy()
    expect(within(row('add-export')).queryByRole('button', { name: 'Empezar' })).toBeNull()
    expect(within(row('add-export')).getByText('Empezada · feat/add-export')).toBeTruthy()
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
