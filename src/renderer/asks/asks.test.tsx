// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { UiState } from '../../preload/api'
import { Composer } from '../components/Composer'
import { OwnTaskDialog } from '../inbox/OwnTaskDialog'
import { mockApi } from '../mockApi'

const compose = vi.fn(async () => ({ ok: true as const }))
let asks: Record<string, string>
beforeEach(() => {
  mockApi({}, undefined, { status: { compose } })
  asks = { Subir: 'Sube la rama', Avisar: 'Avisa a {{cliente}} de {{ tema }}.\nFirma: {{cliente}}' }
  const ui = (): UiState => ({ tutorialSeen: true, theme: 'auto', folded: {}, ...(Object.keys(asks).length > 0 && { asks }) })
  window.atril.ui.get = vi.fn(async () => ui())
  window.atril.ui.set = vi.fn(async (p: Partial<UiState>) => {
    asks = Object.fromEntries(Object.entries({ ...asks, ...p.asks }).filter(([, v]) => v !== ''))
    return ui()
  })
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const chip = (): HTMLElement => screen.getByRole('button', { name: 'Guardadas' })
const card = () => within(screen.getByRole('dialog', { name: 'Peticiones guardadas' }))
const shut = (): boolean => screen.queryByRole('dialog', { name: 'Peticiones guardadas' }) === null
const message = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const onClose = vi.fn()
const onStarted = vi.fn(async () => undefined)
const dialog = (): HTMLTextAreaElement => {
  render(<OwnTaskDialog onOpenProject={() => undefined} onClose={onClose} onStarted={onStarted} />)
  return screen.getByRole('textbox', { name: '¿Qué hay que hacer?' })
}
const names = (): (string | null)[] => [...document.querySelectorAll('.asks-use b')].map((b) => b.textContent)

it('a saved request fills the box', async () => {
  const user = userEvent.setup()
  render(<Composer workspaceId="box1" folder="/w" stopped={false} />)
  await user.click(chip())
  await card().findByRole('button', { name: /^Subir/ })
  expect(names()).toEqual(['Avisar', 'Subir'])
  await user.click(card().getByRole('button', { name: /^Subir/ }))
  expect([message().value, shut(), document.activeElement === message()]).toEqual(['Sube la rama', true, true])
  // After what is written, on a line of its own; blank space does not count as written.
  await user.type(message(), '  ')
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Subir/ }))
  expect(message().value).toBe('Sube la rama\nSube la rama')
  await user.clear(message())
  await user.type(message(), '  ')
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Subir/ }))
  expect(message().value).toBe('Sube la rama')
  expect(compose).not.toHaveBeenCalled()
  cleanup()
  const { rerender } = render(<Composer workspaceId="w1" folder="/w" stopped />)
  expect(chip()).toHaveProperty('disabled', true)
  // The agent stops with the panel open: there is no box to put anything in.
  rerender(<Composer workspaceId="w1" folder="/w" stopped={false} />)
  await user.click(chip())
  expect(shut()).toBe(false)
  rerender(<Composer workspaceId="w1" folder="/w" stopped />)
  expect(shut()).toBe(true)
  cleanup()

  const box = dialog()
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Subir/ }))
  expect([box.value, shut(), document.activeElement === box]).toEqual(['Sube la rama', true, true])
  asks = { Larga: 'x'.repeat(1990) }
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Larga/ }))
  expect([box.value.length, screen.getByRole('alert').textContent]).toEqual([2003, 'Pasa de 2000 caracteres: acorta algo.'])
})

