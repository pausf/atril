// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Pod, PodBrief, PodChange, PodWhy } from '../../preload/api'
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
const pod = (name: string, state: Pod['state'] = 'down'): Pod => ({ ns: 'pay', name, of: `Deployment/${name.split('-')[0]}`, born: AT, state, reason: '', restarts: 6, since: AT, container: 'app', before: false })
const change = (over: Partial<Extract<PodChange, { at: string }>> = {}): PodChange => ({ at: new Date(Date.now() - 720_000).toISOString(), back: false, other: false, images: [{ name: 'api', from: '4.11.2', to: '4.12.0' }], ...over })

async function boot(list: Pod[], answer: PodChange | ((of: string) => Promise<PodChange>) = change()) {
  mockApi({ repos: [{ id: 'api', path: '/r/api', mode: 'worktree' }, { id: 'web', path: '/r/web', mode: 'worktree' }] as never }, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods, chat } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
  vi.mocked(pods.list).mockResolvedValue({ pods: list, only: false })
  const asked = vi.mocked(pods.change)
  asked.mockImplementation(async (_c, _n, of) => (typeof answer === 'function' ? answer(of) : answer))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await screen.findByRole('region', { name: 'pay' })
  return { user, asked, brief: vi.mocked(pods.brief), open: vi.mocked(chat.open) }
}
const box = (): HTMLElement | null => screen.queryByRole('group', { name: 'Qué cambió' })
const says = async (answer: PodChange): Promise<string> => {
  await boot([pod('api-1')], answer)
  await waitFor(() => expect(box()).toBeTruthy())
  const text = [...box()!.querySelectorAll('p')].map((p) => p.textContent).join('|')
  cleanup()
  return text
}
const openPod = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))

