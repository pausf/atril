// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, RepoView } from '../../preload/api'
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
async function open(items: Automation[] = []) {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop'), repo('api')] })
  const a = vi.mocked(window.atril.automations)
  a.get.mockResolvedValue({ items, runs: [], limit: 50, week: 10 })
  a.save.mockResolvedValue({ ok: true, id: 'new' })
  a.approve.mockResolvedValue({ ok: true })
  a.tryScript.mockResolvedValue({ ok: true, lines: [] })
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
  expect([...screen.getByRole('dialog').querySelectorAll('label')].map((l) => l.firstChild!.textContent)).toEqual(['Nombre', 'Qué hay que vigilar', 'El script', 'Proyecto', 'Cuándo'])
  expect(form().getByText('Cada línea que escriba es un aviso; si no escribe nada, todo va bien. Se ejecuta en este Mac con tus permisos.')).toBeTruthy()
  expect(form().getByText('Gratis: el script mira solo, sin Claude. No se ejecuta hasta que lo apruebes, y si cambia hay que aprobarlo otra vez.')).toBeTruthy()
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
  expect([pane.queryByRole('switch'), pane.queryByRole('button', { name: 'Ejecutar «Pagos» ahora' }), pane.getByText('Gratis') !== null]).toEqual([null, null, true])
  expect(pane.getByText('Espera tu aprobación: no se ejecuta hasta que leas su script.')).toBeTruthy()
  await user.click(pane.getByRole('button', { name: 'Leer y aprobar' }))
  expect(form().getByLabelText<HTMLTextAreaElement>('El script').value).toBe('echo hola')
  await user.click(button('Guardar'))
  expect([a.save.mock.lastCall, a.approve.mock.calls]).toEqual([[{ ...draft, id: 's1' }, false], []])
  // Refused, it is told and the form stays; pressed again it is the same one.
  await user.click(await pane.findByRole('button', { name: 'Leer y aprobar' }))
  a.save.mockResolvedValue({ ok: true })
  a.approve.mockResolvedValueOnce({ error: 'Ha cambiado' })
  await user.click(button('Aprobar y encender'))
  expect(await form().findByText('Ha cambiado')).toBeTruthy()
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
