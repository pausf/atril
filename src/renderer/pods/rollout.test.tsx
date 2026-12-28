// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Pod, PodRollout } from '../../preload/api'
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

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString()
const pod = (name: string, state: Pod['state'] = 'well', born = ago(60), ns = 'pay'): Pod => ({ ns, name, of: `Deployment/${name.split('-')[0]}`, born, state, reason: '', restarts: 0, since: born, container: 'app', before: false })
const going = (over: Partial<PodRollout> = {}): PodRollout => ({ ns: 'pay', name: 'api', state: 'going', total: 5, updated: 3, silent: 0, since: ago(3), ...over })

async function boot(answer: PodRollout[] | ((cluster: string) => Promise<PodRollout[]>), list: Pod[] = [pod('api-1')]) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop', 'other'], current: 'shop' })
  vi.mocked(pods.list).mockImplementation(async () => ({ pods: list, only: false }))
  const asked = vi.mocked(pods.rollouts)
  asked.mockImplementation(async (c) => (typeof answer === 'function' ? answer(c) : answer))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await waitFor(() => expect(asked).toHaveBeenCalled())
  await act(async () => undefined)
  return { user, asked, again: async () => act(async () => void fireEvent(document, new Event('visibilitychange'))) }
}
const group = (ns = 'pay'): HTMLElement | null => within(screen.getByRole('region', { name: ns })).queryByRole('group', { name: 'Despliegues' })
const lines = (ns = 'pay'): (string | null)[] => [...group(ns)!.querySelectorAll('.rollout')].map((r) => r.textContent)
const bars = (): string[] => [...group()!.querySelectorAll<HTMLElement>('.rollout-bar i')].map((i) => i.style.width)

it('a deployment is followed in its namespace', async () => {
  const now = [going({ silent: 2 }), going({ name: 'solo', ns: 'buy', total: 1, updated: 0, silent: 1 })]
  const { asked, again } = await boot(async () => [...now])
  expect(lines()).toEqual(['api3 de 5 con la versión nueva · 2 no responden todavía'])
  expect(bars()).toEqual(['60%'])
  // It goes over its pods, and a namespace that has none is there too.
  expect(group()!.compareDocumentPosition(screen.getByRole('button', { name: /1 bien/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(lines('buy')).toEqual(['solo0 de 1 con la versión nueva · 1 no responde todavía'])
  now[0] = going({ updated: 5 })
  await again()
  expect(lines()).toEqual(['api5 de 5 con la versión nueva'])
  expect(asked.mock.calls).toEqual([['shop'], ['shop']])
  now.length = 0
  await again()
  expect(group()).toBeNull()
  expect(screen.queryByRole('region', { name: 'buy' })).toBeNull()
})

it('one that is stuck paused or done says so', async () => {
  await boot([going({ state: 'stuck', since: ago(12), silent: 1 }), going({ name: 'cola', state: 'paused' }), going({ name: 'web', state: 'done', since: ago(2) }), going({ name: 'zero', total: 0, updated: 0 })])
  expect(lines()).toEqual(['apiAtascado · hace 12 min · 3 de 5 con la versión nueva · 1 no responde todavía', 'colaEn pausa · 3 de 5 con la versión nueva', 'webDesplegado · hace 2 min', 'zero0 de 0 con la versión nueva'])
  expect([...group()!.querySelectorAll('.rollout')].map((r) => [r.className, r.querySelector('.rollout-bar') !== null])).toEqual([['rollout stuck', true], ['rollout paused', true], ['rollout done', false], ['rollout going', true]])
  expect(bars()).toEqual(['60%', '60%', '100%'])
})

it("another cluster's are not shown", async () => {
  const waits: Record<string, (r: PodRollout[]) => void> = {}
  const { user, asked, again } = await boot((c) => new Promise((done) => (waits[c] = done)))
  // One at a time: the slow one is waited for.
  await again()
  expect(asked.mock.calls).toEqual([['shop']])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'other')
  await waitFor(() => expect(asked).toHaveBeenLastCalledWith('other'))
  await act(async () => waits['shop']!([going()]))
  expect(group()).toBeNull()
  await act(async () => waits['other']!([going({ name: 'mine' })]))
  expect(lines()).toEqual(['mine3 de 5 con la versión nueva'])
  // Gone to another, those of the one before are not of it.
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'shop')
  await waitFor(() => expect(asked).toHaveBeenLastCalledWith('shop'))
  expect(screen.getByRole('region', { name: 'pay' })).toBeTruthy()
  expect(group()).toBeNull()
  await act(async () => waits['shop']!([going()]))
  expect(lines()).toHaveLength(1)
  // Its failure takes the lines away and nothing else.
  asked.mockRejectedValue(new Error('no'))
  await again()
  expect(group()).toBeNull()
  expect(screen.getByRole('region', { name: 'pay' })).toBeTruthy()
})

it('a press opens one of its pods', async () => {
  const list = [pod('api-1', 'well', ago(9)), pod('api-2', 'well', ago(1)), pod('api-3', 'well', ago(5)), pod('web-1', 'down', ago(9)), pod('web-2', 'well', ago(1)), pod('api-9', 'down', ago(0), 'buy')]
  const { user } = await boot([going(), going({ name: 'web' }), going({ name: 'none' })], list)
  const opened = (): string | null => screen.getByRole('complementary', { name: /-\d$/ }).getAttribute('aria-label')
  await user.click(within(group()!).getByRole('button', { name: /^api/ }))
  expect(opened()).toBe('api-2')
  await user.click(within(group()!).getByRole('button', { name: /^web/ }))
  expect(opened()).toBe('web-1')
  expect(within(group()!).queryByRole('button', { name: /^none/ })).toBeNull()
  expect(lines()[2]).toMatch(/^none/)
})

it('the lines go when the cluster does not answer', async () => {
  const { asked, again } = await boot([going()])
  expect(lines()).toHaveLength(1)
  vi.mocked(window.atril.pods.list).mockResolvedValueOnce({ trouble: 'silent', detail: '' })
  await again()
  expect([group(), screen.getByRole('region', { name: 'pay' })]).toEqual([null, expect.anything()])
  await again()
  expect([lines().length, asked.mock.calls.length]).toEqual([1, 2])
})

it('only the last answer counts, and only while it is looked at', async () => {
  const waits: ((r: PodRollout[]) => void)[] = []
  const { user, asked, again } = await boot(() => new Promise((done) => waits.push(done)))
  const box = screen.getByRole('combobox', { name: 'Clúster' })
  for (const [i, c] of ['other', 'shop'].entries()) {
    await user.selectOptions(box, c)
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(i + 2))
  }
  await act(async () => waits[0]!([going({ name: 'older' })]))
  expect(group()).toBeNull()
  await act(async () => waits[2]!([going({ name: 'newer' })]))
  expect(lines()).toEqual(['newer3 de 5 con la versión nueva'])
  // Hidden while the pods were on their way.
  let answer!: () => void
  vi.mocked(window.atril.pods.list).mockImplementationOnce(() => new Promise((done) => (answer = () => done({ pods: [pod('api-1')], only: false }))))
  await again()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  await act(async () => answer())
  expect(asked).toHaveBeenCalledTimes(3)
})
