// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationRun, RepoView, ScriptWritten } from '../../preload/api'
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
const kept: Automation = { id: 's1', name: 'Pagos', kind: 'script', repoId: 'shop', when: { every: 'hour' }, text: 'Avisa si falla', script: 'echo hola', on: false, since: 0 }
async function open(items: Automation[] = [], runs: AutomationRun[] = []) {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop'), repo('api')] })
  const a = vi.mocked(window.atril.automations)
  a.get.mockResolvedValue({ items, runs, limit: 50, week: 10 })
  a.save.mockResolvedValue({ ok: true, id: 'new' })
  a.approve.mockResolvedValue({ ok: true })
  a.tryScript.mockResolvedValue({ ok: true, lines: [] })
  a.writeScript.mockResolvedValue({ script: 'echo de Claude' })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  await screen.findByRole('heading', { name: 'Automatizaciones' })
  await waitFor(() => expect(screen.getByText(/activas?$/)).toBeTruthy())
  return { user, a }
}
const form = () => within(screen.getByRole('dialog'))
const button = (name: string): HTMLButtonElement => form().getByRole<HTMLButtonElement>('button', { name })
const fill = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.type(form().getByLabelText('Nombre'), 'Pagos')
  await user.type(form().getByLabelText('Qué hay que vigilar'), 'Avisa si falla')
  await user.type(form().getByLabelText('El script'), 'echo hola')
}
const draft = { name: 'Pagos', kind: 'script', repoId: 'shop', when: { every: 'hour' }, text: 'Avisa si falla', script: 'echo hola' }

