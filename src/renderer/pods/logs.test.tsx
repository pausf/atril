// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Pod, PodFault, PodLine, PodLogs, PodsProblem } from '../../preload/api'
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
const pod = (name: string, state: Pod['state'] = 'well', of = 'api'): Pod => ({ ns: 'pay', name, of: `Deployment/${of}`, born: ago(60), state, reason: '', restarts: 0, since: ago(60), container: 'app', before: false })
const fault = (over: Partial<PodFault> = {}): PodFault => ({ says: 'no pool', text: '{"msg":"no pool"}', trace: ['  at Pool.take'], times: 38, pods: 3, first: ago(50), last: ago(2), ...over })
const said = (text: string, pod = 'api-7d-a', at = '2026-12-27T10:00:01.5Z'): PodLine => ({ at, pod, text })
const answer = (over: Partial<PodLogs> = {}): PodLogs => ({ pods: 2, read: 2, more: false, wrong: [], kinds: 2, groups: [fault(), fault({ says: 'once', text: 'once', trace: [], times: 1, pods: 1 })], lines: [said('No Pool here'), said('all well', 'api-7d-b')], ...over })

async function boot(logs: (minutes: number) => Promise<PodLogs | PodsProblem> = async () => answer(), list: Pod[] = [pod('api-7d-a'), pod('api-7d-b'), pod('web-1', 'down', 'web')], onOpen?: typeof window.atril.notify.onOpen) {
  mockApi({}, { tutorialSeen: true, theme: 'light', folded: {} })
  if (onOpen) window.atril.notify.onOpen = onOpen
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop', 'other'], current: 'shop' })
  vi.mocked(pods.list).mockImplementation(async () => ({ pods: list, only: false }))
  const asked = vi.mocked(pods.logs)
  asked.mockImplementation((_c, _ns, _of, minutes) => logs(minutes))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Pods/ }))
  await user.click(await screen.findByRole('button', { name: /2 bien/ }))
  await user.click(screen.getByRole('button', { name: /^api-7d-a/ }))
  const into = async (): Promise<HTMLElement> => {
    await user.click(screen.getByRole('button', { name: 'Buscar en todo api' }))
    return screen.getByRole('complementary', { name: 'Registros de api' })
  }
  return { user, asked, into, pods, detail: () => screen.queryByRole('complementary', { name: 'api-7d-a' }), panel: () => screen.queryByRole('complementary', { name: /^Registros/ }) }
}
const rows = (panel: HTMLElement): (string | null)[] => within(panel).getAllByRole('listitem').map((l) => l.textContent)
const time = new Date('2026-12-27T10:00:01.5Z').toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })

it('the errors of a service', async () => {
  const { user, asked, into, detail, panel, pods } = await boot()
  const sight = vi.spyOn(Element.prototype, 'scrollIntoView')
  const p = await into()
  // Here it has a column of its own: only with the dock does it come to the top.
  expect(sight.mock.contexts).not.toContain(p)
  sight.mockRestore()
  expect(detail()).toBeNull()
  expect(asked.mock.calls).toEqual([['shop', 'pay', 'Deployment/api', 60]])
  expect(document.activeElement).toBe(within(p).getByRole('searchbox', { name: 'Buscar en sus líneas' }))
  expect(within(within(p).getByRole('group', { name: 'Desde cuándo' })).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['15 min', 'false'], ['1 h', 'true'], ['6 h', 'false']])
  expect(rows(p)).toEqual(['38 vecesno poolen 3 pods · hace 2 min', '1 vezonceen 1 pod · hace 2 min'])
  const group = within(p).getByRole('button', { name: /no pool/ })
  expect([group.getAttribute('aria-expanded'), p.querySelector('pre')]).toEqual(['false', null])
  await user.click(group)
  expect([group.getAttribute('aria-expanded'), p.querySelector('pre')!.textContent]).toEqual(['true', '{"msg":"no pool"}\n  at Pool.take'])
  await user.click(within(p).getByRole('button', { name: /once/ }))
  expect([...p.querySelectorAll('pre')].map((x) => x.textContent)).toEqual(['{"msg":"no pool"}\n  at Pool.take', 'once'])
  await user.click(group)
  expect([...p.querySelectorAll('pre')].map((x) => x.textContent)).toEqual(['once'])
  expect(within(p).getByRole('list', { name: 'Errores' })).toBeTruthy()

  // Back, the detail is the one that was, and what it changed is not asked again.
  const changes = vi.mocked(pods.change).mock.calls.length
  await user.click(within(p).getByRole('button', { name: 'Volver' }))
  expect([panel(), detail()]).toEqual([null, expect.anything()])
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Buscar en todo api' }))
  await into()
  await user.keyboard('{Escape}')
  expect(panel()).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Buscar en todo api' }))
  expect(vi.mocked(pods.change).mock.calls).toHaveLength(changes)
})

