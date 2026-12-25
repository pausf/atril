// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationDraft, AutomationRun, Automations, NotifyTarget, RepoView } from '../../preload/api'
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
const auto = (id: string, more: Partial<Automation> = {}): Automation => ({ id, name: `A ${id}`, kind: 'repo', repoId: 'shop', when: { every: 'hour' }, on: true, since: 0, ...more })
const run = (id: string, state: AutomationRun['state'], more: Partial<AutomationRun> = {}): AutomationRun => ({ id, automationId: id, name: `A ${id}`, repoId: 'shop', at: Date.now() - 12 * 60_000, ms: 12_400, state, lines: [], ...more })

async function open(data: Partial<Automations> = {}) {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop'), repo('api')], workspaces: [workspace('w1', 'shop')] })
  const a = vi.mocked(window.atril.automations)
  const listeners: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (cb) => (listeners.push(cb), () => undefined)
  const notice = (id: string): Promise<void> => act(async () => listeners.forEach((cb) => cb({ kind: 'auto', id })))
  const set = (d: Partial<Automations>): void => void a.get.mockResolvedValue({ items: [], runs: [], limit: 50, week: 10, ...d })
  set(data)
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  const area = within(await waitFor(() => document.querySelector<HTMLElement>('.autos')!))
  await area.findByRole('heading', { name: 'Automatizaciones' })
  await waitFor(() => expect(area.getByText(/activas?$/)).toBeTruthy())
  return { user, a, set, area, notice }
}
const pushed = async (a: { onChange: { mock: { calls: unknown[][] } } }): Promise<void> => act(async () => a.onChange.mock.calls.forEach(([cb]) => (cb as () => void)()))

