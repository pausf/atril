// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Clusters, Pod, PodDetail, PodList, PodsProblem, PodThing, UiState } from '../../preload/api'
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

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString()
const pod = (name: string, over: Partial<Pod> = {}): Pod => ({ ns: 'pay', name, of: `Deployment/${name}`, born: ago(90), state: 'well', reason: '', restarts: 0, since: ago(90), container: 'app', before: false, ...over })
const down = (name: string, over: Partial<Pod> = {}): Pod => pod(name, { state: 'down', reason: 'CrashLoopBackOff', restarts: 6, since: ago(4), before: true, ...over })
const listOf = (...pods: Pod[]): PodList => ({ pods, only: false })
const DETAIL: PodDetail = { lines: ['starting', 'DB_POOL_MAX is required'], events: [{ at: ago(2), bad: true, text: 'BackOff: restarting', times: 6 }, { at: '', bad: false, text: 'Pulled', times: 1 }] }

async function boot(list: PodList | Error = listOf(), { names = ['shop'], current = 'shop' as string | null, ui = {} as Partial<UiState>, detail = DETAIL as PodDetail | Error } = {}) {
  const api = mockApi({}, { tutorialSeen: true, theme: 'light', folded: {}, ...ui })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names, current })
  const lists = vi.mocked(pods.list)
  if (list instanceof Error) lists.mockRejectedValue(list)
  else lists.mockResolvedValue(list)
  const details = vi.mocked(pods.detail)
  if (detail instanceof Error) details.mockRejectedValue(detail)
  else details.mockResolvedValue(detail)
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  return { api, user, lists, details, clusters: vi.mocked(pods.clusters) }
}
const rows = (ns: string): string[] => within(screen.getByRole('region', { name: ns })).getAllByRole('button').filter((b) => !b.matches('.looker')).map((b) => b.textContent!)
const open = (): string | null => document.querySelector('.pod-detail h2')?.textContent ?? null
const hide = (hidden: boolean): void => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}
const later = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

it('what is down goes first and what is well folds', async () => {
  const { user } = await boot(
    listOf(
      pod('cart-1', { ns: 'buy' }),
      pod('web-3', { state: 'finished', ns: 'buy' }),
      pod('web-2', { state: 'finished', ns: 'buy' }),
      pod('a-ok'),
      pod('b-closing', { state: 'leaving' }),
      pod('c-new', { state: 'starting', restarts: 1, since: ago(1) }),
      down('z-pay'),
      down('d-pay', { reason: 'Odd', restarts: 0 }),
      pod('job', { ns: 'all', state: 'finished' }),
      pod('one', { ns: 'zoo' }),
      down('x', { ns: 'new' }),
      pod('y', { ns: 'new' })
    )
  )
  await screen.findByRole('region', { name: 'pay' })
  expect([...document.querySelectorAll('.pods-in section h2')].map((h) => h.textContent)).toEqual(['new 1 caído de 2', 'pay 2 caídos de 5', 'all 1 pod', 'buy 3 pods', 'zoo 1 pod'])
  expect(rows('pay')).toEqual(['d-payOddhace 4 min', 'z-paySe reinicia sin parar6 reinicioshace 4 min', 'c-newArrancando1 reiniciohace 1 min', 'b-closingCerrándosehace 1 h', '1 bien'])
  expect([rows('buy'), rows('all'), rows('zoo')]).toEqual([['1 bien · 2 terminados'], ['1 terminado'], ['1 bien']])
  const fold = within(screen.getByRole('region', { name: 'buy' })).getByRole('button')
  expect(fold.getAttribute('aria-expanded')).toBe('false')
  await user.click(fold)
  expect([fold.getAttribute('aria-expanded'), rows('buy')]).toEqual(['true', ['1 bien · 2 terminados', 'cart-1Bienhace 1 h', 'web-2Ha terminadohace 1 h', 'web-3Ha terminadohace 1 h']])
  expect(rows('zoo')).toHaveLength(1)
  // Each opens and folds by itself.
  await user.click(within(screen.getByRole('region', { name: 'zoo' })).getByRole('button'))
  expect([rows('buy').length, rows('zoo').length]).toEqual([4, 2])
  await user.click(fold)
  expect([rows('buy').length, rows('zoo').length]).toEqual([1, 2])
})

