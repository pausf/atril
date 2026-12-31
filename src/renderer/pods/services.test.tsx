// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Pod, PodList, PodRollout, PodThing } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'
import { leadOf, servicesOf } from './group'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString()
const pod = (of: string, n: string | number, over: Partial<Pod> = {}): Pod => ({ ns: 'pay', name: `${of}-${n}`, of: `Deployment/${of}`, born: ago(90), state: 'well', reason: '', restarts: 0, since: ago(90), container: 'app', before: false, ...over })
const down = (of: string, n: string | number, over: Partial<Pod> = {}): Pod => pod(of, n, { state: 'down', reason: 'CrashLoopBackOff', restarts: 6, since: ago(4), ...over })
const many = (of: string, n: number, over: Partial<Pod> = {}): Pod[] => Array.from({ length: n }, (_, i) => pod(of, `w${String(i).padStart(2, '0')}`, over))
const thing = (name: string, ns = 'pay', cluster = 'shop'): PodThing => ({ cluster, ns, of: `Deployment/${name}` })
const rollout = (name: string, over: Partial<PodRollout> = {}): PodRollout => ({ ns: 'pay', name, state: 'going', total: 4, updated: 1, silent: 0, since: ago(3), ...over })

let notice: Parameters<typeof window.atril.notify.onOpen>[0] = () => undefined
async function boot(pods: Pod[], { watched = [] as PodThing[], rollouts = [] as PodRollout[], dock = true, only = false } = {}) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {}, ...(dock && { look: 'dock' as const }) })
  const api = window.atril.pods
  vi.mocked(api.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
  vi.mocked(api.list).mockResolvedValue({ pods, only } satisfies PodList)
  vi.mocked(api.rollouts).mockResolvedValue(rollouts)
  vi.mocked(api.watched).mockResolvedValue({ things: watched, why: false })
  vi.mocked(api.watch).mockImplementation(async (x, on) => ({ things: on ? [...watched, x] : watched.filter((w) => w.of !== x.of), why: false }))
  vi.mocked(api.detail).mockResolvedValue({ lines: ['hello'], events: [] })
  window.atril.notify.onOpen = (cb) => ((notice = cb), () => undefined)
  const user = userEvent.setup()
  render(<App />)
  if (dock) await waitFor(() => expect(document.querySelector('.docked')).toBeTruthy())
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  if (dock && pods.length + watched.length > 0) await screen.findByRole('group', { name: 'Servicios' })
  return user
}
const cards = (): (string | null)[] => [...document.querySelectorAll('.svcs > .svc:not(.svc-all)')].map((c) => c.querySelector('h2, b')!.textContent)
const card = (name: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('.svcs > .svc')].find((c) => c.querySelector('h2, b')!.textContent === name)!
const all = (): HTMLElement => document.querySelector<HTMLElement>('.svc-all')!
const list = (): HTMLElement | null => screen.queryByRole('region', { name: 'Todos los servicios' })
const rows = (): (string | null)[] => [...list()!.querySelectorAll('li b')].map((b) => b.textContent)
const shown = (): string | null => document.querySelector('.svc-under:not([hidden]) .pod-detail h2')?.textContent ?? null

it('the services go by what is worse', () => {
  const watched = [thing('zz')]
  const got = servicesOf('shop', [pod('ok', 1), pod('zz', 1), pod('done', 1, { state: 'finished' }), pod('off', 1, { state: 'leaving' }), pod('new', 1, { state: 'starting' }), pod('bad', 1), down('bad', 2), pod('ok', 1, { ns: 'buy' }), pod('ok', 0)], [thing('empty')], [rollout('ghost'), rollout('ok')], (x) => watched.some((w) => w.of === x.of && w.cluster === x.cluster))
  expect(got.map((s) => `${s.ns} ${s.name} ${s.state}`)).toEqual(['pay bad down', 'pay new starting', 'pay off leaving', 'pay zz well', 'buy ok well', 'pay ok well', 'pay done finished', 'pay empty undefined', 'pay ghost undefined'])
  expect(got[0]!.pods.map((p) => p.name)).toEqual(['bad-2', 'bad-1'])
  expect(got[5]!.pods.map((p) => p.name)).toEqual(['ok-0', 'ok-1'])
  expect(got.filter((s) => s.deploying).map((s) => s.name)).toEqual(['ok', 'ghost'])
  expect(got.map((s) => s.watched)).toEqual([false, false, false, true, false, false, false, false, false])
  expect([leadOf([pod('a', 1), pod('a', 2, { born: ago(1) }), down('a', 3)])!.name, leadOf([pod('a', 1), pod('a', 2, { born: ago(1) })])!.name, leadOf([])]).toEqual(['a-3', 'a-2', undefined])
})

