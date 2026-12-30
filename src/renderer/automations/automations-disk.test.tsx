// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationRun, Automations, RepoView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const disk: Automation = { id: 'd', name: 'Disco', kind: 'disk', entries: ['packages'], erase: false, when: { every: 'days', days: 7, at: 10 }, on: true, since: 0 }
const found = (more: Partial<AutomationRun> = {}): AutomationRun => ({
  id: 'r1',
  automationId: 'd',
  name: 'Disco',
  at: Date.now() - 60_000,
  state: 'found',
  lines: ['Compilaciones de Xcode: 9,1 GB', 'Almacén de pnpm: se sabrá al borrar', 'Emulador de Android Old: 3,0 GB', 'No he podido mirar Caché de Gradle.'],
  clean: [{ id: 'xcode', text: 'Compilaciones de Xcode', size: 9.1e9 }, { id: 'pnpm', text: 'Almacén de pnpm' }, { id: 'android:Old', text: 'Emulador de Android Old', size: 3e9 }],
  ...more
})

async function open(data: Partial<Automations> = {}) {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop')] })
  const a = vi.mocked(window.atril.automations)
  const set = (d: Partial<Automations>): void => void a.get.mockResolvedValue({ items: [], runs: [], limit: 50, week: 10, ...d })
  set(data)
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  const area = within(await waitFor(() => document.querySelector<HTMLElement>('.autos')!))
  await waitFor(() => expect(area.getByText(/activas?$/)).toBeTruthy())
  const push = async (d: Partial<Automations>): Promise<void> => {
    set(d)
    await act(async () => a.onChange.mock.calls.forEach(([cb]) => (cb as () => void)()))
  }
  return { user, a, area, push }
}

it('it is set up once', async () => {
  const { user, a, area, push } = await open()
  const form = () => within(screen.getByRole('dialog'))
  const boxes = (): [string, boolean][] => form().getAllByRole('checkbox').map((b) => [b.closest('label')!.textContent!, (b as HTMLInputElement).checked])
  const value = (label: string): string => (form().getByLabelText(label) as HTMLSelectElement).value
  await user.click(await area.findByRole('button', { name: /^Limpiar el disco/ }))
  expect([value('Cuándo'), value('Cada cuántos días'), value('A las')]).toEqual(['days', '7', '10'])
  expect([form().queryByLabelText('Proyecto'), form().queryByRole('option', { name: 'Cuando el CI pase a rojo' })]).toEqual([null, null])
  expect(boxes()).toEqual([
    ['Cachés de npm y pnpmSe vuelven a descargar solas', true],
    ['Compilaciones de Xcode y GradleLa próxima compilación tardará más', true],
    ['Descargas de HomebrewInstaladores que ya usaste', true],
    ['Instantáneas locales de Time MachinePierdes las últimas horas de versiones en este disco; tu copia de seguridad se queda', true],
    ['Emuladores que no has abierto en 30 díasPierdes lo que tengan dentroCon cuidado', false]
  ])
  const pressed = (): (string | null)[] => ['Preguntarme antes', 'Borrar y avisarme'].map((name) => form().getByRole('button', { name }).getAttribute('aria-pressed'))
  expect([pressed(), form().queryByText(/Solo borra a su hora/)]).toEqual([['true', 'false'], null])
  await user.click(form().getByRole('button', { name: 'Guardar' }))
  const draft = { name: 'Limpiar el disco', kind: 'disk', when: { every: 'days', days: 7, at: 10 }, entries: ['packages', 'builds', 'downloads', 'snapshots'], erase: false }
  expect(a.save).toHaveBeenLastCalledWith(draft, false)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // Deleting by itself says when, and starts off; with nothing chosen there is nothing to keep.
  await user.click(area.getByRole('button', { name: /^Limpiar el disco/ }))
  await user.click(form().getByRole('button', { name: 'Borrar y avisarme' }))
  expect(pressed()).toEqual(['false', 'true'])
  expect(form().getByText(/Solo borra a su hora/)).toBeTruthy()
  expect(form().getByText(/Empieza apagada/)).toBeTruthy()
  await user.selectOptions(form().getByLabelText('Cuándo'), 'Cuando quede poco sitio')
  await user.selectOptions(form().getByLabelText('Quedan menos de'), '50 GB')
  for (const box of form().getAllByRole('checkbox').slice(0, 4)) await user.click(box)
  expect(form().getByRole('button', { name: 'Guardar' })).toHaveProperty('disabled', true)
  await user.click(form().getByRole('checkbox', { name: /^Emuladores/ }))
  await user.click(form().getByRole('button', { name: 'Guardar' }))
  expect(a.save).toHaveBeenLastCalledWith({ ...draft, when: { free: 50 }, entries: ['emulators'], erase: true }, false)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // As it was kept, and when it runs is said.
  await push({ items: [{ ...disk, erase: true, when: { free: 20 } }] })
  await user.click(await area.findByRole('button', { name: /^.?Disco/ }))
  expect(area.getAllByText('Cuando queden menos de 20 GB libres').length).toBeGreaterThan(0)
  expect(area.getByText('Todo el Mac')).toBeTruthy()
  await user.click(area.getByRole('button', { name: 'Editar «Disco»' }))
  expect([value('Cuándo'), value('Quedan menos de'), boxes().map(([, on]) => on)]).toEqual(['free', '20', [true, false, false, false, false]])
  expect(form().queryByText(/Empieza apagada/)).toBeNull()
  await user.click(form().getByRole('checkbox', { name: /^Compilaciones/ }))
  expect(form().getByText(/Empieza apagada/)).toBeTruthy()
  await user.click(form().getByRole('button', { name: 'Cancelar' }))
  await push({ items: [{ ...disk, when: { every: 'days', days: 1, at: 9 } }] })
  expect((await area.findAllByText('Cada día a las 9:00')).length).toBeGreaterThan(0)
}, 30_000)