it('a reason is said in words', async () => {
  const said = { CrashLoopBackOff: 'Se reinicia sin parar', ImagePullBackOff: 'No consigue su imagen', ErrImagePull: 'No consigue su imagen', CreateContainerConfigError: 'Le falta configuración', OOMKilled: 'Se quedó sin memoria', Error: 'Terminó con un error', Evicted: 'Su máquina lo expulsó', Unschedulable: 'No cabe en ninguna máquina', '': 'No llega a estar listo', Weird: 'Weird' }
  await boot(listOf(...Object.keys(said).map((reason, i) => down(`p${i}`, { reason }))))
  await screen.findByRole('region', { name: 'pay' })
  expect([...document.querySelectorAll('.pod span')].map((s) => s.textContent)).toEqual(Object.values(said))
  // With none that is well, nothing to unfold.
  expect(rows('pay')).toHaveLength(Object.keys(said).length)
})

it('what is down is already open', async () => {
  const { user, lists, details, clusters } = await boot(listOf(pod('ok'), down('b'), down('c')))
  await screen.findByText(/DB_POOL_MAX is required/)
  expect([open(), details.mock.lastCall![0], details.mock.lastCall![1].name, clusters.mock.calls.length]).toEqual(['b', 'shop', 'b', 1])
  const panel = screen.getByRole('complementary', { name: 'b' })
  expect(panel.querySelector('pre')!.textContent).toBe('starting\nDB_POOL_MAX is required')
  expect(panel.textContent).toContain('pay · Se reinicia sin parar · hace 4 min')
  expect(within(panel).getAllByRole('listitem').map((l) => [l.textContent, l.className])).toEqual([['hace 2 minBackOff: restarting (6 veces)', 'bad'], ['Pulled', '']])
  expect(document.querySelectorAll('.pods-in [aria-current]')).toHaveLength(1)
  expect(screen.getByRole('button', { name: /^b/, current: true })).toBeTruthy()
  expect([...panel.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Sus últimas líneas', 'Qué ha pasado'])
  expect(screen.getByRole('heading', { name: 'Pods' })).toBeTruthy()
  expect(screen.getByText('Atril solo mira: no cambia nada en tu clúster.')).toBeTruthy()
  expect([screen.queryByRole('status'), screen.queryByText('Aquí no hay pods.')]).toEqual([null, null])

  // Another that falls does not take its place; when it recovers, the first that is down does.
  const look = async (list: PodList): Promise<void> => {
    lists.mockResolvedValue(list)
    const n = lists.mock.calls.length
    hide(true)
    hide(false)
    await waitFor(() => expect(lists.mock.calls.length).toBe(n + 1))
    await act(async () => undefined)
  }
  await look(listOf(down('a'), down('b')))
  expect(open()).toBe('b')
  await look(listOf(down('c'), down('a'), pod('b')))
  expect(open()).toBe('a')
  // The one the person chose stays, well or not, while it is there.
  await user.click(screen.getByRole('button', { name: /^c/ }))
  expect([open(), details.mock.lastCall![1].name]).toEqual(['c', 'c'])
  await look(listOf(down('a'), pod('c')))
  expect(open()).toBe('c')
  await look(listOf(down('a')))
  expect(open()).toBe('a')
  await look(listOf(pod('a')))
  expect(open()).toBeNull()
})

it('half of a detail that fails does not take the other', async () => {
  const { user, details } = await boot(listOf(down('b')), { detail: { lines: { why: 'no container' }, events: [] } })
  await screen.findByText('No he podido leer sus líneas.')
  expect([screen.getByText('no container').tagName, screen.getByText('Nada en la última hora.').className]).toEqual(['CODE', 'm'])
  cleanup()
  await boot(listOf(down('b')), { detail: { lines: [], events: { why: 'forbidden' } } })
  await screen.findByText('No he podido leer qué le ha pasado.')
  expect(screen.getByText('No ha dicho nada.')).toBeTruthy()
  cleanup()
  await boot(listOf(down('b')), { detail: new Error('gone') })
  await screen.findByText('No he podido leer sus líneas.')
  expect(screen.getAllByText('gone')).toHaveLength(2)
  expect([user, details].length).toBe(2)
})

it('it is asked again only while it is looked at', async () => {
  const { lists, details } = await boot(listOf(down('b')))
  await screen.findByText(/DB_POOL_MAX is required/)
  cleanup()
  vi.useFakeTimers()
  lists.mockClear()
  details.mockClear()
  render(<App />)
  await later(0)
  act(() => screen.getByRole('button', { name: /^Pods/ }).click())
  await later(0)
  const asked = (): number[] => [lists.mock.calls.length, details.mock.calls.length]
  expect(asked()).toEqual([1, 1])
  await later(9999)
  expect(asked()).toEqual([1, 1])
  await later(1)
  expect(asked()).toEqual([2, 2])
  // Looked at again halfway, the ten seconds begin again.
  await later(5000)
  hide(false)
  await later(0)
  expect(asked()).toEqual([3, 3])
  await later(9999)
  expect(asked()).toEqual([3, 3])
  lists.mockClear()
  details.mockClear()
  await later(1)
  expect(asked()).toEqual([1, 1])
  await later(10_000)
  expect(asked()).toEqual([2, 2])
  hide(true)
  await later(60_000)
  expect(asked()).toEqual([2, 2])
  // Back in sight, at once, and one round only.
  hide(false)
  await later(0)
  expect(asked()).toEqual([3, 3])
  await later(10_000)
  expect(asked()).toEqual([4, 4])
  // A detail that takes long is waited for, and not asked for again.
  let told!: (d: PodDetail) => void
  details.mockImplementation(() => new Promise((yes) => (told = yes)))
  await later(10_000)
  await later(10_000)
  expect(asked()).toEqual([6, 5])
  await act(async () => told({ lines: ['at last'], events: [] }))
  expect(screen.getByText('at last')).toBeTruthy()
  await later(10_000)
  expect(asked()).toEqual([7, 6])
  await act(async () => told(DETAIL))
  // While one is on its way, no other; and nothing is asked of what comes with the window hidden.
  let answer!: (l: PodList) => void
  lists.mockImplementation(() => new Promise((yes) => (answer = yes)))
  await later(10_000)
  hide(false)
  await later(30_000)
  expect(asked()).toEqual([8, 6])
  hide(true)
  await act(async () => answer(listOf(down('b'))))
  expect(asked()).toEqual([8, 6])
  hide(false)
  await later(0)
  expect(asked()[0]).toBe(9)
  act(() => screen.getByRole('button', { name: /^Avisos/ }).click())
  await act(async () => answer(listOf(down('b'), down('late'))))
  await later(60_000)
  expect(asked()[0]).toBe(9)
  expect(screen.getByRole('button', { name: 'Pods: 1 caído' })).toBeTruthy()
  // Gone from the screen between two rounds, there is no other.
  lists.mockResolvedValue(listOf(down('b')))
  act(() => screen.getByRole('button', { name: /^Pods/ }).click())
  await later(0)
  expect(asked()[0]).toBe(10)
  act(() => screen.getByRole('button', { name: /^Avisos/ }).click())
  await later(60_000)
  expect(asked()[0]).toBe(10)
})

it('what comes late is of nobody', async () => {
  const { user, lists, details, clusters } = await boot(listOf(down('b'), down('c')), { names: ['shop', 'test'] })
  await screen.findByText(/DB_POOL_MAX is required/)
  const waits: Record<string, (d: PodDetail) => void> = {}
  details.mockImplementation((_c, p) => new Promise((yes) => (waits[p.name] = yes)))
  hide(false)
  await waitFor(() => expect(waits['b']).toBeTruthy())
  await user.click(screen.getByRole('button', { name: /^c/ }))
  expect(screen.getByRole('complementary', { name: 'c' }).textContent).toContain('Leyendo…')
  await act(async () => waits['c']!({ lines: ['of c'], events: [] }))
  await act(async () => waits['b']!({ lines: ['of b'], events: [] }))
  expect(screen.getByText('of c')).toBeTruthy()

  // kubectl goes to another cluster by itself: what was of the one before goes with it, its failure too.
  lists.mockResolvedValue({ trouble: 'silent', detail: 'x' })
  hide(false)
  await screen.findByText('shop no responde.')
  expect(screen.queryByRole('status')).toBeNull()
  lists.mockImplementation(() => new Promise(() => undefined))
  clusters.mockResolvedValue({ names: ['shop', 'test'], current: 'test' })
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(screen.queryByText('shop no responde.')).toBeNull())
  expect([document.querySelector('.pods-in'), screen.getByRole('status').textContent, screen.queryByText('Aquí no hay pods.')]).toEqual([null, 'Leyendo…', null])

  // A failure is not said of a cluster that was left and is asked again.
  lists.mockResolvedValue({ trouble: 'silent', detail: 'x' })
  const choice = screen.getByRole('combobox', { name: 'Clúster' })
  await user.selectOptions(choice, 'shop')
  await screen.findByText('shop no responde.')
  lists.mockImplementation(() => new Promise(() => undefined))
  await user.selectOptions(choice, 'test')
  await user.selectOptions(choice, 'shop')
  expect(screen.queryByText('shop no responde.')).toBeNull()

  // The last time the clusters were asked for is the one that counts.
  cleanup()
  const again = await boot()
  cleanup()
  again.clusters.mockResolvedValue({ trouble: 'no-cluster', detail: '' })
  render(<App />)
  await again.user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await screen.findByText('kubectl todavía no tiene ningún clúster.')
  const said: ((c: Clusters) => void)[] = []
  again.clusters.mockImplementation(() => new Promise((yes) => void said.push(yes)))
  for (const n of [1, 2]) {
    await again.user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
    await waitFor(() => expect(said).toHaveLength(n))
  }
  await act(async () => said[1]!({ names: ['shop'], current: 'shop' }))
  await act(async () => said[0]!({ trouble: 'no-kubectl', detail: '' }))
  expect(screen.queryByText('Este Mac no tiene kubectl.')).toBeNull()
})

it('a failed look keeps what was seen', async () => {
  const { user, lists } = await boot(listOf(down('b')))
  await screen.findByText(/DB_POOL_MAX is required/)
  lists.mockResolvedValue({ trouble: 'silent', detail: 'i/o timeout' })
  hide(false)
  await screen.findByText('shop no responde.')
  expect([open(), screen.getByText(/^Estos son de las \d?\d:\d\d( [ap]\.?\s?m\.?)?\.$/i).className]).toEqual(['b', 'm'])
  lists.mockResolvedValue(listOf(pod('b')))
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(screen.queryByText('shop no responde.')).toBeNull())
  expect(screen.queryByText(/^Estos son de las/)).toBeNull()
})

