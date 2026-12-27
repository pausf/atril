// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PhoneDoor } from '../../preload/api'
import { mockApi, mockSystemTheme } from '../mockApi'
import { UiProvider } from '../ui'
import { Settings } from './Settings'

const T0 = 1_800_000_000_000
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ now: T0 })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const door = (over: Partial<PhoneDoor> = {}): PhoneDoor => ({ on: true, phones: [], ...over })
const phone = (id: string, over: Partial<PhoneDoor['phones'][number]> = {}) => ({ id, name: 'iPhone', since: 1, ...over })
async function boot(first: PhoneDoor) {
  mockApi()
  const api = vi.mocked(window.atril.phone)
  api.get.mockResolvedValue(first)
  render(
    <UiProvider>
      <Settings onRepos={() => undefined} reveal={{ card: 'phone', n: 1 }} />
    </UiProvider>
  )
  await later(0)
  const card = screen.getByRole('region', { name: 'Tu móvil' })
  const say = async (now: PhoneDoor): Promise<void> => (api.get.mockResolvedValue(now), void (await later(2000)))
  return { api, card, say, tab: () => screen.getByRole('button', { name: /^Móvil/ }).textContent, press: async (name: string) => (fireEvent.click(within(card).getByRole('button', { name })), void (await later(0))), toggle: () => within(card).getByRole('switch', { name: 'Dejar entrar a tu móvil' }) }
}

it('a phone is added and removed', async () => {
  const { api, card, say, tab, press, toggle } = await boot(door({ on: false }))
  expect(tab()).toBe('MóvilApagado')
  expect(toggle().getAttribute('aria-checked')).toBe('false')
  expect(within(card).getByText(/^Mira tus trabajos desde el móvil/)).toBeTruthy()
  expect(within(card).getByText(/solo en una red de confianza.*leer tus archivos/)).toBeTruthy()
  expect(within(card).queryByRole('button', { name: 'Añadir un móvil' })).toBeNull()
  const asked = api.get.mock.calls.length
  await later(10_000)
  expect(api.get).toHaveBeenCalledTimes(asked)

  api.turn.mockResolvedValue(door({ phones: [phone('a', { last: T0 - 3 * 60_000 }), phone('b', { name: 'Phone' })] }))
  api.get.mockResolvedValue(door({ phones: [phone('a', { last: T0 - 3 * 60_000 }), phone('b', { name: 'Phone' })] }))
  fireEvent.click(toggle())
  await later(0)
  expect(api.turn).toHaveBeenCalledWith(true)
  expect(toggle().getAttribute('aria-checked')).toBe('true')
  expect(tab()).toBe('MóvilPuede entrar')
  const rows = (): (string | null)[] => within(within(card).getByRole('list', { name: 'Móviles' })).queryAllByRole('listitem').map((l) => l.textContent)
  expect(within(card).getByRole('status').textContent).toBe('')
  expect(rows()).toEqual(['iPhone Última vez: hace 3 minQuitar', 'Móvil No ha entrado desde que se abrió AtrilQuitar'])

  const code = { url: `http://192.168.1.5:47801/#c.${'a'.repeat(32)}.${'b'.repeat(64)}`, until: T0 + 600_000 }
  const before = [phone('a', { last: T0 }), phone('b')]
  api.code.mockResolvedValue(door({ phones: before, code }))
  api.get.mockResolvedValue(door({ phones: before, code }))
  await press('Añadir un móvil')
  const qr = within(card).getByRole('img', { name: 'Código para escanear con tu móvil' })
  // The three corners every code has, and white around it.
  expect(qr.getAttribute('viewBox')).toMatch(/^-4 -4 (\d+) \1$/)
  // The whole address is in it.
  expect(Number(qr.getAttribute('viewBox')!.split(' ')[2])).toBeGreaterThan(45)
  expect(qr.querySelector('path')!.getAttribute('d')).toMatch(/^M0 0h1v1h-1zM1 0h1v1h-1z.*M6 0h1v1h-1z(?!M7 0)/)
  expect(within(card).getByText(/Dura 10 minutos/)).toBeTruthy()
  await later(4000)
  expect(within(card).queryByText(/Acaba de entrar/)).toBeNull()

  // It comes in: the code goes, and who it was is said.
  await say(door({ phones: [...before, phone('c', { name: 'Android', last: T0 })] }))
  expect(within(card).queryByRole('img')).toBeNull()
  expect(rows()[2]).toBe('Android Acaba de entrarQuitar')
  expect(within(card).getByText(/Si no es tuyo, quítalo/)).toBeTruthy()

  api.remove.mockResolvedValue(door({ phones: before }))
  fireEvent.click(within(within(card).getAllByRole('listitem')[2]!).getByRole('button', { name: 'Quitar' }))
  await later(0)
  expect(api.remove).toHaveBeenCalledWith('c')
  expect(rows()).toHaveLength(2)
  expect(within(card).queryByText(/Si no es tuyo/)).toBeNull()
  // The time passes: the button is back.
  await press('Añadir un móvil')
  await say(door({ phones: before }))
  expect(within(card).getByRole('button', { name: 'Añadir un móvil' })).toBeTruthy()
})