it('what changed is beside what fell', async () => {
  expect(await says(change())).toBe('Último despliegue hace 12 min|api 4.11.2 → 4.12.0')
  expect(await says(change({ other: true }))).toBe('Último despliegue hace 12 min|api 4.11.2 → 4.12.0|También cambió su configuración.')
  expect(await says(change({ other: true, images: [] }))).toBe('Último despliegue hace 12 min|Cambió su configuración.')
  expect(await says(change({ images: [] }))).toBe('Último despliegue hace 12 min|Se reinició sin cambiar nada.')
  expect(await says(change({ back: true, images: [{ name: 'api', from: '', to: '3' }, { name: 'side', from: '1', to: '' }] }))).toBe('Volvió a una versión anterior.|api 3, nueva|side 1, quitada')
  expect(await says({ alone: true })).toBe('No hay una versión anterior con la que comparar.')
  // It goes before why it fell; of what is not a Deployment there is nothing.
  await boot([pod('api-1')])
  await waitFor(() => expect(box()).toBeTruthy())
  expect(box()!.compareDocumentPosition(screen.getByRole('group', { name: 'Por qué, según Claude' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  cleanup()
  const { asked } = await boot([pod('api-1')], null)
  await waitFor(() => expect(asked).toHaveBeenCalled())
  await act(async () => undefined)
  expect(box()).toBeNull()
})

it('it is asked once for each pod', async () => {
  const waits = new Map<string, (c: PodChange) => void>()
  const { user, asked } = await boot([pod('api-1'), pod('web-1')], (of) => new Promise((ok) => waits.set(of, ok)))
  await waitFor(() => expect(asked.mock.calls).toEqual([['shop', 'pay', 'Deployment/api', false]]))
  // Asked for the pods again, it is not asked again.
  const lists = vi.mocked(window.atril.pods.list)
  const before = lists.mock.calls.length
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(lists.mock.calls.length).toBeGreaterThan(before))
  expect(asked).toHaveBeenCalledTimes(1)
  // One that comes late is not of the pod that is open now, and what was said of the one before goes with it.
  await openPod(user, 'web-1')
  await act(async () => waits.get('Deployment/api')!(change()))
  expect(box()).toBeNull()
  await act(async () => waits.get('Deployment/web')!({ why: 'forbidden' }))
  expect(within(box()!).getByText('No he podido leer qué cambió.')).toBeTruthy()
  expect(box()!.textContent).toContain('forbidden')
  asked.mockRejectedValueOnce(new Error('broken'))
  await user.click(within(box()!).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(box()!.textContent).toContain('broken'))
  asked.mockResolvedValueOnce({ alone: true })
  await user.click(within(box()!).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(box()!.textContent).toBe('Qué cambióNo hay una versión anterior con la que comparar.'))
  expect(asked).toHaveBeenCalledTimes(4)
  expect(asked.mock.calls.map((c) => c[3])).toEqual([false, false, true, true])
  await openPod(user, 'api-1')
  await act(async () => waits.get('Deployment/api')!(change()))
  expect(box()!.textContent).toContain('4.12.0')
  expect(screen.getAllByRole('button', { name: 'Crear tarea' })).toHaveLength(1)
})

it('the changes are under the versions', async () => {
  const commits = Array.from({ length: 7 }, (_, i) => ({ title: `Change ${i}`, ...(i === 1 && { url: 'https://github.com/acme/api/pull/9' }) }))
  const { user, open } = await boot([pod('api-1')], change({ found: { project: 'api', commits, more: true } }))
  const list = async () => within(await screen.findByRole('list', { name: 'Cambios en api' })).getAllByRole('listitem').map((l) => l.textContent)
  expect(await list()).toEqual([0, 1, 2, 3, 4].map((i) => `Change ${i}`))
  expect(within(box()!).getAllByRole('button').map((b) => b.textContent)).toEqual(['Change 1', '2 más'])
  await user.click(within(box()!).getByRole('button', { name: 'Change 1' }))
  expect(open).toHaveBeenCalledWith('https://github.com/acme/api/pull/9')
  await user.click(within(box()!).getByRole('button', { name: '2 más' }))
  expect(await list()).toEqual([...commits.map((c) => c.title), 'y más'])
  expect(within(box()!).queryByRole('button', { name: /más/ })).toBeNull()
  cleanup()
  // Five are all there is.
  await boot([pod('api-1')], change({ found: { project: 'api', commits: commits.slice(0, 5), more: false } }))
  expect(await list()).toHaveLength(5)
  expect(within(box()!).queryByRole('button', { name: /más/ })).toBeNull()
  cleanup()
  expect(await says(change({ found: { project: 'api', commits: [], more: false } }))).toMatch(/\|La versión nueva no va por delante de la anterior en api\.$/)
  expect(await says(change({ found: 'nowhere' }))).toMatch(/\|Esta versión no está en ningún proyecto de este Mac\.$/)
})

it('from a fall to a task', async () => {
  const { user, brief } = await boot([pod('api-1'), pod('new-1', 'starting')])
  const make = () => screen.findByRole('button', { name: 'Crear tarea' })
  brief.mockRejectedValueOnce(new Error('no cluster'))
  await user.click(await make())
  expect(await screen.findByText('No he podido escribir la tarea.')).toBeTruthy()
  let answer!: (b: PodBrief) => void
  brief.mockImplementationOnce(() => new Promise((ok) => (answer = ok)))
  await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Escribiéndola…' }).disabled).toBe(true)
  await act(async () => answer({ project: 'web', text: 'api-1: down' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByDisplayValue('api-1: down')).toBeTruthy()
  expect(within(dialog).getByLabelText<HTMLSelectElement>('Repo').value).toBe('web')
  expect(brief.mock.calls.at(-1)).toEqual(['shop', 'pay', 'api-1', undefined])
  await user.keyboard('{Escape}')
  // Gone to another pod, a task that comes late opens nothing.
  brief.mockImplementationOnce(() => new Promise((ok) => (answer = ok)))
  await user.click(await make())
  await openPod(user, 'new-1')
  await act(async () => answer({ text: 'late' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  // What Claude said goes with it; what is not down has no task.
  await openPod(user, 'new-1')
  expect(screen.queryByRole('button', { name: /Crear tarea|Escribiéndola/ })).toBeNull()
  await openPod(user, 'api-1')
  // While Claude looks, and when it could not, there is nothing of it to say.
  let failed!: (w: PodWhy) => void
  vi.mocked(window.atril.pods.why).mockImplementationOnce(() => new Promise((ok) => (failed = ok)))
  await user.click(screen.getByRole('button', { name: 'Que Claude mire por qué' }))
  await user.click(await make())
  expect(brief.mock.calls.slice(3)).toEqual([['shop', 'pay', 'api-1', undefined]])
  await user.keyboard('{Escape}')
  await act(async () => failed({ error: 'Claude no ha podido.', detail: 'x' }))
  await user.click(await make())
  expect(brief.mock.calls.slice(4)).toEqual([['shop', 'pay', 'api-1', undefined]])
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: /Que Claude mire por qué|Volver a/ }))
  await screen.findByText('Falta DB_POOL_MAX.')
  await user.click(await make())
  expect(brief.mock.calls.slice(5)).toEqual([['shop', 'pay', 'api-1', 'Falta DB_POOL_MAX.\nMira su configuración.']])
})
