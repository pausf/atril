// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PodCompare, PodLeft, PodSide, PodVersions, UiState } from '../../preload/api'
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

const row = (name: string, from: string, to: string, over: Partial<PodVersions> = {}): PodVersions => ({ name, ns: ['pay', 'pay'], same: from === to, images: [{ name, from, to }], ...(from !== to && { ask: [`${name}:${from}`, `${name}:${to}`] as [string, string] }), ...over })
const answer = (rows: PodVersions[], over: object = {}): PodCompare => ({ spaces: [['mail', 'pay'], ['pay']], only: [false, false], rows, ...over })
const ROWS = [
  row('api', '2.1', '2.0'),
  row('gone', '1', '', { ns: ['pay', ''], ask: undefined as never }),
  row('late', '', '3', { ns: ['', 'mail'], ask: undefined as never }),
  row('mail', '7', '7', { ns: ['pay', 'mail'] }),
  row('web', '5', '4', { ask: undefined as never, images: [{ name: 'web', from: '5', to: '4' }, { name: 'proxy', from: '', to: '1' }] })
]

async function boot(compare: (from: PodSide, to: PodSide) => Promise<PodCompare> = async () => answer(ROWS), ui: Partial<UiState> = {}, clusters = { names: ['test', 'live'], current: 'test' as string | null }) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {}, ...ui })
  let press!: Parameters<typeof window.atril.notify.onOpen>[0]
  window.atril.notify.onOpen = (cb) => ((press = cb), () => undefined)
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue(clusters)
  vi.mocked(pods.list).mockResolvedValue({ pods: [{ ns: 'pay', name: 'api-1', of: 'Deployment/api', born: '2026-12-27T10:00:00Z', state: 'down', reason: '', restarts: 0, since: '2026-12-27T10:00:00Z', container: 'app', before: false }], only: false })
  const asked = vi.mocked(pods.compare)
  asked.mockImplementation(compare)
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  const button = () => screen.getByRole('button', { name: 'Comparar' })
  await screen.findByRole('region', { name: 'pay' })
  await user.click(button())
  const side = (name: 'De' | 'A') => {
    const all = within(screen.getByRole('group', { name })).getAllByRole<HTMLSelectElement>('combobox')
    return { cluster: all[0]!, ns: all[1]! }
  }
  const chosen = () => (['De', 'A'] as const).map((s) => [side(s).cluster.value, side(s).ns.value])
  const into = async () => {
    await user.selectOptions(side('A').cluster, 'live')
    return screen.findByRole('table')
  }
  return { user, pods, asked, button, side, chosen, into, press: () => press }
}
const cells = (table: HTMLElement): string[][] => within(table).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent!))

it('two environments are chosen', async () => {
  const { user, asked, side, chosen, into } = await boot()
  // In the place of the list, with nothing asked until there are two.
  expect(screen.queryByRole('region', { name: 'pay' })).toBeNull()
  expect(chosen()).toEqual([['test', ''], ['', '']])
  expect(asked).not.toHaveBeenCalled()
  expect(screen.getByText('Elige los dos entornos.')).toBeDefined()
  expect(document.activeElement).toBe(side('A').cluster)
  expect([...side('A').cluster.options].map((o) => o.textContent)).toEqual(['Elige un clúster', 'test', 'live'])
  expect([...side('De').ns.options].map((o) => o.textContent)).toEqual(['Todos'])
  await into()
  expect(asked.mock.calls).toEqual([[{ cluster: 'test' }, { cluster: 'live' }]])
  // The namespaces are those that were read.
  expect((['De', 'A'] as const).map((s) => [...side(s).ns.options].map((o) => o.textContent))).toEqual([['Todos', 'mail', 'pay'], ['Todos', 'pay']])
  await user.selectOptions(side('De').ns, 'pay')
  expect(asked.mock.lastCall).toEqual([{ cluster: 'test', ns: 'pay' }, { cluster: 'live' }])
  await user.click(screen.getByRole('button', { name: 'Intercambiar' }))
  expect(asked.mock.lastCall).toEqual([{ cluster: 'live' }, { cluster: 'test', ns: 'pay' }])
  expect(chosen()).toEqual([['live', ''], ['test', 'pay']])
  await user.click(await screen.findByRole('button', { name: 'Volver a mirar' }))
  expect(asked).toHaveBeenCalledTimes(4)
  // Another cluster has other namespaces.
  await user.selectOptions(side('A').cluster, 'live')
  expect(chosen()).toEqual([['live', ''], ['live', '']])
  expect(await screen.findByText('Elige dos entornos distintos.')).toBeDefined()
  expect(screen.queryByRole('table')).toBeNull()
  await user.selectOptions(side('A').ns, 'pay')
  expect(await screen.findByRole('table')).toBeDefined()
  expect(asked.mock.lastCall).toEqual([{ cluster: 'live' }, { cluster: 'live', ns: 'pay' }])
})