it('a saved request asks for its blanks', async () => {
  const user = userEvent.setup()
  render(<Composer workspaceId="box2" folder="/w" stopped={false} />)
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Avisar/ }))
  expect(card().getAllByRole('textbox').map((i) => i.closest('label')!.textContent)).toEqual(['cliente', 'tema'])
  const use = (): HTMLElement => card().getByRole('button', { name: 'Usar' })
  // `toBe`: two empty fields are equal to `toEqual`.
  expect(document.activeElement).toBe(card().getByLabelText('cliente'))
  expect(use()).toHaveProperty('disabled', true)
  await user.type(card().getByLabelText('cliente'), 'Ana $& Luz')
  await user.type(card().getByLabelText('tema'), '  {Enter}')
  expect([use(), message().value]).toEqual([expect.objectContaining({ disabled: true }), ''])
  // Back to the list, with the keyboard still in the panel, and nothing of it is kept.
  await user.click(card().getByRole('button', { name: 'Volver' }))
  await user.click(card().getByRole('button', { name: /^Avisar/ }))
  expect((card().getByLabelText('cliente') as HTMLInputElement).value).toBe('')
  await user.type(card().getByLabelText('cliente'), 'Ana $& Luz')
  await user.type(card().getByLabelText('tema'), 'los precios')
  await user.click(use())
  expect([message().value, shut(), document.activeElement === message()]).toEqual(['Avisa a Ana $& Luz de los precios.\nFirma: Ana $& Luz', true, true])
  expect(compose).not.toHaveBeenCalled()

  // Names that every object already has are blanks like any other.
  asks = { Raro: '{{constructor}} y {{__proto__}}' }
  await user.clear(message())
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Raro/ }))
  await user.type(card().getByLabelText('constructor'), 'a')
  await user.type(card().getByLabelText('__proto__'), 'b')
  await user.keyboard('{Enter}')
  expect(message().value).toBe('a y b')

  // A template of somebody's code is text.
  asks = { Vue: 'Usa {{ item.name }} y {{a}}{{}}' }
  await user.clear(message())
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Vue/ }))
  expect(card().getAllByRole('textbox')).toHaveLength(1)
  await user.type(card().getByLabelText('a'), 'x')
  await user.keyboard('{Enter}')
  expect(message().value).toBe('Usa {{ item.name }} y x{{}}')
})

it('what is written is saved with a name', async () => {
  const user = userEvent.setup()
  asks = {}
  render(<Composer workspaceId="box3" folder="/w" stopped={false} />)
  await user.click(chip())
  expect(await card().findByText(/^Aún no tienes ninguna/)).toBeTruthy()
  expect(card().queryByRole('textbox')).toBeNull()
  await user.click(chip())
  expect(shut()).toBe(true)

  await user.type(message(), ' Mira los fallos ')
  await user.click(chip())
  const name = (): HTMLInputElement => card().getByLabelText('Guardar lo que hay en el cuadro como')
  expect([name().maxLength, card().getByText('Escribe {{cliente}} donde algo cambie cada vez: te lo preguntaré.') !== null]).toEqual([60, true])
  await user.type(name(), '  {Enter}')
  expect(card().getByRole('button', { name: 'Guardar' })).toHaveProperty('disabled', true)
  expect(window.atril.ui.set).not.toHaveBeenCalled()
  vi.mocked(window.atril.ui.set).mockRejectedValueOnce(new Error('ENOSPC'))
  await user.type(name(), 'constructor')
  await user.click(card().getByRole('button', { name: 'Guardar' }))
  expect((await card().findByRole('alert')).textContent).toContain('No he podido guardar el cambio.')
  expect([name().value.trim(), message().value]).toEqual(['constructor', ' Mira los fallos '])
  await user.click(card().getByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(names()).toEqual(['constructor']))
  expect(window.atril.ui.set).toHaveBeenLastCalledWith({ asks: { constructor: 'Mira los fallos' } })
  // The button that was pressed is gone or off: the keyboard stays in the panel, where Escape closes it.
  expect([name().value, card().queryByRole('alert'), document.activeElement?.className]).toEqual(['', null, 'asks-card'])
  await user.type(name(), 'Otra')
  await user.click(card().getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(names()).toEqual(['constructor', 'Otra']))
  expect(document.activeElement?.className).toBe('asks-card')
  asks = { constructor: 'Mira los fallos' }

  // The same name replaces, and says so before; Enter saves and the message is not sent.
  await user.type(message(), 'de hoy')
  await user.click(chip())
  await card().findByRole('button', { name: /^constructor/ })
  await user.type(name(), 'constructor')
  expect(card().getByRole('button', { name: 'Reemplazar' })).toBeTruthy()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(asks).toEqual({ constructor: 'Mira los fallos de hoy' }))
  expect(compose).not.toHaveBeenCalled()

  // Too long to keep: said, and not offered.
  await user.click(message())
  fireEvent.change(message(), { target: { value: 'x'.repeat(4001) } })
  await user.click(chip())
  expect([card().getByText(/demasiado largo para guardarlo: 4000 caracteres/) !== null, card().queryByRole('textbox')]).toEqual([true, null])
  await user.click(chip())
  fireEvent.change(message(), { target: { value: ` ${'x'.repeat(4000)} ` } })

  vi.mocked(window.atril.ui.get).mockRejectedValueOnce(new Error('EACCES'))
  await user.click(chip())
  expect(name()).toBeTruthy()
  expect((await card().findByRole('alert')).textContent).toContain('No he podido leer tus peticiones guardadas.')
  await user.click(card().getByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(card().queryByRole('alert')).toBeNull())
  await user.keyboard('{Escape}')
  expect(shut()).toBe(true)
})