it('only a choice closes the search', async () => {
  const list = [pod('api-7d-a'), pod('api-7d-b'), pod('web-1', 'down', 'web')]
  let press: Parameters<typeof window.atril.notify.onOpen>[0] = () => undefined
  const { user, into, panel } = await boot(undefined, list, (cb) => {
    press = cb
    return () => undefined
  })
  await into()
  // Its pod goes: the search stays.
  list.shift()
  await act(async () => void fireEvent(document, new Event('visibilitychange')))
  expect(screen.queryByRole('button', { name: /^api-7d-a/ })).toBeNull()
  expect(panel()).toBeTruthy()
  // And when none is left, with what was typed.
  const [b, web] = list.splice(0)
  const box = within(panel()!).getByRole('searchbox')
  await user.type(box, 'pool')
  await act(async () => void fireEvent(document, new Event('visibilitychange')))
  expect([screen.queryByRole('region', { name: 'pay' }), within(panel()!).getByRole('searchbox') === box]).toEqual([null, true])
  list.push(b!, web!)
  await act(async () => void fireEvent(document, new Event('visibilitychange')))
  await user.click(screen.getByRole('button', { name: /^web-1/ }))
  expect([panel(), screen.queryByRole('complementary', { name: 'web-1' })]).toEqual([null, expect.anything()])
  await user.click(screen.getByRole('button', { name: /^api-7d-b/ }))
  await into()
  act(() => press({ kind: 'pod', cluster: 'shop', ns: 'pay', of: 'Deployment/web' }))
  await waitFor(() => expect(panel()).toBeNull())
  await user.click(screen.getByRole('button', { name: /^api-7d-b/ }))
  await into()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Clúster' }), 'other')
  await waitFor(() => expect(screen.getByRole('region', { name: 'pay' })).toBeTruthy())
  expect(panel()).toBeNull()
})

it('back with its pod gone the focus is not lost', async () => {
  const list = [pod('api-7d-a'), pod('api-7d-b'), pod('web-1', 'down', 'web')]
  const { user, into, panel, pods } = await boot(undefined, list)
  const look = async (): Promise<void> => act(async () => void fireEvent(document, new Event('visibilitychange')))
  const broken = vi.fn((e: Event) => e.preventDefault())
  window.addEventListener('error', broken)
  // To the one that is shown now.
  await into()
  list.splice(0, 2)
  await look()
  await user.keyboard('{Escape}')
  expect([panel(), document.activeElement]).toEqual([null, screen.getByRole('button', { name: 'Buscar en todo web' })])
  // With nothing left there is nowhere to go, and nothing breaks.
  const search = (): Promise<void> => user.click(screen.getByRole('button', { name: 'Buscar en todo web' }))
  await search()
  const [last] = list.splice(0)
  await look()
  await user.keyboard('{Escape}')
  expect([panel(), broken.mock.calls.length]).toEqual([null, 0])
  // With only the name of what is watched, to its button.
  vi.mocked(pods.watch).mockResolvedValue({ things: [{ cluster: 'shop', ns: 'pay', of: 'Deployment/web' }], why: false })
  list.push(last!)
  await look()
  await user.click(screen.getByRole('button', { name: 'Vigilar web' }))
  await search()
  list.length = 0
  await look()
  await user.keyboard('{Escape}')
  window.removeEventListener('error', broken)
  expect([panel(), document.activeElement]).toEqual([null, screen.getByRole('region', { name: 'pay' }).querySelector('button')])
})