it('why there are no pods is said with one button', async () => {
  const { user, clusters } = await boot(new Error("Error invoking remote method 'x': Error: odd"))
  await screen.findByText('No he podido leer shop.')
  expect(screen.getByText('odd')).toBeTruthy()
  expect(screen.getByText('No he podido leer shop.').closest('.problem')!.textContent).toBe('No he podido leer shop.Volver a comprobarVer detalleodd')
  const n = clusters.mock.calls.length
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(clusters.mock.calls.length).toBe(n + 1))
  cleanup()
  const SAID = {
    'signed-out': ['Tu sesión en shop ha caducado.', 'Quien lleva el clúster te da un acceso nuevo.'],
    silent: ['shop no responde.', 'Puede estar apagado o necesitar la VPN.'],
    'not-allowed': ['Tu usuario no puede ver los pods de shop.', 'Pide permiso para verlos a quien lo lleve.']
  } as const
  for (const [trouble, words] of Object.entries(SAID)) {
    await boot({ trouble: trouble as keyof typeof SAID, detail: 'x' })
    const box = (await screen.findByText(words[0])).closest<HTMLElement>('.problem')!
    expect([box.textContent, within(box).getAllByRole('button')]).toEqual([expect.stringContaining(words[1]), [expect.anything()]])
    cleanup()
  }
  // With no kubectl, or no cluster, nothing else is asked.
  const none = await boot()
  cleanup()
  none.lists.mockClear()
  none.clusters.mockResolvedValue({ trouble: 'no-cluster', detail: '' })
  render(<App />)
  await none.user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await screen.findByText('kubectl todavía no tiene ningún clúster.')
  expect(screen.getByText('Añade uno como lo haga tu equipo y saldrá aquí.', { exact: false })).toBeTruthy()
  none.clusters.mockResolvedValue({ trouble: 'no-kubectl', detail: 'ENOENT' })
  await none.user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByText('Este Mac no tiene kubectl.')
  expect(screen.getByText('Atril lee los pods con él. Instálalo y vuelve.', { exact: false })).toBeTruthy()
  await none.user.click(screen.getByRole('button', { name: 'Cómo instalarlo' }))
  expect([vi.mocked(window.atril.pods.install).mock.calls.length, none.lists.mock.calls.length]).toEqual([1, 0])
  none.clusters.mockRejectedValue(new Error('broken'))
  await none.user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByText('broken')
})