it('a card is a service and a square is a pod', async () => {
  const user = await boot([...many('api', 29), down('api', 'x'), ...many('web', 6), pod('sync', 1, { state: 'starting' }), pod('a', 1), pod('b', 1), pod('c', 1), pod('c', 2, { state: 'finished' })])
  expect(cards()).toEqual(['api', 'sync', 'a', 'b'])
  const squares = [...card('api').querySelectorAll('.svc-pods i')].map((i) => i.className)
  expect([squares.length, squares.slice(0, 2), card('api').querySelector('.svc-pods small')!.textContent]).toEqual([24, ['down', 'well'], '6 más'])
  expect([card('a').querySelectorAll('.svc-pods i').length, card('a').querySelector('.svc-pods small')]).toEqual([1, null])
  expect([...card('sync').querySelectorAll('small, .svc-says')].map((x) => x.textContent)).toEqual(['pay', '1 pod', 'Arrancando'])
  expect(card('api').textContent).toContain('30 pods')
  expect(all().textContent).toBe('+2servicios7 pods bien')
  // The bot of each one watches it.
  await user.click(within(card('sync')).getByRole('button', { name: 'Vigilar sync' }))
  expect(window.atril.pods.watch).toHaveBeenLastCalledWith(thing('sync'), true)
  cleanup()
  await boot([pod('a', 1), pod('b', 1), pod('c', 1), pod('d', 1), pod('e', 1)])
  expect(all().textContent).toBe('+1servicio1 pod bien')
  cleanup()
  await boot([pod('a', 1)])
  expect([cards(), all().textContent]).toEqual([['a'], 'Ver todos'])
})

it('the open service names what fails', async () => {
  const user = await boot([...many('api', 3), pod('api', 'end', { state: 'finished' }), down('api', 'x', { restarts: 1 }), down('api', 'y', { since: ago(20) }), pod('api', 'z', { state: 'starting' }), pod('web', 1), pod('web', 2, { born: ago(1) })])
  const names = (of: string): (string | null)[] => [...card(of).querySelectorAll('li')].map((r) => r.textContent)
  expect(card('api').querySelector('.svc-says')!.textContent).toBe('2 de 7 caídos · hace 20 min')
  expect(names('api')).toEqual(['api-xSe reinicia sin parar1 reinicio', 'api-ySe reinicia sin parar6 reinicios', 'api-zArrancando', '3 bien · 1 terminado'])
  await waitFor(() => expect(shown()).toBe('api-x'))
  await user.click(within(card('api')).getByRole('button', { name: /^api-y/ }))
  expect([shown(), card('api').querySelector('[aria-current]')!.textContent]).toEqual(['api-y', 'api-ySe reinicia sin parar6 reinicios'])
  const fold = within(card('api')).getByRole('button', { name: '3 bien · 1 terminado' })
  await user.click(fold)
  expect([fold.getAttribute('aria-expanded'), names('api').length]).toEqual(['true', 8])
  await user.click(fold)
  expect([fold.getAttribute('aria-expanded'), names('api').length]).toEqual(['false', 4])
  // A square of the large card opens its own pod, and says which.
  const square = card('api').querySelector<HTMLElement>('.svc-pods i')!
  expect(square.title).toBe('api-x · Se reinicia sin parar')
  await user.click(square)
  expect(shown()).toBe('api-x')
  await user.click(card('api').querySelectorAll<HTMLElement>('.svc-pods i')[2]!)
  expect(shown()).toBe('api-z')
  // Another one opens its newest, with the keyboard on it, and the first place.
  await user.click(card('web').querySelector<HTMLElement>('.svc-open')!)
  expect([shown(), cards(), document.activeElement]).toEqual(['web-2', ['web', 'api'], card('web')])
  cleanup()
  // Nothing is down: the first is large and no pod is open.
  await boot([pod('web', 1), pod('api', 1)])
  expect([cards(), card('api').className, card('api').querySelector('.svc-says')!.textContent, shown()]).toEqual([['api', 'web'], 'svc on well', 'Bien', null])
})

