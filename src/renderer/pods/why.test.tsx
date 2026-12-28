// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Notice, Pod, PodWatch, PodWhy } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const AT = new Date(Date.now() - 240_000).toISOString()
const pod = (name: string, state: Pod['state'] = 'down', ns = 'pay'): Pod => ({ ns, name, of: `Deployment/${name.split('-')[0]}`, born: AT, state, reason: state === 'down' ? 'CrashLoopBackOff' : '', restarts: 6, since: AT, container: 'app', before: false })
const WHY = { looks: 'Falta **DB_POOL_MAX**.', first: 'Mira su configuración.' }
const API = { cluster: 'shop', ns: 'pay', of: 'Deployment/api' }
const fall = (vars = {}): Notice => ({ id: 'n1', at: Date.now(), kind: 'pod', title: 'api', read: false, vars: { ...API, reason: 'CrashLoopBackOff', ...vars } }) as Notice

async function boot(list: Pod[], { watched = { things: [], why: false } as PodWatch, notices = [] as Notice[] } = {}) {
  const api = mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop', 'other'], current: 'shop' })
  vi.mocked(pods.list).mockResolvedValue({ pods: list, only: false })
  vi.mocked(pods.detail).mockResolvedValue({ lines: ['DB_POOL_MAX is required'], events: [] })
  vi.mocked(pods.watched).mockResolvedValue(watched)
  const user = userEvent.setup()
  render(<App />)
  act(() => api.pushNotices(notices))
  const go = async (name: RegExp) => user.click(await screen.findByRole('button', { name }))
  await go(/^Pods/)
  await screen.findByRole('region', { name: 'pay' })
  return { api, user, go, why: vi.mocked(pods.why), turn: vi.mocked(pods.turnWhy) }
}
const ASK = 'Que Claude mire por qué'
const box = (): HTMLElement | null => screen.queryByRole('group', { name: 'Por qué, según Claude' })
const openPod = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))

it('a press says why it is down', async () => {
  const { user, why } = await boot([pod('api-1'), pod('web-1'), pod('new-1', 'starting')])
  await waitFor(() => expect(box()).toBeTruthy())
  expect(box()!.textContent).toBe(`${ASK}Se envían a Claude sus últimas líneas, sin lo que parezca una clave.`)
  let say: (w: PodWhy) => void = () => undefined
  why.mockImplementationOnce(() => new Promise((r) => (say = r)))
  await user.click(within(box()!).getByRole('button', { name: ASK }))
  expect(why).toHaveBeenCalledWith('shop', 'pay', 'api-1')
  expect(within(box()!).getByRole('status').textContent).toBe('Claude está leyendo sus últimas líneas…')
  expect(box()!.getAttribute('aria-busy')).toBe('true')
  await act(async () => say(WHY))
  expect(box()!.getAttribute('aria-busy')).toBe('false')
  // Plain text: what a pod says is somebody else's.
  expect(box()!.textContent).toBe('Por qué, según ClaudeFalta **DB_POOL_MAX**.Mira primero: Mira su configuración.Volver a mirar')
  // It is of that pod, and stays with it.
  await openPod(user, 'web-1')
  expect(within(box()!).getByRole('button', { name: ASK })).toBeTruthy()
  await openPod(user, 'new-1')
  expect(box()).toBeNull()
  await openPod(user, 'api-1')
  expect(box()!.textContent).toContain('DB_POOL_MAX')
  expect(why).toHaveBeenCalledTimes(1)
  why.mockResolvedValueOnce({ ...WHY, looks: 'Otra cosa.' })
  await user.click(within(box()!).getByRole('button', { name: 'Volver a mirar' }))
  await waitFor(() => expect(box()!.textContent).toContain('Otra cosa.'))
})

it('a failure can be tried again', async () => {
  const { user, why } = await boot([pod('api-1')])
  why.mockResolvedValueOnce({ error: 'Claude no ha contestado a tiempo.', detail: 'timeout' }).mockRejectedValueOnce(new Error('gone')).mockResolvedValueOnce(WHY)
  await user.click(await screen.findByRole('button', { name: ASK }))
  await screen.findByText('Claude no ha contestado a tiempo.')
  await user.click(within(box()!).getByRole('button', { name: 'Volver a intentar' }))
  await screen.findByText('Claude ha fallado.')
  await user.click(within(box()!).getByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(box()!.textContent).toContain('DB_POOL_MAX'))
})

it('an answer that comes after leaving its pod is kept', async () => {
  const { user, why } = await boot([pod('api-1'), pod('web-1')])
  let say: (w: PodWhy) => void = () => undefined
  why.mockImplementationOnce(() => new Promise((r) => (say = r)))
  await user.click(await screen.findByRole('button', { name: ASK }))
  await openPod(user, 'web-1')
  // Back before it comes, it is still looking.
  await openPod(user, 'api-1')
  expect(within(box()!).getByRole('status')).toBeTruthy()
  await act(async () => say(WHY))
  expect(box()!.textContent).toContain('DB_POOL_MAX')
  expect(why).toHaveBeenCalledTimes(1)
})