it('an automation is made from a template and turned on', async () => {
  const { user, a, set, area } = await open()
  expect(area.getByText('0 activas')).toBeTruthy()
  // AU17: by what they are for, each saying what it costs.
  const templates = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.auto-tpls button')]
  const groups = [...document.querySelectorAll('#auto-panel section')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.auto-tpls b')].map((b) => b.textContent), new Set([...g.querySelectorAll('.tag')].map((x) => x.textContent))])
  const paid = new Set(['Usa tu plan'])
  expect(groups).toEqual([
    ['Gratis', ['Salud del repo', 'Trabajos atascados'], new Set(['Gratis'])],
    ['Revisar el código', ['Revisión diaria', 'Revisión de seguridad', 'Qué no tiene prueba', 'Qué va lento'], paid],
    ['Publicar', ['Resumen para publicar', 'La semana en cinco líneas'], paid],
    ['Mantenerlo al día', ['Dependencias por actualizar', 'Documentación desfasada', 'Código que nadie usa', 'Pendientes olvidados'], paid],
    ['Cuando pasa algo', ['Por qué ha fallado el CI', 'Después de fusionar'], paid]
  ])
  const form = () => within(screen.getByRole('dialog', { name: 'Nueva automatización' }))
  const save = (): Promise<void> => user.click(form().getByRole('button', { name: 'Guardar' }))

  await user.click(templates()[0]!)
  expect([form().queryByLabelText('Qué tiene que hacer'), (form().getByLabelText('Cuándo') as HTMLSelectElement).value, (form().getByLabelText('A las') as HTMLSelectElement).value]).toEqual([null, 'weekdays', '9'])
  expect(form().getByText('Gratis: lo hace Atril, sin Claude.')).toBeTruthy()
  await user.selectOptions(form().getByLabelText('Proyecto'), 'api')
  await save()
  expect(a.save).toHaveBeenLastCalledWith({ name: 'Salud del repo', kind: 'repo', repoId: 'api', when: { every: 'weekdays', at: 9 } }, false)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  // The one about works looks at all the projects and waits for no event.
  await user.click(templates()[1]!)
  expect([form().queryByLabelText('Proyecto'), form().queryByRole('option', { name: 'Cuando el CI pase a rojo' }), form().queryByLabelText('A las')]).toEqual([null, null, null])
  await user.selectOptions(form().getByLabelText('Cuándo'), 'Cada domingo')
  await user.selectOptions(form().getByLabelText('A las'), '18:00')
  await save()
  expect(a.save).toHaveBeenLastCalledWith({ name: 'Trabajos atascados', kind: 'stuck', when: { every: 'week', day: 0, at: 18 } }, false)

  await user.click(area.getByRole('button', { name: /^Resumen para publicar/ }))
  expect((form().getByLabelText('Cuándo') as HTMLSelectElement).selectedOptions[0]!.textContent).toBe('Cada viernes')
  expect(form().getByText(/^Usa tu plan de Claude/)).toBeTruthy()
  await user.click(form().getByRole('button', { name: 'Cancelar' }))

  // From nothing: what main refuses is said there, and the form stays.
  await user.click(area.getByRole('button', { name: 'Nueva automatización' }))
  expect(form().getByRole('button', { name: 'Guardar' })).toHaveProperty('disabled', true)
  await user.type(form().getByLabelText('Nombre'), 'Mía')
  expect(form().getByRole('button', { name: 'Guardar' })).toHaveProperty('disabled', true)
  await user.type(form().getByLabelText('Qué tiene que hacer'), 'Mira')
  a.save.mockResolvedValueOnce({ error: 'Elige uno de tus proyectos.', field: 'repoId' }).mockRejectedValueOnce(new Error('EACCES'))
  await user.selectOptions(form().getByLabelText('Cuándo'), 'Al fusionar una MR')
  await save()
  expect([(await form().findByRole('alert')).textContent, form().getByLabelText('Proyecto').getAttribute('aria-invalid'), form().getByLabelText('Nombre').getAttribute('aria-invalid')]).toEqual(['Elige uno de tus proyectos.', 'true', null])
  await save()
  expect((await form().findByRole('alert')).textContent).toContain('No he podido guardar la automatización.')
  await save()
  expect(a.save).toHaveBeenLastCalledWith({ name: 'Mía', kind: 'ask', repoId: 'shop', when: { on: 'merged' }, text: 'Mira' }, false)

  // The list, as main says it changes.
  const items = [auto('a'), auto('b', { kind: 'stuck', repoId: undefined, when: { every: 'weekdays', at: 8 }, on: false }), auto('c', { kind: 'ask', text: 'Mira', when: { every: 'week', day: 5, at: 10 } }), auto('d', { when: { on: 'ci' } })]
  set({
    items,
    runs: [run('x', 'found', { automationId: 'a', lines: ['Red', 'Clash'] }), run('old', 'fine', { automationId: 'a' }), run('y', 'running', { automationId: 'd' })]
  })
  await pushed(a)
  const rows = within(await area.findByRole('list', { name: 'Automatizaciones' })).getAllByRole('listitem')
  expect(rows.map((r) => [...r.querySelectorAll('.auto-meta > span, .auto-last')].map((e) => e.textContent))).toEqual([
    ['Gratis', 'Cada hora', 'shop', 'hace 12 min · 2 cosas que mirar'],
    ['Gratis', 'De lunes a viernes a las 8:00', 'Todos los proyectos', 'Apagada'],
    ['Usa tu plan', 'Cada viernes a las 10:00', 'shop', 'Sin estrenar'],
    ['Gratis', 'Cuando el CI pase a rojo', 'shop', 'Ejecutándose…']
  ])
  // One that did not start, or could not finish, says why there and then; what one found is a press away.
  set({ items, runs: [run('n', 'skipped', { automationId: 'c', lines: ['Llevas un 60 %', 'otra'] }), run('f', 'failed', { automationId: 'b', lines: ['Sin red'] }), run('x', 'found', { automationId: 'a', lines: ['Red'] }), run('y', 'running', { automationId: 'd' })] })
  await pushed(a)
  expect([...document.querySelectorAll('.auto-list > li')].map((r) => r.querySelector('.auto-why')?.textContent)).toEqual([undefined, 'Sin red', 'Llevas un 60 %', undefined])
  expect(area.getByText('3 activas')).toBeTruthy()
  const off = area.getByRole('switch', { name: 'A b' })
  expect([off.getAttribute('aria-checked'), area.getByRole('switch', { name: 'A a' }).getAttribute('aria-checked')]).toEqual(['false', 'true'])
  await user.click(off)
  await user.click(area.getByRole('switch', { name: 'A a' }))
  expect(a.turn.mock.calls).toEqual([['b', true], ['a', false]])
  expect(area.getByRole('button', { name: 'Ejecutar «A d» ahora' })).toHaveProperty('disabled', true)
  a.run.mockResolvedValueOnce({ error: 'Ya se está ejecutando.' }).mockRejectedValueOnce(new Error('pum'))
  await user.click(area.getByRole('button', { name: 'Ejecutar «A c» ahora' }))
  expect(a.run).toHaveBeenLastCalledWith('c')
  expect((await area.findByRole('alert')).textContent).toContain('Ya se está ejecutando.')
  await user.click(area.getByRole('button', { name: 'Ejecutar «A c» ahora' }))
  await waitFor(() => expect(area.getByRole('alert').textContent).toContain('No he podido guardar la automatización.'))
  await user.click(area.getByRole('button', { name: 'Cerrar aviso' }))
  expect(area.queryByRole('alert')).toBeNull()

  // Edited as it is, and deleted once it is asked.
  await user.click(area.getByRole('button', { name: 'Editar «A c»' }))
  const edit = within(screen.getByRole('dialog', { name: 'Editar automatización' }))
  await user.click(edit.getByRole('button', { name: 'Guardar' }))
  expect(a.save).toHaveBeenLastCalledWith({ id: 'c', name: 'A c', kind: 'ask', repoId: 'shop', when: { every: 'week', day: 5, at: 10 }, text: 'Mira' }, false)
  await user.click(area.getByRole('button', { name: 'Editar «A a»' }))
  const again = within(screen.getByRole('dialog', { name: 'Editar automatización' }))
  await user.click(again.getByRole('button', { name: 'Borrar…' }))
  // The keyboard stays inside: Escape still closes it.
  expect(document.activeElement).toBe(again.getByRole('button', { name: 'No, dejarla' }))
  await user.click(again.getByRole('button', { name: 'No, dejarla' }))
  expect(a.remove).not.toHaveBeenCalled()
  await user.click(again.getByRole('button', { name: 'Borrar…' }))
  await user.click(again.getByRole('button', { name: 'Borrar' }))
  expect(a.remove).toHaveBeenCalledWith('a')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  // One whose project is gone goes to the first there is, which is what its form shows.
  set({ items: [auto('z', { repoId: 'gone' })] })
  await pushed(a)
  await user.click(area.getByRole('button', { name: 'Editar «A z»' }))
  await user.click(within(screen.getByRole('dialog', { name: 'Editar automatización' })).getByRole('button', { name: 'Guardar' }))
  expect(a.save).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'z', repoId: 'shop' }), false)
}, 30_000)

