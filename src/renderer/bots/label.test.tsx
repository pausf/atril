// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot } from '../../preload/api'
import { faceOf } from '../../preload/bot-faces'
import { ICONS } from '../../preload/bot-labels'
import { mockApi } from '../mockApi'
import { EditBot } from './EditBot'

afterEach(cleanup)

const ada: Bot = { id: 'ada', name: 'Ada', waits: [], turns: [] }
async function open(more: Partial<Bot> = {}) {
  mockApi()
  const b = vi.mocked(window.atril.bots)
  const onClose = vi.fn()
  render(<EditBot bot={{ ...ada, ...more }} onClose={onClose} />)
  const box = await screen.findByLabelText<HTMLInputElement>('De qué se encarga')
  return { user: userEvent.setup(), b, onClose, box, save: screen.getByRole('button', { name: 'Guardar' }) }
}
const group = (name: string): HTMLElement => screen.getByRole('group', { name })
const labels = (): (string | null)[] => within(group('Etiquetas')).getAllByRole('button').map((b) => b.textContent)
const press = (name: string): HTMLElement => within(group('Etiquetas')).getByRole('button', { name })
const pick = (): HTMLElement => screen.getByRole('button', { name: 'Cambiar el icono' })
/** Which of the icons an svg is. */
const drawn = (of: HTMLElement): string | undefined => ICONS.find((i) => {
  const box = document.createElement('div')
  box.innerHTML = `<svg>${i.draw}</svg>`
  return box.firstElementChild!.innerHTML === of.querySelector('svg')!.innerHTML
})?.id

it('a label and an icon are chosen', async () => {
  const { user, b, onClose, box, save } = await open()
  expect([box.value, box.maxLength, drawn(pick())]).toEqual(['', 24, 'bot'])
  expect([pick().className, pick().title, pick().getAttribute('aria-label')]).toEqual([`face-${faceOf('ada').colour}`, 'Cambiar el icono', 'Cambiar el icono'])
  expect(group('Etiquetas').className).toBe('bot-labels')
  // Five in sight, and all of them on a press.
  expect(labels()).toEqual(['MR', 'Ramas', 'Conflictos', 'CI', 'Pruebas', 'Ver las 67'])
  await user.click(press('Ver las 67'))
  expect(group('Etiquetas').className).toBe('bot-labels all')
  expect([labels().length, labels().at(-1), press('Ver menos').getAttribute('aria-expanded')]).toEqual([68, 'Ver menos', 'true'])
  await user.click(press('Ver menos'))
  expect([labels().length, press('Ver las 67').getAttribute('aria-expanded')]).toEqual([6, 'false'])
  // A label brings its icon.
  await user.click(press('Conflictos'))
  expect([box.value, drawn(pick()), press('Conflictos').getAttribute('aria-pressed'), press('CI').getAttribute('aria-pressed')]).toEqual(['Conflictos', 'git-merge', 'true', 'false'])
  // It is where it was: pressing does not move them.
  expect(labels().slice(0, 3)).toEqual(['MR', 'Ramas', 'Conflictos'])
  // What is written brings those of its words first, and its icon; words of nobody leave the icon there was.
  await user.clear(box)
  await user.type(box, 'Pagos raros')
  expect([labels().slice(0, 3), drawn(pick())]).toEqual([['Pagos', 'MR', 'Ramas'], 'credit-card'])
  await user.clear(box)
  await user.type(box, 'Guardia de hoy')
  expect(drawn(pick())).toBe('life-buoy')
  await user.clear(box)
  await user.type(box, 'Zas')
  expect(drawn(pick())).toBe('life-buoy')

  // The icon opens the 67, with a box that searches in both languages.
  expect(pick().getAttribute('aria-expanded')).toBe('false')
  await user.click(pick())
  expect(pick().getAttribute('aria-expanded')).toBe('true')
  expect(screen.queryByRole('group', { name: 'Etiquetas' })).toBeNull()
  const icons = () => within(group('Iconos')).queryAllByRole('button')
  expect([icons().length, icons().map((i) => i.getAttribute('aria-pressed')).filter((p) => p === 'true').length]).toEqual([67, 1])
  expect([icons()[0]!.getAttribute('aria-label'), icons()[0]!.title]).toEqual(['MR', 'MR'])
  const search = screen.getByLabelText<HTMLInputElement>('Buscar un icono')
  expect(search.placeholder).toBe('Buscar entre 67 iconos')
  await user.type(search, 'shield')
  expect(screen.getByText('Nada con ese nombre')).toBeTruthy()
  await user.clear(search)
  await user.type(search, 'secur')
  expect(icons().map((i) => i.title)).toEqual(['Seguridad'])
  expect(screen.queryByText('Nada con ese nombre')).toBeNull()
  // Enter there does not save what is around it.
  expect([fireEvent.keyDown(search, { key: 'Enter' }), fireEvent.keyDown(search, { key: 'a' })]).toEqual([false, true])
  await user.click(icons()[0]!)
  // Picked: the labels come back, and none of them changes it any more.
  expect([drawn(pick()), pick().getAttribute('aria-expanded'), box.value]).toEqual(['shield', 'false', 'Zas'])
  await user.click(press('Ramas'))
  expect([box.value, drawn(pick())]).toEqual(['Ramas', 'shield'])
  await user.clear(box)
  await user.type(box, 'Pagos')
  expect(drawn(pick())).toBe('shield')
  expect(b.label).not.toHaveBeenCalled()
  await user.click(save)
  expect(b.label.mock.calls).toEqual([['ada', { label: 'Pagos', icon: 'shield' }]])
  expect([onClose.mock.calls.length, b.setFace.mock.calls.length, b.profile.mock.calls.length]).toEqual([1, 0, 0])
})

it('a label that is there is kept, changed or emptied', async () => {
  const had = { name: 'Pagos', label: 'Cobros', icon: 'coins' }
  const same = await open(had)
  // Those its name is about, first.
  expect([same.box.value, drawn(pick()), labels()[0]]).toEqual(['Cobros', 'coins', 'Pagos'])
  await same.user.click(same.save)
  expect([same.b.label.mock.calls.length, same.onClose.mock.calls.length]).toEqual([0, 1])
  cleanup()
  const none = await open(had)
  await none.user.clear(none.box)
  expect(none.box.placeholder).toBe('La que quieras')
  none.b.label.mockResolvedValueOnce({ error: 'Ese bot ya no deja entrar a Atril.' })
  await none.user.click(none.save)
  expect((await screen.findByRole('alert')).textContent).toContain('Ese bot ya no deja entrar a Atril.')
  await none.user.click(none.save)
  expect(none.b.label.mock.calls).toEqual([['ada', { label: '', icon: 'coins' }], ['ada', { label: '', icon: 'coins' }]])
  expect(none.onClose).toHaveBeenCalledTimes(1)
  cleanup()
  // Only its icon.
  const icon = await open(had)
  await icon.user.click(pick())
  await icon.user.click(within(group('Iconos')).getByRole('button', { name: 'Tienda' }))
  // What fails afterwards does not send again what was kept.
  icon.b.instruct.mockResolvedValueOnce({ error: 'no' })
  await icon.user.type(screen.getByLabelText('Instrucciones'), 'x')
  await icon.user.click(icon.save)
  await screen.findByRole('alert')
  await icon.user.click(icon.save)
  expect(icon.b.label.mock.calls).toEqual([['ada', { label: 'Cobros', icon: 'store' }]])
})
