// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { NextBot } from '../../preload/api'
import { mockApi } from '../mockApi'
import { NewBot } from './NewBot'
import { BotMaker } from './Templates'

afterEach(cleanup)
async function open(next?: NextBot) {
  mockApi()
  const b = vi.mocked(window.atril.bots)
  render(<NewBot next={next} onClose={() => undefined} />)
  await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
  return { user: userEvent.setup(), b }
}
const cards = (): (string | null)[] => [...document.querySelectorAll('.bot-card b')].map((e) => e.textContent)
const card = (name: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('.bot-card')].find((e) => e.querySelector('b')!.textContent === name)!
const pressed = (): (string | null)[] => [...document.querySelectorAll('.bot-card[aria-pressed=true] b')].map((e) => e.textContent)
const kinds = (): [string | null, string | null][] => within(screen.getByRole('group', { name: 'Tipos de plantilla' })).getAllByRole('button').map((e) => [e.textContent, e.getAttribute('aria-pressed')])
const search = (): HTMLInputElement => screen.getByRole('searchbox', { name: 'Buscar una plantilla' })
const name = (): HTMLInputElement => screen.getByLabelText('Nombre')
const wish = (): HTMLTextAreaElement => screen.getByLabelText('Qué quieres que haga')
const label = (): HTMLInputElement => screen.getByLabelText('De qué se encarga')
const press = (text: string): HTMLElement => screen.getByRole('button', { name: text })
const narrow = (): string => document.querySelector('.bot-maker')!.className

it('a template is found by group and by word', async () => {
  const { user } = await open()
  expect([cards().length, cards()[0], cards().at(-1)]).toEqual([29, 'Revisor de MR', 'Bot en blanco'])
  expect(screen.getAllByRole('region').map((r) => [r.getAttribute('aria-label'), r.querySelector('h4')!.textContent, r.querySelectorAll('.bot-card').length])).toEqual([['Código', 'Código', 7], ['Versiones y CI', 'Versiones y CI', 4], ['Pods', 'Pods', 3], ['Planificar', 'Planificar', 6], ['Para ti', 'Para ti', 4], ['Tienda y web', 'Tienda y web', 4]])
  expect(kinds()).toEqual([['Todas 28', 'true'], ...['Código', 'Versiones y CI', 'Pods', 'Planificar', 'Para ti', 'Tienda y web'].map((k) => [`${k} `, 'false'])])
  expect(card('Revisor de MR').querySelector('small')!.textContent).toBe('De lunes a viernes a las 09:00')
  expect(card('Escribe specs').querySelector('small')!.textContent).toBe('Cuando le hablas')
  expect([card('Correo importante').textContent, card('Limpia el Jira').querySelector('em')!.textContent]).toEqual(['Correo importanteSolo los que necesitan respuesta tuyaCada día a las 09:00Necesita tu correo', 'Necesita tu Jira'])
  // Only the whole lot says how many there are.
  expect(document.querySelectorAll('.bot-groups small')).toHaveLength(1)
  expect([search().placeholder, card('Bot en blanco').textContent]).toEqual(['Buscar una plantilla', 'Bot en blancoTú dices qué hace'])
  // By its line, its name or its group, whatever the accents and the case.
  await user.type(search(), ' PROXIMA ')
  expect(cards()).toEqual(['Próxima versión', 'Bot en blanco'])
  await user.clear(search())
  await user.type(search(), 'memoria de más')
  expect(cards()).toEqual(['Consumo de los pods', 'Bot en blanco'])
  await user.clear(search())
  await user.type(search(), 'planif')
  expect(cards()).toHaveLength(7)
  // Both hold together.
  await user.click(press('Pods'))
  expect([cards(), screen.getByText('Ninguna plantilla dice eso. Empieza con uno en blanco.').getAttribute('role'), kinds()[3]]).toEqual([['Bot en blanco'], 'status', ['Pods ', 'true']])
  await user.clear(search())
  expect([cards(), screen.queryByText(/Ninguna plantilla/)]).toEqual([['Guardia de pods', 'Consumo de los pods', 'Errores en los registros', 'Bot en blanco'], null])
  await user.click(press('Todas 28'))
  expect(cards()).toHaveLength(29)
})