it('the cluster chosen is kept', async () => {
  const { user, lists, api } = await boot(listOf(down('b')), { names: ['shop', 'test'] })
  await screen.findByRole('region', { name: 'pay' })
  const choice = (): HTMLSelectElement => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Clúster' })
  expect([choice().value, [...choice().options].map((o) => o.text)]).toEqual(['shop', ['shop', 'test']])
  // The pods of the one before go at once, and its late answer is not shown.
  let late!: (l: PodList) => void
  lists.mockImplementation((c) => (c === 'shop' ? new Promise((yes) => (late = yes)) : new Promise(() => undefined)))
  hide(false)
  await user.selectOptions(choice(), 'test')
  expect([choice().value, lists.mock.lastCall, screen.queryByRole('region', { name: 'pay' }), api.ui.set.mock.lastCall]).toEqual(['test', ['test', false], null, [{ podsCluster: 'test' }]])
  await act(async () => late(listOf(down('b'))))
  // The rail no longer counts those of the one before, nor do they pass for new on going back to it.
  expect(screen.getByRole('button', { name: 'Pods' })).toBeTruthy()
  await user.selectOptions(choice(), 'shop')
  expect(screen.queryByRole('region', { name: 'pay' })).toBeNull()
  await user.selectOptions(choice(), 'test')
  expect([screen.queryByRole('region', { name: 'pay' }), screen.getByRole('status').textContent]).toEqual([null, 'Leyendo…'])
  cleanup()

  const kept = await boot(listOf(pod('a')), { names: ['shop', 'test'], ui: { podsCluster: 'test' } })
  await screen.findByRole('region', { name: 'pay' })
  expect(kept.lists.mock.lastCall).toEqual(['test', false])
  cleanup()
  // One that is no longer there gives way to kubectl's own.
  const gone = await boot(listOf(pod('a')), { ui: { podsCluster: 'test' } })
  await screen.findByRole('region', { name: 'pay' })
  expect([gone.lists.mock.lastCall, screen.queryByRole('combobox', { name: 'Clúster' })]).toEqual([['shop', false], null])
  cleanup()
  // With none current, it asks which and reads none.
  const none = await boot(listOf(pod('a')), { names: ['shop', 'test'], current: null })
  await screen.findByText('Elige arriba qué clúster quieres ver.')
  expect([choice().value, choice().options[0]!.text, none.lists.mock.calls.length]).toEqual(['', 'Elige un clúster', 0])
  await none.user.selectOptions(choice(), 'shop')
  await screen.findByRole('region', { name: 'pay' })
})

