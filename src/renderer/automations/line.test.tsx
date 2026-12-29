// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Line, LineTask, NotifyTarget, RepoView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const task = (id: string, more: Partial<LineTask> = {}): LineTask => ({ id, text: `Haz ${id}\ncon detalle`, repoId: 'shop', branch: `feat/${id}`, ...more })

async function open() {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop'), repo('api')], workspaces: [workspace('w1', 'shop')], states: { w1: 'needs-you' } } as Parameters<typeof mockApi>[0])
  const line = vi.mocked(window.atril.automations.line)
  const listeners: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (cb) => (listeners.push(cb), () => undefined)
  const notice = (id: string): Promise<void> => act(async () => listeners.forEach((cb) => cb({ kind: 'auto', id })))
  const show = async (l: Partial<Line>): Promise<void> => {
    line.get.mockResolvedValue({ tasks: [], on: false, ...l })
    await act(async () => vi.mocked(window.atril.automations.onChange).mock.calls.forEach(([cb]) => cb()))
  }
  render(<App />)
  await screen.findByRole('button', { name: 'Automatizaciones' })
  return { user, line, notice, show }
}

it('a task is left in line and the line started', async () => {
  const { user, line, notice, show } = await open()
  // From the dialog: the same task, for its turn.
  await user.click(screen.getAllByRole('button', { name: 'Nueva tarea' })[0]!)
  const form = () => within(screen.getByRole('dialog', { name: 'Nueva tarea' }))
  const leave = (): HTMLElement => form().getByRole('button', { name: 'Dejar en fila' })
  await user.selectOptions(await form().findByLabelText('Repo'), 'shop')
  await user.type(form().getByLabelText('Rama'), 'feat/x')
  expect(leave()).toHaveProperty('disabled', true)
  await user.type(form().getByLabelText('¿Qué hay que hacer? (opcional)'), 'Haz algo')
  await user.click(form().getByRole('radio', { name: 'Automático' }))
  let answer!: (r: { error: string }) => void
  line.add.mockReturnValueOnce(new Promise((ok) => (answer = ok)))
  await user.click(leave())
  // Nothing starts: the other button does not say so.
  expect([leave(), form().getByRole('button', { name: 'Empezar' })].map((b) => (b as HTMLButtonElement).disabled)).toEqual([true, true])
  expect(leave().title).toBe('Empezará cuando pongas en marcha la fila, en Automatizaciones')
  await act(async () => answer({ error: 'Ya hay 50 tareas en la fila.' }))
  expect(form().getByText('Ya hay 50 tareas en la fila.')).toBeTruthy()
  line.add.mockRejectedValueOnce(new Error('ENOSPC'))
  await user.click(leave())
  expect(form().getByText('No he podido dejarla en la fila.')).toBeTruthy()
  expect(form().queryByText('Ya hay 50 tareas en la fila.')).toBeNull()
  expect((form().getByRole('textbox', { name: /^¿Qué hay que hacer/ }) as HTMLTextAreaElement).value).toBe('Haz algo')
  await user.click(form().getByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(line.add).toHaveBeenLastCalledWith({ text: 'Haz algo', repoId: 'shop', branch: 'feat/x', model: 'default', effort: 'default', auto: true })
  expect(window.atril.workspaces.open).not.toHaveBeenCalled()

  // The sidebar's lets the text be left out; that of Tareas does not, and offers it too.
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  await user.click(within(document.querySelector<HTMLElement>('.shead, .tasks-screen')!).getByRole('button', { name: 'Nueva tarea' }))
  expect([form().getByLabelText('¿Qué hay que hacer?') !== null, leave().textContent]).toEqual([true, 'Dejar en fila'])
  await user.click(form().getByRole('button', { name: 'Cancelar' }))

  // The tab, empty: nothing to start.
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  const area = within(await waitFor(() => document.querySelector<HTMLElement>('.autos')!))
  await user.click(await area.findByRole('tab', { name: 'En fila' }))
  expect(await area.findByText(/^No espera ninguna/)).toBeTruthy()
  expect(area.getByRole('button', { name: 'Empezar la fila' })).toHaveProperty('disabled', true)
  // Nothing had its turn, and no file was set aside.
  expect([area.queryByRole('heading', { name: 'Ya les ha tocado' }), document.querySelector('.autos .notice'), area.getByRole('button', { name: 'Empezar la fila' }).className]).toEqual([null, null, 'btn p'])
  // The limit is in sight here too.
  await user.selectOptions(area.getByRole('combobox'), '75')
  expect(window.atril.automations.limit).toHaveBeenLastCalledWith(75)

  await show({ tasks: [task('a', { auto: true }), task('b'), task('c', { at: 2, workspaceId: 'w1' }), task('d', { at: 1, error: 'La rama está en uso' }), task('e', { at: 1, workspaceId: 'gone' })] })
  const rows = (name: string): string[] => within(area.getByRole('list', { name })).getAllByRole('listitem').map((r) => r.textContent!)
  expect(rows('Esperan')).toEqual([expect.stringMatching(/^1Haz ashopfeat\/aAutomático/), expect.stringMatching(/^2Haz bshopfeat\/bManual/)])
  expect(rows('Ya les ha tocado')).toEqual([expect.stringMatching(/^·Haz c.*te necesita.*Abrir$/), expect.stringMatching(/^!Haz d.*La rama está en uso/), expect.stringMatching(/^·Haz e.*Su trabajo está cerrado$/)])
  expect([area.getByRole('heading', { name: 'Ya les ha tocado' }).tagName, area.getByText('La rama está en uso').className, area.getByRole('button', { name: 'Quitar «Haz b» de la fila' }).textContent, area.getByRole('button', { name: 'Volver a poner «Haz d» en la fila' }).textContent]).toEqual(['H2', 'auto-last wrong', 'Quitar', 'Volver a la fila'])
  const press = (name: string): Promise<void> => user.click(area.getByRole('button', { name }))
  expect(['Subir «Haz a»', 'Bajar «Haz a»', 'Subir «Haz b»', 'Bajar «Haz b»'].map((name) => (area.getByRole('button', { name }) as HTMLButtonElement).disabled)).toEqual([true, false, false, true])
  await press('Bajar «Haz a»')
  await press('Subir «Haz b»')
  expect(line.move.mock.calls).toEqual([['a', 1], ['b', -1]])
  await press('Quitar «Haz b» de la fila')
  expect(line.remove).toHaveBeenLastCalledWith('b')
  // Back in line: only out of its place once it is kept again.
  line.remove.mockClear()
  line.add.mockResolvedValueOnce({ error: 'Otra tarea de la fila ya tiene la rama feat/d.' })
  await press('Volver a poner «Haz d» en la fila')
  expect(await area.findByText('Otra tarea de la fila ya tiene la rama feat/d.')).toBeTruthy()
  expect([line.remove.mock.calls.length, area.queryByText('Ver detalle')]).toEqual([0, null])
  line.add.mockRejectedValueOnce(new Error('ENOSPC'))
  await press('Volver a poner «Haz d» en la fila')
  expect(await area.findByText('No he podido cambiar la fila.')).toBeTruthy()
  expect(line.remove).not.toHaveBeenCalled()
  await press('Volver a poner «Haz d» en la fila')
  await waitFor(() => expect(line.remove).toHaveBeenLastCalledWith('d'))
  expect(area.queryByText('Otra tarea de la fila ya tiene la rama feat/d.')).toBeNull()

  await press('Empezar la fila')
  expect(line.turn).toHaveBeenLastCalledWith(true)
  expect(area.getByRole('status').textContent).toMatch(/^Empiezan una detrás de otra/)
  await show({ tasks: [task('a')], on: true })
  expect(area.getByRole('status').textContent).toMatch(/^En marcha/)
  expect(area.getByRole('button', { name: 'Parar la fila' }).className).toBe('btn')
  await press('Parar la fila')
  expect(line.turn).toHaveBeenLastCalledWith(false)
  line.turn.mockRejectedValueOnce(new Error('x'))
  await show({ tasks: [task('a')], why: 'Llevas gastado el 90 % de tus 5 horas.', aside: 'line.damaged-1.json' })
  expect(area.getByRole('status').textContent).toBe('Llevas gastado el 90 % de tus 5 horas.')
  expect(area.getByText(/line\.damaged-1\.json/)).toBeTruthy()
  await press('Empezar la fila')
  expect(await area.findByText('No he podido cambiar la fila.')).toBeTruthy()

  // Its notice opens the tab; the arrows go round the three.
  await user.click(area.getByRole('tab', { name: 'Ejecuciones' }))
  await notice('line')
  const on = (): string | null => area.getByRole('tab', { selected: true }).textContent
  expect(on()).toBe('En fila')
  area.getByRole('tab', { name: 'En fila' }).focus()
  await user.keyboard('{ArrowRight}')
  expect(on()).toBe('Automatizaciones')
  await user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(on()).toBe('Ejecuciones')
  line.get.mockRejectedValueOnce(new Error('EACCES'))
  await user.keyboard('{ArrowRight}')
  expect(await area.findByText('No he podido leer tu fila de tareas.')).toBeTruthy()
  await press('Volver a intentar')
  await waitFor(() => expect(area.queryByText('No he podido leer tu fila de tareas.')).toBeNull())
  await show({ tasks: [task('c', { at: 2, workspaceId: 'w1' })] })
  await press('Abrir «Haz c»')
  expect(screen.getByRole('button', { name: 'Trabajo' }).getAttribute('aria-current')).toBe('page')
}, 30_000)

it('starting now says so, also after leaving it in line failed', async () => {
  const { user, line } = await open()
  await user.click(screen.getAllByRole('button', { name: 'Nueva tarea' })[0]!)
  const form = within(screen.getByRole('dialog', { name: 'Nueva tarea' }))
  await user.selectOptions(await form.findByLabelText('Repo'), 'shop')
  await user.type(form.getByLabelText('¿Qué hay que hacer? (opcional)'), 'Haz algo')
  await user.clear(form.getByLabelText('Rama'))
  await user.type(form.getByLabelText('Rama'), ' feat/x ')
  let answer: (r: { error: string }) => void = () => undefined
  const later = (): Promise<{ error: string }> => new Promise((ok) => (answer = ok))
  const open_ = vi.mocked(window.atril.workspaces.open)
  const start = async (): Promise<void> => {
    open_.mockImplementationOnce(later)
    await user.click(form.getByRole('button', { name: 'Empezar' }))
    expect(form.getByRole('button', { name: 'Empezando…' })).toBeTruthy()
    await act(async () => answer({ error: 'Esa rama ya existe.' }))
    expect(form.getByText('Esa rama ya existe.')).toBeTruthy()
  }
  await start()
  // What went wrong before is not said while it tries again, whatever it was.
  line.add.mockImplementationOnce(later)
  await user.click(form.getByRole('button', { name: 'Dejar en fila' }))
  expect([form.queryByText('Esa rama ya existe.'), line.add.mock.lastCall![0]]).toEqual([null, expect.objectContaining({ branch: 'feat/x' })])
  await act(async () => answer({ error: 'Ya hay 50 tareas en la fila.' }))
  await start()
  open_.mockResolvedValueOnce({ error: 'Falta la carpeta.', fix: 'settings' })
  await user.click(form.getByRole('button', { name: 'Empezar' }))
  expect(await form.findByText('Falta la carpeta.')).toBeTruthy()
  line.add.mockImplementationOnce(later)
  await user.click(form.getByRole('button', { name: 'Dejar en fila' }))
  expect(form.queryByText('Falta la carpeta.')).toBeNull()
  await act(async () => answer({ error: 'x' }))
  line.add.mockRejectedValueOnce(new Error('ENOSPC'))
  await user.click(form.getByRole('button', { name: 'Dejar en fila' }))
  expect(await form.findByText('No he podido dejarla en la fila.')).toBeTruthy()
  line.add.mockImplementationOnce(later)
  await user.click(form.getByRole('button', { name: 'Dejar en fila' }))
  expect(form.queryByText('No he podido dejarla en la fila.')).toBeNull()
  await act(async () => answer({ error: 'x' }))
})

it('a field of several lines has the ring of the others', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\ninput:focus-visible,\nselect:focus-visible,\ntextarea:focus-visible,\n[^{]*\{\n {2}outline: 2px solid var\(--ring\);/)
})

it('a task put back keeps its mode', async () => {
  const { user, line, show } = await open()
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  const area = within(await waitFor(() => document.querySelector<HTMLElement>('.autos')!))
  await user.click(area.getByRole('tab', { name: 'En fila' }))
  await show({ tasks: [task('a', { at: 1, error: 'x' }), task('b', { at: 2, error: 'x', auto: true })] })
  await user.click(area.getByRole('button', { name: 'Volver a poner «Haz a» en la fila' }))
  expect(line.add).toHaveBeenLastCalledWith(expect.objectContaining({ branch: 'feat/a', auto: false }))
  await user.click(area.getByRole('button', { name: 'Volver a poner «Haz b» en la fila' }))
  expect(line.add).toHaveBeenLastCalledWith(expect.objectContaining({ branch: 'feat/b', auto: true }))
})