it('a template fills the form and never goes over what is written', async () => {
  const { user, b } = await open()
  expect([pressed(), document.activeElement === name()]).toEqual([['Bot en blanco'], false])
  await user.click(card('Dependencias'))
  expect([name().value, label().value, pressed(), document.activeElement === name(), wish().rows]).toEqual(['Dependencias', 'Dependencias', ['Dependencias'], true, 7])
  expect(wish().value).toMatch(/^Revisa las dependencias/)
  expect(card('Dependencias').querySelector('svg')!.innerHTML).toBe(document.querySelector('.bot-new-who svg')!.innerHTML)
  // Claude is asked nothing of what it did not have to choose.
  await user.click(wish())
  await user.tab()
  expect([b.guess.mock.calls, document.querySelector('.bot-label-name [role=status]')!.textContent]).toEqual([[], ''])
  // Nothing of the person's yet: another takes its place at once.
  await user.click(card('Seguridad'))
  expect([name().value, screen.queryByRole('alertdialog')]).toEqual(['Seguridad', null])
  await user.type(name(), ' mía')
  await user.click(card('Dependencias'))
  const ask = screen.getByRole('alertdialog', { name: '¿Cambiar lo que has escrito?' })
  expect([ask.querySelector('b')!.textContent, document.activeElement!.textContent]).toEqual(['¿Cambiar lo que has escrito?', 'Dejar lo mío'])
  await user.click(press('Dejar lo mío'))
  expect([name().value, pressed(), screen.queryByRole('alertdialog'), document.activeElement === card('Dependencias')]).toEqual(['Seguridad mía', ['Seguridad'], null, true])
  // Its own is no change.
  await user.click(card('Seguridad'))
  expect([name().value, screen.queryByRole('alertdialog')]).toEqual(['Seguridad mía', null])
  await user.click(card('Bot en blanco'))
  await user.click(press('Reemplazar'))
  expect([name().value, wish().value, label().value, wish().rows, pressed(), document.activeElement === name()]).toEqual(['', '', '', 2, ['Bot en blanco'], true])
  expect(screen.queryByRole('alertdialog')).toBeNull()
  await user.click(card('Seguridad'))
  await user.type(wish(), ' Y ya.')
  expect(press('Elegir otra vez')).toBeTruthy()
  await user.click(card('Dependencias'))
  await user.click(press('Reemplazar'))
  await user.click(press('Crear bot'))
  expect(b.create.mock.calls).toEqual([[{ name: 'Dependencias', text: wish().value, face: expect.objectContaining({ character: expect.any(String) }), guess: { label: 'Dependencias', icon: 'package' } }]])
})

it('in a narrow window one is in the place of the other', async () => {
  const { user } = await open()
  expect(narrow()).toBe('bot-maker')
  await user.click(press('Pods'))
  await user.type(search(), 'guardia')
  await user.click(card('Guardia de pods'))
  expect(narrow()).toBe('bot-maker writing')
  await user.type(name(), ' 2')
  await user.click(press('Volver a las plantillas'))
  // What was looked for and what was written are still there.
  expect([narrow(), cards(), search().value]).toEqual(['bot-maker', ['Guardia de pods', 'Bot en blanco'], 'guardia'])
  await user.click(card('Guardia de pods'))
  expect([narrow(), name().value]).toEqual(['bot-maker writing', 'Guardia de pods 2'])
})

it('going back to the same template keeps the whole form', async () => {
  const { user } = await open()
  await user.click(card('Dependencias'))
  await user.click(screen.getByRole('switch'))
  await user.clear(label())
  await user.type(label(), 'Lo mío')
  await user.click(press('Volver a las plantillas'))
  expect(document.activeElement).toBe(card('Dependencias'))
  await user.click(card('Dependencias'))
  expect([narrow(), screen.getByRole('switch').getAttribute('aria-checked'), label().value, document.activeElement === name()]).toEqual(['bot-maker writing', 'true', 'Lo mío', true])
})