it('every template can be kept and tried', async () => {
  // AU17: each fills in a form main would take, and «Guardar y probar ahora» runs it there and then.
  const { user, a } = await open()
  const count = document.querySelectorAll('.auto-tpls button').length
  const drafts: AutomationDraft[] = []
  for (let i = 0; i < count; i++) {
    await user.click(document.querySelectorAll<HTMLElement>('.auto-tpls button')[i]!)
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar y probar ahora' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const [draft, andRun] = a.save.mock.lastCall!
    expect(andRun).toBe(true)
    drafts.push(draft)
  }
  expect(new Set(drafts.map((d) => d.name)).size).toBe(count)
  for (const d of drafts) {
    expect(d.name.length).toBeLessThanOrEqual(80)
    if (d.kind === 'ask') expect(d.text!.length).toBeGreaterThan(40)
  }
  expect(drafts.map((d) => d.when)).toEqual([
    { every: 'weekdays', at: 9 }, { every: 'hour' },
    { every: 'weekdays', at: 8 }, { every: 'week', day: 1, at: 9 }, { every: 'week', day: 3, at: 10 }, { every: 'week', day: 4, at: 10 },
    { every: 'week', day: 5, at: 10 }, { every: 'week', day: 5, at: 14 },
    { every: 'week', day: 1, at: 10 }, { every: 'week', day: 2, at: 10 }, { every: 'week', day: 4, at: 9 }, { every: 'week', day: 2, at: 9 },
    { on: 'ci' }, { on: 'merged' }
  ])
  // With nothing to do there is nothing to try.
  await user.click(screen.getByRole('button', { name: 'Nueva automatización' }))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar y probar ahora' })).toHaveProperty('disabled', true)
}, 30_000)