it('a late answer is not of what is chosen now', async () => {
  const answers: ((c: PodCompare) => void)[] = []
  const { user, side } = await boot(() => new Promise((yes) => answers.push(yes)))
  await user.selectOptions(side('A').cluster, 'live')
  expect(screen.getByText('Leyendo…')).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Intercambiar' }))
  await act(async () => answers[0]!(answer([row('old', '1', '2')])))
  expect(screen.queryByRole('table')).toBeNull()
  await act(async () => answers[1]!(answer([row('new', '1', '2')])))
  expect(cells(screen.getByRole('table'))[1]![0]).toContain('new')
})

it('it is left with the focus in its place', async () => {
  const { user, button, into, press } = await boot()
  await into()
  await user.click(screen.getByRole('button', { name: 'Volver' }))
  expect(document.activeElement).toBe(button())
  expect(screen.getByRole('region', { name: 'pay' })).toBeDefined()
  await user.click(button())
  await user.keyboard('{Escape}')
  expect([document.activeElement, screen.queryByRole('group', { name: 'De' })]).toEqual([button(), null])
  // A notice opens its pod, and not under this.
  await user.click(button())
  await act(async () => press()({ kind: 'pod', cluster: 'test', ns: 'pay', of: 'Deployment/api' }))
  await waitFor(() => expect(screen.queryByRole('group', { name: 'De' })).toBeNull())
  expect(screen.getByRole('complementary', { name: 'api-1' })).toBeDefined()
})

it('the choices are there the next time', async () => {
  const podsCompare = { from: { cluster: 'live', ns: 'pay' }, to: { cluster: 'test' } }
  const first = await boot(undefined, { podsCompare })
  expect(first.chosen()).toEqual([['live', 'pay'], ['test', '']])
  expect(first.asked.mock.calls).toEqual([[podsCompare.from, podsCompare.to]])
  await first.user.selectOptions(first.side('De').ns, 'Todos')
  expect(vi.mocked(window.atril.ui.set).mock.lastCall).toEqual([{ podsCompare: { from: { cluster: 'live' }, to: { cluster: 'test' } } }])
  cleanup()
  // A cluster that is gone is not chosen.
  const second = await boot(undefined, { podsCompare: { from: { cluster: 'old', ns: 'x' }, to: { cluster: 'gone', ns: 'x' } } })
  expect(second.chosen()).toEqual([['test', ''], ['', '']])
  expect(second.asked).not.toHaveBeenCalled()
})

it('what is not the same comes first', async () => {
  const { user, into, side } = await boot()
  const table = await into()
  expect(cells(table)).toEqual([
    ['Servicio', 'test', 'live'],
    ['apipay', '2.1', '2.0'],
    ['webpay', 'web 5proxy —', 'web 4proxy 1'],
    ['gonepay', '1', 'No está'],
    ['latemail', 'No está', '3'],
    ['1 servicio con la misma versión']
  ])
  const rest = screen.getByRole('button', { name: '1 servicio con la misma versión' })
  expect(rest.getAttribute('aria-expanded')).toBe('false')
  await user.click(rest)
  expect(rest.getAttribute('aria-expanded')).toBe('true')
  expect(cells(table).at(-1)).toEqual(['mailpay → mail', '7', '7'])
  await user.click(rest)
  expect(cells(table)).toHaveLength(6)
  // With both namespaces chosen they are not said again in each row.
  await user.selectOptions(side('De').ns, 'pay')
  await user.selectOptions(side('A').ns, 'pay')
  await waitFor(() => expect(cells(screen.getByRole('table')).slice(0, 2)).toEqual([['Servicio', 'test · pay', 'live · pay'], ['api', '2.1', '2.0']]))
})

it('what one may not see is not said to be missing', async () => {
  const { into } = await boot(async () => answer([...ROWS.slice(1, 3), row('x', '1', '1'), row('y', '1', '1')], { only: [false, true] }))
  const table = await into()
  expect(cells(table).slice(1)).toEqual([['gonepay', '1', 'No se ve desde aquí'], ['latemail', 'No está', '3'], ['2 servicios con la misma versión']])
  expect(screen.getByText('En live tu usuario solo ve su espacio.')).toBeDefined()
  expect(screen.queryByText('En test tu usuario solo ve su espacio.')).toBeNull()
})

it('one who sees only what is asked for is told it once', async () => {
  const { user, side } = await boot(async () => answer([row('x', '1', '1')], { only: [true, true], spaces: [['mail', 'pay'], ['mail', 'pay']] }))
  await user.selectOptions(side('A').cluster, 'test')
  expect(await screen.findByText('Elige dos entornos distintos.')).toBeDefined()
  await user.selectOptions(side('A').ns, 'pay')
  expect(await screen.findAllByText('En test tu usuario solo ve su espacio.')).toHaveLength(1)
  // With the namespace chosen on both sides, there is nothing to say of the others.
  await user.selectOptions(side('De').ns, 'mail')
  await waitFor(() => expect(cells(screen.getByRole('table'))[0]).toEqual(['Servicio', 'test · mail', 'test · pay']))
  expect(screen.queryByText('En test tu usuario solo ve su espacio.')).toBeNull()
})