it('any service is found in the list', async () => {
  const user = await boot([down('api', 'x7k'), pod('api', 1), pod('mail', 1), pod('web', 1, { ns: 'front' }), pod('web', 2, { ns: 'front' }), pod('new', 1, { state: 'starting' })])
  await waitFor(() => expect(shown()).toBe('api-x7k'))
  const sight = vi.spyOn(Element.prototype, 'scrollIntoView')
  await user.click(all())
  expect(sight.mock.contexts.at(-1)).toBe(list())
  expect(sight.mock.lastCall).toEqual([{ block: 'start' }])
  sight.mockRestore()
  expect([all().getAttribute('aria-expanded'), shown(), rows()]).toEqual(['true', null, ['api', 'new', 'mail', 'web']])
  expect([...list()!.querySelectorAll('li')].map((r) => r.textContent)).toEqual(['apipaySe reinicia sin parar1 de 2 bien', 'newpayArrancando0 de 1 bien', 'mailpayBien1 de 1 bien', 'webfrontBien2 de 2 bien'])
  const states = within(list()!).getByRole('group', { name: 'Estado' })
  expect([...states.querySelectorAll('button')].map((b) => `${b.textContent} ${b.getAttribute('aria-pressed')}`)).toEqual(['Todos 4 true', 'Caídos 1 false', 'Arrancando 1 false', 'Bien 2 false'])
  const box = within(list()!).getByRole('searchbox')
  expect(document.activeElement).toBe(box)
  await user.type(box, 'X7K')
  expect(rows()).toEqual(['api'])
  await user.clear(box)
  await user.type(box, ' front ')
  expect(rows()).toEqual(['web'])
  // Both hold together.
  await user.click(within(states).getByRole('button', { name: 'Caídos 1' }))
  expect([rows(), list()!.textContent]).toEqual([[], expect.stringContaining('Ningún servicio es así.')])
  await user.clear(box)
  expect(rows()).toEqual(['api'])
  await user.click(within(states).getByRole('button', { name: 'Todos 4' }))
  await user.click(within(list()!).getByRole('button', { name: /^mail/ }))
  expect([list(), shown(), document.activeElement]).toEqual([null, 'mail-1', card('mail')])
  await user.click(all())
  await user.keyboard('{Escape}')
  expect([list(), document.activeElement]).toEqual([null, all()])
  await user.click(all())
  await user.click(within(list()!).getByRole('button', { name: 'Cerrar' }))
  expect([list(), document.activeElement]).toEqual([null, all()])
  // A notice that opens a pod closes it.
  await user.click(all())
  act(() => notice({ kind: 'pod', cluster: 'shop', ns: 'front', of: 'Deployment/web' }))
  await waitFor(() => expect([list(), shown()]).toEqual([null, 'web-1']))
})

it('what is deployed or has no pods is a service too', async () => {
  const user = await boot([pod('api', 1), pod('web', 1)], { watched: [thing('empty'), thing('old', 'pay', 'gone')], rollouts: [rollout('api'), rollout('web', { state: 'stuck' }), rollout('ghost', { state: 'done' })] })
  await waitFor(() => expect(cards()).toEqual(['api', 'web', 'empty', 'ghost']))
  expect(within(card('api')).getByRole('group', { name: 'Despliegues' }).querySelector('.rollout-bar')).toBeTruthy()
  expect([card('web').querySelector('.rollout-bar'), card('web').textContent]).toEqual([null, expect.stringContaining('Atascado')])
  expect([card('empty').querySelector('.svc-says')!.textContent, card('empty').querySelector('button.svc-open'), card('empty').querySelector('.svc-pods i')]).toEqual(['Sin pods', null, null])
  await user.click(all())
  expect(rows()).toEqual(['api', 'web', 'empty', 'ghost', 'old'])
  expect(list()!.querySelector('h3')!.textContent).toBe('Clústeres que ya no están')
  await user.click(within(list()!).getByRole('button', { name: 'Vigilar old' }))
  expect(window.atril.pods.watch).toHaveBeenLastCalledWith(thing('old', 'pay', 'gone'), false)
  cleanup()
  await boot([], { watched: [thing('old', 'pay', 'gone')] })
  expect([cards(), all().textContent]).toEqual([[], 'Clústeres que ya no están'])
})