it('an automation names a bot', async () => {
  const { user, a, set, area } = await open()
  const bots = vi.mocked(window.atril.bots)
  const dialog = () => within(screen.getByRole('dialog'))
  // With no bots there is nothing to choose, nor for one that uses the plan.
  await user.click(area.getByRole('button', { name: /^Salud del repo/ }))
  expect(dialog().queryByLabelText('Avisar a un bot')).toBeNull()
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  bots.get.mockResolvedValue({ state: 'ok', bots: [{ id: 'ada', name: 'Ada', waits: [], turns: [] }] })
  await user.click(area.getByRole('button', { name: /^Revisión diaria/ }))
  expect(dialog().queryByLabelText('Avisar a un bot')).toBeNull()
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('button', { name: /^Salud del repo/ }))
  expect(((await dialog().findByLabelText('Avisar a un bot')) as HTMLSelectElement).value).toBe('')
  expect(dialog().getByText('Gratis: lo hace Atril, sin Claude.')).toBeTruthy()
  await user.selectOptions(dialog().getByLabelText('Avisar a un bot'), 'Ada')
  expect(dialog().getByText('Mirar es gratis. Cuando encuentra algo nuevo despierta a Ada, que gasta de su plan. Empieza apagada.')).toBeTruthy()
  await user.clear(dialog().getByLabelText('Qué pedirle'))
  expect(dialog().getByRole('button', { name: 'Guardar' })).toHaveProperty('disabled', true)
  await user.type(dialog().getByLabelText('Qué pedirle'), 'Mira')
  await user.click(dialog().getByRole('button', { name: 'Guardar' }))
  expect(a.save).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'repo', bot: { id: 'ada', name: 'Ada', ask: 'Mira' } }), false)

  // One whose bot is gone keeps it; its run leads to the bot.
  set({ items: [auto('a', { bot: { id: 'otto', name: 'Otto', ask: 'Mira' } })], runs: [run('a', 'found', { lines: ['CI'], botId: 'ada' })] })
  await pushed(a)
  expect(document.querySelector('.auto-list .tag')!.textContent).toBe('Usa el plan de tu bot')
  await user.click(area.getByRole('button', { name: 'Editar «A a»' }))
  await waitFor(() => expect([...(dialog().getByLabelText('Avisar a un bot') as HTMLSelectElement).options].map((o) => o.text)).toEqual(['Ninguno', 'Otto', 'Ada']))
  expect((dialog().getByLabelText('Avisar a un bot') as HTMLSelectElement).value).toBe('otto')
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('tab', { name: 'Ejecuciones' }))
  await user.click(area.getByRole('button', { name: 'Ver al bot' }))
  expect(await screen.findByRole('region', { name: 'Ada' })).toBeTruthy()
}, 30_000)