it('with nothing apart it says so', async () => {
  let rows = [row('x', '1', '1')]
  const { user, into } = await boot(async () => answer(rows))
  expect(cells(await into()).slice(1)).toEqual([['1 servicio con la misma versión']])
  expect(screen.getByText('Todos los servicios llevan la misma versión.')).toBeDefined()
  rows = []
  await user.click(screen.getByRole('button', { name: 'Volver a mirar' }))
  expect(await screen.findByText('Aquí no hay servicios que comparar.')).toBeDefined()
  expect([screen.queryByRole('table'), screen.queryByText('Todos los servicios llevan la misma versión.')]).toEqual([null, null])
})

it('a cluster that cannot be read says how to fix it', async () => {
  let got: () => Promise<PodCompare> = async () => ({ trouble: 'signed-out', detail: 'expired', way: 'back', side: 1 })
  const { user, asked, side, pods } = await boot(() => got())
  await user.selectOptions(side('A').cluster, 'live')
  await user.click(await screen.findByRole('button', { name: 'Iniciar sesión' }))
  expect(vi.mocked(pods.signIn).mock.calls).toEqual([['live']])
  // It never comes back by itself: one has to press.
  expect(await screen.findByText('Termina en la Terminal y luego vuelve a comprobar.')).toBeDefined()
  got = () => Promise.reject(new Error('odd'))
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(asked).toHaveBeenCalledTimes(2))
  expect(await screen.findByText('odd')).toBeDefined()
  got = async () => ({ trouble: 'silent', detail: '', side: 0 })
  await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  expect(await screen.findByText('test no responde.')).toBeDefined()
})

it('what is left to go up', async () => {
  const change = (title: string, url?: string) => ({ title, ...(url && { url }) })
  let left: () => Promise<PodLeft | 'nowhere'> = async () => ({ project: 'store', ahead: { commits: [change('Totals', 'https://x.test/1'), ...Array.from({ length: 6 }, (_, i) => change(`n${i}`))], more: true }, behind: { commits: [change('In a hurry')], more: false } })
  const { user, pods, into } = await boot()
  vi.mocked(pods.left).mockImplementation(() => left())
  const table = await into()
  // Only one that can be told is pressed.
  expect(within(table).getAllByRole('button').map((b) => b.textContent)).toEqual(['api', '1 servicio con la misma versión'])
  const api = within(table).getByRole('button', { name: 'api' })
  expect(api.getAttribute('aria-expanded')).toBe('false')
  expect(pods.left).not.toHaveBeenCalled()
  await user.click(api)
  expect(api.getAttribute('aria-expanded')).toBe('true')
  expect(vi.mocked(pods.left).mock.calls).toEqual([['api:2.1', 'api:2.0']])
  const up = await screen.findByRole('list', { name: 'Falta por subir a live' })
  expect(within(up).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Totals', 'n0', 'n1', 'n2', 'n3'])
  expect(within(screen.getByRole('list', { name: 'Solo está en live' })).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['In a hurry'])
  await user.click(screen.getByRole('button', { name: '2 más' }))
  // What was pressed is gone: the focus stays with what it brought.
  expect(document.activeElement).toBe(up)
  expect(within(up).getAllByRole('listitem').at(-1)!.textContent).toBe('y más')
  await user.click(screen.getByRole('button', { name: 'Totals' }))
  expect(vi.mocked(window.atril.chat.open).mock.calls).toEqual([['https://x.test/1']])
  await user.click(api)
  expect(screen.queryByRole('list', { name: 'Falta por subir a live' })).toBeNull()
  const none = { commits: [], more: false }
  left = async () => ({ project: 'store', ahead: none, behind: none })
  await user.click(api)
  expect(await screen.findByText('Las dos llevan los mismos cambios.')).toBeDefined()
  expect(screen.queryByText('Falta por subir a live')).toBeNull()
  for (const [next, says] of [[async () => 'nowhere' as const, 'No hay un proyecto de este Mac, y solo uno, con las dos versiones.'], [() => Promise.reject(new Error('odd')), 'No he podido leer lo que falta.']] as const) {
    left = next
    await user.click(api)
    await user.click(api)
    expect(await screen.findByText(says)).toBeDefined()
  }
  left = async () => 'nowhere'
  await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
  expect(document.activeElement).toBe(api)
  expect(await screen.findByText('No hay un proyecto de este Mac, y solo uno, con las dos versiones.')).toBeDefined()
})