it('the switch says what is sent', async () => {
  await boot([pod('api-1')])
  expect(screen.queryByRole('switch')).toBeNull()
  cleanup()
  const { user, turn } = await boot([pod('api-1')], { watched: { things: [API], why: false } })
  const sw = (checked: boolean) => screen.findByRole('switch', { name: 'Claude mira por qué', checked, description: 'Lo que dice un pod vigilado al caerse se envía a Claude, sin lo que parezca una clave.' })
  turn.mockImplementation(async (why) => ({ things: [API], why }))
  expect((await sw(false)).closest('label')!.title).toMatch(/^Lo que dice un pod vigilado/)
  await user.click(await sw(false))
  expect(turn).toHaveBeenLastCalledWith(true)
  turn.mockRejectedValueOnce(new Error('disk full'))
  await user.click(await sw(true))
  await screen.findByText('No se ha podido guardar.')
  await user.click(await sw(true))
  await sw(false)
  expect(turn).toHaveBeenLastCalledWith(false)
  expect(screen.queryByText('No se ha podido guardar.')).toBeNull()
})

it('the notice of a fall brings why', async () => {
  const { api, user, go, why } = await boot([pod('api-1'), pod('api-2'), pod('api-1', 'down', 'zeta')], { notices: [fall()] })
  const plain = { id: 'n0', at: Date.now(), kind: 'quota', title: '', read: false } as Notice
  await waitFor(() => expect(screen.getAllByRole('button', { name: ASK })).toBeTruthy())
  // It comes with the detail open, and one that failed does not hide it.
  why.mockResolvedValueOnce({ error: 'Claude ha fallado.', detail: 'x' })
  await user.click(within(box()!).getByRole('button', { name: ASK }))
  await screen.findByText('Claude ha fallado.')
  // Another cluster has one called the same.
  act(() => api.pushNotices([plain, fall({ cluster: 'other', pod: 'api-1', ...WHY })]))
  expect(box()!.textContent).toContain('Claude ha fallado.')
  act(() => api.pushNotices([plain, fall({ cluster: 'other', pod: 'api-1', ...WHY, looks: 'De otro.' }), fall({ pod: 'api-1', ...WHY })]))
  await waitFor(() => expect(box()!.textContent).toBe('Por qué, según ClaudeFalta **DB_POOL_MAX**.Mira primero: Mira su configuración.Volver a mirar'))
  await user.click(within(screen.getByRole('region', { name: 'zeta' })).getByRole('button', { name: /^api-1/ }))
  expect(within(box()!).getByRole('button', { name: ASK })).toBeTruthy()
  await openPod(user, 'api-2')
  expect(within(box()!).getByRole('button', { name: ASK })).toBeTruthy()
  act(() => api.pushNotices([plain, fall({ pod: 'api-1', ...WHY })]))
  await go(/^Avisos/)
  const row = await screen.findByRole('button', { name: /api se ha caído/ })
  expect([...row.querySelectorAll('.detail')].map((d) => d.textContent)).toEqual(['Se reinicia sin parar · pay · shop', WHY.looks])
  await user.click(row)
  await waitFor(() => expect(box()?.textContent).toContain('Mira su configuración.'))
  expect(why).toHaveBeenCalledTimes(1)
  // Asked again, it is seen to look, and what it says now is what counts.
  let say: (w: PodWhy) => void = () => undefined
  why.mockImplementationOnce(() => new Promise((r) => (say = r)))
  await user.click(within(box()!).getByRole('button', { name: 'Volver a mirar' }))
  expect(within(box()!).getByRole('status')).toBeTruthy()
  await act(async () => say({ ...WHY, looks: 'Otra cosa.' }))
  expect(box()!.textContent).toContain('Otra cosa.')
  cleanup()
  // One that is well again keeps why, and there is nothing to look at again.
  const well = await boot([pod('api-1', 'well'), pod('web-1')])
  act(() => well.api.pushNotices([fall({ pod: 'api-1', ...WHY })]))
  await well.user.click(await screen.findByRole('button', { name: '1 bien' }))
  await openPod(well.user, 'api-1')
  expect(box()!.textContent).toBe('Por qué, según ClaudeFalta **DB_POOL_MAX**.Mira primero: Mira su configuración.')
  await openPod(well.user, 'web-1')
  // Once that fall is over it is no more of this pod.
  act(() => well.api.pushNotices([fall({ pod: '', ...WHY })]))
  await openPod(well.user, 'api-1')
  expect(box()).toBeNull()
  await openPod(well.user, 'web-1')
  await waitFor(() => expect(within(box()!).getByRole('button', { name: ASK })).toBeTruthy())
})
