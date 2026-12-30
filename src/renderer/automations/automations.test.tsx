// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import type { Automation, AutomationDraft, AutomationRun, Automations, Notice, NotifyTarget, RepoView } from '../../preload/api'
import { App } from '../App'
import { SCREENS } from '../components/Rail'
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

async function open(data: Partial<Automations> = {}, over: { notices?: Notice[]; repos?: RepoView[] } = {}) {
  const user = userEvent.setup()
  const api = mockApi({ repos: [repo('shop'), repo('api')], workspaces: [workspace('w1', 'shop')], ...over })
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
  return { user, a, set, area, notice, api }
}
const pushed = async (a: { onChange: { mock: { calls: unknown[][] } } }): Promise<void> => act(async () => a.onChange.mock.calls.forEach(([cb]) => (cb as () => void)()))

it('an automation is made from a template and turned on', async () => {
  const { user, a, set, area } = await open()
  expect(area.getByText('0 activas')).toBeTruthy()
  expect(area.getByText('Lo que Atril hace solo mientras está abierto. Nunca fusiona, sube ni publica.')).toBeTruthy()
  // With none there is no empty list, only where to begin.
  expect([area.queryByRole('list', { name: 'Tus automatizaciones' }), area.getByRole('heading', { name: 'Empezar desde una plantilla' }) !== null]).toEqual([null, true])
  // AU17: by what they are for, each saying what it costs.
  const templates = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.auto-tpls button')]
  const groups = [...document.querySelectorAll('#auto-panel section')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.auto-tpls b')].map((b) => b.textContent), new Set([...g.querySelectorAll('.tag')].map((x) => x.textContent))])
  const paid = new Set(['Usa tu plan'])
  expect(groups).toEqual([
    ['Gratis', ['Salud del repo', 'Trabajos atascados', 'Limpiar el disco'], new Set(['Gratis'])],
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
  await user.click(area.getByRole('button', { name: 'Escribir la mía' }))
  await user.click(screen.getByRole('button', { name: 'Mejor pedírselo a un agente' }))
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
  const rows = within(await area.findByRole('list', { name: 'Tus automatizaciones' })).getAllByRole('listitem')
  expect(rows.map((r) => [...r.querySelectorAll('small')].map((e) => e.textContent))).toEqual([
    ['Cada hora', '2 cosas que mirar'],
    ['De lunes a viernes a las 8:00', 'Apagada'],
    ['Cada viernes a las 10:00', 'Sin estrenar'],
    ['Cuando el CI pase a rojo', 'Ejecutándose…']
  ])
  const row = (id: string): Promise<void> => user.click(area.getByRole('button', { name: new RegExp(`^.?A ${id}`) }))
  const about = (): (string | null)[] => [...document.querySelectorAll('.auto-about > span')].map((e) => e.textContent)
  const said: (string | null)[][] = []
  for (const id of ['a', 'b', 'c', 'd']) {
    await row(id)
    said.push(about())
  }
  expect(said).toEqual([
    ['Gratis', 'Cada hora', 'shop'],
    ['Gratis', 'De lunes a viernes a las 8:00', 'Todos los proyectos'],
    ['Usa tu plan', 'Cada viernes a las 10:00', 'shop'],
    ['Gratis', 'Cuando el CI pase a rojo', 'shop']
  ])
  // One that did not start, or could not finish, says why there and then.
  set({ items, runs: [run('n', 'skipped', { automationId: 'c', lines: ['Llevas un 60 %', 'otra'] }), run('f', 'failed', { automationId: 'b', lines: ['Sin red'] }), run('x', 'found', { automationId: 'a', lines: ['Red'] }), run('y', 'running', { automationId: 'd' })] })
  await pushed(a)
  const why: (string | null)[][] = []
  for (const id of ['b', 'c']) {
    await row(id)
    why.push([...document.querySelectorAll('.auto-what li')].map((e) => e.textContent))
  }
  expect(why).toEqual([['Sin red'], ['Llevas un 60 %', 'otra']])
  expect(area.getByText('3 activas')).toBeTruthy()
  await row('b')
  const off = area.getByRole('switch', { name: 'A b' })
  expect(off.getAttribute('aria-checked')).toBe('false')
  await user.click(off)
  await row('a')
  expect(area.getByRole('switch', { name: 'A a' }).getAttribute('aria-checked')).toBe('true')
  await user.click(area.getByRole('switch', { name: 'A a' }))
  expect(a.turn.mock.calls).toEqual([['b', true], ['a', false]])
  await row('d')
  expect(area.getByRole('button', { name: 'Ejecutar «A d» ahora' })).toHaveProperty('disabled', true)
  await row('c')
  a.run.mockResolvedValueOnce({ error: 'Ya se está ejecutando.' }).mockRejectedValueOnce(new Error('pum'))
  await user.click(area.getByRole('button', { name: 'Ejecutar «A c» ahora' }))
  expect(a.run).toHaveBeenLastCalledWith('c')
  expect((await area.findByRole('alert')).textContent).toBe('Ya se está ejecutando.Cerrar aviso')
  await user.click(area.getByRole('button', { name: 'Ejecutar «A c» ahora' }))
  await waitFor(() => expect(area.getByRole('alert').textContent).toContain('No he podido guardar la automatización.'))
  await user.click(area.getByRole('button', { name: 'Cerrar aviso' }))
  expect(area.queryByRole('alert')).toBeNull()

  // Edited as it is, and deleted once it is asked.
  await user.click(area.getByRole('button', { name: 'Editar «A c»' }))
  const edit = within(screen.getByRole('dialog', { name: 'Editar automatización' }))
  await user.click(edit.getByRole('button', { name: 'Guardar' }))
  expect(a.save).toHaveBeenLastCalledWith({ id: 'c', name: 'A c', kind: 'ask', repoId: 'shop', when: { every: 'week', day: 5, at: 10 }, text: 'Mira' }, false)
  await row('a')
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

it('each one says when it runs', async () => {
  const { area } = await open({ items: [auto('a', { when: { on: 'merged' } }), auto('b', { when: { on: 'ci' } }), auto('c')] })
  const listed = await area.findByRole('list', { name: 'Tus automatizaciones' })
  expect(within(listed).getAllByRole('listitem')).toHaveLength(3)
  expect(['Al fusionar una MR', 'Cuando el CI pase a rojo', 'Cada hora'].map((x) => within(listed).getAllByRole('listitem').findIndex((m) => m.textContent!.includes(x)))).toEqual([0, 1, 2])
})

it('each template says what it does', async () => {
  await open()
  expect([...document.querySelectorAll('.auto-tpls button')].map((b) => b.querySelector('span')!.textContent)).toEqual([
    'Dependencias de npm y Composer con fallos de seguridad y MR tuyas en rojo, con conflictos o paradas',
    'Agentes que te esperan, commits que solo están en este Mac y carpetas olvidadas',
    'Cachés, compilaciones viejas e instantáneas que las herramientas vuelven a hacer solas',
    'Busca fallos en lo fusionado desde el último día de trabajo',
    'Secretos, permisos y datos que entran sin comprobar',
    'Los tres sitios donde más vale una prueba',
    'Consultas repetidas, cargas grandes y pantallas lentas',
    'Qué entra en la próxima versión y qué riesgo tiene',
    'Para contarla el viernes al equipo',
    'Cuáles merecen la pena y qué rompe cada una',
    'Lo que dice la documentación y el código ya no hace',
    'Ficheros, funciones y dependencias que sobran',
    'Los TODO del código, primero los que importan',
    'Lee el fallo y dice qué cambiar',
    'Qué vigilar y a quién avisar'
  ])
})

it('the form says what is wrong and waits for its answer', async () => {
  const { user, a, area, set } = await open()
  const form = () => within(screen.getByRole('dialog'))
  const save = (): HTMLButtonElement => form().getByRole('button', { name: 'Guardar' })
  const texts = (el: HTMLElement): (string | null)[] => [...(el as HTMLSelectElement).options].map((o) => o.textContent)
  await user.click(area.getByRole('button', { name: 'Escribir la mía' }))
  await user.click(screen.getByRole('button', { name: 'Mejor pedírselo a un agente' }))
  expect(screen.getByRole('dialog').tabIndex).toBe(-1)
  expect(form().getByText(/Usa tu plan/).textContent).toBe('Usa tu plan de Claude: se abre un agente en un trabajo aparte, lee y te cuenta. Empieza apagada.')
  const days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'].map((d) => `Cada ${d}`)
  expect(texts(form().getByLabelText('Cuándo'))).toEqual(['Cada hora', 'De lunes a viernes', ...days, 'Cada varios días', 'Al fusionar una MR', 'Cuando el CI pase a rojo'])
  // Spaces are neither a name nor something to do.
  await user.type(form().getByLabelText('Nombre'), ' ')
  await user.type(form().getByLabelText('Qué tiene que hacer'), 'Mira')
  expect(save().disabled).toBe(true)
  await user.type(form().getByLabelText('Nombre'), 'Mía')
  expect(save().disabled).toBe(false)
  await user.clear(form().getByLabelText('Qué tiene que hacer'))
  await user.type(form().getByLabelText('Qué tiene que hacer'), '  ')
  expect(save().disabled).toBe(true)
  await user.type(form().getByLabelText('Qué tiene que hacer'), 'Mira')

  const invalid = (): (string | null)[] => ['Nombre', 'Qué tiene que hacer', 'Proyecto'].map((l) => form().getByLabelText(l).getAttribute('aria-invalid'))
  for (const [field, marks] of [['name', ['true', null, null]], ['text', [null, 'true', null]], ['repoId', [null, null, 'true']]] as const) {
    a.save.mockResolvedValueOnce({ error: 'No.', field })
    await user.click(save())
    await waitFor(() => expect(invalid()).toEqual(marks))
  }
  a.save.mockRejectedValueOnce(new Error('EACCES'))
  await user.click(save())
  await waitFor(() => expect(form().getByRole('alert').querySelector('code')?.textContent).toBe('EACCES'))
  // While it is being saved nothing is said and nothing can be pressed twice; the page does not reload.
  let end!: (r: { ok: true }) => void
  a.save.mockReturnValueOnce(new Promise((r) => (end = r)))
  let reloads = true
  act(() => void (reloads = fireEvent.submit(document.querySelector('.auto-dlg form')!)))
  expect([reloads, form().queryByRole('alert'), save().disabled]).toEqual([false, null, true])
  await act(async () => end({ ok: true }))
  expect(screen.queryByRole('dialog')).toBeNull()

  // One of a second project keeps it, and what is deleted is named.
  set({ items: [auto('a', { repoId: 'api' }), auto('s', { kind: 'stuck', repoId: undefined }), auto('q', { kind: 'ask', text: 'Mira' })] })
  await pushed(a)
  await user.click(area.getByRole('button', { name: /^.?A a/ }))
  await user.click(area.getByRole('button', { name: 'Editar «A a»' }))
  await user.click(save())
  expect(a.save).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'a', repoId: 'api' }), false)
  await user.click(area.getByRole('button', { name: /^.?A s/ }))
  await user.click(area.getByRole('button', { name: 'Editar «A s»' }))
  expect(texts(form().getByLabelText('Cuándo'))).toEqual(['Cada hora', 'De lunes a viernes', ...days, 'Cada varios días'])
  await user.click(form().getByRole('button', { name: 'Borrar…' }))
  expect(form().getByRole('group', { name: '¿Borrar «A s»?' }).textContent).toContain('¿Borrarla? Lo que encontró se queda.')
  await user.keyboard('{Escape}')
  await user.click(area.getByRole('button', { name: /^.?A q/ }))
  await user.click(area.getByRole('button', { name: 'Editar «A q»' }))
  expect(form().getByText(/Usa tu plan/).textContent).toBe('Usa tu plan de Claude: se abre un agente en un trabajo aparte, lee y te cuenta.')
}, 30_000)

it('without projects the form still opens', async () => {
  const { user, a, area } = await open({}, { repos: [] })
  await user.click(area.getByRole('button', { name: /^Salud del repo/ }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' }))
  // Main says which one is missing.
  expect(a.save).toHaveBeenLastCalledWith({ name: 'Salud del repo', kind: 'repo', when: { every: 'weekdays', at: 9 } }, false)
})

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
    { every: 'weekdays', at: 9 }, { every: 'hour' }, { every: 'days', days: 7, at: 10 },
    { every: 'weekdays', at: 8 }, { every: 'week', day: 1, at: 9 }, { every: 'week', day: 3, at: 10 }, { every: 'week', day: 4, at: 10 },
    { every: 'week', day: 5, at: 10 }, { every: 'week', day: 5, at: 14 },
    { every: 'week', day: 1, at: 10 }, { every: 'week', day: 2, at: 10 }, { every: 'week', day: 4, at: 9 }, { every: 'week', day: 2, at: 9 },
    { on: 'ci' }, { on: 'merged' }
  ])
  // With nothing to do there is nothing to try.
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await user.click(screen.getByRole('button', { name: 'Mejor pedírselo a un agente' }))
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
  const what = (): HTMLTextAreaElement => dialog().getByLabelText('Qué pedirle')
  expect(what().value).toBe('Mira por qué pasa y dime qué harías. No cambies nada.')
  expect(dialog().getByText('Mirar es gratis. Cuando encuentra algo nuevo despierta a Ada, que gasta de su plan. Empieza apagada.')).toBeTruthy()
  await user.clear(dialog().getByLabelText('Qué pedirle'))
  const save = (): HTMLButtonElement => dialog().getByRole('button', { name: 'Guardar' })
  await user.type(what(), ' ')
  expect(save().disabled).toBe(true)
  // With nobody to ask it does not matter.
  await user.selectOptions(dialog().getByLabelText('Avisar a un bot'), 'Ninguno')
  expect(save().disabled).toBe(false)
  await user.selectOptions(dialog().getByLabelText('Avisar a un bot'), 'Ada')
  await user.clear(what())
  await user.type(what(), 'Mira')
  a.save.mockResolvedValueOnce({ error: 'Di qué pedirle al bot, en 2000 caracteres como mucho.', field: 'bot' })
  await user.click(save())
  await dialog().findByRole('alert')
  expect(what().getAttribute('aria-invalid')).toBe('true')
  await user.click(save())
  expect(a.save).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'repo', bot: { id: 'ada', name: 'Ada', ask: 'Mira' } }), false)

  // One whose bot is gone keeps it; its run leads to the bot.
  set({ items: [auto('a', { bot: { id: 'otto', name: 'Otto', ask: 'Mira' } })], runs: [run('a', 'found', { lines: ['CI'], botId: 'ada' })] })
  await pushed(a)
  await user.click(area.getByRole('button', { name: /^.?A a/ }))
  expect(document.querySelector('.auto-about .tag')!.textContent).toBe('Usa el plan de tu bot')
  await user.click(area.getByRole('button', { name: 'Editar «A a»' }))
  await waitFor(() => expect([...(dialog().getByLabelText('Avisar a un bot') as HTMLSelectElement).options].map((o) => o.text)).toEqual(['Ninguno', 'Otto', 'Ada']))
  expect((dialog().getByLabelText('Avisar a un bot') as HTMLSelectElement).value).toBe('otto')
  // Turned off only when who is asked, or what, is another.
  const off = (): boolean => dialog().queryByText(/Empieza apagada\.$/) !== null
  expect(off()).toBe(false)
  await user.type(what(), '!')
  expect(off()).toBe(true)
  await user.type(what(), '{Backspace}')
  expect(off()).toBe(false)
  await user.selectOptions(dialog().getByLabelText('Avisar a un bot'), 'Ada')
  expect(off()).toBe(true)
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await user.click(dialog().getByRole('button', { name: 'Descartar cambios' }))
  // One that asked nobody.
  set({ items: [auto('b')] })
  await pushed(a)
  await user.click(area.getByRole('button', { name: 'Editar «A b»' }))
  await user.selectOptions(await dialog().findByLabelText('Avisar a un bot'), 'Ada')
  expect(off()).toBe(true)
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await user.click(dialog().getByRole('button', { name: 'Descartar cambios' }))
  set({ items: [auto('a', { bot: { id: 'otto', name: 'Otto', ask: 'Mira' } })], runs: [run('a', 'found', { lines: ['CI'], botId: 'ada' })] })
  await pushed(a)
  // One that is still there is not said twice, and goes by its name of now.
  bots.get.mockResolvedValue({ state: 'ok', bots: [{ id: 'ada', name: 'Ada', waits: [], turns: [] }, { id: 'otto', name: 'Otto 2', waits: [], turns: [] }] })
  await user.click(area.getByRole('button', { name: 'Editar «A a»' }))
  await waitFor(() => expect([...(dialog().getByLabelText('Avisar a un bot') as HTMLSelectElement).options].map((o) => o.text)).toEqual(['Ninguno', 'Ada', 'Otto 2']))
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  await user.click(area.getByRole('button', { name: 'Ver al bot' }))
  expect(await screen.findByRole('region', { name: 'Ada' })).toBeTruthy()
}, 30_000)

