// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot, BotResult } from '../../preload/api'
import { mockApi } from '../mockApi'
import { EditBot } from './EditBot'

afterEach(cleanup)

const ada: Bot = { id: 'ada', name: 'Ada', waits: [], turns: [] }
async function open(bot: Bot = ada, read: { text: string } | { error: string } | Error = { text: 'Mira la CI.' }) {
  mockApi()
  const b = vi.mocked(window.atril.bots)
  if (read instanceof Error) b.instructions.mockRejectedValue(read)
  else b.instructions.mockResolvedValue(read)
  const onClose = vi.fn()
  render(<EditBot bot={bot} onClose={onClose} />)
  const dialog = within(await screen.findByRole('dialog', { name: `Editar ${bot.name}` }))
  const rules = dialog.getByLabelText<HTMLTextAreaElement>('Instrucciones')
  await waitFor(() => expect(b.instructions).toHaveBeenCalledWith('ada'))
  return { user: userEvent.setup(), b, onClose, dialog, rules, save: dialog.getByRole<HTMLButtonElement>('button', { name: 'Guardar' }) }
}

it('a bot gets its icon', async () => {
  const { user, b, onClose, dialog, save } = await open({ ...ada, icon: 'mr' })
  const icons = within(dialog.getByRole('radiogroup', { name: 'Icono' }))
  const on = (): (string | null)[] => icons.getAllByRole('radio', { checked: true }).map((e) => e.getAttribute('aria-label'))
  expect(icons.getAllByRole('radio').map((e) => e.getAttribute('aria-label'))).toEqual(['Su inicial', 'Robot', 'Lupa', 'Campana', 'Ramas', 'Llave', 'Candado', 'Libro', 'Terminal'])
  expect(on()).toEqual(['Ramas'])
  expect(icons.getAllByRole('radio').map((e) => e.title)).toEqual(['Su inicial', 'Robot', 'Lupa', 'Campana', 'Ramas', 'Llave', 'Candado', 'Libro', 'Terminal'])
  // The initial is of the name as it is written, if there is one.
  const initial = icons.getByRole('radio', { name: 'Su inicial' })
  const name = dialog.getByLabelText('Nombre')
  await user.clear(name)
  expect(initial.textContent).toBe('')
  await user.type(name, ' vigía')
  expect(initial.textContent).toBe('V')
  await user.clear(name)
  await user.type(name, 'Ada')
  await user.click(icons.getByRole('radio', { name: 'Lupa' }))
  expect(on()).toEqual(['Lupa'])
  expect(b.setIcon).not.toHaveBeenCalled()
  await user.click(save)
  expect(b.setIcon).toHaveBeenLastCalledWith('ada', 'a-search')
  expect(onClose).toHaveBeenCalledTimes(1)
  // Nothing else was touched.
  expect([b.profile.mock.calls.length, b.instruct.mock.calls.length]).toEqual([0, 0])
  cleanup()
  const again = await open({ ...ada, icon: 'mr' })
  await again.user.click(again.dialog.getByRole('radio', { name: 'Su inicial' }))
  await again.user.click(again.save)
  expect(again.b.setIcon).toHaveBeenLastCalledWith('ada', undefined)
})

it('a bot gets its name', async () => {
  const { user, b, onClose, dialog, save } = await open()
  const name = dialog.getByLabelText<HTMLInputElement>('Nombre')
  const title = dialog.getByLabelText<HTMLInputElement>('Puesto')
  const about = dialog.getByLabelText<HTMLTextAreaElement>('Descripción')
  expect([name.value, title.value, about.value]).toEqual(['Ada', '', ''])
  expect(dialog.getByText('OpenBot no dice qué puesto ni qué descripción tiene. Lo que dejes vacío se queda como está.')).toBeTruthy()
  expect([name.maxLength, title.maxLength, about.maxLength]).toEqual([80, 80, 2000])
  await user.clear(name)
  await user.type(name, ' ')
  expect(save.disabled).toBe(true)
  await user.type(name, 'Vigía')
  await user.type(title, 'Guardia')
  await user.click(save)
  expect(b.profile).toHaveBeenLastCalledWith('ada', { name: ' Vigía', title: 'Guardia' })
  expect(b.setIcon).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalledTimes(1)
  // Each of the three alone is something to save; none is nothing.
  for (const [label, value] of [['Nombre', 'Ada2'], ['Puesto', 'x'], ['Descripción', 'y'], [null, '']] as const) {
    cleanup()
    const one = await open()
    if (label) await one.user.type(one.dialog.getByLabelText(label), value.replace('Ada', ''))
    await one.user.click(one.save)
    expect(one.b.profile).toHaveBeenCalledTimes(label ? 1 : 0)
    expect(one.onClose).toHaveBeenCalledTimes(1)
  }
})