it('with no errors its lines are shown', async () => {
  const { into } = await boot(async () => answer({ groups: [], lines: Array.from({ length: 501 }, (_, i) => said(`line ${i}`)) }))
  const p = await into()
  expect(within(p).getByRole('list', { name: 'Sus últimas líneas' }).querySelector('mark')).toBeNull()
  expect(within(p).getByText('Ningún error en este tiempo.')).toBeTruthy()
  expect([rows(p).length, rows(p)[0]]).toEqual([500, `${time}aline 1`])
  expect(within(p).getByText('Las últimas 500 de 501 líneas')).toBeTruthy()
  cleanup()
  const few = await boot(async () => answer({ groups: [], lines: [said('x', 'other-1', '2026-12-27T03:04:05Z'), ...Array.from({ length: 499 }, () => said('x'))] }))
  const r = await few.into()
  expect(within(r).getByText('500 líneas')).toBeTruthy()
  // Of a pod that is not called as the service, its whole name; and two digits always.
  expect(rows(r)[0]).toMatch(/^0\d:.*other-1x$/)
  cleanup()
  const none = await boot(async () => answer({ groups: [], lines: [] }))
  const q = await none.into()
  expect([within(q).getByText('No ha dicho nada en este tiempo.'), within(q).queryByText('Ningún error en este tiempo.'), within(q).queryByRole('listitem')]).toEqual([expect.anything(), null, null])
})

it('a word is searched in every pod', async () => {
  const waits: ((r: PodLogs) => void)[] = []
  const { user, asked, into } = await boot(() => new Promise((done) => waits.push(done)))
  const p = await into()
  expect(within(p).getByRole('status').textContent).toBe('Leyendo…')
  await act(async () => waits[0]!(answer()))
  const box = within(p).getByRole('searchbox')
  expect([box.getAttribute('placeholder'), box.getAttribute('spellcheck')]).toEqual(['Buscar en sus líneas', 'false'])
  // The newest is in sight, with each word.
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(777)
  await user.type(box, 'pool ')
  const list = p.querySelector<HTMLElement>('.pod-said')!
  expect([list.scrollTop, list.hidden]).toEqual([777, false])
  list.scrollTop = 0
  await user.type(box, '{Backspace} ')
  expect(list.scrollTop).toBe(777)
  expect(rows(p)).toEqual([`${time}aNo Pool here`])
  expect([...p.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['Pool '])
  expect(within(p).getByText('1 línea')).toBeTruthy()
  await user.clear(box)
  await user.type(box, 'l')
  expect(within(p).getByText('2 líneas')).toBeTruthy()
  expect([...p.querySelectorAll('mark')]).toHaveLength(2)
  await user.type(box, 'zz')
  expect(within(p).getByText('Ninguna línea tiene eso.')).toBeTruthy()
  expect(p.querySelector<HTMLElement>('.pod-said')!.hidden).toBe(true)
  // Blanks are nothing to look for.
  await user.clear(box)
  await user.type(box, '  ')
  expect(within(p).getByRole('button', { name: /no pool/ })).toBeTruthy()
  expect(asked).toHaveBeenCalledTimes(1)

  // Another time, and back: the late answer of the other is not this one's.
  await user.clear(box)
  await user.type(box, 'pool')
  await user.click(within(p).getByRole('button', { name: '6 h' }))
  expect(within(p).getByRole('status').textContent).toBe('Leyendo…')
  await user.click(within(p).getByRole('button', { name: '15 min' }))
  expect(asked.mock.calls.map((c) => c[3])).toEqual([60, 360, 15])
  await act(async () => waits[2]!(answer({ lines: [said('pool of 15')] })))
  await act(async () => waits[1]!(answer({ lines: [said('pool of 360')] })))
  expect(rows(p)).toEqual([`${time}apool of 15`])
  expect(box).toHaveProperty('value', 'pool')
  // What was pressed is still there, and keeps the focus.
  expect(document.activeElement).toBe(within(p).getByRole('button', { name: '15 min' }))

  // Read again, what there was stays until it comes.
  const again = within(p).getByRole('button', { name: 'Volver a leer' })
  await user.click(again)
  await user.click(again)
  expect([again.getAttribute('aria-disabled') === 'true', rows(p)]).toEqual([true, [`${time}apool of 15`]])
  await act(async () => waits[3]!(answer({ lines: [said('pool again')] })))
  expect([again.getAttribute('aria-disabled') === 'true', asked.mock.calls.length, rows(p), asked.mock.calls.at(-1)![3]]).toEqual([false, 4, [`${time}apool again`], 15])
  // It was pressed: Escape is still heard.
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('complementary', { name: /^Registros/ })).toBeNull()
})