it('a run leads to its task', async () => {
  const runs = [
    run('a', 'found', { lines: ['Red', 'Clash'] }),
    run('b', 'fine', { repoId: undefined, ms: 125_000 }),
    run('c', 'started', { repoId: 'api', workspaceId: 'w1' }),
    run('d', 'started', { workspaceId: 'gone' }),
    run('e', 'skipped', { lines: ['Llevas gastado un 60 %'] }),
    run('f', 'failed', { repoId: 'api', lines: ['pum'], ms: 100 }),
    run('g', 'running', { ms: undefined })
  ]
  const { user, area } = await open({ runs })
  const tab = (name: string): HTMLElement => area.getByRole('tab', { name })
  expect([tab('Automatizaciones').tabIndex, tab('Ejecuciones').tabIndex]).toEqual([0, -1])
  tab('Automatizaciones').focus()
  await user.keyboard('{ArrowDown}{ArrowRight}')
  expect([document.activeElement, tab('Ejecuciones').getAttribute('aria-selected')]).toEqual([tab('Ejecuciones'), 'true'])
  await user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(tab('Ejecuciones').getAttribute('aria-selected')).toBe('true')

  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.auto-list.runs > li')]
  expect(rows().map((r) => [r.querySelector('.auto-mark')!.textContent, ...[...r.querySelectorAll('.auto-meta > span, .auto-what li, button')].map((e) => e.textContent)])).toEqual([
    ['!', '2 cosas que mirar', 'shop', 'hace 12 min', '12 s', 'Red', 'Clash', 'Crear tarea'],
    ['✓', 'todo bien', 'Todos los proyectos', 'hace 12 min', '2 min'],
    ['·', 'su trabajo está abierto', 'api', 'hace 12 min', '12 s', 'Abrir'],
    ['·', 'su trabajo está abierto', 'shop', 'hace 12 min', '12 s'],
    ['·', 'no ha empezado', 'shop', 'hace 12 min', '12 s', 'Llevas gastado un 60 %'],
    ['!', 'no ha podido acabar', 'api', 'hace 12 min', '1 s', 'pum'],
    ['·', 'Ejecutándose…', 'shop', 'hace 12 min']
  ])
  const filters = within(area.getByRole('group', { name: 'Filtrar las ejecuciones' }))
  expect(filters.getAllByRole('button').map((b) => b.textContent)).toEqual(['Todas', 'Con algo que mirar', 'shop', 'api'])
  const names = (): (string | null)[] => rows().map((r) => r.querySelector('b')!.textContent)
  await user.click(filters.getByRole('button', { name: 'Con algo que mirar' }))
  expect(names()).toEqual(['A a', 'A f'])
  await user.click(filters.getByRole('button', { name: 'api' }))
  expect(names()).toEqual(['A c', 'A f'])
  await user.click(filters.getByRole('button', { name: 'Todas' }))
  expect(names()).toHaveLength(7)

  await user.click(area.getByRole('button', { name: 'Crear tarea' }))
  const task = await screen.findByRole('dialog')
  expect(within(task).getByDisplayValue(/A a:\s+- Red\s+- Clash/)).toBeTruthy()
  expect(within(task).getByDisplayValue('shop')).toBeTruthy()
  await user.click(within(task).getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('button', { name: 'Abrir' }))
  await waitFor(() => expect(document.querySelector('.autos')).toBeNull())
})

it('the limit of the week is in sight', async () => {
  const { user, a, set, area } = await open({ items: [auto('a')] })
  await area.findByRole('list', { name: 'Automatizaciones' })
  expect(area.queryByRole('combobox')).toBeNull()
  set({ items: [auto('a', { kind: 'ask' })], limit: 75, week: 41 })
  await pushed(a)
  const limit = (await area.findByLabelText('Las que usan tu plan se paran cuando tu semana llega al')) as HTMLSelectElement
  expect([limit.value, [...limit.options].map((o) => o.textContent), area.getByText(/Ahora va por el 41 %/) !== null]).toEqual(['75', ['25 %', '50 %', '75 %', '90 %'], true])
  await user.selectOptions(limit, '25 %')
  expect(a.limit).toHaveBeenCalledWith(25)
  set({ items: [auto('a', { kind: 'ask' })], week: null })
  await pushed(a)
  expect(await area.findByText(/No puedo leer cuánto llevas gastado, así que de momento esperan/)).toBeTruthy()
})

it('its notice opens the run', async () => {
  const items = [auto('a')]
  const { user, notice, area } = await open({ items, runs: [run('a', 'found', { lines: ['Red'] }), run('b', 'fine')] })
  await area.findByRole('list', { name: 'Automatizaciones' })
  const lit = (): string | null | undefined => document.querySelector('.auto-list .lit b')?.textContent
  await notice('b')
  expect(lit()).toBe('A b')
  // From another screen too; and coming back by the rail begins at the list.
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  await notice('a')
  await waitFor(() => expect(lit()).toBe('A a'))
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await waitFor(() => expect(document.querySelector('.auto-last')?.textContent).toContain('1 cosa que mirar'))
  // And from its row.
  await user.click(document.querySelector<HTMLElement>('button.auto-last')!)
  expect(lit()).toBe('A a')
})

it('a file that cannot be read is told', async () => {
  const { a, user, set, area } = await open({ aside: 'automations.damaged-1.json' })
  expect(area.getByText(/lo he guardado como automations.damaged-1.json/)).toBeTruthy()
  a.get.mockRejectedValue(new Error('EISDIR'))
  await pushed(a)
  expect((await area.findByRole('alert')).textContent).toContain('No he podido leer tus automatizaciones.')
  set({})
  await user.click(area.getByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(area.queryByRole('alert')).toBeNull())
  await user.click(area.getByRole('tab', { name: 'Ejecuciones' }))
  expect(area.getByText('Aún no se ha ejecutado nada. Aquí verás qué encontró cada una.')).toBeTruthy()
})
