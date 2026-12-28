// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PodList, PodsProblem } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const ENDED: PodsProblem = { trouble: 'signed-out', detail: 'Unauthorized' }
const HERE: PodList = { pods: [{ ns: 'pay', name: 'api', of: 'Deployment/api', born: '', state: 'starting', reason: '', restarts: 0, since: new Date().toISOString(), container: 'app', before: false }], only: false }

async function boot(wrong: PodsProblem) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop', 'test'], current: 'shop' })
  vi.mocked(pods.list).mockResolvedValue(wrong)
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  const box = (await screen.findByText(/shop (ha caducado|no responde)\.$/)).closest<HTMLElement>('.problem')!
  return { user, box, pods, buttons: () => within(box).getAllByRole('button').map((b) => b.textContent) }
}

it('one press signs in and the pods come back', async () => {
  const { user, box, pods, buttons } = await boot({ ...ENDED, way: 'back' })
  expect([buttons(), box.querySelector('p')!.textContent]).toEqual([['Iniciar sesión', 'Volver a comprobar'], 'Entras desde la Terminal: Atril no ve tu contraseña.'])
  expect(screen.queryByText('No se ha podido abrir el inicio de sesión.')).toBeNull()
  vi.mocked(pods.signIn).mockRejectedValueOnce(new Error("Error invoking remote method 'x': Error: no Terminal"))
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  await screen.findByText('No se ha podido abrir el inicio de sesión.')
  expect(screen.getByText('no Terminal')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  await screen.findByText('Termina en la Terminal: vuelve solo.')
  expect(screen.queryByText('No se ha podido abrir el inicio de sesión.')).toBeNull()
  expect(vi.mocked(pods.signIn).mock.calls).toEqual([['shop'], ['shop']])
  vi.mocked(pods.list).mockResolvedValue(HERE)
  await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)))
  await screen.findByRole('region', { name: 'pay' })
  expect(vi.mocked(pods.list).mock.calls.every(([, pressed]) => !pressed)).toBe(true)
})

it('one that may open the browser is checked with a press', async () => {
  const { user, pods, buttons } = await boot({ trouble: 'silent', detail: '', way: 'press' })
  expect(buttons()).toEqual(['Iniciar sesión', 'Volver a comprobar'])
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  await screen.findByText('Termina en la Terminal y luego vuelve a comprobar.')
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByText('Entras desde la Terminal: Atril no ve tu contraseña.')
  vi.mocked(pods.list).mockClear().mockResolvedValue(HERE)
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByRole('region', { name: 'pay' })
  await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)))
  // Only the press is one.
  const pressed = vi.mocked(pods.list).mock.calls.map(([, p]) => p)
  expect([pressed.filter(Boolean).length, pressed.length > 1]).toEqual([1, true])
})

it('signing in to one is not signing in to another', async () => {
  const { user, pods } = await boot({ ...ENDED, way: 'back' })
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  await screen.findByText('Termina en la Terminal: vuelve solo.')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'test')
  await screen.findByText('Tu sesión en test ha caducado.')
  expect(screen.getByText('Entras desde la Terminal: Atril no ve tu contraseña.')).toBeTruthy()
  // While a second try is on its way, what went wrong before is not said.
  vi.mocked(pods.signIn).mockRejectedValueOnce(new Error('no Terminal')).mockReturnValueOnce(new Promise(() => undefined))
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  await screen.findByText('no Terminal')
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
  expect(screen.queryByText('no Terminal')).toBeNull()
})

it('with no way in it says who gives it', async () => {
  const { box, buttons } = await boot(ENDED)
  expect([buttons(), box.querySelector('p')!.textContent]).toEqual([['Volver a comprobar'], 'Quien lleva el clúster te da un acceso nuevo.'])
})