it('how many are down is of the cluster that is shown', async () => {
  const { user, lists } = await boot(listOf(down('a'), down('b')), { names: ['shop', 'test'] })
  const rail = () => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /^Pods/ }).textContent
  await waitFor(() => expect(rail()).toContain('2'))
  lists.mockReturnValue(new Promise(() => undefined))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'test')
  await waitFor(() => expect(rail()).not.toContain('2'))
  // Changed in Settings, with the pods out of sight, too.
  lists.mockResolvedValue(listOf(down('a'), down('b')))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'shop')
  await waitFor(() => expect(rail()).toContain('2'))
  await user.click(screen.getByRole('button', { name: 'Ajustes' }))
  await user.click(await screen.findByRole('button', { name: /^Kubernetes/ }))
  expect(rail()).toContain('2')
  await user.click(await screen.findByRole('button', { name: 'Ver test en Pods' }))
  await waitFor(() => expect(rail()).not.toContain('2'))
})

it('the pods are one press away', async () => {
  await boot(listOf(down('a'), down('b'), pod('c')))
  await screen.findByRole('region', { name: 'pay' })
  expect(screen.getByRole('button', { name: 'Pods: 2 caídos' }).textContent).toBe('Pods2')
  cleanup()
  await boot({ pods: [], only: true })
  await screen.findByText('Aquí no hay pods.')
  expect([screen.getByText('Tu usuario solo ve su propio espacio.').className, screen.getByRole('button', { name: 'Pods' }).textContent]).toEqual(['m', 'Pods'])
})