it('one press frees it', async () => {
  const { user, a, area, push } = await open({ items: [disk], runs: [found()] })
  const box = () => within(area.getByRole('group', { name: 'Lo que puede borrar' }))
  await area.findByRole('group', { name: 'Lo que puede borrar' })
  const rows = (): [string, boolean][] => box().getAllByRole('checkbox').map((b) => [b.closest('label')!.textContent!, (b as HTMLInputElement).checked])
  expect(rows()).toEqual([
    ['Compilaciones de Xcode9,1 GB', true],
    ['Almacén de pnpmse sabrá al borrar', true],
    ['Emulador de Android Old3,0 GB', false]
  ])
  expect(box().getByRole('heading').textContent).toBe('Puedes liberar 12,1 GB')
  expect(box().getByText('No se ha borrado nada todavía.')).toBeTruthy()
  // What it could not look at is still said; what has a box is not said twice.
  expect([...document.querySelectorAll('.auto-what li')].map((e) => e.textContent)).toEqual(['No he podido mirar Caché de Gradle.'])
  expect(area.queryByRole('button', { name: 'Crear tarea' })).toBeNull()

  const [xcode, pnpm, emulator] = box().getAllByRole('checkbox') as [HTMLElement, HTMLElement, HTMLElement]
  await user.click(emulator)
  expect(box().getByRole('button', { name: 'Borrar 12,1 GB' })).toBeTruthy()
  // What there is does not change with what is ticked.
  expect(box().getByRole('heading').textContent).toBe('Puedes liberar 12,1 GB')
  await user.click(emulator)
  await user.click(xcode)
  // None of the ticked has a known size.
  expect(box().getByRole('button', { name: 'Borrar' })).toHaveProperty('disabled', false)
  await user.click(pnpm)
  expect(box().getByRole('button', { name: 'Borrar' })).toHaveProperty('disabled', true)
  await user.click(xcode)
  await user.click(pnpm)

  a.clean.mockResolvedValueOnce({ error: 'Ya se está borrando.' }).mockRejectedValueOnce(new Error('pum'))
  await user.click(box().getByRole('button', { name: 'Borrar 9,1 GB' }))
  expect((await area.findByRole('alert')).textContent).toContain('Ya se está borrando.')
  // Main said why: there is nothing more to unfold.
  expect(area.queryByText('Ver detalle')).toBeNull()
  await user.click(box().getByRole('button', { name: 'Borrar 9,1 GB' }))
  await waitFor(() => expect(area.getByRole('alert').textContent).toContain('No he podido borrar.'))
  let end!: (r: { ok: true }) => void
  a.clean.mockReturnValueOnce(new Promise((r) => (end = r)))
  await user.click(box().getByRole('button', { name: 'Borrar 9,1 GB' }))
  expect(a.clean).toHaveBeenLastCalledWith('r1', ['xcode', 'pnpm'])
  // Pressing again takes away what the last press said.
  expect(area.queryByRole('alert')).toBeNull()
  expect(box().getByRole('button', { name: 'Borrar 9,1 GB' })).toHaveProperty('disabled', true)
  await act(async () => end({ ok: true }))

  await push({ items: [disk], runs: [found({ freed: 9.1e9, lines: ['Liberados 9,1 GB.', 'Almacén de pnpm sigue ahí: npm o pnpm está instalando.'] })] })
  await waitFor(() => expect(area.queryByRole('group', { name: 'Lo que puede borrar' })).toBeNull())
  expect([...document.querySelectorAll('.auto-what li')].map((e) => e.textContent)).toEqual(['Liberados 9,1 GB.', 'Almacén de pnpm sigue ahí: npm o pnpm está instalando.'])
  expect(area.getAllByText(/limpiado/).length).toBeGreaterThan(0)
  expect(area.queryByText('!')).toBeNull()

  // A newer run that AU30 would not take shows no boxes; another one, its own.
  await push({ items: [disk], runs: [found({ id: 'r2', state: 'running', lines: [], clean: undefined }), found()] })
  expect(area.queryByRole('group', { name: 'Lo que puede borrar' })).toBeNull()
  await push({ items: [disk], runs: [found({ id: 'r3', state: 'fine' })] })
  expect(area.queryByRole('group', { name: 'Lo que puede borrar' })).toBeNull()
  await push({ items: [disk], runs: [found({ id: 'r4' })] })
  await area.findByRole('group', { name: 'Lo que puede borrar' })
  expect(rows().map(([, on]) => on)).toEqual([true, true, false])
}, 30_000)