it('escape says no to the question, and only that', async () => {
  mockApi()
  const onClose = vi.fn()
  render(<NewBot next={undefined} onClose={onClose} />)
  const user = userEvent.setup()
  await user.click(card('Seguridad'))
  await user.type(name(), ' mía')
  await user.click(card('Dependencias'))
  // Another key answers nothing, and the Escape that answers is used up there.
  await user.keyboard('{Tab}')
  const ask = screen.getByRole('alertdialog')
  expect(fireEvent.keyDown(ask, { key: 'Escape' })).toBe(false)
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  await user.click(card('Dependencias'))
  await user.keyboard('{Escape}')
  expect([onClose.mock.calls, screen.queryByRole('alertdialog'), name().value, document.activeElement === card('Dependencias')]).toEqual([[], null, 'Seguridad mía', true])
  // Any other key goes on being the dialog's, and Escape closes it when nothing is asked.
  await user.keyboard('{Tab}')
  expect(document.activeElement).not.toBe(card('Dependencias'))
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('it does nothing by itself unless it is asked to', async () => {
  const { user, b } = await open()
  // Refused, the form stays.
  b.create.mockResolvedValue({ error: 'No.' })
  const alone = (): HTMLElement => screen.getByRole('switch', { name: 'Que lo haga solo' })
  expect(screen.queryByRole('switch')).toBeNull()
  await user.click(card('Escribe specs'))
  expect(screen.queryByRole('switch')).toBeNull()
  await user.click(card('Dependencias'))
  expect(document.querySelector('.bot-alone b')!.textContent).toBe('Que lo haga solo')
  expect([alone().getAttribute('aria-checked'), document.querySelector('.bot-alone small')!.textContent]).toEqual(['false', 'Cada lunes a las 10:00. Cada vez gasta del plan de este bot.'])
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).not.toHaveProperty('schedule')
  await user.click(alone())
  expect(alone().getAttribute('aria-checked')).toBe('true')
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).toMatchObject({ schedule: { kind: 'weekly', weekday: 1, time: '10:00' } })
  const change = press('Cambiar')
  expect([change.getAttribute('aria-expanded'), screen.queryByLabelText('Cuándo')]).toEqual(['false', null])
  await user.click(change)
  expect(change.getAttribute('aria-expanded')).toBe('true')
  const fields = (): string[] => ['Cuándo', 'Día', 'Hora'].map((l) => screen.queryByLabelText<HTMLInputElement>(l)?.value ?? '-')
  expect(fields()).toEqual(['weekly', '1', '10:00'])
  await user.selectOptions(screen.getByLabelText('Día'), '4')
  await user.selectOptions(screen.getByLabelText('Cuándo'), 'hourly')
  expect([fields(), document.querySelector('.bot-alone small')!.textContent]).toEqual([['hourly', '-', '-'], 'Cada hora. Cada vez gasta del plan de este bot.'])
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).toMatchObject({ schedule: { kind: 'hourly', minute: 0 } })
  // The hour it had comes back.
  await user.selectOptions(screen.getByLabelText('Cuándo'), 'weekly')
  expect(fields()).toEqual(['weekly', '4', '10:00'])
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).toMatchObject({ schedule: { kind: 'weekly', weekday: 4, time: '10:00' } })
  await user.click(alone())
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).not.toHaveProperty('schedule')
})

it('a change of hour starts from what the template says', async () => {
  const { user } = await open()
  const value = (l: string): string => screen.getByLabelText<HTMLInputElement>(l).value
  await user.click(card('Recoge trabajos'))
  await user.click(press('Cambiar'))
  expect([value('Día'), value('Hora')]).toEqual(['5', '16:00'])
  // One that had no hour is offered nine.
  await user.click(card('CI en rojo'))
  await user.click(press('Cambiar'))
  await user.selectOptions(screen.getByLabelText('Cuándo'), 'daily')
  expect(value('Hora')).toBe('09:00')
})

it('what was left half written opens on the form, and only a pick takes the focus', () => {
  mockApi()
  const none = (): void => undefined
  const made = (name: string, text: string): string => {
    cleanup()
    render(<BotMaker name={name} onName={none} text={text} onText={none} guess={async () => null} onMake={async () => false} onCancel={none} failed={null} />)
    expect(document.activeElement).toBe(document.body)
    return narrow()
  }
  expect([made('', ''), made('Lince', ''), made('', 'Mira')]).toEqual(['bot-maker', 'bot-maker writing', 'bot-maker writing'])
})

it('what it needs is said before and after', async () => {
  const { user, b } = await open()
  expect(screen.getByRole('dialog').className).toBe('dlg open auto-dlg bot-dlg')
  await user.click(card('Dependencias'))
  expect(document.querySelector('.bot-needs')).toBeNull()
  for (const [of, is] of [['Correo importante', 'correo'], ['Antes de la reunión', 'calendario'], ['Limpia el Jira', 'Jira'], ['Orden en las issues', 'GitHub']] as const) {
    await user.click(card(of))
    expect(document.querySelector('.bot-needs')!.textContent).toBe(`Necesita tu ${is}: se conecta en OpenBot, en «Apps».`)
  }
  await user.click(press('Crear bot'))
  expect(b.create.mock.lastCall![0]).toMatchObject({ needs: 'github' })
  cleanup()
  const next: NextBot = { name: 'Correo', text: 'x', face: { character: 'drop', colour: 'red' }, label: 'Correo', icon: 'mail', needs: 'mail' }
  await open(next)
  const steps = (): (string | null)[] => [...document.querySelectorAll('.bot-left li b')].map((e) => e.textContent)
  expect([steps().length, steps().at(-1), document.querySelector('.bot-left li:last-child p')!.textContent]).toEqual([4, 'Conecta tu correo', 'En OpenBot, abre «Apps» e inicia sesión.'])
  expect([screen.getByRole('dialog').className, document.querySelector('.bot-maker')]).toEqual(['dlg open auto-dlg', null])
  cleanup()
  const { needs: _none, ...rest } = next
  await open(rest)
  expect([_none, steps().length]).toEqual(['mail', 3])
})
