// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { DoorState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
beforeEach(() => mockSystemTheme(false, true))
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const address = 'http://127.0.0.1:47800/mcp'
async function boot(first: DoorState | Error) {
  mockApi()
  const { mcp } = window.atril
  if (first instanceof Error) vi.mocked(mcp.get).mockRejectedValueOnce(first)
  else vi.mocked(mcp.get).mockResolvedValue(first)
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Ajustes' }))
  const entry = within(screen.getByRole('navigation', { name: 'Secciones de Ajustes' })).getByRole('button', { name: /^Otras IA/ })
  await user.click(entry)
  const card = within(screen.getByRole('region', { name: 'Conectar otra IA' }))
  return { mcp, user, entry, card, press: (name: string) => user.click(card.getByRole('button', { name })), sw: card.getByRole('switch', { name: 'Dejarlas entrar' }) }
}

it('another AI is connected from Settings', async () => {
  const { mcp, user, entry, card, press, sw } = await boot({ on: false, acts: false, address })
  await waitFor(() => expect(sw.hasAttribute('disabled')).toBe(false))
  expect([sw.getAttribute('aria-checked'), entry.textContent, card.queryByText(address), card.queryAllByRole('button')]).toEqual(['false', 'Otras IAApagado', null, []])
  expect(card.getByText(/puede ver por MCP|ver por MCP/)).toBeTruthy()
  // While it is asked it is not pressed again.
  let opened!: (s: DoorState) => void
  vi.mocked(mcp.turn).mockImplementationOnce(() => new Promise((yes) => (opened = yes)))
  await user.click(sw)
  expect([sw.hasAttribute('disabled'), vi.mocked(mcp.turn).mock.calls]).toEqual([true, [[true]]])
  await act(async () => opened({ on: true, acts: false, address }))
  expect((await card.findByText(address)).parentElement!.textContent).toBe(`Dirección${address}`)
  expect([sw.getAttribute('aria-checked'), entry.textContent]).toEqual(['true', 'Otras IAPueden entrar'])
  expect(card.getByText(/lleva la clave.*Nadie ha pedido nada/)).toBeTruthy()
  const said = (): string | null => card.getByRole('status').textContent

  await press('Copiar para Claude Code')
  await waitFor(() => expect(said()).toBe('Copiado: pégalo en un terminal.'))
  expect(mcp.copy).toHaveBeenLastCalledWith('claude')
  await press('Copiar para otra IA')
  await waitFor(() => expect(said()).toBe('Copiado: pégalo en los ajustes de MCP de la otra IA.'))
  expect(mcp.copy).toHaveBeenLastCalledWith('other')
  let changed!: (s: DoorState) => void
  vi.mocked(mcp.renew).mockImplementationOnce(() => new Promise((yes) => (changed = yes)))
  await press('Cambiar la clave')
  // What was copied carries the key from before.
  expect(said()).toBe('')
  await act(async () => changed({ on: true, acts: false, address, last: Date.now() - 3 * 60_000 }))
  await waitFor(() => expect(said()).toContain('Clave cambiada'))
  expect(card.getByText(/Última petición: .*3 min/)).toBeTruthy()

  await user.click(sw)
  expect(mcp.turn).toHaveBeenLastCalledWith(false)
  await waitFor(() => expect(card.queryByText(address)).toBeNull())
  expect(entry.textContent).toBe('Otras IAApagado')
})