it('the button waits while anything is being deleted', async () => {
  const { area, push } = await open({ items: [disk], runs: [found()], deleting: true })
  const box = () => within(area.getByRole('group', { name: 'Lo que puede borrar' }))
  await area.findByRole('group', { name: 'Lo que puede borrar' })
  const off = (): boolean[] => [box().getByRole('button'), ...box().getAllByRole('checkbox')].map((e) => (e as HTMLButtonElement).disabled)
  expect(off()).toEqual([true, true, true, true])
  await push({ items: [disk], runs: [found()] })
  await waitFor(() => expect(off()).toEqual([false, false, false, false]))
})

it('each form asks and says only what is its own', async () => {
  const stuck: Automation = { id: 's', name: 'Parados', kind: 'stuck', when: { every: 'weekdays', at: 9 }, on: true, since: 0 }
  const some: Automation = { ...disk, when: { every: 'days', days: 3, at: 10 } }
  const low: Automation = { ...disk, id: 'l', name: 'Poco', when: { free: 50 } }
  const { user, a, area } = await open({ items: [some, low, stuck], runs: [{ id: 'q', automationId: 's', name: 'Parados', at: Date.now(), state: 'fine', lines: [] }] })
  const form = () => within(screen.getByRole('dialog'))
  const value = (label: string): string => (form().getByLabelText(label) as HTMLSelectElement).value
  const about = 'Agentes que te esperan, commits que solo están en este Mac y carpetas olvidadas.'
  const never = 'Nunca toca tus proyectos ni tus documentos.'
  const edit = async (name: string): Promise<void> => {
    await user.click(await area.findByRole('button', { name: new RegExp(`^.?${name}`) }))
    await user.click(area.getByRole('button', { name: `Editar «${name}»` }))
  }

  expect((await area.findAllByText('Cada 3 días a las 10:00')).length).toBeGreaterThan(0)
  await edit('Disco')
  expect([value('Cada cuántos días'), form().queryByLabelText('Quedan menos de'), form().queryByText(about)]).toEqual(['3', null, null])
  expect(form().getByRole('group', { name: 'Lo que puede borrar' })).toBeTruthy()
  expect(form().getByRole('group', { name: 'Cuando encuentre algo' })).toBeTruthy()
  expect(screen.getByRole('dialog').textContent).toContain(never)
  expect(form().queryByText(/Empieza apagada/)).toBeNull()
  // It did not delete by itself: that is a new yes.
  await user.click(form().getByRole('button', { name: 'Borrar y avisarme' }))
  expect(form().getByText(/Empieza apagada/)).toBeTruthy()
  await user.selectOptions(form().getByLabelText('Cada cuántos días'), '5')
  await user.click(form().getByRole('button', { name: 'Guardar' }))
  expect(a.save.mock.lastCall![0]).toMatchObject({ when: { every: 'days', days: 5, at: 10 } })
  expect(Object.keys(a.save.mock.lastCall![0] as object)).not.toContain('text')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await edit('Poco')
  expect([value('Quedan menos de'), form().queryByLabelText('Cada cuántos días')]).toEqual(['50', null])
  await user.click(form().getByRole('button', { name: 'Cancelar' }))

  await edit('Parados')
  expect(form().getByText(about)).toBeTruthy()
  expect(screen.getByRole('dialog').textContent).not.toContain(never)
  await user.click(form().getByRole('button', { name: 'Cancelar' }))
  expect(area.getAllByText('Todos los proyectos')).toHaveLength(2)
}, 30_000)

it('with no size known, no sum is promised', async () => {
  const { area } = await open({ items: [disk], runs: [found({ clean: [{ id: 'pnpm', text: 'Almacén de pnpm' }] })] })
  const box = within(await area.findByRole('group', { name: 'Lo que puede borrar' }))
  expect([box.queryByRole('heading'), box.getByRole('button').textContent]).toEqual([null, 'Borrar'])
  // Of the automation and of its run.
  expect(area.getAllByText('Todo el Mac')).toHaveLength(2)
})
