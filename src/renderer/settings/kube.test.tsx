// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Clusters, KubeState } from '../../preload/api'
import { mockApi, mockSystemTheme } from '../mockApi'
import { UiProvider } from '../ui'
import { Kube } from './Kube'

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const ended = (way?: 'back' | 'press'): KubeState => ({ trouble: 'signed-out', detail: 'Unauthorized', ...(way && { way }) })
const count = vi.fn()
const section = (shown: boolean) => (
  <UiProvider>
    <Kube shown={shown} onCount={count} />
  </UiProvider>
)
function boot(all: Clusters, states: Record<string, KubeState> = {}) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue(all)
  const check = vi.mocked(pods.check).mockImplementation(async (name) => states[name] ?? 'in')
  vi.useFakeTimers({ shouldAdvanceTime: true })
  return { pods, check, states, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }), ...render(section(false)) }
}
const rows = (): string[][] =>
  screen.getAllByRole('listitem').map((li) => [li.querySelector('strong')!.textContent!, within(li).getByRole('status').textContent!, ...[...li.querySelectorAll('.tag, button')].map((b) => b.textContent!)])
const later = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

it('the clusters and how each one is', async () => {
  const names = ['shop', 'test', 'old', 'far']
  const { check, user, rerender, pods } = boot({ names, current: 'shop' }, { test: ended('back'), old: ended(), far: 'unasked' })
  await screen.findByText('shop')
  expect([count.mock.lastCall, check.mock.calls]).toEqual([[4], []])
  expect(screen.getByText('Los clústeres de tu kubectl. Entras desde la Terminal: Atril no guarda ninguna contraseña.')).toBeTruthy()
  expect(screen.queryByText('No se ha podido abrir el inicio de sesión.')).toBeNull()
  rerender(section(true))
  await waitFor(() =>
    expect(rows()).toEqual([
      ['shop', 'Conectado', 'En Pods'],
      ['test', 'Tu sesión en test ha caducado.', 'Ver en Pods', 'Iniciar sesión', 'Comprobar'],
      ['old', 'Tu sesión en old ha caducado. Quien lleva el clúster te da un acceso nuevo.', 'Ver en Pods', 'Comprobar'],
      ['far', 'Sin comprobar', 'Ver en Pods', 'Comprobar']
    ])
  )
  expect(check.mock.calls).toEqual(names.map((n) => [n, false]))
  expect(screen.getAllByRole('listitem').map((li) => [li.className, li.querySelector('p')!.title])).toEqual([['in', ''], ['out', 'Unauthorized'], ['out', 'Unauthorized'], ['unasked', '']])
  // Coming back to it asks nothing again.
  rerender(section(false))
  rerender(section(true))
  await user.click(screen.getByRole('button', { name: 'Ver test en Pods' }))
  await waitFor(() => expect(rows().map((r) => r[2])).toEqual(['Ver en Pods', 'En Pods', 'Ver en Pods', 'Ver en Pods']))
  expect(vi.mocked(window.atril.ui.set).mock.lastCall).toEqual([{ podsCluster: 'test' }])
  expect(check).toHaveBeenCalledTimes(4)
  vi.mocked(pods.signIn).mockRejectedValue(new Error("Error invoking remote method 'x': Error: no Terminal"))
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión en test' }))
  await screen.findByText('no Terminal')
  expect(screen.getByText('No se ha podido abrir el inicio de sesión.')).toBeTruthy()
  // Tried again, it is no more said.
  vi.mocked(pods.signIn).mockReturnValue(new Promise(() => undefined))
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión en test' }))
  expect(screen.queryByText('No se ha podido abrir el inicio de sesión.')).toBeNull()
  let fail!: (e: Error) => void
  check.mockReturnValue(new Promise((_, no) => (fail = no)))
  await user.click(screen.getByRole('button', { name: 'Comprobar old' }))
  // Meanwhile it says so, and there is nothing to press but where to see it.
  expect(rows()[0]![1]).toBe('Conectado')
  expect([rows()[2], screen.getAllByRole('listitem')[2]!.className]).toEqual([['old', 'Comprobando…', 'Ver en Pods'], 'asking'])
  await act(async () => fail(new Error('odd')))
  await screen.findByText('No he podido leer old.')
})

