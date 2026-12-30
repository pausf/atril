// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inbox, JiraSummary, type InboxState } from './Inbox'
import { NavigationContext } from '../settings/navigation'
import { App } from '../App'
import { blankSays, drawn, issue as mockIssue, mockApi, mockSystemTheme } from '../mockApi'

const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })

const issue = (key: string, group: 'todo' | 'doing' | 'review') => ({
  key, summary: key, type: 'Story', status: '', statusId: '', project: 'PF', components: [], group
})

const ROW = { repos: [], works: [], states: {}, onOpenProject: () => {} }

afterEach(cleanup)

describe('jira summary', () => {
  it('sidebar shows a jira summary that opens tareas', async () => {
    const issues = [issue('PF-1', 'doing'), issue('PF-2', 'todo'), issue('PF-3', 'todo'), issue('PF-4', 'review')]
    const inbox: InboxState = { result: { issues, groups: [] }, issues, loading: false, show: () => {}, refresh: async () => {} }
    const onOpen = vi.fn()
    render(createElement(JiraSummary, { inbox, onOpen }))

    const button = screen.getByRole('button')
    expect(button.textContent).toContain('Jira: 1 en curso · 2 por empezar')
    // Only counts: no task row is rendered in the sidebar.
    expect(screen.queryByText('PF-1')).toBeNull()
    await userEvent.setup().click(button)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('inbox without a jira token links to ajustes', async () => {
    mockApi()
    const inbox: InboxState = { result: { error: 'unconfigured' }, issues: [], loading: false, show: () => {}, refresh: async () => {} }
    const openJiraSettings = vi.fn()
    render(
      createElement(
        NavigationContext.Provider,
        { value: { openSettings: vi.fn(), openJiraSettings } },
        createElement(Inbox, { inbox, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW })
      )
    )
    // W726: what connecting gives, that «Nueva tarea» works without it, and one button.
    const block = screen.getByRole('heading', { level: 2, name: 'Tus tareas de Jira, a un clic de empezar' }).closest('.blank')!
    expect(blankSays(block)).toEqual({
      icon: drawn('tasks'),
      words: ['Tus tareas de Jira, a un clic de empezar', 'Cada una empieza con su propia rama y Libretto. «Nueva tarea» funciona igual sin Jira.', 'Así se verá (ejemplo)'],
      buttons: ['Conecta Jira .btn p'],
      rows: [
        ['Enseñar la fecha de entrega en el carrito', 'WEB-12 · shop-web'],
        ['Guardar la dirección para la próxima vez', 'WEB-15 · shop-web'],
        ['Arreglar el descuento que redondea mal', 'WEB-18 · shop-web']
      ]
    })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Nueva tarea' })).toBeTruthy()
    // Not connected is not a failure: no problem, no retry.
    expect(screen.queryByText('No puedo enseñarte tus tareas.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Volver a comprobar' })).toBeNull()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Conecta Jira' }))
    expect(openJiraSettings).toHaveBeenCalledTimes(1)
  })

  it('with no open task it says so in its block', () => {
    mockApi()
    const inbox: InboxState = { result: { issues: [], groups: [] }, issues: [], loading: false, show: () => {}, refresh: async () => {} }
    render(createElement(Inbox, { inbox, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW }))
    const block = screen.getByRole('heading', { level: 2, name: 'No tienes tareas abiertas' }).closest('.blank')!
    expect(blankSays(block)).toEqual({ icon: drawn('tasks'), words: ['No tienes tareas abiertas', 'Aquí estarán las que tengas asignadas en Jira.'], buttons: [], rows: [] })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a context without openJiraSettings falls back to ajustes', async () => {
    mockApi()
    const inbox: InboxState = { result: { error: 'unconfigured' }, issues: [], loading: false, show: () => {}, refresh: async () => {} }
    const openSettings = vi.fn()
    render(createElement(NavigationContext.Provider, { value: { openSettings } }, createElement(Inbox, { inbox, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW })))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Conecta Jira' }))
    expect(openSettings).toHaveBeenCalledTimes(1)
  })

  it('tareas hides its counter and refresh without jira', () => {
    mockApi()
    const show = (result: InboxState['result']) => {
      cleanup()
      render(createElement(Inbox, { inbox: { result, issues: [], loading: false, show: () => {}, refresh: async () => {} }, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW }))
    }
    show({ error: 'unconfigured' })
    expect(screen.queryByRole('button', { name: 'Actualizar' })).toBeNull()
    expect(screen.getByRole('heading', { name: /^Tareas/ }).querySelector('.n')).toBeNull()
    // A connected Jira that fails keeps both (I29).
    show({ error: 'failed', message: 'Jira está fallando.', detail: 'HTTP 503', fix: 'retry' })
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /^Tareas/ }).querySelector('.n')).not.toBeNull()
    // So does an empty connected list.
    show({ issues: [], groups: [] })
    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeTruthy()
  })

  it('conecta jira opens the jira row', async () => {
    mockSystemTheme(false)
    mockApi({ noJira: true, jira: { saved: false }, repos: [] })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(rail(/^Tareas/))
    await user.click(await screen.findByRole('button', { name: 'Conecta Jira' }))
    // Settings shows, its Jira row already open on the token form.
    expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
    expect(await screen.findByLabelText('Token')).toBeTruthy()
    // Leaving and coming back by the rail finds it closed again.
    await user.click(rail(/^Tareas/))
    await user.click(rail(/Ajustes/))
    await screen.findByRole('heading', { name: 'Ajustes' })
    expect(screen.queryByLabelText('Token')).toBeNull()
  })

  it('a connected jira failure shows its problem and button', async () => {
    mockApi()
    const user = userEvent.setup()
    const openSettings = vi.fn()
    const show = (result: InboxState['result'], refresh: () => Promise<void>) =>
      render(
        createElement(
          NavigationContext.Provider,
          { value: { openSettings } },
          createElement(Inbox, { inbox: { result, issues: [], loading: false, show: () => {}, refresh }, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW })
        )
      )

    // Passing: «Volver a comprobar» reads Jira again.
    const refresh = vi.fn(async () => {})
    show({ error: 'failed', message: 'Jira está fallando ahora mismo.', detail: 'HTTP 503', fix: 'retry' }, refresh)
    const alert = screen.getByRole('alert')
    expect(alert.querySelector('b')?.textContent).toBe('Jira está fallando ahora mismo.')
    expect(alert.textContent).toContain('No puedo enseñarte tus tareas.')
    expect(alert.textContent).not.toContain('Conecta Jira en Ajustes')
    expect(alert.querySelector('details:not([open]) code')?.textContent).toBe('HTTP 503')
    const before = refresh.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
    expect(refresh.mock.calls.length).toBe(before + 1)
    expect(screen.queryByRole('button', { name: 'Abrir Ajustes' })).toBeNull()
    cleanup()

    // A rejected token, though saved: the person fixes it in Settings.
    show({ error: 'failed', message: 'Jira ha rechazado tu token.', detail: 'HTTP 401', fix: 'settings' }, async () => {})
    expect(screen.getByRole('alert').textContent).not.toContain('Conecta Jira en Ajustes')
    expect(screen.queryByRole('button', { name: 'Volver a comprobar' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Abrir Ajustes' }))
    expect(openSettings).toHaveBeenCalledTimes(1)
  })

  it('a board that cannot be read folds its code', () => {
    mockApi()
    const issues = [issue('PF-1', 'todo')]
    const groups = [{ id: 'todo', title: 'Por empezar', folded: false, keys: ['PF-1'] }]
    const notice = { text: 'No puedo leer el tablero: Jira no encuentra esa dirección.', detail: 'HTTP 404' }
    render(createElement(Inbox, { inbox: { result: { issues, groups, notice }, issues, loading: false, show: () => {}, refresh: async () => {} }, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW }))
    const status = screen.getByRole('status')
    expect(status.textContent).toContain('No puedo leer el tablero: Jira no encuentra esa dirección.')
    expect(status.querySelector('details:not([open]) code')?.textContent).toBe('HTTP 404')
  })

  it('no board keeps the status groups and asks to pick one', async () => {
    mockApi()
    const issues = [issue('PF-1', 'todo'), issue('PF-2', 'doing')]
    const groups = [
      { id: 'todo', title: 'Por empezar', folded: false, keys: ['PF-1'] },
      { id: 'doing', title: 'En curso', folded: false, keys: ['PF-2'] }
    ]
    const notice = { text: 'Elige tu tablero para ver sus columnas.', settings: true }
    const inbox: InboxState = { result: { issues, groups, notice }, issues, loading: false, show: () => {}, refresh: async () => {} }
    const openSettings = vi.fn()
    render(
      createElement(
        NavigationContext.Provider,
        { value: { openSettings } },
        createElement(Inbox, { inbox, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW })
      )
    )

    expect(screen.getByRole('button', { name: /Por empezar/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /En curso/ })).toBeTruthy()
    // I15: one «Ajustes», on the button, after a full stop.
    expect(screen.getByRole('status').textContent).toBe('Elige tu tablero para ver sus columnas. Abrir Ajustes')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Abrir Ajustes' }))
    expect(openSettings).toHaveBeenCalledTimes(1)
  })

  it('a task with a work offers to go to it in every section', async () => {
    mockApi()
    const linked = (key: string, group: 'todo' | 'doing' | 'review') => ({ ...issue(key, group), workspaceId: `ws-${key}` })
    const issues = [linked('PF-1', 'todo'), issue('PF-2', 'todo'), linked('PF-3', 'doing'), issue('PF-4', 'doing'), linked('PF-5', 'review'), issue('PF-6', 'review')]
    const groups = [
      { id: 'todo', title: 'Por empezar', folded: false, keys: ['PF-1', 'PF-2'] },
      { id: 'doing', title: 'En curso', folded: false, keys: ['PF-3', 'PF-4'] },
      { id: 'review', title: 'En revisión y despliegue', folded: false, keys: ['PF-5', 'PF-6'] }
    ]
    const onOpenWorkspace = vi.fn()
    const onStart = vi.fn()
    render(createElement(Inbox, { inbox: { result: { issues, groups }, issues, loading: false, show: () => {}, refresh: async () => {} }, onStart, onOpenWorkspace, onNewTask: () => {}, ...ROW }))
    const user = userEvent.setup()
    for (const n of [1, 3, 5]) {
      const row = screen.getByText(`PF-${n}`, { selector: '.k' }).closest('article')!
      expect(within(row).getByRole('button', { name: `Ir al trabajo de PF-${n}` }).textContent).toBe('Ir al trabajo ▸')
      expect(within(row).queryByRole('button', { name: /Empezar/ })).toBeNull()
      await user.click(within(row).getByRole('button', { name: `Ir al trabajo de PF-${n}` }))
      expect(onOpenWorkspace).toHaveBeenLastCalledWith(`ws-PF-${n}`)
    }
    for (const n of [2, 4, 6]) {
      const row = screen.getByText(`PF-${n}`, { selector: '.k' }).closest('article')!
      expect(within(row).getByRole('button', { name: `Empezar PF-${n}` }).textContent).toBe('Empezar ▸')
      expect(within(row).queryByRole('button', { name: /Ir al trabajo/ })).toBeNull()
    }
    expect(onStart).not.toHaveBeenCalled()
  })

  it('a row shows its status only where the section does not say it', () => {
    mockApi()
    const withStatus = (key: string, group: 'todo' | 'doing' | 'review', status: string) => ({ ...issue(key, group), type: 'Bug', status })
    const issues = [
      withStatus('PF-1', 'todo', 'To Do'),
      withStatus('PF-2', 'doing', 'In Progress'),
      withStatus('PF-3', 'review', 'Code Review'),
      withStatus('PF-4', 'review', 'QA'),
      withStatus('PF-5', 'review', 'En Revisión'),
      withStatus('PF-6', 'review', 'Blocked')
    ]
    const groups = [
      { id: 'todo', title: 'Por empezar', folded: false, keys: ['PF-1'] },
      { id: 'doing', title: 'En curso', folded: false, keys: ['PF-2'] },
      { id: 'review', title: 'En revisión y despliegue', folded: false, keys: ['PF-3', 'PF-4'] },
      { id: 'col-2', title: 'en revision', folded: false, keys: ['PF-5'] },
      { id: 'outside', title: 'Fuera del tablero', folded: false, keys: ['PF-6'] }
    ]
    render(createElement(Inbox, { inbox: { result: { issues, groups }, issues, loading: false, show: () => {}, refresh: async () => {} }, onStart: () => {}, onOpenWorkspace: () => {}, onNewTask: () => {}, ...ROW }))
    const tags = (key: string): string[] =>
      Array.from(screen.getByText(key, { selector: '.k' }).closest('article')!.querySelectorAll('.tag')).map((t) => t.textContent ?? '')
    expect(tags('PF-1')).toEqual(['Bug'])
    expect(tags('PF-2')).toEqual(['Bug'])
    expect(tags('PF-3')).toEqual(['Bug', 'Code Review'])
    expect(tags('PF-4')).toEqual(['Bug', 'QA'])
    expect(tags('PF-5')).toEqual(['Bug'])
    expect(tags('PF-6')).toEqual(['Bug', 'Blocked'])
  })

  it('summary follows the board columns', () => {
    // The category says "review" for all of them: only the columns may decide the counts.
    const issues = ['PF-1', 'PF-2', 'PF-3', 'PF-4', 'PF-5', 'PF-6'].map((k) => issue(k, 'review'))
    const groups = [
      { id: 'col-0', title: 'Backlog', folded: false, keys: ['PF-1'] },
      { id: 'col-1', title: 'To Do', folded: false, keys: ['PF-2', 'PF-3'] },
      { id: 'col-3', title: 'Code Review', folded: false, keys: ['PF-4'] },
      { id: 'outside', title: 'Fuera del tablero', folded: true, keys: ['PF-5', 'PF-6'] }
    ]
    const inbox: InboxState = { result: { issues, groups }, issues, loading: false, show: () => {}, refresh: async () => {} }
    render(createElement(JiraSummary, { inbox, onOpen: () => {} }))
    expect(screen.getByRole('button').textContent).toContain('Jira: 3 en curso · 1 por empezar')
  })

  it('a rejected quick start is a problem with a retry', async () => {
    mockSystemTheme(false)
    const remote = (m: string): Error => new Error(`Error invoking remote method 'atril:x': Error: ${m}`)
    const api = mockApi({ issues: [mockIssue('PF-10', 'todo')], repos: [{ id: 'web', path: '/w', mode: 'worktree', reason: '', health: 'ok' }], proposal: { repoId: 'web', branch: 'PF-10', mode: 'worktree', reason: '', command: 'claude' } })
    vi.mocked(api.jira.start).mockRejectedValueOnce(remote('tmux died'))
    render(createElement(App))
    const user = userEvent.setup()
    await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Tareas/ }))
    await user.click(await screen.findByRole('button', { name: 'Empezar PF-10' }))
    const alert = await screen.findByRole('alert')
    expect(alert.querySelector('b')!.textContent).toBe('Atril no ha podido empezar el trabajo.')
    expect(alert.textContent).toContain('No he creado el trabajo.')
    expect(alert.querySelector('code')!.textContent).toBe('tmux died')
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    await vi.waitFor(() => expect(api.jira.start).toHaveBeenCalledTimes(2))
  })
})