it('the panel closes alone and asks before deleting', async () => {
  const user = userEvent.setup()
  const box = dialog()
  await user.click(chip())
  await card().findByRole('button', { name: /^Subir/ })
  await user.keyboard('{Escape}')
  expect([shut(), document.activeElement, onClose.mock.calls.length]).toEqual([true, chip(), 0])
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
  await user.click(chip())
  // The keyboard is in it, and going out by Tab closes it.
  const panel = (): HTMLElement => screen.getByRole('dialog', { name: 'Peticiones guardadas' })
  expect(document.activeElement).toBe(panel())
  await card().findByRole('button', { name: /^Subir/ })
  await user.tab({ shift: true })
  expect([shut(), document.activeElement]).toEqual([false, chip()])
  await user.tab({ shift: true })
  expect([shut(), document.activeElement]).toEqual([true, box])
  await user.click(chip())
  await user.click(panel())
  expect(shut()).toBe(false)
  await user.click(box)
  expect(shut()).toBe(true)

  await user.click(chip())
  await user.click(await card().findByRole('button', { name: 'Borrar «Subir»' }))
  expect(document.activeElement).toBe(card().getByRole('button', { name: 'No, dejarla' }))
  await user.click(card().getByRole('button', { name: 'No, dejarla' }))
  expect(document.activeElement).toBe(panel())
  expect([names(), vi.mocked(window.atril.ui.set).mock.calls.length]).toEqual([['Avisar', 'Subir'], 0])
  await user.click(card().getByRole('button', { name: 'Borrar «Subir»' }))
  await user.click(card().getByRole('button', { name: 'Borrar' }))
  await waitFor(() => expect(names()).toEqual(['Avisar']))
  expect(window.atril.ui.set).toHaveBeenLastCalledWith({ asks: { Subir: '' } })
  // Enter in the name saves it and does not start the task.
  await user.type(box, 'Algo')
  await user.click(chip())
  await user.type(card().getByLabelText('Guardar lo que hay en el cuadro como'), 'Mía{Enter}')
  await waitFor(() => expect(names()).toEqual(['Avisar', 'Mía']))
  expect([window.atril.workspaces.open, onStarted].map((f) => vi.mocked(f as () => void).mock.calls.length)).toEqual([0, 0])
})