it('one that may open the browser waits for a press', async () => {
  const { check, states, user, rerender, pods } = boot({ names: ['far'], current: null }, { far: 'unasked' })
  rerender(section(true))
  await screen.findByText('Sin comprobar')
  // The only one there is has nothing to choose.
  expect(rows()).toEqual([['far', 'Sin comprobar', 'Comprobar']])
  states['far'] = ended('press')
  await user.click(screen.getByRole('button', { name: 'Comprobar far' }))
  await screen.findByText('Tu sesión en far ha caducado.')
  expect(check.mock.lastCall).toEqual(['far', true])
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión en far' }))
  await screen.findByText('Termina en la Terminal y luego vuelve a comprobar.')
  expect(vi.mocked(pods.signIn).mock.calls).toEqual([['far']])
  const n = check.mock.calls.length
  await later(20_000)
  expect(check).toHaveBeenCalledTimes(n)
  expect(screen.getByText('Termina en la Terminal y luego vuelve a comprobar.')).toBeTruthy()
  // Checked and still out: it says what is wrong now.
  states['far'] = { trouble: 'silent', detail: '', way: 'press' }
  await user.click(screen.getByRole('button', { name: 'Comprobar far' }))
  await screen.findByText('far no responde.')
  states['far'] = 'in'
  await user.click(screen.getByRole('button', { name: 'Comprobar far' }))
  await screen.findByText('Conectado')
  // Out once more, it is not still waiting for the Terminal.
  states['far'] = 'unasked'
  rerender(section(false))
  expect(rows()).toEqual([['far', 'Conectado']])
})

it('with nothing to list it says what to do', async () => {
  const { pods, user, check, rerender } = boot({ trouble: 'no-cluster', detail: '' })
  rerender(section(true))
  await screen.findByText('kubectl todavía no tiene ningún clúster.')
  expect([screen.queryAllByRole('listitem'), check.mock.calls]).toEqual([[], []])
  expect(count.mock.lastCall).toEqual([0])
  vi.mocked(pods.clusters).mockResolvedValue({ trouble: 'no-kubectl', detail: 'ENOENT' })
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await user.click(await screen.findByRole('button', { name: 'Cómo instalarlo' }))
  expect(pods.install).toHaveBeenCalledTimes(1)
  expect(count.mock.lastCall).toEqual([0])
  vi.mocked(pods.clusters).mockRejectedValue(new Error('broken'))
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByText('broken')
  await screen.findByText('No he podido leer kubectl.')
})

it('two sign-ins at once go each its own way', async () => {
  const { check, states, user, rerender } = boot({ names: ['shop', 'test'], current: 'shop' }, { shop: ended('back'), test: ended('back') })
  rerender(section(true))
  for (const name of ['shop', 'test']) await user.click(await screen.findByRole('button', { name: `Iniciar sesión en ${name}` }))
  await waitFor(() => expect(screen.getAllByText('Termina en la Terminal: vuelve solo.')).toHaveLength(2))
  // Checked by hand meanwhile, it goes on waiting.
  await user.click(screen.getByRole('button', { name: 'Comprobar shop' }))
  await waitFor(() => expect(screen.getAllByText('Termina en la Terminal: vuelve solo.')).toHaveLength(2))
  states['shop'] = 'in'
  await later(5000)
  await screen.findByText('Conectado')
  expect(screen.getAllByText('Termina en la Terminal: vuelve solo.')).toHaveLength(1)
  check.mockClear()
  await later(5000)
  expect(check.mock.calls).toEqual([['test', false]])
})


it('it notices the sign-in by itself', async () => {
  const { check, states, user, rerender } = boot({ names: ['shop'], current: 'shop' }, { shop: ended('back') })
  rerender(section(true))
  const signIn = async (): Promise<void> => {
    await user.click(await screen.findByRole('button', { name: 'Iniciar sesión en shop' }))
    await screen.findByText('Termina en la Terminal: vuelve solo.')
    check.mockClear()
  }
  await signIn()
  await later(5000)
  expect(check.mock.calls).toEqual([['shop', false]])
  // Out of sight it asks nothing.
  rerender(section(false))
  await later(10_000)
  rerender(section(true))
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  await later(10_000)
  expect(check).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(false)
  await later(125_000)
  const most = check.mock.calls.length
  await later(20_000)
  expect([most > 5, check.mock.calls.length]).toEqual([true, most])
  // Nor does it promise to come back by itself any more.
  await screen.findByText('Tu sesión en shop ha caducado.')
  await signIn()
  states['shop'] = 'in'
  await later(5000)
  await screen.findByText('Conectado')
  await later(20_000)
  expect(check).toHaveBeenCalledTimes(1)
})
