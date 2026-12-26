// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, BranchActResult, BranchCard, BranchProject, MrItem, MrLists } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

type Known = Extract<BranchCard, { why?: undefined }>
const card = (id: string, o: Partial<Known> = {}): Known => ({ id, title: `Trabajo ${id}`, branch: `feat/${id}`, base: 'main', ahead: 1, behind: 0, commits: ['uno'], dirty: 0, clash: [], state: 'done', rest: true, ...o })
const project = (cards: BranchCard[], o: Partial<BranchProject> = {}): BranchProject => ({ id: 'shop-web', origin: 'github.com/acme/web', stale: false, cards, ...o })
const MR: MrItem = { forge: 'github', url: 'https://github.com/acme/web/pull/1', title: 'Envío con IVA', project: 'acme/Web', author: 'pau', updatedAt: new Date().toISOString(), branch: 'feat/mr' }
const lists = (o: Partial<MrLists> = {}): MrLists => ({ connected: ['github'], mine: [MR], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

async function open(branches: BranchProject[], mrs = lists(), before: (api: ReturnType<typeof mockApi>['mrApi']) => void = () => undefined) {
  cleanup()
  const api = mockApi({ mrs, branches, workspaces: [workspace('a', 'feat/a')] })
  before(api.mrApi)
  const subs: Array<(id: string, s: AgentState) => void> = []
  window.atril.status.onChange = (cb) => (subs.push(cb), () => undefined)
  const tell = (id: string, s: AgentState) => act(() => subs.forEach((f) => f(id, s)))
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  const tab = await screen.findByRole('tab', { name: 'Ramas' })
  // Nothing is read until it is asked for.
  expect(api.mrApi.branches).not.toHaveBeenCalled()
  await user.click(tab)
  const li = (name: string) => screen.getByRole('listitem', { name })
  const buttons = (name: string) => within(li(name)).queryAllByRole('button').map((b) => b.textContent)
  const tag = (name: string) => li(name).querySelector('.tag')?.textContent ?? null
  const press = (name: string, b: string) => user.click(within(li(name)).getByRole('button', { name: b }))
  return { api: api.mrApi, user, li, buttons, tag, press, tell }
}

it('the branches tab', async () => {
  let s = await open([
    project([
      card('a', { title: 'El descuento', ahead: 7, behind: 4, commits: ['c7', 'c6', 'c5', 'c4', 'c3'], state: 'working' }),
      card('b', { state: 'needs-you', behind: 1 }),
      card('c', { clash: ['1', '2', '3', '4', '5'], dirty: 1 }),
      card('d', { dirty: 2 }),
      card('e', { dirty: 1 }),
      card('mr'),
      card('f', { ahead: 0, commits: [] }),
      card('g'),
      card('h', { clash: null, behind: 2 }),
      card('i', { state: 'working', clash: ['x.ts', 'y.ts', 'z.ts'], behind: 1 }),
      card('p', { state: 'stopped' })
    ]),
    project([{ id: 'j', title: 'Trabajo j', branch: 'feat/j', why: 'origin' }, { id: 'k', title: 'Trabajo k', branch: 'feat/k', why: 'main' }, { id: 'l', title: 'Trabajo l', branch: 'feat/l', why: 'elsewhere', on: 'otra' }, { id: 'm', title: 'Trabajo m', branch: 'feat/m', why: 'elsewhere', on: '' }, { id: 'n', title: 'Trabajo n', branch: 'feat/n', why: 'unread' }], { id: 'api', stale: true })
  ])
  await screen.findByRole('region', { name: 'shop-web' })
  expect(s.api.branches).toHaveBeenCalledTimes(1)
  expect(['El descuento', 'Trabajo b', 'Trabajo c', 'Trabajo d', 'Trabajo e', 'Trabajo mr', 'Trabajo f', 'Trabajo g', 'Trabajo h', 'Trabajo i'].map(s.tag)).toEqual(
    ['Claude trabaja', 'Te necesita', 'Choca con main', 'Sin confirmar: 2 archivos', 'Sin confirmar: 1 archivo', 'Tiene MR', 'Sin cambios', 'Lista para MR', 'Sin comprobar', 'Claude trabaja'])
  expect([...document.querySelectorAll('.br-card')].map((c) => c.getAttribute('data-tone')).slice(0, 10)).toEqual(['run', 'you', 'bad', 'calm', 'calm', 'run', 'calm', 'ok', 'calm', 'run'])
  const a = s.li('El descuento')
  expect([a.querySelector('code')!.textContent, a.querySelector('.br-count')!.textContent, [...a.querySelectorAll('.br-commits li')].map((x) => x.textContent)]).toEqual(['feat/a', '↑7↓4', ['c7', 'c6', 'c5', 'c4', 'c3', 'y 2 más']])
  expect(s.li('Trabajo g').querySelector('.br-count')!.textContent).toBe('↑1al día')
  expect(s.li('Trabajo f').querySelector('.br-commits')).toBeNull()
  expect(within(s.li('Trabajo c')).getByText('El mismo sitio cambió en main: 1, 2, 3 y 2 más')).toBeTruthy()
  expect(within(s.li('Trabajo i')).getByText('El mismo sitio cambió en main: x.ts, y.ts, z.ts')).toBeTruthy()
  expect(within(s.li('Trabajo h')).getByText('No sé si choca con main: este git no sabe decirlo.')).toBeTruthy()
  expect(a.querySelector('.br-count')!.getAttribute('title')).toBe('Commits de esta rama y commits de main que le faltan')
  // A ready one says no more than that.
  expect([[...s.li('Trabajo g').querySelectorAll('.br-commits li')].map((x) => x.textContent), s.li('Trabajo g').querySelector('p')]).toEqual([['uno'], null])
  expect(s.li('Trabajo p').querySelector('p')).toBeNull()
  expect([...document.querySelectorAll('.br-main')].map((x) => x.textContent)).toEqual(['main'])
  expect([s.buttons('Trabajo b'), s.buttons('Trabajo i')]).toEqual([['Crear MR', 'Ir al trabajo'], ['Crear MR', 'Ir al trabajo']])
  expect([s.buttons('El descuento'), s.buttons('Trabajo h'), s.buttons('Trabajo mr')]).toEqual([['Crear MR', 'Ir al trabajo'], ['Crear MR', 'Ir al trabajo'], ['Ver su MR', 'Ir al trabajo']])
  // What cannot be compared says why, and no state.
  for (const [id, why] of [['j', 'No sé con qué compararla: este repo no tiene origin.'], ['k', 'No sé con qué compararla: no encuentro la rama principal de origin.'], ['l', 'Esa carpeta está ahora en otra rama: otra.'], ['m', 'Esa carpeta no está ahora en ninguna rama.'], ['n', 'No he podido mirar esa carpeta.']]) {
    expect([within(s.li(`Trabajo ${id}`)).getByText(why!).tagName, s.tag(`Trabajo ${id}`), s.buttons(`Trabajo ${id}`), s.li(`Trabajo ${id}`).dataset['tone']]).toEqual(['P', null, ['Ir al trabajo'], 'calm'])
  }
  const stale = within(screen.getByRole('region', { name: 'api' })).getByRole('alert')
  expect(stale.textContent).toContain('No he podido traer lo último de origin.')
  await s.user.click(within(stale).getByRole('button', { name: 'Volver a comprobar' }))
  await s.user.click(screen.getByRole('button', { name: 'Actualizar' }))
  expect([vi.mocked(s.api.branches).mock.calls.length, vi.mocked(s.api.list).mock.calls.length]).toEqual([3, vi.mocked(s.api.list).mock.calls.length])

  // Its MR, and back to the tab it was opened from.
  await s.press('Trabajo mr', 'Ver su MR')
  await screen.findByRole('region', { name: 'Envío con IVA' })
  await s.user.keyboard('{Escape}')
  await waitFor(() => expect(screen.getByRole('tab', { name: 'Ramas' }).getAttribute('aria-selected')).toBe('true'))
  // The arrows go from one tab to the other.
  const tabs = () => screen.getAllByRole('tab').map((x) => [x.tabIndex, x.className])
  expect(tabs()).toEqual([[-1, ''], [0, 'on']])
  screen.getByRole('tab', { name: 'Ramas' }).focus()
  await s.user.keyboard('x')
  expect(tabs()).toEqual([[-1, ''], [0, 'on']])
  expect(fireEvent.keyDown(screen.getByRole('tab', { name: 'Ramas' }), { key: 'ArrowRight' })).toBe(false)
  await waitFor(() => expect(document.activeElement!.textContent).toBe('MR'))
  screen.getByRole('tab', { name: 'MR' }).focus()
  await s.user.keyboard('{ArrowRight}')
  await s.user.keyboard('{ArrowLeft}')
  expect([document.activeElement!.textContent, screen.getByRole('tab', { name: 'MR' }).getAttribute('aria-selected')]).toEqual(['MR', 'true'])
  await s.user.keyboard('{ArrowRight}')
  expect([document.activeElement!.textContent, screen.getByRole('tab', { name: 'Ramas' }).getAttribute('aria-selected')]).toEqual(['Ramas', 'true'])
  await s.press('El descuento', 'Ir al trabajo')
  await waitFor(() => expect(document.querySelector('.mr-screen')).toBeNull())
  expect(document.querySelector('.ws-row[aria-pressed="true"]')!.textContent).toContain('feat/a')

  // Ready only when every forge answered; without one the tab is there too.
  s = await open([project([card('g')])], lists({ errors: [{ forge: 'gitlab', error: 'x', detail: '', fix: 'retry' }] }))
  await screen.findByRole('listitem', { name: 'Trabajo g' })
  expect([s.tag('Trabajo g'), s.li('Trabajo g').dataset['tone']]).toEqual(['Sin MR a la vista', 'calm'])
  // The same branch name in another project is another branch; the first that can be compared names the main one.
  s = await open([project([{ id: 'l', title: 'Trabajo l', branch: 'feat/l', why: 'unread' }, card('mr')], { origin: 'github.com/otro/web' })])
  await screen.findByRole('listitem', { name: 'Trabajo mr' })
  expect([s.tag('Trabajo mr'), document.querySelector('.br-main')!.textContent]).toEqual(['Lista para MR', 'main'])
  // The MRs are still on their way.
  s = await open([project([card('mr')])], lists(), (api) => vi.mocked(api.list).mockReturnValue(new Promise(() => undefined)))
  await screen.findByRole('listitem', { name: 'Trabajo mr' })
  expect(s.tag('Trabajo mr')).toBe('Sin MR a la vista')
  s = await open([project([card('mr')], { origin: 'github.com/otro/web' })], lists({ connected: [], mine: [] }))
  await screen.findByRole('listitem', { name: 'Trabajo mr' })
  expect([s.tag('Trabajo mr'), !!screen.getByRole('button', { name: 'Actualizar' })]).toEqual(['Sin MR a la vista', true])
  // A GitLab on a port of its own: `origin` may say another one, or none.
  s = await open([project([card('mr')], { origin: 'git.acme.dev/acme/web' })], lists({ mine: [{ ...MR, url: 'https://git.acme.dev:8443/acme/web/-/merge_requests/1' }] }))
  await screen.findByRole('listitem', { name: 'Trabajo mr' })
  expect(s.tag('Trabajo mr')).toBe('Tiene MR')
  await open([])
  expect(await screen.findByText('Ningún trabajo tiene rama todavía.')).toBeTruthy()

  // One reading at a time, and it says so; one that fails says why and can be asked again.
  let fail!: (e: Error) => void
  s = await open([], lists(), (api) => vi.mocked(api.branches).mockReturnValueOnce(new Promise((_, no) => (fail = no))))
  expect(screen.getByText('Mirando las ramas…')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Actualizando…' }) as HTMLButtonElement).disabled).toBe(true)
  await s.user.click(screen.getByRole('tab', { name: 'MR' }))
  await s.user.click(screen.getByRole('tab', { name: 'Ramas' }))
  expect(s.api.branches).toHaveBeenCalledTimes(1)
  await act(async () => fail(new Error('se cayó')))
  const alert = screen.getByRole('alert')
  expect([alert.textContent!.includes('No he podido mirar las ramas.'), alert.querySelector('code')!.textContent]).toEqual([true, 'se cayó'])
  await s.user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
  expect(await screen.findByText('Ningún trabajo tiene rama todavía.')).toBeTruthy()
})

it('a branch is brought up to date', async () => {
  const s = await open([project([card('a', { behind: 4 }), card('b', { behind: 1, clash: ['x'] }), card('c'), card('mr', { behind: 2 })])])
  await screen.findByRole('listitem', { name: 'Trabajo a' })
  expect(s.buttons('Trabajo b')).toEqual(['Que la IA lo resuelva', 'Crear MR', 'Ir al trabajo'])
  expect(s.buttons('Trabajo c')).toEqual(['Crear MR', 'Ir al trabajo'])
  let answer!: (r: BranchActResult) => void
  const later = () => vi.mocked(s.api.updateBranch).mockReturnValueOnce(new Promise((r) => (answer = r)))
  later()
  await s.press('Trabajo a', 'Poner al día')
  expect((within(s.li('Trabajo a')).getByRole('button', { name: 'Trayendo main…' }) as HTMLButtonElement).disabled).toBe(true)
  await act(async () => answer({ error: 'La mezcla se ha quedado a medias en esa carpeta.', detail: 'git dice', fix: 'terminal' }))
  const alert = within(s.li('Trabajo a')).getByRole('alert')
  expect(alert.textContent).toContain('git dice')
  await s.user.click(within(alert).getByRole('button', { name: 'Abrir en Terminal' }))
  expect(window.atril.workspaces.terminal).toHaveBeenCalledWith({ id: 'a' })
  // Again: the refusal goes, and the card is the one that comes back.
  later()
  await s.press('Trabajo a', 'Poner al día')
  expect(within(s.li('Trabajo a')).queryByRole('alert')).toBeNull()
  await act(async () => answer({ card: card('a', { ahead: 2, behind: 0 }) }))
  expect([s.li('Trabajo a').querySelector('.br-count')!.textContent, s.buttons('Trabajo a')]).toEqual(['↑2al día', ['Crear MR', 'Ir al trabajo']])
  expect(vi.mocked(s.api.updateBranch).mock.calls).toEqual([['a'], ['a']])
  expect(s.api.branches).toHaveBeenCalledTimes(1)

  // What was said outlives a look at the other tab's page, and goes with a refresh.
  vi.mocked(s.api.updateBranch).mockResolvedValueOnce({ error: 'Hay cambios sin confirmar en esa carpeta.' })
  await s.press('Trabajo mr', 'Poner al día')
  await within(s.li('Trabajo mr')).findByRole('alert')
  await s.press('Trabajo mr', 'Ver su MR')
  await screen.findByRole('region', { name: 'Envío con IVA' })
  // Its agent works and ends meanwhile: the card is read again all the same.
  vi.mocked(s.api.branch).mockResolvedValueOnce(card('mr', { behind: 2, ahead: 9 }))
  s.tell('mr', 'working')
  s.tell('mr', 'done')
  await s.user.keyboard('{Escape}')
  await waitFor(() => expect(s.li('Trabajo mr').querySelector('.br-count')!.textContent).toBe('↑9↓2'))
  expect(vi.mocked(s.api.branch).mock.calls).toEqual([['mr']])
  expect(within(s.li('Trabajo mr')).getByRole('alert').textContent).toBe('Hay cambios sin confirmar en esa carpeta.')

  vi.mocked(s.api.updateBranch).mockRejectedValueOnce(new Error('se cayó'))
  await s.press('Trabajo mr', 'Poner al día')
  await waitFor(() => expect(within(s.li('Trabajo mr')).getByRole('alert').textContent).toContain('No se ha podido hacer.'))
  expect(within(s.li('Trabajo mr')).getByRole('alert').querySelector('code')!.textContent).toBe('se cayó')

  // A reading that was on its way brings the rest, not an older card over a newer one.
  let read!: (p: BranchProject[]) => void
  vi.mocked(s.api.branches).mockReturnValueOnce(new Promise((r) => (read = r)))
  await s.user.click(screen.getByRole('button', { name: 'Actualizar' }))
  expect(within(s.li('Trabajo mr')).queryByRole('alert')).toBeNull()
  vi.mocked(s.api.updateBranch).mockResolvedValueOnce({ card: card('mr', { ahead: 10 }) })
  await s.press('Trabajo mr', 'Poner al día')
  await act(async () => read([project([card('mr', { behind: 2, ahead: 9 }), card('c', { ahead: 5 })])]))
  expect(['Trabajo mr', 'Trabajo c'].map((n) => s.li(n).querySelector('.br-count')!.textContent)).toEqual(['↑10al día', '↑5al día'])
  // The next one is newer than that card.
  vi.mocked(s.api.branches).mockResolvedValueOnce([project([card('mr', { ahead: 11 })])])
  await s.user.click(screen.getByRole('button', { name: 'Actualizar' }))
  await waitFor(() => expect(s.li('Trabajo mr').querySelector('.br-count')!.textContent).toBe('↑11al día'))
})

it('the agent resolves', async () => {
  const clash = (id: string, o: Partial<Known> = {}) => card(id, { behind: 1, clash: ['x.ts'], ...o })
  const s = await open([project([clash('r1'), clash('r2', { dirty: 1 }), clash('r3', { rest: false }), clash('r4', { state: 'stopped' }), clash('r5', { state: 'needs-you' }), clash('r6', { state: 'needs-you', rest: false })])])
  await screen.findByRole('listitem', { name: 'Trabajo r1' })
  expect(s.li('Trabajo r1').textContent).not.toContain('Su agente está parado')
  expect(['r2', 'r3', 'r4', 'r6'].map((id) => s.buttons(`Trabajo ${id}`))).toEqual([['Crear MR', 'Ir al trabajo'], ['Crear MR', 'Ir al trabajo'], ['Crear MR', 'Ir al trabajo'], ['Crear MR', 'Ir al trabajo']])
  // It ended with a question: it is at rest too.
  expect(s.buttons('Trabajo r5')).toEqual(['Que la IA lo resuelva', 'Crear MR', 'Ir al trabajo'])
  expect(within(s.li('Trabajo r4')).getByText('Su agente está parado: ábrelo para que lo resuelva.')).toBeTruthy()
  vi.mocked(s.api.solveBranch).mockResolvedValueOnce({ error: 'No he podido escribir al agente.' }).mockResolvedValueOnce({ card: clash('r1') })
  await s.press('Trabajo r1', 'Que la IA lo resuelva')
  expect((await within(s.li('Trabajo r1')).findByRole('alert')).textContent).toContain('No he podido escribir al agente.')
  await s.press('Trabajo r1', 'Que la IA lo resuelva')
  expect((await within(s.li('Trabajo r1')).findByRole('status')).textContent).toBe('Enviado al agente')
  expect(s.buttons('Trabajo r1')).toEqual(['Crear MR', 'Ir al trabajo'])
  expect(vi.mocked(s.api.solveBranch).mock.calls).toEqual([['r1'], ['r1']])
  // Still told on coming back at once.
  await s.user.click(screen.getByRole('tab', { name: 'MR' }))
  await s.user.click(screen.getByRole('tab', { name: 'Ramas' }))
  expect(within(s.li('Trabajo r1')).getByRole('status').textContent).toBe('Enviado al agente')
  // It works: its state says so; it ends: the card is read again, without a fetch.
  const reads = vi.mocked(s.api.branches).mock.calls.length
  s.tell('r1', 'working')
  expect([s.tag('Trabajo r1'), within(s.li('Trabajo r1')).queryByRole('status')]).toEqual(['Claude trabaja', null])
  vi.mocked(s.api.branch).mockResolvedValueOnce(card('r1', { ahead: 3 }))
  s.tell('r1', 'done')
  await waitFor(() => expect(s.tag('Trabajo r1')).toBe('Lista para MR'))
  expect([vi.mocked(s.api.branch).mock.calls, vi.mocked(s.api.branches).mock.calls.length]).toEqual([[['r1']], reads])
})

it('what was sent to the agent is told while it is news', async () => {
  const clash = (id: string) => card(id, { behind: 1, clash: ['x.ts'] })
  const now = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
  const s = await open([project([clash('t1'), clash('t2'), clash('t3'), card('t4', { state: 'working' })])])
  await screen.findByRole('listitem', { name: 'Trabajo t1' })
  const said = () => ['t1', 't2', 't3'].map((id) => !!within(s.li(`Trabajo ${id}`)).queryByRole('status'))
  const back = async () => {
    await s.user.click(screen.getByRole('tab', { name: 'MR' }))
    await s.user.click(screen.getByRole('tab', { name: 'Ramas' }))
  }
  for (const id of ['t1', 't2', 't3']) {
    vi.mocked(s.api.solveBranch).mockResolvedValueOnce({ card: clash(id) })
    await s.press(`Trabajo ${id}`, 'Que la IA lo resuelva')
  }
  await waitFor(() => expect(said()).toEqual([true, true, true]))
  // One that worked and still clashes can be asked again.
  vi.mocked(s.api.branch).mockResolvedValue(clash('t1'))
  s.tell('t1', 'working')
  s.tell('t1', 'done')
  await back()
  expect(said()).toEqual([false, true, true])
  expect(s.buttons('Trabajo t1')).toEqual(['Que la IA lo resuelva', 'Crear MR', 'Ir al trabajo'])
  // One that no longer clashes says nothing.
  vi.mocked(s.api.branches).mockResolvedValue([project([clash('t1'), card('t2'), clash('t3'), card('t4', { state: 'working' })])])
  await s.user.click(screen.getByRole('button', { name: 'Actualizar' }))
  await waitFor(() => expect(said()).toEqual([false, false, true]))
  // A minute later it is no longer news.
  clock.mockReturnValue(now + 60_000)
  await back()
  expect(said()).toEqual([false, false, false])
  // One that was already working when it was read is read again when it ends.
  vi.mocked(s.api.branch).mockClear()
  s.tell('t4', 'done')
  expect(vi.mocked(s.api.branch).mock.calls).toEqual([['t4']])
})