it('the usual look keeps its list by namespaces', async () => {
  await boot([down('api', 'x'), pod('web', 1)], { dock: false })
  expect(await screen.findByRole('region', { name: 'pay' })).toBeTruthy()
  expect(document.querySelector('.svc-in')).toBeNull()
})

it('the lines being searched stay when their pod goes', async () => {
  const reread = async (pods: Pod[]): Promise<void> => {
    vi.mocked(window.atril.pods.list).mockResolvedValue({ pods, only: false })
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  }
  const user = await boot([down('api', 'x')])
  await user.click(await screen.findByRole('button', { name: 'Buscar en todo api' }))
  await reread([pod('web', 1)])
  await waitFor(() => expect(cards()).toEqual(['web']))
  await user.click(screen.getByRole('button', { name: /Volver$/ }))
  expect(document.activeElement).toBe(card('web'))
  cleanup()
  const again = await boot([down('api', 'x')])
  await again.click(await screen.findByRole('button', { name: 'Buscar en todo api' }))
  await reread([])
  await waitFor(() => expect(cards()).toEqual([]))
  expect([screen.queryByRole('button', { name: /Volver$/ }) !== null, document.querySelector('.svc-all')]).toEqual([true, null])
})

it('only a namespace that is not seen is said so', async () => {
  await boot([pod('api', 1), pod('web', 1, { ns: 'front' })], { watched: [thing('empty'), thing('far', 'other')], only: true })
  await waitFor(() => expect(cards()).toEqual(['api', 'web', 'empty', 'far']))
  expect([card('empty'), card('far')].map((c) => c.querySelector('.svc-says')!.textContent)).toEqual(['Sin pods', 'No se ve desde aquí'])
})

const reread = async (pods: Pod[]): Promise<void> => {
  vi.mocked(window.atril.pods.list).mockResolvedValue({ pods, only: false })
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
}

it('a service with no pods is a card that opens nothing', async () => {
  const user = await boot([pod('api', 1)], { watched: [thing('empty')], rollouts: [rollout('ghost')] })
  await waitFor(() => expect(cards()).toEqual(['api', 'empty', 'ghost']))
  expect([card('empty').className, card('api').getAttribute('tabindex')]).toEqual(['svc none', '-1'])
  const watching = (name: string): string | null => within(card(name)).getByRole('button', { name: `Vigilar ${name}` }).getAttribute('aria-pressed')
  expect([watching('empty'), watching('api')]).toEqual(['true', 'false'])
  await user.click(all())
  const lines = [...list()!.querySelectorAll('li')]
  expect(lines.map((r) => [r.className, r.querySelector('button.svc-open') !== null, r.textContent])).toEqual([
    ['well', true, 'apipayBien1 de 1 bien'],
    ['none', false, 'emptypaySin pods'],
    ['none', false, expect.stringMatching(/^ghostpaySin pods · .+/)]
  ])
  expect([list()!.querySelector('h3'), list()!.querySelector('p.m')]).toEqual([null, null])
  const box = within(list()!).getByRole('searchbox', { name: 'Buscar' })
  expect(box.getAttribute('placeholder')).toBe('Nombre, namespace o pod')
  cleanup()
  await boot([], { watched: [thing('empty')] })
  await waitFor(() => expect(card('empty').className).toBe('svc on none'))
  expect(card('empty').querySelector('ul')).toBeNull()
})

