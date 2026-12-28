// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Pod, PodMeasure, PodUsage } from '../../preload/api'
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

const NOW = Date.now()
const MIN = 60_000
const Mi = 2 ** 20
const pod = (name: string, state: Pod['state'] = 'down'): Pod => ({ ns: 'pay', name, of: `Deployment/${name.split('-')[0]}`, born: new Date(NOW).toISOString(), state, reason: '', restarts: 0, since: new Date(NOW).toISOString(), container: 'app', before: false })
/** Measures by how many minutes ago, with their CPU and their memory in Mi. */
const seen = (...all: [ago: number, cpu: number, mi: number][]): PodMeasure[] => all.map(([ago, cpu, mi]) => [NOW - ago * MIN, cpu, mi * Mi])
const app = (measures: PodMeasure[], over: Partial<PodUsage['containers'][number]> = {}) => ({ name: 'app', cpu: 500, memory: 512 * Mi, measures, ...over })
const clock = (ago: number): string => new Date(NOW - ago * MIN).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

async function boot(answer: PodUsage | ((name: string) => Promise<PodUsage>), list: Pod[] = [pod('api-1')], opens = true) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
  vi.mocked(pods.list).mockImplementation(async () => ({ pods: list, only: false }))
  const usage = vi.mocked(pods.usage)
  usage.mockImplementation(async (_c, _n, name) => (typeof answer === 'function' ? answer(name) : answer))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await screen.findByRole('region', { name: 'pay' })
  if (opens) await waitFor(() => expect(usage).toHaveBeenCalled())
  await act(async () => undefined)
  return { user, usage, openPod: (name: string) => user.click(screen.getByRole('button', { name: new RegExp(`^${name}`) })) }
}
const box = (): HTMLElement | null => screen.queryByRole('group', { name: 'Qué gasta' })
const charts = (): (string | null)[] => [...box()!.querySelectorAll('.pod-chart')].map((c) => c.textContent)
const line = (n = 0): string => box()!.querySelectorAll('.pod-plot')[n]!.querySelector('path:not(.limit):not(.at)')!.getAttribute('d')!
const says = async (u: PodUsage, state: Pod['state'] = 'down'): Promise<string | null> => {
  cleanup()
  const { user, usage, openPod } = await boot(u, [pod('api-1', state)], state === 'down')
  if (state !== 'down') {
    if (state !== 'starting') await user.click(screen.getByRole('button', { name: /^1 / }))
    await openPod('api-1')
    await waitFor(() => expect(usage).toHaveBeenCalled())
    await act(async () => undefined)
  }
  return box() && box()!.textContent
}