it('what is wrong with the door is said with one button', async () => {
  const { api, card, say, tab, press } = await boot(door({ trouble: { why: 'taken', detail: 'EADDRINUSE' } }))
  const problem = (): string => within(card).getByRole('alert').textContent!
  expect(tab()).toBe('MóvilNo puede entrar')
  expect(problem()).toMatch(/^Otro programa está usando el puerto.*no puede entrar hasta entonces/)
  expect(within(card).queryByRole('button', { name: 'Añadir un móvil' })).toBeNull()
  api.turn.mockResolvedValue(door({ trouble: { why: 'taken', detail: 'EADDRINUSE' } }))
  await press('Volver a intentar')
  expect(api.turn).toHaveBeenLastCalledWith(true)
  await say(door({ trouble: { why: 'keychain', detail: '' } }))
  expect(problem()).toMatch(/^No se ha podido guardar la clave en el Llavero/)
  await press('Abrir Acceso a Llaveros')
  expect(window.atril.settings.openKeychain).toHaveBeenCalled()
  await say(door({ trouble: { why: 'no-network', detail: '' } }))
  expect(problem()).toMatch(/^Este Mac no está en ninguna red local/)
  expect(within(card).getByRole('button', { name: 'Volver a intentar' })).toBeTruthy()
  await say(door({ trouble: { why: 'moved', detail: '10.0.0.2' } }))
  expect(problem()).toMatch(/^Este Mac está en otra red.*tendrá que escanear un código otra vez/)
  api.turn.mockResolvedValue(door())
  await press('Abrirlo aquí')
  expect(within(card).queryByRole('alert')).toBeNull()
  expect(tab()).toBe('MóvilPuede entrar')

  // A call that fails keeps things as they were, with the same call again.
  api.code.mockRejectedValueOnce(new Error('broke')).mockResolvedValue(door({ code: { url: 'http://x/#c', until: T0 + 1 } }))
  await press('Añadir un móvil')
  expect(problem()).toMatch(/^Atril no ha podido hacerlo\..*Todo sigue como estaba/)
  await press('Volver a intentar')
  expect(within(card).queryByRole('alert')).toBeNull()
  expect(within(card).getByRole('img')).toBeTruthy()
})

it('one press at a time, and what was asked before it is old', async () => {
  const [a, b] = [phone('a', { last: T0 }), phone('b', { last: T0 })]
  const { api, card, say, press, toggle } = await boot(door({ phones: [a] }))
  api.code.mockResolvedValue(door({ phones: [a], code: { url: 'http://x/#c', until: T0 + 600_000 } }))
  await press('Añadir un móvil')
  await say(door({ phones: [a, b] }))
  expect(within(card).getByText(/Acaba de entrar/)).toBeTruthy()

  // Off, that is refused, asked again, and slow.
  api.turn.mockRejectedValueOnce(new Error('broke'))
  fireEvent.click(toggle())
  await later(0)
  let done: (now: PhoneDoor) => void = () => undefined
  api.turn.mockImplementation(() => new Promise((ok) => (done = ok)))
  await press('Volver a intentar')
  expect(api.turn.mock.calls).toEqual([[false], [false]])
  expect(within(card).queryByRole('alert')).toBeNull()
  expect((toggle() as HTMLButtonElement).disabled).toBe(true)
  await act(async () => done(door({ on: false, phones: [a, b] })))
  expect((toggle() as HTMLButtonElement).disabled).toBe(false)
  api.turn.mockResolvedValue(door({ phones: [a, b] }))
  fireEvent.click(toggle())
  await later(0)
  expect(within(card).queryByText(/Acaba de entrar/)).toBeNull()

  // Asked before the press and answered after it.
  let old: (now: PhoneDoor) => void = () => undefined
  api.get.mockImplementation(() => new Promise((ok) => (old = ok)))
  await later(2000)
  api.remove.mockRejectedValueOnce(new Error('broke')).mockResolvedValue(door({ phones: [b] }))
  fireEvent.click(within(within(card).getAllByRole('listitem')[0]!).getByRole('button', { name: 'Quitar' }))
  await later(0)
  await press('Volver a intentar')
  expect(api.remove.mock.calls).toEqual([['a'], ['a']])
  await act(async () => old(door({ phones: [a, b] })))
  expect(within(card).getAllByRole('listitem')).toHaveLength(1)

  // Nobody looks at it any more.
  cleanup()
  const asked = api.get.mock.calls.length
  await later(10_000)
  expect(api.get).toHaveBeenCalledTimes(asked)
})

it('a door that cannot be read is not turned', async () => {
  mockApi()
  vi.mocked(window.atril.phone).get.mockRejectedValue(new Error('broke'))
  render(
    <UiProvider>
      <Settings onRepos={() => undefined} reveal={{ card: 'phone', n: 1 }} />
    </UiProvider>
  )
  await later(0)
  expect((screen.getByRole('switch', { name: 'Dejar entrar a tu móvil' }) as HTMLButtonElement).disabled).toBe(true)
})