it('what is missing is said', async () => {
  let now: PodLogs | PodsProblem = answer({ pods: 14, read: 10, more: true })
  const { user, asked, into } = await boot(async () => now)
  const p = await into()
  expect(within(p).getByText('Se han leído los 10 pods más nuevos de 14.')).toBeTruthy()
  expect(within(p).getByText('Había más líneas de las que caben: se ven las últimas.')).toBeTruthy()
  expect(within(p).queryByText(/errores distintos/)).toBeNull()
  const again = async (r: PodLogs | PodsProblem): Promise<void> => {
    now = r
    await user.click(within(p).getByRole('button', { name: 'Volver a leer' }))
  }
  await again(answer({ kinds: 73 }))
  expect(within(p).getByText('Hay 73 errores distintos: estos son los que más se repiten.')).toBeTruthy()
  await again(answer({ pods: 0, read: 0, groups: [], lines: [] }))
  expect([within(p).getByText('Ahora no tiene pods.'), within(p).queryByText(/No ha dicho/)]).toEqual([expect.anything(), null])
  await again(answer({ pods: 2, read: 1, wrong: ['one is forbidden', 'two'] }))
  const problem = p.querySelector<HTMLElement>('.problem')!
  expect(problem.textContent).toContain('Se han leído 1 de 2 pods.')
  expect(problem.textContent).toContain('one is forbidden\ntwo')
  expect(within(p).queryByText(/Había más/)).toBeNull()
  await again(answer({ wrong: ['a container'] }))
  expect(p.querySelector('.problem')!.textContent).toContain('Algo no se ha podido leer.')
  await again(answer())
  expect([p.querySelector('.problem'), within(p).queryByText(/Se han leído/)]).toEqual([null, null])

  await again({ trouble: 'silent', detail: 'timeout' })
  expect(within(p).getByText('Puede estar apagado o necesitar la VPN.')).toBeTruthy()
  expect(within(p).queryByRole('listitem')).toBeNull()
  const before = asked.mock.calls.length
  now = answer()
  await user.click(within(p).getByRole('button', { name: 'Volver a comprobar' }))
  expect([rows(p).length, asked.mock.calls.length]).toEqual([2, before + 1])
  // The button that was pressed is gone.
  expect(document.activeElement).toBe(within(p).getByRole('searchbox'))
  asked.mockRejectedValueOnce(new Error('broken'))
  await user.click(within(p).getByRole('button', { name: 'Volver a leer' }))
  expect(p.querySelector('.problem')!.textContent).toContain('broken')
  expect(p.querySelector('.problem')!.textContent).toContain('No he podido leer shop.')
})