it('the panel reads only when it opens, and says nothing before it knows', async () => {
  const user = userEvent.setup()
  let read: (u: UiState) => void = () => undefined
  window.atril.ui.get = vi.fn(() => new Promise<UiState>((r) => (read = r)))
  render(<Composer workspaceId="box4" folder="/w" stopped={false} />)
  expect(window.atril.ui.get).not.toHaveBeenCalled()
  expect(chip().title).toBe('Peticiones que guardas para volver a usarlas')
  await user.type(message(), '  ')
  await user.click(chip())
  expect(window.atril.ui.get).toHaveBeenCalledTimes(1)
  // Blank space is nothing to save.
  expect([card().queryByText(/^Aún no tienes ninguna/), card().queryByRole('list'), card().queryByRole('textbox')]).toEqual([null, null, null])
  read({ tutorialSeen: true, theme: 'auto', folded: {}, asks } as UiState)
  await waitFor(() => expect(names()).toEqual(['Avisar', 'Subir']))
  expect(card().queryByText(/^Aún no tienes ninguna/)).toBeNull()
})

it('with none kept there is no empty list', async () => {
  const user = userEvent.setup()
  asks = {}
  render(<Composer workspaceId="box5" folder="/w" stopped={false} />)
  await user.click(chip())
  await card().findByText(/^Aún no tienes ninguna/)
  expect(card().queryByRole('list')).toBeNull()
})

it('a press anywhere else closes the panel, and it stops listening', async () => {
  const user = userEvent.setup()
  const on = vi.spyOn(document, 'addEventListener')
  const off = vi.spyOn(document, 'removeEventListener')
  const presses = (spy: { mock: { calls: unknown[][] } }): unknown[] => spy.mock.calls.filter(([kind]) => kind === 'mousedown').map(([, f]) => f)
  render(<Composer workspaceId="box6" folder="/w" stopped={false} />)
  const before = presses(on).length
  await user.click(chip())
  const mine = presses(on).slice(before)
  expect(mine).toHaveLength(1)
  // The focus going nowhere, as when the window loses it, leaves it open.
  fireEvent.blur(screen.getByRole('dialog', { name: 'Peticiones guardadas' }))
  expect(shut()).toBe(false)
  fireEvent.mouseDown(document.body)
  expect(shut()).toBe(true)
  expect(presses(off)).toContain(mine[0])
  vi.restoreAllMocks()
})

it('with the keyboard, Enter presses the button it is on', async () => {
  const user = userEvent.setup()
  render(<Composer workspaceId="box7" folder="/w" stopped={false} />)
  await user.type(message(), 'Antes')
  await user.click(chip())
  ;(await card().findByRole('button', { name: /^Subir/ })).focus()
  await user.keyboard('{Enter}')
  expect([message().value, shut()]).toEqual(['Antes\nSube la rama', true])
  // With the focus nowhere it closes too.
  await user.click(chip())
  const row = await card().findByRole('button', { name: /^Subir/ })
  ;(document.activeElement as HTMLElement).blur()
  fireEvent.click(row)
  expect(shut()).toBe(true)
})

it('a delete left half way is forgotten, and one done leaves its name free', async () => {
  const user = userEvent.setup()
  render(<Composer workspaceId="box8" folder="/w" stopped={false} />)
  await user.type(message(), 'Sube todo')
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: 'Borrar «Subir»' }))
  expect(card().getByText('¿Borrar «Subir»?')).toBeTruthy()
  await user.keyboard('{Escape}')
  await user.click(chip())
  expect([names(), card().queryByText('¿Borrar «Subir»?')]).toEqual([['Avisar', 'Subir'], null])
  await user.click(card().getByRole('button', { name: 'Borrar «Subir»' }))
  await user.click(card().getByRole('button', { name: 'Borrar' }))
  await waitFor(() => expect(names()).toEqual(['Avisar']))
  await user.type(card().getByLabelText('Guardar lo que hay en el cuadro como'), 'Subir{Enter}')
  await waitFor(() => expect(names()).toEqual(['Avisar', 'Subir']))
})

it('a blank with no name is text', async () => {
  const user = userEvent.setup()
  asks = { Hueco: 'Deja {{ }} como está' }
  render(<Composer workspaceId="box9" folder="/w" stopped={false} />)
  await user.click(chip())
  await user.click(await card().findByRole('button', { name: /^Hueco/ }))
  expect([shut(), message().value]).toEqual([true, 'Deja {{ }} como está'])
})