const thing = (name: string, ns = 'pay'): PodThing => ({ cluster: 'shop', ns, of: `Deployment/${name}` })
const bots = (): string[] => screen.getAllByRole('button', { name: /^Vigilar/ }).map((b) => `${b.getAttribute('aria-label')} ${b.getAttribute('aria-pressed')}`)
const names = (ns: string): string[] => [...screen.getByRole('region', { name: ns }).querySelectorAll('li')].map((l) => l.querySelector('b')?.textContent ?? l.textContent!)

it('a press on the bot watches what the pod belongs to', async () => {
  const { user } = await boot(listOf(down('api-1', { of: 'Deployment/api' }), down('api-2', { of: 'Deployment/api' }), down('web-1', { of: 'Deployment/web' })))
  await screen.findByRole('region', { name: 'pay' })
  expect(bots()).toEqual(['Vigilar api false', 'Vigilar api false', 'Vigilar web false'])
  const watch = vi.mocked(window.atril.pods.watch)
  const [first] = screen.getAllByRole('button', { name: 'Vigilar api' })
  expect([first!.title, first!.querySelector('path') !== null]).toEqual(['Avísame si se cae', true])
  await user.click(first!)
  expect(watch).toHaveBeenLastCalledWith(thing('api'), true)
  await waitFor(() => expect(bots()).toEqual(['Vigilar api true', 'Vigilar api true', 'Vigilar web false']))
  expect([first!.title, first!.querySelector('path')]).toEqual(['Vigilando: pulsa para dejarlo', null])
  // It opens nothing: it is not the pod's button.
  expect(open()).toBe('api-1')

  // One that could not be kept says why and stays as it was.
  watch.mockRejectedValueOnce(new Error('disk full'))
  await user.click(screen.getAllByRole('button', { name: 'Vigilar api' })[1]!)
  expect(watch).toHaveBeenLastCalledWith(thing('api'), false)
  await screen.findByText('No se ha podido guardar.')
  expect(screen.getByText('disk full')).toBeTruthy()
  expect(bots()[0]).toBe('Vigilar api true')
  await user.click(screen.getAllByRole('button', { name: 'Vigilar api' })[1]!)
  await waitFor(() => expect(bots()[0]).toBe('Vigilar api false'))
  expect(screen.queryByText('No se ha podido guardar.')).toBeNull()
})