it('what is calm is a count only when there is any', async () => {
  await boot([down('api', 'x')])
  await waitFor(() => expect(card('api').querySelector('.svc-pod')!.className).toBe('svc-pod down'))
  expect(card('api').querySelector('.pods-rest')).toBeNull()
  const calm = async (...pods: Pod[]): Promise<string> => {
    cleanup()
    await boot(pods)
    return card('api').querySelector('.pods-rest')!.textContent!
  }
  const over = { state: 'finished' as const }
  expect(await calm(pod('api', 1), pod('api', 2))).toBe('2 bien')
  expect(await calm(pod('api', 1, over))).toBe('1 terminado')
  expect(await calm(pod('api', 1, over), pod('api', 2, over))).toBe('2 terminados')
})

it('as many pods as squares leave none to say', async () => {
  await boot(many('api', 24))
  expect([card('api').querySelectorAll('.svc-pods i').length, card('api').querySelector('.svc-pods small')]).toEqual([24, null])
})

it('two services with one name are told apart by their namespace', async () => {
  const user = await boot([pod('web', 1, { ns: 'buy' }), pod('web', 2, { ns: 'front' })])
  const spaces = (): (string | null)[] => [...document.querySelectorAll('.svcs > .svc:not(.svc-all)')].map((c) => c.querySelector('small')!.textContent)
  expect(spaces()).toEqual(['buy', 'front'])
  await user.click(document.querySelector<HTMLElement>('.svcs .svc:not(.on) .svc-open')!)
  expect([spaces(), shown()]).toEqual([['front', 'buy'], 'web-2'])
})

it('a state that no service has any longer stops being chosen', async () => {
  const user = await boot([pod('api', 1, { state: 'starting' }), pod('web', 1)])
  await user.click(all())
  await user.click(within(list()!).getByRole('button', { name: 'Arrancando 1' }))
  expect(rows()).toEqual(['api'])
  await reread([pod('api', 1), pod('web', 1)])
  await waitFor(() => expect(rows()).toEqual(['api', 'web']))
  expect(list()!.querySelector('[aria-pressed=true]')!.textContent).toBe('Todos 2')
})

it('the clusters that are gone are listed one by one, and Escape goes no further', async () => {
  const wrong = vi.spyOn(console, 'error')
  const user = await boot([], { watched: [thing('old', 'pay', 'gone'), thing('older', 'buy', 'gone')] })
  await user.click(all())
  expect([...list()!.querySelectorAll('li')].map((r) => r.textContent)).toEqual(['oldpay · gone', 'olderbuy · gone'])
  expect(list()!.querySelector('p.m')).toBeNull()
  expect(wrong.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([])
  expect(fireEvent.keyDown(within(list()!).getByRole('searchbox'), { key: 'Escape' })).toBe(false)
  expect(list()).toBeNull()
})

it('a cluster with nothing in it has no services', async () => {
  await boot([])
  await screen.findByText('Aquí no hay pods.')
  expect(document.querySelector('.svc-in')).toBeNull()
})

it('a search comes to the top', async () => {
  const user = await boot([pod('web', 1)], undefined as never)
  vi.mocked(window.atril.pods.logs).mockResolvedValue({ pods: 1, read: 1, more: false, wrong: [], kinds: 0, groups: [], lines: [] })
  await user.click(card('web').querySelector<HTMLElement>('.svc-pods i')!)
  const sight = vi.spyOn(Element.prototype, 'scrollIntoView')
  await user.click(await screen.findByRole('button', { name: 'Buscar en todo web' }))
  const logs = document.querySelector('.pod-logs')!
  await waitFor(() => expect(sight.mock.contexts).toContain(logs))
  expect(sight.mock.calls[sight.mock.contexts.indexOf(logs)]).toEqual([{ block: 'start' }])
  // The room it needs for that is there before its lines are.
  expect(readFileSync('src/renderer/styles.css', 'utf8')).toMatch(/\.svc-under \.pod-logs \{\s*align-content: start;\s*min-height: calc\(100vh - \d+px\);/)
  // The cards stay over it.
  expect(cards()).toEqual(['web'])
  sight.mockRestore()
})
