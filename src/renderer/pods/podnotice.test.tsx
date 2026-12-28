// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Notice, Pod } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

beforeEach(() => mockSystemTheme(false, true))
afterEach(cleanup)

const pod = (name: string, of: string, state: Pod['state'], ns = 'pay'): Pod => ({ ns, name, of, born: '', state, reason: state === 'down' ? 'OOMKilled' : '', restarts: 0, since: new Date().toISOString(), container: 'app', before: false })
/** The same for all: a millisecond between two would change their order. */
const NOW = Date.now()
const fall = (id: string, vars: Notice['vars'], title = 'api'): Notice => ({ id, kind: 'pod', at: NOW, read: false, title, ...(vars && { vars }) })
const API = { cluster: 'two', ns: 'pay', of: 'Deployment/api' }

function boot(notices: Notice[]) {
  mockApi({ notices })
  const { pods, notify } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['one', 'two'], current: 'one' })
  vi.mocked(pods.list).mockImplementation(async (cluster) => ({ pods: cluster === 'one' ? [pod('first', 'Deployment/first', 'down')] : [pod('a-down', 'Deployment/a', 'down'), pod('api-2', 'Deployment/api', 'well', 'buy'), pod('api-1', 'Deployment/api', 'well'), pod('api-3', 'Deployment/api', 'down')], only: false }))
  let press: Parameters<typeof notify.onOpen>[0] = () => undefined
  notify.onOpen = (cb) => {
    press = cb
    return () => undefined
  }
  render(<App />)
  return { user: userEvent.setup(), press: (to: Parameters<typeof press>[0]) => act(() => press(to)), list: vi.mocked(pods.list) }
}
const open = (): string | null => document.querySelector('.pod-detail h2')?.textContent ?? null

it("a fallen pod's notice opens it", async () => {
  const { user, press, list } = boot([fall('n1', { ...API, reason: 'OOMKilled' }), fall('n2', { cluster: 'one', trouble: 'silent' }, 'one')])
  await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
  const feed = screen.getByRole('list', { name: 'Avisos' })
  expect(within(feed).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Pod caídoapi se ha caídoSe quedó sin memoria · pay · twoahora', 'Pod caídoNadie está vigilando oneone no responde.ahora'])
  await user.click(within(feed).getByRole('button', { name: /api se ha caído/ }))
  await waitFor(() => expect(open()).toBe('api-3'))
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Clúster' }).value).toBe('two')

  // What the person picks after stays; another notice takes them to its own.
  await user.click(screen.getByRole('button', { name: /^a-down/ }))
  expect(open()).toBe('a-down')
  press({ kind: 'pod', ...API, ns: 'buy' })
  await waitFor(() => expect(open()).toBe('api-2'))

  // The one of a cluster opens it, on what is down in it.
  press({ kind: 'pod', cluster: 'one' })
  await waitFor(() => expect(open()).toBe('first'))
  expect(list).toHaveBeenLastCalledWith('one', false)

  // Coming back by the rail, nothing of the notice is left.
  press({ kind: 'pod', ...API, ns: 'buy' })
  await waitFor(() => expect(open()).toBe('api-2'))
  await user.click(screen.getByRole('button', { name: /^Avisos/ }))
  await user.click(screen.getByRole('button', { name: /^Pods/ }))
  await waitFor(() => expect(open()).toBe('a-down'))
})

it('a stuck deployment is said in the feed', async () => {
  const { user } = boot([fall('n1', { ...API, stuck: 1 })])
  await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
  const row = within(screen.getByRole('list', { name: 'Avisos' })).getByRole('listitem')
  expect(row.textContent).toBe('Atascadoapi no termina de desplegarsepay · twoahora')
  await user.click(within(row).getByRole('button'))
  await waitFor(() => expect(open()).toBe('api-3'))
})

it('what is ahead is said in the feed', async () => {
  const { user } = boot([fall('n1', { ...API, ahead: 'late', due: new Date(2026, 11, 27, 4, 5).toISOString() })])
  await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
  const row = within(screen.getByRole('list', { name: 'Avisos' })).getByRole('listitem')
  expect(row.textContent).toBe('Antes de caerapi no se ha ejecutadoTocaba el 27 de diciembre a las 04:05 · pay · twoahora')
  await user.click(within(row).getByRole('button'))
  await waitFor(() => expect(open()).toBe('api-3'))
})