it('what is watched is always in sight', async () => {
  const { user } = await boot(listOf(pod('a'), pod('b'), pod('c', { state: 'finished' }), pod('d', { state: 'starting' }), pod('b', { ns: 'buy' })))
  await screen.findByRole('region', { name: 'pay' })
  expect(names('pay')).toEqual(['d', '2 bien · 1 terminado'])
  // Marked from outside, the window knows.
  const heard = vi.mocked(window.atril.pods.onWatched).mock.lastCall![0]
  act(() => heard({ things: [thing('b'), thing('c'), { ...thing('a'), cluster: 'other' }], why: false }))
  expect([names('pay'), names('buy')]).toEqual([['d', 'b', '1 bien · 1 terminado'], ['1 bien']])
  await user.click(screen.getByRole('button', { name: '1 bien · 1 terminado' }))
  expect(names('pay')).toEqual(['d', 'b', '1 bien · 1 terminado', 'a', 'c'])
  // One marked with the keyboard changes place, and the keyboard goes with it.
  vi.mocked(window.atril.pods.watch).mockImplementation(async (x, on) => ({ things: on ? [thing('b'), x] : [thing('b')], why: false }))
  const bot = within(screen.getByRole('region', { name: 'pay' })).getByRole('button', { name: 'Vigilar a' })
  act(() => bot.focus())
  await user.keyboard('{Enter}')
  await waitFor(() => expect(names('pay')).toEqual(['d', 'a', 'b', '1 terminado', 'c']))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vigilar a', pressed: true }))
  // Unmarked, it stays there for the rest of the visit.
  await user.click(screen.getByRole('button', { name: '1 terminado' }))
  act(() => screen.getByRole('button', { name: 'Vigilar a' }).focus())
  await user.keyboard('{Enter}')
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vigilar a', pressed: false })))
  expect(names('pay')).toEqual(['d', 'a', 'b', '1 terminado'])
})

it('what is watched and has no pods can be unmarked', async () => {
  const start = async (list: PodList | PodsProblem | Error, watched: PodThing[]) => {
    cleanup()
    mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
    const { pods } = window.atril
    vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
    if (list instanceof Error) vi.mocked(pods.clusters).mockResolvedValue({ trouble: 'no-cluster', detail: '' })
    else vi.mocked(pods.list).mockResolvedValue(list)
    vi.mocked(pods.watched).mockResolvedValue({ things: watched, why: false })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /^Pods/ }))
  }
  const gone = { ...thing('old'), cluster: 'gone' }
  await start(listOf(pod('a')), [thing('zero', 'idle'), thing('zero'), gone])
  await screen.findByRole('region', { name: 'idle' })
  expect(screen.getByRole('region', { name: 'idle' }).textContent).toBe('idle 0 podszeroSin pods')
  expect(names('pay')).toEqual(['zero', '1 bien'])
  expect(screen.getByRole('region', { name: 'Clústeres que ya no están' }).textContent).toBe('Clústeres que ya no estánoldpay · gone')
  await userEvent.click(screen.getByRole('button', { name: 'Vigilar old' }))
  expect(window.atril.pods.watch).toHaveBeenLastCalledWith(gone, false)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Vigilar old' }).getAttribute('aria-pressed')).toBe('false'))

  // Seen only in part, what is elsewhere is not said to be empty.
  await start({ pods: [pod('a')], only: true }, [thing('zero', 'idle'), thing('zero')])
  await screen.findByRole('region', { name: 'idle' })
  expect(screen.getByText('No se ve desde aquí')).toBeTruthy()
  expect(screen.getByRole('region', { name: 'pay' }).textContent).toContain('zeroSin pods')

  // One that does not answer: what is watched in it can still be unmarked.
  await start({ trouble: 'silent', detail: '' }, [thing('zero')])
  await screen.findByText('shop no responde.')
  expect(screen.getByRole('region', { name: 'pay' }).textContent).toBe('pay zeroNo se ve desde aquí')
  expect(bots()).toEqual(['Vigilar zero true'])

  await start(new Error(), [gone])
  await screen.findByRole('button', { name: 'Vigilar old' })
  // With no kubectl nobody knows which are gone.
  await start(listOf(pod('a')), [gone])
  vi.mocked(window.atril.pods.clusters).mockResolvedValue({ trouble: 'no-kubectl', detail: '' })
  await userEvent.click(screen.getByRole('button', { name: 'Trabajo' }))
  await userEvent.click(screen.getByRole('button', { name: /^Pods/ }))
  await screen.findByText(/kubectl/)
  expect(screen.queryByRole('button', { name: 'Vigilar old' })).toBeNull()
})