it('why the door did not open is said', async () => {
  const { mcp, entry, card, press, sw } = await boot({ on: true, acts: false, address, trouble: { why: 'taken', detail: 'EADDRINUSE' } })
  const alert = await card.findByRole('alert')
  expect(alert.textContent).toContain('Otro programa está usando el puerto de Atril.Hasta entonces no puede entrar ninguna otra IA')
  expect([sw.getAttribute('aria-checked'), entry.textContent, card.queryByText(address), within(alert).getByText('EADDRINUSE') !== null]).toEqual(['true', 'Otras IANo pueden entrar', null, true])
  for (const [why, words] of [['keychain', 'guardar la clave en el Llavero'], ['other', 'abrir la entrada']] as const) {
    vi.mocked(mcp.turn).mockResolvedValueOnce({ on: true, acts: false, address, trouble: { why, detail: 'x' } })
    await press('Volver a intentar')
    await waitFor(() => expect(card.getByRole('alert').textContent).toContain(words))
  }
  await press('Volver a intentar')
  expect(mcp.turn).toHaveBeenLastCalledWith(true)
  expect(await card.findByText(address)).toBeTruthy()
  expect(card.queryByRole('alert')).toBeNull()

  // Nothing to copy is not said to be copied.
  vi.mocked(mcp.copy).mockResolvedValueOnce(false)
  await press('Copiar para Claude Code')
  expect(within(await card.findByRole('alert')).getByText('no key')).toBeTruthy()
  expect(card.getByRole('status').textContent).toBe('')
  await press('Volver a intentar')
  await waitFor(() => expect(card.getByRole('status').textContent).toContain('terminal'))
  vi.mocked(mcp.copy).mockClear()
  // What fails on the way is tried again as it was.
  vi.mocked(mcp.copy).mockRejectedValueOnce(new Error('gone'))
  await press('Copiar para otra IA')
  expect((await card.findByRole('alert')).textContent).toContain('Atril no ha podido hacerlo.')
  await press('Volver a intentar')
  await waitFor(() => expect(card.getByRole('status').textContent).toContain('otra IA'))
  expect([card.queryByRole('alert'), vi.mocked(mcp.copy).mock.calls]).toEqual([null, [['other'], ['other']]])
  // The key from before still lets them in: that is what is said.
  vi.mocked(mcp.renew).mockRejectedValueOnce(new Error('gone'))
  await press('Cambiar la clave')
  expect((await card.findByRole('alert')).textContent).toContain('Todo sigue como estaba.')
  expect([card.queryByText(address) !== null, card.queryByText(/Clave cambiada/)]).toEqual([true, null])
  let changed!: (s: DoorState) => void
  vi.mocked(mcp.renew).mockImplementationOnce(() => new Promise((yes) => (changed = yes)))
  await press('Volver a intentar')
  expect(card.queryByRole('alert')).toBeNull()
  await act(async () => changed({ on: true, acts: false, address }))
  await waitFor(() => expect(card.getByRole('status').textContent).toContain('Clave cambiada'))
  // Turning it off, that fails, is tried again as turning it off.
  vi.mocked(mcp.turn).mockClear().mockRejectedValueOnce(new Error('gone'))
  await userEvent.click(sw)
  await card.findByRole('alert')
  await press('Volver a intentar')
  expect(vi.mocked(mcp.turn).mock.calls).toEqual([[false], [false]])
})

it('the switch waits until it is known how it was left', async () => {
  const { mcp, card, press, sw } = await boot(new Error('gone'))
  await card.findByRole('alert')
  expect(sw.hasAttribute('disabled')).toBe(true)
  await press('Volver a intentar')
  await waitFor(() => expect(sw.hasAttribute('disabled')).toBe(false))
  expect([mcp.get, mcp.turn].map((f) => vi.mocked(f).mock.calls.length)).toEqual([2, 0])
})

it('who comes in is seen without leaving the card', async () => {
  const { mcp, card } = await boot({ on: true, acts: false, address })
  await card.findByText(/Nadie ha pedido nada/)
  vi.useFakeTimers()
  const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  try {
    cleanup()
    render(<App />)
    await later(0)
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }))
    await later(0)
    vi.mocked(mcp.get).mockResolvedValue({ on: true, acts: false, address, last: Date.now() })
    await later(4999)
    expect(screen.queryByText(/Última petición: ahora/)).toBeNull()
    await later(1)
    expect(screen.getByText(/Última petición: ahora/)).toBeTruthy()
    // What was asked before turning it off does not turn it on again; and off, nothing is asked.
    let old!: (s: DoorState) => void
    vi.mocked(mcp.get).mockImplementationOnce(() => new Promise((yes) => (old = yes)))
    await later(5000)
    const now = screen.getByRole('switch', { name: 'Dejarlas entrar', hidden: true })
    fireEvent.click(now)
    await later(0)
    await act(async () => old({ on: true, acts: false, address }))
    expect(now.getAttribute('aria-checked')).toBe('false')
    vi.mocked(mcp.get).mockClear()
    await later(20_000)
    expect(mcp.get).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

it('acting is allowed apart', async () => {
  const { mcp, user, card, sw, press } = await boot({ on: false, acts: false, address })
  await waitFor(() => expect(sw.hasAttribute('disabled')).toBe(false))
  expect(card.queryByRole('switch', { name: 'Dejarlas hacer cosas' })).toBeNull()
  await user.click(sw)
  const acts = await card.findByRole('switch', { name: 'Dejarlas hacer cosas' })
  expect(acts.getAttribute('aria-checked')).toBe('false')
  expect(document.getElementById(acts.getAttribute('aria-describedby')!)!.textContent).toContain('Lo que se publica, se borra o se instala te lo sigue preguntando Atril')
  await user.click(acts)
  expect(mcp.acts).toHaveBeenLastCalledWith(true)
  await waitFor(() => expect(acts.getAttribute('aria-checked')).toBe('true'))
  vi.mocked(mcp.acts).mockRejectedValueOnce(new Error('gone'))
  await user.click(acts)
  await card.findByRole('alert')
  expect(acts.getAttribute('aria-checked')).toBe('true')
  await press('Volver a intentar')
  expect(mcp.acts).toHaveBeenLastCalledWith(false)
  await waitFor(() => expect(acts.getAttribute('aria-checked')).toBe('false'))
})