it('a run leads to its task', async () => {
  const runs = [
    run('a', 'found', { lines: ['Red', 'Clash'] }),
    run('b', 'fine', { repoId: undefined, ms: 125_000 }),
    run('c', 'started', { repoId: 'api', workspaceId: 'w1', ms: 60_000 }),
    run('d', 'started', { workspaceId: 'gone' }),
    run('e', 'skipped', { lines: ['Llevas gastado un 60 %'] }),
    run('f', 'failed', { repoId: 'api', lines: ['pum'], ms: 100 }),
    run('g', 'running', { ms: undefined })
  ]
  const { user, area, api } = await open({ runs })
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  // The templates belong to another row.
  expect(area.queryByText('Empezar desde una plantilla')).toBeNull()

  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.auto-list.runs > li')]
  expect(rows().map((r) => [r.querySelector('.auto-mark')!.textContent, ...[...r.querySelectorAll('.auto-meta > span, .auto-what li, button')].map((e) => e.textContent)])).toEqual([
    ['!', '2 cosas que mirar', 'shop', 'hace 12 min', '12 s', 'Red', 'Clash', 'Crear tarea'],
    ['✓', 'todo bien', 'Todos los proyectos', 'hace 12 min', '2 min'],
    ['·', 'su trabajo está abierto', 'api', 'hace 12 min', '1 min', 'Abrir'],
    ['·', 'su trabajo está abierto', 'shop', 'hace 12 min', '12 s'],
    ['·', 'no ha empezado', 'shop', 'hace 12 min', '12 s', 'Llevas gastado un 60 %'],
    ['!', 'no ha podido acabar', 'api', 'hace 12 min', '1 s', 'pum'],
    ['·', 'Ejecutándose…', 'shop', 'hace 12 min']
  ])
  expect(area.getByRole('list', { name: 'Ejecuciones' })).toBeTruthy()
  // Red is only for what has to be looked at, and there is no list where nothing was said.
  expect(rows().map((r) => [r.querySelector('.auto-mark')!.className, r.querySelector('.auto-meta > span')!.className, r.querySelector('.auto-what ul') !== null, r.className])).toEqual(
    runs.map((r) => (['found', 'failed'].includes(r.state) ? ['auto-mark wrong', 'wrong', true, ''] : ['auto-mark', '', r.lines.length > 0, '']))
  )
  const filters = within(area.getByRole('group', { name: 'Filtrar las ejecuciones' }))
  expect(filters.getAllByRole('button').map((b) => b.textContent)).toEqual(['Todas', 'Con algo que mirar', 'shop', 'api'])
  const names = (): (string | null)[] => rows().map((r) => r.querySelector('b')!.textContent)
  await user.click(filters.getByRole('button', { name: 'Con algo que mirar' }))
  expect(names()).toEqual(['A a', 'A f'])
  expect(filters.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
  await user.click(filters.getByRole('button', { name: 'api' }))
  expect(names()).toEqual(['A c', 'A f'])
  await user.click(filters.getByRole('button', { name: 'Todas' }))
  expect(names()).toHaveLength(7)

  await user.click(area.getByRole('button', { name: 'Crear tarea' }))
  const task = await screen.findByRole('dialog')
  expect(within(task).getByDisplayValue(/A a:\s+- Red\s+- Clash/)).toBeTruthy()
  expect(within(task).getByDisplayValue('shop')).toBeTruthy()
  await user.click(within(task).getByRole('button', { name: 'Cancelar' }))
  // The next task begins blank.
  act(() => api.menu({ kind: 'palette' }))
  await user.keyboard('nueva tarea{Enter}')
  expect((await screen.findByRole('dialog', { name: 'Nueva tarea' })).textContent).not.toContain('Clash')
  expect(within(screen.getByRole('dialog')).queryByDisplayValue(/Clash/)).toBeNull()
  await user.keyboard('{Escape}')
  await user.click(area.getByRole('button', { name: 'Abrir' }))
  await waitFor(() => expect(document.querySelector('.autos')).toBeNull())
})

it('a clean of the disk offers no task', async () => {
  const clean = [{ id: 'npm', text: 'Caché de npm', size: 2e9 }]
  const { user, area } = await open({ runs: [run('h', 'found', { repoId: undefined, clean, lines: ['Caché de npm: 2,0 GB'] })] })
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  expect((await area.findByRole('list', { name: 'Ejecuciones' })).textContent).toContain('Caché de npm: 2,0 GB')
  expect(area.queryByRole('button', { name: 'Crear tarea' })).toBeNull()
})

it('a long run fits in a task and a filter with nothing says so', async () => {
  const { user, area, a, set } = await open({ runs: [run('a', 'found', { lines: ['x'.repeat(2500)] })] })
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  await user.click(area.getByRole('button', { name: 'Crear tarea' }))
  expect((within(await screen.findByRole('dialog')).getByDisplayValue(/^A a:/) as HTMLTextAreaElement).value).toHaveLength(2000)
  await user.keyboard('{Escape}')
  set({ runs: [run('b', 'fine')] })
  await pushed(a)
  expect(area.queryByText('Nada así.')).toBeNull()
  await user.click(area.getByRole('button', { name: 'Con algo que mirar' }))
  expect(area.getByText('Nada así.')).toBeTruthy()
  // With no runs at all there is nothing to filter.
  set({ runs: [] })
  await pushed(a)
  expect(area.queryByRole('group', { name: 'Filtrar las ejecuciones' })).toBeNull()
})

it('the limit of the week is in sight', async () => {
  const { user, a, set, area } = await open({ items: [auto('a')] })
  await area.findByRole('list', { name: 'Tus automatizaciones' })
  expect(area.queryByRole('combobox')).toBeNull()
  set({ items: [auto('a', { kind: 'ask' }), auto('b')], limit: 75, week: 41 })
  await pushed(a)
  const limit = (await area.findByLabelText('Las que usan tu plan se paran cuando tu semana llega al')) as HTMLSelectElement
  expect([limit.value, [...limit.options].map((o) => o.textContent), area.getByText(/Ahora va por el 41 %/) !== null]).toEqual(['75', ['25 %', '50 %', '75 %', '90 %'], true])
  expect(document.querySelector('.auto-limit')!.textContent).toBe('Las que usan tu plan se paran cuando tu semana llega al 25 %50 %75 %90 % Ahora va por el 41 %.')
  await user.selectOptions(limit, '25 %')
  expect(a.limit).toHaveBeenCalledWith(25)
  set({ items: [auto('a', { kind: 'ask' })], week: null })
  await pushed(a)
  expect(await area.findByText(/No puedo leer cuánto llevas gastado, así que de momento esperan/)).toBeTruthy()
  // On «En fila» too, whatever the automations are.
  set({ items: [auto('b')], limit: 90 })
  await pushed(a)
  expect(area.queryByRole('combobox')).toBeNull()
  await user.click(area.getByRole('button', { name: /En fila$/ }))
  expect(((await area.findByRole('combobox')) as HTMLSelectElement).value).toBe('90')
})

it('its notice opens the run', async () => {
  const items = [auto('a'), auto('z')]
  const had = Element.prototype.scrollIntoView
  const seen: unknown[] = []
  Element.prototype.scrollIntoView = function (this: Element, how?: unknown) {
    if (this.closest('.auto-list')) seen.push([this.querySelector('b, .auto-fold')!.textContent, how])
    return undefined as never
  }
  onTestFinished(() => void (Element.prototype.scrollIntoView = had))
  const ago = Date.now() - 2 * 3_600_000
  const runs = [run('a', 'found', { lines: ['Red'] }), run('older', 'fine', { automationId: 'a', at: ago }), run('b', 'fine'), run('z', 'fine')]
  const { user, notice, area, a, set } = await open({ items, runs }, { notices: [{ id: 'n', kind: 'auto', title: 'Salud', detail: 'Red\nClash', at: Date.now(), read: false, vars: { run: 'b' } }] })
  await area.findByRole('list', { name: 'Tus automatizaciones' })
  const lit = (): string | null | undefined => document.querySelector('.auto-list .lit')?.querySelector('b, .auto-fold')?.textContent
  const current = (): string | null | undefined => document.querySelector('.auto-rows [aria-current] b')?.textContent
  // Its automation is gone: all the runs, with it marked.
  await notice('b')
  expect([current(), lit(), document.querySelectorAll('.auto-list .lit').length, seen]).toEqual(['Todas las ejecuciones', 'A b', 1, [['A b', { block: 'center' }]]])
  // What comes later does not move the page again.
  set({ items, runs })
  await pushed(a)
  expect(seen).toHaveLength(1)
  // In its automation, that run open: also one that is not the newest.
  await notice('older')
  await waitFor(() => expect(current()).toBe('A a'))
  expect([lit(), document.querySelector('.lit .auto-fold')!.getAttribute('aria-expanded'), document.querySelector('.lit .auto-meta')!.textContent, seen.at(-1)]).toEqual(['hace 2 h · todo bien', 'true', 'shop12 s', ['hace 2 h · todo bien', { block: 'center' }]])
  // Choosing a row is not about that run any more.
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  expect(lit()).toBeUndefined()
  // A run that is no longer kept: all of them.
  await user.click(area.getByRole('button', { name: /^.?A z/ }))
  await user.click(area.getByRole('button', { name: 'Editar «A z»' }))
  await user.keyboard('{Escape}')
  await notice('lost')
  await waitFor(() => expect(current()).toBe('Todas las ejecuciones'))
  expect(lit()).toBeUndefined()
  // Whatever it was filtered by.
  await user.click(area.getByRole('button', { name: 'Con algo que mirar' }))
  await notice('z')
  await waitFor(() => expect(current()).toBe('A z'))
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  await notice('b')
  await waitFor(() => expect(lit()).toBe('A b'))
  // From another screen too; and coming back by the rail begins where it opens by itself.
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  await notice('z')
  await waitFor(() => expect(lit()).toBe('A z'))
  expect([current(), seen.at(-1)]).toEqual(['A z', ['A z', { block: 'center' }]])
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await waitFor(() => expect(current()).toBe('A a'))
  expect(document.querySelector('.auto-list .lit')).toBeNull()
  expect(document.querySelector('.auto-rows small.wrong')!.textContent).toBe('1 cosa que mirar')
  const acts = [...document.querySelectorAll('.auto-pane .btn')].map((b) => b.textContent)
  expect(acts).toEqual(['Ejecutar ahora', 'Editar', 'Crear tarea'])
  expect(document.querySelector('.autos .where')!.textContent).toBe('2 activas')

  // And from the list of notices, which says it in one line.
  await user.click(screen.getByRole('button', { name: /^Avisos/ }))
  const row = within(screen.getByRole('list', { name: 'Avisos' })).getByRole('button', { name: /Salud/ })
  expect([row.textContent!.startsWith('Automatización'), row.textContent!.includes('Red · Clash')]).toEqual([true, true])
  await user.click(row)
  await waitFor(() => expect(lit()).toBe('A b'))
  // A work an automation opens is in the sidebar at once.
  window.atril.workspaces.list = async () => [workspace('w1', 'shop'), workspace('w9', 'auto-diaria')]
  await pushed(a)
  expect((await screen.findAllByText('auto-diaria')).length).toBeGreaterThan(0)
})

it('each screen can be opened by its name', async () => {
  // The photographs ask for them so; each has its drawing in the rail.
  for (const name of SCREENS) {
    // With every section there is (W1802).
    mockApi({ repos: [repo('shop')] }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
    window.atril.snapshotView = async () => name
    render(<App />)
    // The rail is drawn before the choice is read, without Batuta: it is looked at anew each time.
    const buttons = await waitFor(() => {
      const all = [...document.querySelectorAll('.rail button')]
      expect(all.findIndex((b) => b.getAttribute('aria-current'))).toBe(SCREENS.indexOf(name))
      expect(all.length).toBeGreaterThanOrEqual(SCREENS.length)
      return all
    })
    expect(buttons.map((b) => b.querySelector('svg')!.innerHTML.length > 10)).toEqual(SCREENS.map(() => true))
    await act(async () => undefined)
    cleanup()
  }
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
  await user.click(area.getByRole('button', { name: /Todas las ejecuciones$/ }))
  expect(area.getByText('Aún no se ha ejecutado nada. Aquí verás qué encontró cada una.')).toBeTruthy()
})