it('its instructions are changed', async () => {
  const { user, b, onClose, dialog, rules, save } = await open()
  await waitFor(() => expect(rules.value).toBe('Mira la CI.'))
  await user.type(dialog.getByLabelText('Puesto'), 'Guardia')
  await user.type(rules, ' Y avisa.')
  // It changed meanwhile: what is typed stays, and a second try carries the same text that was read.
  b.instruct.mockResolvedValue({ error: 'OpenBot ha dicho que no: cambió', detail: 'x' })
  await user.click(save)
  const alert = within(await dialog.findByRole('alert'))
  expect(alert.getByText('OpenBot ha dicho que no: cambió')).toBeTruthy()
  expect(alert.getByText('x').tagName).toBe('CODE')
  expect(onClose).not.toHaveBeenCalled()
  await user.click(save)
  expect(b.instruct.mock.calls).toEqual([['ada', 'Mira la CI. Y avisa.', 'Mira la CI.'], ['ada', 'Mira la CI. Y avisa.', 'Mira la CI.']])
  // What was saved is not sent again, unless it changed since.
  expect(b.profile).toHaveBeenCalledTimes(1)
  await user.type(dialog.getByLabelText('Puesto'), 's')
  await user.click(save)
  expect(b.profile).toHaveBeenLastCalledWith('ada', { title: 'Guardias' })
  // The way out: what OpenBot has now. While it cannot be read, what is typed stays and is not taken as saved.
  b.instructions.mockResolvedValue({ error: 'OpenBot no responde.' })
  await user.click(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' }))
  await within(dialog.getByRole('alert')).findByText('OpenBot no responde.')
  expect(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' })).toBeTruthy()
  expect(within(dialog.getByRole('alert')).queryByText('Ver detalle')).toBeNull()
  expect([rules.value, rules.disabled]).toEqual(['Mira la CI. Y avisa.', false])
  await user.click(save)
  expect([b.instruct.mock.calls.length, onClose.mock.calls.length]).toEqual([4, 0])
  b.instructions.mockResolvedValue({ text: 'Lo nuevo.' })
  await user.click(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' }))
  await waitFor(() => expect(rules.value).toBe('Lo nuevo.'))
  expect(dialog.queryByRole('alert')).toBeNull()
  b.instruct.mockResolvedValue({ ok: true })
  await user.type(rules, ' Vale.')
  let done!: (r: BotResult) => void
  b.instruct.mockReturnValueOnce(new Promise((r) => (done = r)))
  expect(fireEvent.submit(document.querySelector('form')!)).toBe(false)
  expect(save.disabled).toBe(true)
  await act(async () => done({ ok: true }))
  expect(b.instruct).toHaveBeenLastCalledWith('ada', 'Lo nuevo. Vale.', 'Lo nuevo.')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(dialog.queryByRole('alert')).toBeNull()
})

it('what cannot be read or saved is said', async () => {
  const { user, b, onClose, dialog, rules, save } = await open(ada, { error: 'OpenBot no responde.' })
  await dialog.findByText('OpenBot no responde.')
  expect([rules.disabled, rules.value, dialog.queryByRole('alert'), screen.getByRole('dialog').tabIndex]).toEqual([true, '', null, -1])
  // The rest is saved, one part after another; the first that fails stops there.
  await user.click(dialog.getByRole('radio', { name: 'Robot' }))
  await user.type(dialog.getByLabelText('Puesto'), 'x')
  b.setIcon.mockRejectedValueOnce(new Error('roto'))
  await user.click(save)
  expect((await dialog.findByRole('alert')).textContent).toContain('No he podido guardar los cambios.')
  expect(within(dialog.getByRole('alert')).queryByRole('button', { name: 'Traer lo de OpenBot' })).toBeNull()
  expect([b.profile.mock.calls.length, save.disabled]).toEqual([0, false])
  b.profile.mockResolvedValueOnce({ error: 'no' })
  await user.click(save)
  expect(await dialog.findByText('no')).toBeTruthy()
  expect(onClose).not.toHaveBeenCalled()
  await user.click(save)
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  expect([b.setIcon.mock.calls.length, b.profile.mock.calls.length, b.instruct.mock.calls.length]).toEqual([2, 2, 0])
  cleanup()
  const cut = await open(ada, new Error('roto'))
  await cut.dialog.findByText('OpenBot no responde.')
  await cut.user.click(cut.dialog.getByRole('button', { name: 'Cancelar' }))
  expect(cut.onClose).toHaveBeenCalledTimes(1)
})