it('memory and CPU with their limit', async () => {
  await boot({ containers: [app(seen([2, 100, 128], [1, 1500, 256], [0, 250, 384]))] })
  expect(charts()).toEqual(['Memoria 384 Mi de 512 Mi · 75 %', 'CPU 250 m de 500 m · 50 %'])
  // From zero to the limit; and to the highest when that is over it.
  expect([line(0), line(1)]).toEqual(['M0.0 48.0h0L150.0 32.0h0L300.0 16.0h0', 'M0.0 59.7h0L150.0 0.0h0L300.0 53.3h0'])
  expect([...box()!.querySelectorAll('.limit')].map((l) => l.getAttribute('d'))).toEqual(['M0 0.0H300', 'M0 42.7H300'])
  expect(box()!.compareDocumentPosition(screen.getByRole('heading', { name: 'Sus últimas líneas' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(box()!.compareDocumentPosition(screen.getByRole('button', { name: 'Crear tarea' }))).toBe(Node.DOCUMENT_POSITION_PRECEDING)
  expect(box()!.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 300 64')
  // Near the limit it says so, in words, and only of the memory and of now.
  const near = 'Está a punto de quedarse sin memoria.'
  expect(await says({ containers: [app(seen([0, 500, 461]))] })).toContain(`90 %${near}CPU`)
  const classes = () => [...box()!.querySelectorAll('.pod-chart')].map((c) => c.className)
  expect(classes()).toEqual(['pod-chart near', 'pod-chart'])
  expect(await says({ containers: [app(seen([0, 500, 460]))] })).not.toContain(near)
  expect(await says({ containers: [app(seen([4, 1, 500]))] })).toMatch(/98 % · hace 4 minCPU/)
  expect(box()!.textContent).not.toContain(near)
  expect(classes()).toEqual(['pod-chart', 'pod-chart'])
  expect(await says({ containers: [app(seen([0, 1, 9]), { memory: 10 * Mi })] })).toContain(`90 %${near}`)
  // With no limit there is none to be near of.
  expect(await says({ containers: [{ name: 'app', measures: seen([0, 2500, 1536]) }] })).toContain('Memoria 1,5 Gi sin límiteCPU 2,5 núcleos sin límite')
  expect(box()!.querySelector('.limit')).toBeNull()
  expect(within(box()!).getAllByRole('slider')[0]!.getAttribute('aria-label')).toBe('Memoria, máximo 1,5 Gi, sin límite')
  expect(await says({ containers: [app(seen([0, 1, 256.4]), { memory: 1024 * Mi })] })).toContain('Memoria 256 Mi de 1 Gi · 25 %')
  expect(await says({ containers: [app(seen([0, 1, 1590]), { memory: 4096 * Mi })] })).toContain('Memoria 1,6 Gi de 4 Gi')
  expect(await says({ containers: [{ name: 'app', measures: seen([0, 0, 0]) }] })).toContain('Memoria 0 Mi sin límiteCPU 0 m')
  expect(line()).toBe('M300.0 64.0h0')
  expect(await says({ containers: [app(seen([0, 1000, 1]), { cpu: 1040 })] })).toContain('CPU 1 núcleo de 1 núcleo · 96 %')
})

it('a gap is a gap', async () => {
  await boot({ containers: [app(seen([10, 1, 512], [7, 1, 512], [3.9, 1, 512], [0, 1, 512]))] })
  expect(line()).toBe('M0.0 0.0h0L90.0 0.0h0M183.0 0.0h0M300.0 0.0h0')
  expect(box()!.textContent).toContain(`Medido desde las ${clock(10)}.`)
  expect(await says({ containers: [app(seen([0, 1, 256]))] })).toContain(`Medido desde las ${clock(0)}.`)
  expect(line()).toBe('M300.0 32.0h0')
})

it('any moment can be read', async () => {
  const { user } = await boot({ containers: [app(seen([10, 100, 128], [8, 200, 480], [0, 300, 256]))] })
  const range = () => within(box()!).getAllByRole<HTMLInputElement>('slider')[0]!
  expect([range().getAttribute('aria-label'), range().getAttribute('aria-valuetext'), range().value]).toEqual(['Memoria, máximo 480 Mi, límite 512 Mi', `${clock(0)}, 256 Mi`, '2'])
  expect([range().min, range().max]).toEqual(['0', '2'])
  vi.spyOn(range().parentElement!, 'getBoundingClientRect').mockReturnValue({ left: 100, width: 200 } as DOMRect)
  const over = (clientX: number): string | null => {
    fireEvent.pointerMove(range(), { clientX })
    return charts()[0]!
  }
  expect(over(100)).toBe(`Memoria 128 Mi de 512 Mi · 25 % · ${clock(10)}`)
  expect(over(119)).toContain('128 Mi de')
  expect(over(121)).toBe(`Memoria 480 Mi de 512 Mi · 94 % · ${clock(8)}`)
  expect(box()!.querySelector('.at')!.getAttribute('d')).toBe('M60.0 0V64')
  // What is looked at is of its own chart, and warns of nothing.
  expect(charts()[1]).toBe('CPU 300 m de 500 m · 60 %')
  fireEvent.pointerLeave(range())
  expect([charts()[0], box()!.querySelector('.at')]).toEqual(['Memoria 256 Mi de 512 Mi · 50 %', null])
  fireEvent.change(range(), { target: { value: '1' } })
  expect([range().getAttribute('aria-valuetext'), range().value]).toEqual([`${clock(8)}, 480 Mi`, '1'])
  act(() => range().focus())
  await user.tab()
  expect(charts()[0]).toBe('Memoria 256 Mi de 512 Mi · 50 %')
})

it('each container has its own', async () => {
  const three = [app(seen([0, 1, 100])), app(seen([0, 2, 60]), { name: 'side', memory: 64 * Mi }), { name: 'free', measures: seen([0, 3, 900]) }]
  const { user, usage, openPod } = await boot({ containers: three }, [pod('api-1'), pod('web-1')])
  const list = () => within(box()!).getByRole<HTMLSelectElement>('combobox', { name: 'Contenedor' })
  expect([list().value, [...list().options].map((o) => o.value), charts()[0]]).toEqual(['side', ['app', 'side', 'free'], 'Memoria 60 Mi de 64 Mi · 94 %Está a punto de quedarse sin memoria.'])
  await user.selectOptions(list(), 'free')
  expect(charts()[0]).toBe('Memoria 900 Mi sin límite')
  // It stays while that pod is open.
  const asked = usage.mock.calls.length
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(usage.mock.calls.length).toBeGreaterThan(asked))
  expect(list().value).toBe('free')
  await openPod('web-1')
  await waitFor(() => expect(list().value).toBe('side'))
  cleanup()
  // With no limits, the one that uses most memory.
  await boot({ containers: [{ name: 'a', measures: seen([0, 9, 10]) }, { name: 'b', measures: seen([0, 1, 20]) }] })
  expect(list().value).toBe('b')
  cleanup()
  await boot({ containers: [app(seen([0, 1, 1]))] })
  expect(within(box()!).queryByRole('combobox')).toBeNull()
})

it('a cluster that does not measure says so', async () => {
  const wrong = (why: 'none' | 'not-allowed' | 'other', containers: PodUsage['containers'] = []): PodUsage => ({ containers, wrong: { why, detail: 'its words' } })
  expect(await says(wrong('none'))).toBe('Qué gastaEste clúster no mide lo que gastan sus pods.')
  expect(await says(wrong('not-allowed'))).toBe('Qué gastaTu usuario no puede ver lo que gastan los pods.')
  expect(await says(wrong('other'))).toMatch(/^Qué gastaNo he podido leer lo que gasta\..*its words/)
  // Whether it has a limit is not known when it could not be read.
  expect(await says(wrong('other', [{ name: 'app', measures: seen([0, 1, 256]) }]))).not.toContain('sin límite')
  expect(within(box()!).getAllByRole('slider')[0]!.getAttribute('aria-label')).toBe('Memoria, máximo 256 Mi')
  // Over the charts when there is something kept.
  expect(await says(wrong('not-allowed', [app(seen([0, 1, 256]))]))).toMatch(/^Qué gastaTu usuario no puede.*Memoria 256 Mi/)
  for (const state of ['well', 'starting'] as const) expect(await says({ containers: [] }, state)).toBe('Qué gastaTodavía no hay medidas.')
  expect(await says({ containers: [] })).toBeNull()
  expect(await says({ containers: [] }, 'finished')).toBeNull()
  cleanup()
  // One that fails whole keeps what was there; one that comes late is of nobody.
  let fail = false
  let now: PodUsage = { containers: [app(seen([0, 1, 256]))] }
  const waits: ((u: PodUsage) => void)[] = []
  const { usage, openPod } = await boot(async (name) => {
    if (name === 'web-1') return new Promise((ok) => waits.push(ok))
    if (fail) throw new Error('broken')
    return now
  }, [pod('api-1'), pod('web-1')])
  fail = true
  const again = async (): Promise<void> => {
    const lists = vi.mocked(window.atril.pods.list)
    const n = lists.mock.calls.length
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(lists.mock.calls.length).toBeGreaterThan(n))
    await act(async () => undefined)
  }
  await again()
  await waitFor(() => expect(box()!.textContent).toMatch(/No he podido leer lo que gasta\..*broken.*Memoria 256 Mi/))
  // Any other answer takes the place of the one before.
  fail = false
  for (const [answer, words] of [
    [{ containers: [app(seen([0, 1, 300]))] }, /^Qué gastaMemoria 300 Mi/],
    [wrong('not-allowed', [app(seen([0, 1, 310]))]), /Tu usuario no puede.*Memoria 310 Mi/]
  ] as [PodUsage, RegExp][]) {
    now = answer
    await again()
    expect(box()!.textContent).toMatch(words)
  }
  now = { containers: [] }
  await again()
  expect(box()).toBeNull()
  await openPod('web-1')
  expect(box()).toBeNull()
  // A slow one is waited for.
  const n = usage.mock.calls.length
  await again()
  expect(usage.mock.calls.length).toBe(n)
  await openPod('api-1')
  await act(async () => waits[0]!({ containers: [app(seen([0, 1, 111]))] }))
  expect(document.body.textContent).not.toContain('111 Mi')
})