it('what was unmarked stays once, and nothing is said before reading', async () => {
  const said = vi.spyOn(console, 'error')
  const { user, lists, clusters } = await boot()
  const heard = vi.mocked(window.atril.pods.onWatched).mock.lastCall![0]
  let on = [thing('one'), thing('two'), { ...thing('old'), cluster: 'gone' }]
  act(() => heard({ things: on, why: false }))
  vi.mocked(window.atril.pods.watch).mockImplementation(async (x, yes) => ({ things: (on = yes ? [...on, x] : on.filter((o) => o.of !== x.of)), why: false }))
  const turn = async (name: string): Promise<void> => {
    const was = screen.getByRole('button', { name: `Vigilar ${name}` }).getAttribute('aria-pressed')
    await user.click(screen.getByRole('button', { name: `Vigilar ${name}` }))
    await waitFor(() => expect(screen.getByRole('button', { name: `Vigilar ${name}` }).getAttribute('aria-pressed')).not.toBe(was))
  }
  await screen.findByRole('button', { name: 'Vigilar one' })
  for (const name of ['one', 'two', 'one', 'one']) await turn(name)
  expect(names('pay').sort()).toEqual(['one', 'two'])
  expect(said.mock.calls.filter(([x]) => /same key/.test(String(x)))).toEqual([])

  // Read again from nothing: neither what has no pods nor what is gone is known yet.
  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  on = [thing('one'), { ...thing('old'), cluster: 'gone' }]
  vi.mocked(window.atril.pods.watched).mockResolvedValue({ things: on, why: false })
  let clustersCome!: (c: Clusters) => void
  clusters.mockReturnValue(new Promise((r) => (clustersCome = r)))
  lists.mockReturnValue(new Promise(() => undefined))
  await user.click(screen.getByRole('button', { name: /^Pods/ }))
  await act(async () => undefined)
  expect(screen.queryAllByRole('button', { name: /^Vigilar/ })).toEqual([])
  await act(async () => clustersCome({ names: ['shop'], current: 'shop' }))
  expect(bots()).toEqual(['Vigilar old true'])
})

it('the palette takes there', async () => {
  const { api, user, lists } = await boot(listOf(down('a')))
  await user.click(screen.getByRole('button', { name: 'Ajustes' }))
  expect(open()).toBeNull()
  lists.mockClear()
  act(() => api.menu({ kind: 'palette' }))
  await user.type(screen.getByRole('combobox', { name: /Buscar/ }), 'pods{Enter}')
  await waitFor(() => expect(open()).toBe('a'))
  expect(lists).toHaveBeenCalled()
})