it('it is read, tried and approved in order', async () => {
  const { user, a } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  expect([...screen.getByRole('dialog').querySelectorAll('label')].map((l) => l.firstChild!.textContent)).toEqual(['Nombre', 'Qué hay que vigilar', 'El script', 'Proyecto', 'Cuándo', 'Si encuentra algo'])
  expect(form().getByText('Cada línea que escriba es un aviso; si no escribe nada, todo va bien. Se ejecuta en este Mac con tus permisos.')).toBeTruthy()
  expect(form().getByText('Gratis: el script mira solo, sin Claude. No se ejecuta hasta que lo apruebes, y si cambia hay que aprobarlo otra vez. Se ejecuta en este Mac con tus permisos.')).toBeTruthy()
  expect([button('Probar ahora').disabled, button('Guardar').disabled, button('Aprobar y encender').disabled, form().queryByRole('button', { name: 'Guardar y probar ahora' })]).toEqual([true, true, true, null])
  await fill(user)
  // Tried: the text in sight, and nothing is kept.
  await user.click(button('Probar ahora'))
  expect(a.tryScript).toHaveBeenLastCalledWith('shop', 'echo hola')
  expect((await form().findByRole('status')).textContent).toBe('Funciona y no ha encontrado nada.')
  a.tryScript.mockResolvedValue({ ok: true, lines: ['uno', 'dos'] })
  await user.click(button('Probar ahora'))
  await waitFor(() => expect(form().getByRole('status').textContent).toBe('Funciona y te avisaría de esto:unodos'))
  a.tryScript.mockResolvedValue({ ok: false, lines: ['no hay red'] })
  await user.click(button('Probar ahora'))
  await waitFor(() => expect(form().getByRole('status').textContent).toBe('Ha fallado:no hay red'))
  // Another text has not been tried.
  await user.type(form().getByLabelText('El script'), '!')
  expect(form().queryByRole('status')).toBeNull()
  await user.type(form().getByLabelText('El script'), '{Backspace}')
  a.tryScript.mockResolvedValue({ error: 'Escribe el script' })
  await user.click(button('Probar ahora'))
  expect(await form().findByText('Escribe el script')).toBeTruthy()
  a.tryScript.mockRejectedValue(new Error('roto'))
  await user.click(button('Probar ahora'))
  expect(await form().findByText('No he podido probar el script.')).toBeTruthy()
  expect([a.save.mock.calls, a.approve.mock.calls]).toEqual([[], []])
  // Kept without the spaces around it, so approved without them.
  await user.type(form().getByLabelText('Qué hay que vigilar'), '{Enter}')
  await user.click(button('Aprobar y encender'))
  expect(a.save).toHaveBeenLastCalledWith(draft, false)
  expect(a.approve).toHaveBeenLastCalledWith('new', draft)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('kept without approving it waits, and says so', async () => {
  const { user, a } = await open([kept])
  const row = screen.getByRole('list', { name: 'Tus automatizaciones' })
  expect(within(row).getByRole('button').textContent).toContain('Espera tu aprobación')
  expect(within(row).queryByText('Apagada')).toBeNull()
  const pane = within(document.querySelector<HTMLElement>('.auto-pane')!)
  expect([pane.queryByRole('switch'), pane.queryByRole('button', { name: 'Ejecutar «Pagos» ahora' }), pane.getByText('Gratis') !== null, document.querySelector('.auto-limit')]).toEqual([null, null, true, null])
  expect(pane.getByText('Espera tu aprobación: no se ejecuta hasta que leas su script.')).toBeTruthy()
  await user.click(pane.getByRole('button', { name: 'Leer y aprobar' }))
  expect(form().getByLabelText<HTMLTextAreaElement>('El script').value).toBe('echo hola')
  await user.click(button('Guardar'))
  expect([a.save.mock.lastCall, a.approve.mock.calls]).toEqual([[{ ...draft, id: 's1' }, false], []])
  // Refused, it is told and the form stays; pressed again it is the same one.
  await user.click(await pane.findByRole('button', { name: 'Leer y aprobar' }))
  a.save.mockResolvedValue({ ok: true })
  a.approve.mockResolvedValueOnce({ error: 'Ha cambiado' })
  a.get.mockResolvedValue({ items: [{ ...kept, repoId: 'api', text: 'Otra cosa', script: 'echo otro', opens: true }], runs: [], limit: 50, week: 10 })
  await user.click(button('Aprobar y encender'))
  expect(await form().findByText('Ha cambiado')).toBeTruthy()
  // What is kept now is in sight, to be read again.
  await waitFor(() => expect(['El script', 'Qué hay que vigilar', 'Proyecto', 'Si encuentra algo'].map((l) => form().getByLabelText<HTMLInputElement>(l).value)).toEqual(['echo otro', 'Otra cosa', 'api', '!claude']))
  await user.click(button('Aprobar y encender'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(a.approve.mock.calls.map(([id]) => id)).toEqual(['s1', 's1'])
})

it('a new one refused at the yes is not made twice', async () => {
  const { user, a } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await fill(user)
  a.approve.mockResolvedValueOnce({ error: 'Ha cambiado' })
  await user.click(button('Aprobar y encender'))
  await form().findByText('Ha cambiado')
  await user.click(button('Aprobar y encender'))
  await waitFor(() => expect(a.save).toHaveBeenCalledTimes(2))
  expect(a.save.mock.calls.map(([d]) => d.id)).toEqual([undefined, 'new'])
  // What is not kept is not approved.
  cleanup()
  const again = await open()
  await again.user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await fill(again.user)
  again.a.save.mockResolvedValue({ error: 'Sin nombre', field: 'name' })
  await again.user.click(button('Aprobar y encender'))
  await form().findByText('Sin nombre')
  expect(again.a.approve).not.toHaveBeenCalled()
})

it('an approved one is as the others', async () => {
  await open([{ ...kept, approved: true, on: true, bot: { id: 'b', name: 'Vigía', ask: 'Mira' } }])
  const pane = within(document.querySelector<HTMLElement>('.auto-pane')!)
  expect([pane.getByRole('switch').getAttribute('aria-checked'), pane.queryByRole('button', { name: 'Leer y aprobar' }), pane.getByText('Usa el plan de tu bot') !== null]).toEqual(['true', null, true])
  expect(pane.getByRole('button', { name: 'Ejecutar «Pagos» ahora' })).toBeTruthy()
})

it('a script is the first choice', async () => {
  const { user } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  expect(form().getByLabelText('El script')).toBeTruthy()
  expect(form().getByText('Para lo que un script no puede juzgar. Gasta de tu plan cada vez que se ejecuta.')).toBeTruthy()
  await user.click(button('Mejor pedírselo a un agente'))
  expect([form().queryByLabelText('El script'), form().getByLabelText('Qué tiene que hacer') !== null, form().queryByRole('button', { name: 'Mejor pedírselo a un agente' })]).toEqual([null, true, null])
  // One already kept stays what it is.
  cleanup()
  const again = await open([kept])
  await again.user.click(screen.getByRole('button', { name: 'Leer y aprobar' }))
  expect(form().queryByRole('button', { name: 'Mejor pedírselo a un agente' })).toBeNull()
})

it('Claude writes it, and it can be undone', async () => {
  const { user, a } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  const text = (): string => form().getByLabelText<HTMLTextAreaElement>('El script').value
  expect(button('Escribirlo con Claude').disabled).toBe(true)
  await user.type(form().getByLabelText('Qué hay que vigilar'), 'Avisa si falla')
  let end!: (r: ScriptWritten) => void
  a.writeScript.mockReturnValueOnce(new Promise((r) => (end = r)))
  await user.click(button('Escribirlo con Claude'))
  expect(a.writeScript).toHaveBeenLastCalledWith({ repoId: 'shop', text: 'Avisa si falla' })
  // While it writes nothing else can be pressed, and what it would replace is not typed in.
  expect([button('Claude lo está escribiendo…').disabled, form().getByLabelText<HTMLTextAreaElement>('El script').readOnly]).toEqual([true, true])
  end({ script: 'echo uno' })
  await waitFor(() => expect(text()).toBe('echo uno'))
  expect(form().getByText('Lo ha escrito Claude: léelo y pruébalo antes de aprobarlo.')).toBeTruthy()
  // Nothing of it runs or is approved by itself.
  expect([a.tryScript.mock.calls, a.save.mock.calls, a.approve.mock.calls]).toEqual([[], [], []])
  // While the form is open, also after a word of one's own.
  await user.type(form().getByLabelText('El script'), '!')
  await user.click(button('Deshacer'))
  expect([text(), form().queryByRole('button', { name: 'Deshacer' })]).toEqual(['', null])
  // What does not come leaves the text there was.
  await user.type(form().getByLabelText('El script'), 'echo mio')
  a.writeScript.mockResolvedValueOnce({ error: 'Claude no ha respondido a tiempo.', detail: 'timeout' })
  await user.click(button('Escribirlo con Claude'))
  expect(await form().findByText('Claude no ha respondido a tiempo.')).toBeTruthy()
  a.writeScript.mockRejectedValueOnce(new Error('roto'))
  await user.click(button('Escribirlo con Claude'))
  expect(await form().findByText('No he podido pedírselo a Claude.')).toBeTruthy()
  expect([text(), form().queryByRole('button', { name: 'Deshacer' })]).toEqual(['echo mio', null])
})

it('Claude mends one that fails', async () => {
  const bad = { id: 'r1', automationId: 's1', name: 'Pagos', repoId: 'shop', at: Date.now(), ms: 5, state: 'failed', lines: ['Ha fallado 3 veces seguidas, así que la he apagado.', 'no hay red'] } as AutomationRun
  const { user, a } = await open([{ ...kept, approved: true }], [bad])
  const pane = within(document.querySelector<HTMLElement>('.auto-pane')!)
  await user.click(pane.getByRole('button', { name: 'Arreglarlo con Claude' }))
  expect(a.writeScript.mock.calls).toEqual([[{ repoId: 'shop', text: 'Avisa si falla', script: 'echo hola', error: bad.lines.join('\n') }]])
  await waitFor(() => expect(form().getByLabelText<HTMLTextAreaElement>('El script').value).toBe('echo de Claude'))
  // In the form, one that has just failed when tried.
  a.tryScript.mockResolvedValue({ ok: false, lines: ['mal', 'peor'] })
  await user.click(button('Probar ahora'))
  await user.click(await form().findByRole('button', { name: 'Arreglarlo con Claude' }))
  expect(a.writeScript).toHaveBeenLastCalledWith({ repoId: 'shop', text: 'Avisa si falla', script: 'echo de Claude', error: 'mal\npeor' })
  expect(a.writeScript).toHaveBeenCalledTimes(2)
})

it('only a script that failed is mended', async () => {
  const run = { id: 'r1', automationId: 's1', name: 'Pagos', at: 1, ms: 5, state: 'found', lines: ['x'] } as AutomationRun
  await open([{ ...kept, approved: true }], [run])
  expect(screen.queryByRole('button', { name: 'Arreglarlo con Claude' })).toBeNull()
  cleanup()
  await open([{ ...kept, kind: 'repo', on: true }], [{ ...run, state: 'failed' }])
  expect(screen.queryByRole('button', { name: 'Arreglarlo con Claude' })).toBeNull()
})

it('what is done with what it finds is chosen once', async () => {
  const { user, a } = await open()
  vi.mocked(window.atril.bots.get).mockResolvedValue({ state: 'ok', bots: [{ id: 'b1', name: 'Vigía' }] } as never)
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await fill(user)
  const what = form().getByLabelText<HTMLSelectElement>('Si encuentra algo')
  await waitFor(() => expect([...what.options].map((o) => o.text)).toEqual(['Solo avisarme', 'Que lo mire Claude', 'Despertar a Vigía']))
  expect([what.value, form().queryByLabelText('Avisar a un bot')]).toEqual(['', null])
  await user.selectOptions(what, 'Que lo mire Claude')
  expect(form().getByText('Mirar es gratis. Cuando encuentra algo nuevo abre un Claude, que gasta de tu plan y te pide permiso antes de cada comando que no hayas permitido ya. Se ejecuta en este Mac con tus permisos.')).toBeTruthy()
  await user.click(button('Aprobar y encender'))
  expect(a.approve).toHaveBeenLastCalledWith('new', { ...draft, opens: true })
  // A bot in its place is not both.
  cleanup()
  const again = await open([{ ...kept, opens: true, approved: true }])
  vi.mocked(window.atril.bots.get).mockResolvedValue({ state: 'ok', bots: [{ id: 'b1', name: 'Vigía' }] } as never)
  expect(within(document.querySelector<HTMLElement>('.auto-pane')!).getByText('Usa tu plan si encuentra algo')).toBeTruthy()
  expect(document.querySelectorAll('.auto-limit')).toHaveLength(1)
  await again.user.click(screen.getByRole('button', { name: 'Editar «Pagos»' }))
  expect(form().getByLabelText<HTMLSelectElement>('Si encuentra algo').selectedOptions[0]!.text).toBe('Que lo mire Claude')
  await again.user.selectOptions(form().getByLabelText('Si encuentra algo'), await form().findByRole('option', { name: 'Despertar a Vigía' }))
  await again.user.click(button('Guardar'))
  const [saved] = again.a.save.mock.lastCall!
  expect([saved.opens, saved.bot?.id]).toEqual([undefined, 'b1'])
})

it('what went wrong is beside the buttons, and a try says it is under way', async () => {
  const { user, a } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await fill(user)
  let end!: (r: { ok: true; lines: string[] }) => void
  a.tryScript.mockReturnValueOnce(new Promise((r) => (end = r)))
  await user.click(button('Probar ahora'))
  expect(button('Probándolo…').disabled).toBe(true)
  end({ ok: true, lines: [] })
  await waitFor(() => expect(button('Probar ahora').disabled).toBe(false))
  a.writeScript.mockResolvedValueOnce({ error: 'Claude ha fallado', detail: 'x' })
  await user.click(button('Escribirlo con Claude'))
  expect((await form().findByText('Claude ha fallado')).closest('.auto-foot')).toBe(button('Guardar').closest('.auto-foot'))
})

it('what is typed is not lost without asking', async () => {
  const { user } = await open()
  const start = (): Promise<void> => user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await start()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await start()
  await fill(user)
  await user.keyboard('{Escape}')
  expect(form().getByText('Tienes cambios sin guardar. ¿Descartarlos?')).toBeTruthy()
  expect(document.activeElement).toBe(button('Seguir editando'))
  await user.keyboard('{Escape}')
  expect(form().queryByText('Tienes cambios sin guardar. ¿Descartarlos?')).toBeNull()
  await user.keyboard('{Escape}')
  await user.click(button('Seguir editando'))
  expect(form().getByLabelText<HTMLTextAreaElement>('El script').value).toBe('echo hola')
  // To an agent, with what was already said.
  await user.click(button('Mejor pedírselo a un agente'))
  expect([form().getByLabelText<HTMLInputElement>('Nombre').value, form().getByLabelText<HTMLTextAreaElement>('Qué tiene que hacer').value]).toEqual(['Pagos', 'Avisa si falla'])
  await user.type(form().getByLabelText('Nombre'), '!')
  await user.click(button('Cancelar'))
  await user.click(button('Descartar cambios'))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('once kept, the keyboard is on it', async () => {
  const { user, a } = await open()
  await user.click(screen.getByRole('button', { name: 'Escribir la mía' }))
  await fill(user)
  a.get.mockResolvedValue({ items: [{ ...kept, id: 'new', approved: true, on: true }], runs: [], limit: 50, week: 10 })
  await user.click(button('Aprobar y encender'))
  await waitFor(() => expect(document.activeElement).toBe(document.querySelector('.auto-pane')))
  expect(screen.getByRole('button', { name: 'Ejecutar «Pagos» ahora' })).toBeTruthy()
})
