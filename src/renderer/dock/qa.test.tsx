// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaEntry, QaLive, QaReport, QaTarget, WorkspaceView } from '../../preload/api'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { QaScreen } from '../qa/QaScreen'
import { UiProvider } from '../ui'
import { QaWorks, wentOf } from './QaWorks'

const NOW = Date.parse('2026-12-30T12:00:00.000Z')
const png = (n: string): string => `data:image/png;base64,${n}`
const web: QaTarget = { key: 'chrome:', platform: 'chrome', dir: '', command: 'pnpm dev', why: 'Hay un package.json', source: 'detected', others: [{ platform: 'android', on: true }, { platform: 'ios', on: false }] }
const ios: QaTarget = { key: 'ios:', platform: 'ios', dir: '', command: 'expo', why: 'x', source: 'detected' }
const pass = (id: string): QaEntry => ({ id, status: 'pass', note: '', steps: [{ text: 'Abre la ficha', ms: 1200 }] })
const report = (texts: string[], entries: QaEntry[], min: number, target: QaTarget | null): QaReport => ({ change: 'c', criteria: texts.map((text, i) => ({ id: `W${i + 1}`, text })), entries, at: min ? NOW - min * 60_000 : 0, target, targets: target ? [target] : [], note: null, branch: 'b', head: 'h' })
const work = (id: string, title: string, repoId = 'shop-web'): WorkspaceView => ({ ...workspace(id, `feat/${id}`), title, repoId })
const works = [work('w1', 'Login'), work('w2', 'Ficha'), work('w3', 'App', 'phone-app'), work('w4', 'Guía')]
const reports = (): Record<string, QaReport> => ({
  w1: report(['Entra'], [pass('W1')], 30, web),
  w2: report(['La foto se ve', 'Se compra', 'La talla'], [pass('W1'), { id: 'W2', status: 'fail', note: 'El aviso tapa el botón', steps: [{ text: 'Pulsa Añadir', shot: 'a.png', shotAt: 1 }] }], 4, web),
  w3: report(['Avisa', 'Espera'], [pass('W1')], 2, ios),
  w4: report(['Se lee'], [], 0, null),
  w9: report([], [], 0, null)
})
const live = (...on: Array<'chrome' | 'android' | 'ios'>): QaLive => ({ run: 'r', since: 1, held: false, screens: on.map((platform) => ({ platform, src: png(platform), ...(platform !== 'chrome' && { device: platform === 'ios' ? 'iPhone 16' : 'Pixel 8' }) })) })

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})
const settle = (ms = 0): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

async function open({ on = null, start = null, list = works, dock = true, found = reports(), ready }: { on?: QaLive | null; start?: string | null; list?: WorkspaceView[]; dock?: boolean; found?: Record<string, QaReport>; ready?: (qaApi: ReturnType<typeof mockApi>['qaApi']) => void } = {}) {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  const { qaApi } = mockApi({ workspaces: list, qaReports: found, qa: { w2: { target: web, live: false, shots: [{ name: 'a.png', at: 1, src: png('a') }] } }, qaBug: { ok: true } }, { tutorialSeen: true, theme: 'auto', folded: {} })
  vi.mocked(qaApi.live).mockResolvedValue(on)
  ready?.(qaApi)
  window.atril.workspaces.trees = async () => ({ w2: [{ path: '/t/one', name: 'feat/one', finished: false, at: NOW / 1000 }] })
  const onChat = vi.fn()
  const first = { id: start }
  render(
    <UiProvider>
      <QaScreen workspaces={list} start={first} onChat={onChat} pending={{}} setPending={() => undefined} openSettings={() => undefined} onNewTask={() => undefined} known dock={dock} />
    </UiProvider>
  )
  for (let i = 0; i < 4; i++) await settle(20)
  return { user, onChat, qaApi }
}
const card = (id: string): HTMLElement => document.querySelector<HTMLElement>(`.wk[data-work=${id}]`)!
const shown = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('.wk')].map((x) => x.dataset['work'])
const said = (id: string): string | null | undefined => card(id).querySelector('.wk-foot b')?.textContent
const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name })

it('the works of qa say how each went', async () => {
  const { user } = await open()
  expect(shown()).toEqual(['w2', 'w3', 'w4', 'w1'])
  expect(shown().map((id) => said(id!))).toEqual(['Falla 1 de 3', '1 de 2 pasan', 'Sin probar', 'Pasa'])
  expect(shown().map((id) => card(id!).className)).toEqual(['wk qa-fail on', 'wk qa-untested', 'wk qa-untested', 'wk qa-pass'])
  expect([...card('w2').querySelectorAll('.qrun-bar i')].map((x) => x.className)).toEqual(['pass', 'fail', 'untested'])
  expect(card('w2').querySelector('.wk-says')?.textContent).toBe('Se compra')
  expect(card('w2').querySelector('.wk-branch')?.textContent).toBe('shop-webfeat/w2')
  expect(within(card('w2')).getByRole('button', { name: /feat\/one/ })).toBeTruthy()
  expect([card('w2').querySelector('time')?.textContent, card('w4').querySelector('time')]).toEqual(['hace 4 min', null])
  expect(button('Ficha').getAttribute('aria-current')).toBe('true')
  await user.click(button('Login'))
  await settle(20)
  expect([card('w1').className, card('w2').className]).toEqual(['wk qa-pass on', 'wk qa-fail'])
  expect(document.querySelector('.qa-says')?.textContent).toContain('Entra')
})

it('a notice opens the one it is about', async () => {
  await open({ start: 'w3' })
  expect(card('w3').className).toBe('wk qa-untested on')
})

it('only those that fail are left', async () => {
  const { user } = await open()
  expect(within(screen.getByRole('group', { name: 'Filtrar las pruebas' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Todas 4', 'Fallan 1', 'Sin probar 2', 'Pasan 1'])
  await user.click(button('Fallan 1'))
  expect([shown(), button('Fallan 1').getAttribute('aria-pressed'), button('Todas 4').getAttribute('aria-pressed')]).toEqual([['w2'], 'true', 'false'])
  await user.click(button('Sin probar 2'))
  expect(shown()).toEqual(['w3', 'w4'])
  await user.click(button('Todas 4'))
  expect(shown()).toHaveLength(4)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Proyecto' }), 'phone-app')
  expect([shown(), button('Todas 1').getAttribute('aria-pressed')]).toEqual([['w3'], 'true'])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Proyecto' }), 'Todos los proyectos')
  expect(shown()).toHaveLength(4)
})

it('each work says where it is tested', async () => {
  await open({ on: live('chrome', 'android') })
  const places = (id: string): (string | null)[] => [...card(id).querySelectorAll('.wk-on span')].map((x) => x.textContent)
  expect([places('w2'), places('w3'), places('w4')]).toEqual([['Web', 'Android'], ['iPhone'], []])
  expect([...document.querySelectorAll<HTMLElement>('.on-air figure')].map((x) => [x.dataset['on'], x.textContent])).toEqual([['chrome', 'Chrome'], ['android', 'Android · Pixel 8']])
})

it('what is tested is seen live', async () => {
  const { user, qaApi, onChat } = await open({ on: live('ios'), start: 'w3' })
  const air = screen.getByRole('region', { name: 'En directo' })
  expect(within(air).getAllByRole('img').map((x) => x.getAttribute('src'))).toEqual([png('ios')])
  expect(air.querySelector('.live-on')?.textContent).toBe('iPhone · iPhone 16')
  await user.click(button('Tomar el control'))
  expect(qaApi.take).toHaveBeenCalledExactlyOnceWith('w3')
  await user.click(button('Señalar'))
  await user.click(within(air).getByRole('img'))
  await settle(20)
  expect(onChat).toHaveBeenCalledExactlyOnceWith('w3')
})

it('with nothing live there is a button to start', async () => {
  const { user, qaApi } = await open()
  expect(screen.getByText('Ahora no se está probando nada')).toBeTruthy()
  expect(document.querySelectorAll('.qa-all img')).toHaveLength(1)
  await user.click(button('Probar en vivo'))
  expect(qaApi.launch).toHaveBeenCalledExactlyOnceWith('w2', 'chrome:')
})

it('what keeps a test from starting is said with its fix', async () => {
  const { user, qaApi } = await open()
  vi.mocked(qaApi.retest).mockResolvedValueOnce({ error: 'x', problem: { what: 'Falta Xcode', cant: 'No puedes probar en iOS', fix: 'open-xcode', detail: 'd' } })
  const again = within(document.querySelector<HTMLElement>('.qa-says')!).getAllByRole('button', { name: 'Repetir esta prueba' })
  // One that passes is tried again too.
  expect(again).toHaveLength(3)
  await user.click(again[0]!)
  expect(await screen.findByText(/No puedes probar en iOS/)).toBeTruthy()
  expect(document.querySelector('.qrun-err')).toBeNull()
})

it('a work with no criteria has its chat at hand', async () => {
  const { user, onChat } = await open({ list: [work('w9', 'Vacío')] })
  await user.click(button('Abrir el chat'))
  expect(onChat).toHaveBeenCalledExactlyOnceWith('w9')
})

it('each promise has its buttons', async () => {
  const { user, qaApi, onChat } = await open()
  const right = within(document.querySelector<HTMLElement>('.qa-says')!)
  right.getByText('El aviso tapa el botón')
  await user.click(right.getAllByRole('button', { name: 'Ver cómo' })[1]!)
  await user.click(within(screen.getByRole('dialog', { name: /W2/ })).getByRole('button', { name: 'Cerrar' }))
  await user.click(right.getByRole('button', { name: 'Marcar como bug' }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(right.getAllByRole('button', { name: 'Repetir esta prueba' })[1]!)
  expect(qaApi.retest).toHaveBeenLastCalledWith('w2', 'W2')
  await user.click(right.getByRole('button', { name: 'Que lo arregle' }))
  expect(qaApi.bug).toHaveBeenCalledOnce()
  await user.click(right.getByRole('button', { name: 'Abrir el chat' }))
  expect(onChat).toHaveBeenCalledExactlyOnceWith('w2')
  expect(screen.queryAllByRole('button', { name: 'Volver a probar todo' })).toHaveLength(0)
})

it('without the dock it is as always', async () => {
  const { qaApi } = await open({ dock: false, start: 'w2' })
  expect([document.querySelector('.works'), document.querySelector('.qa-screen') !== null]).toEqual([null, true])
  expect(qaApi.live).not.toHaveBeenCalled()
})

it('with no works it says so', async () => {
  await open({ list: [] })
  expect(document.querySelector('.qa-desk.tasks-screen .blank')).toBeTruthy()
})

it('the middle says it is starting while there is no picture yet', async () => {
  await open({ ready: (qaApi) => vi.mocked(qaApi.status).mockResolvedValue({ target: web, live: true, shots: [] }) })
  expect(document.querySelector('.qa-rest')?.textContent).toBe('Arrancando…')
})

it('the first one opened is the one that fails most, however late its report comes', async () => {
  const late: (() => void)[] = []
  const { qaApi } = await open({
    ready: (api) => {
      const found = reports()
      vi.mocked(api.report).mockImplementation((id) => (id === 'w2' ? new Promise<QaReport>((ok) => late.push(() => ok(found['w2']!))) : Promise.resolve(found[id] ?? null)))
    }
  })
  expect(document.querySelector('.wk.on')).toBeNull()
  expect(qaApi.live).not.toHaveBeenCalled()
  await act(async () => late.forEach((answer) => answer()))
  await settle(20)
  expect(card('w2').className).toContain(' on')
  expect(vi.mocked(qaApi.live).mock.calls[0]).toEqual(['w2', undefined])
})

it('the desk is named and each side has its title', async () => {
  await open()
  const desk = screen.getByRole('region', { name: 'QA' })
  expect(desk.className).toBe('qa-desk')
  expect(within(desk).getByRole('heading', { level: 2, name: 'Lo que promete' })).toBeTruthy()
})

it('with no works there is no column of works', async () => {
  await open({ list: [] })
  expect(document.querySelector('.works')).toBeNull()
})

it('a work with no criteria says so', async () => {
  await open({ list: [work('w9', 'Vacío')] })
  expect(document.querySelector('.qa-says .empty p')?.textContent).toBe('Este trabajo no tiene criterios que probar')
  expect(document.querySelector('.qrun')).toBeNull()
})

it('how it went is offered only for what has steps', async () => {
  const found = reports()
  found['w2'] = report(['La foto se ve', 'Se compra', 'La talla'], [{ id: 'W1', status: 'pass', note: '', steps: [] }, found['w2']!.entries[1]!], 4, web)
  await open({ found })
  expect(screen.getAllByRole('button', { name: 'Ver cómo' })).toHaveLength(1)
})

it('a bug marked from how it went gives the focus back to its row', async () => {
  const { user } = await open()
  await user.click(screen.getAllByRole('button', { name: 'Ver cómo' })[1]!)
  await user.click(within(screen.getByRole('dialog', { name: /W2/ })).getByRole('button', { name: 'Marcar como bug' }))
  await user.keyboard('{Escape}')
  await settle()
  expect(document.activeElement).toBe(button('Marcar como bug'))
})

it('without the dock each work says where it is tested', async () => {
  const { user } = await open({ dock: false, start: 'w2' })
  expect(screen.getByText('Prueba en vivo lo que construye cada trabajo, en un navegador o emulador.')).toBeTruthy()
  const cards = (): [string | null, string, string | null][] => [...within(screen.getByRole('group', { name: 'Trabajos' })).getAllByRole('button')].map((b) => [b.textContent, b.className, b.getAttribute('aria-pressed')])
  expect(cards()).toEqual([
    ['Todas las pruebas', 'qa-card', 'false'],
    ['feat/w1 Chrome', 'qa-card', 'false'],
    ['feat/w2 Chrome', 'qa-card', 'true'],
    ['feat/w3 iOS', 'qa-card', 'false'],
    ['feat/w4 sin detectar', 'qa-card off', 'false']
  ])
  await user.click(button(/^feat\/w4/))
  await settle(20)
  expect([cards()[2]![2], cards()[4]![2]]).toEqual(['false', 'true'])
})

it('without the dock a work not yet read says no place at all', async () => {
  await open({ dock: false, start: 'w2', ready: (api) => vi.mocked(api.report).mockImplementation((id) => (id === 'w2' ? Promise.resolve(reports()['w2']!) : id === 'w3' ? Promise.resolve(null) : new Promise<QaReport>(() => undefined))) })
  expect([button(/^feat\/w3/).textContent, button(/^feat\/w4/).textContent]).toEqual(['feat/w3 sin detectar', 'feat/w4 '])
})

it('each place has the drawing of a window or of a phone', async () => {
  const found = reports()
  found['w1'] = report(['Entra'], [pass('W1')], 30, { ...ios, key: 'android:', platform: 'android' })
  found['w2'] = report(['Entra'], [pass('W1')], 4, { ...web, key: 'safari:', platform: 'safari' })
  await open({ found })
  const drawn = (id: string): [string | null, string | null | undefined][] => [...card(id).querySelectorAll('.wk-on span')].map((x) => [x.textContent, x.querySelector('rect')?.getAttribute('width')])
  expect([drawn('w1'), drawn('w2'), drawn('w3')]).toEqual([[['Android', '10']], [['Web, en Safari', '17'], ['Android', '10']], [['iPhone', '10']]])
})

function column(list: WorkspaceView[], found: Record<string, QaReport>, selected: string | null = null, pending: Record<string, { since: number; live: boolean }> = {}) {
  mockApi({ workspaces: list })
  const trees = vi.fn(async () => ({}))
  window.atril.workspaces.trees = trees
  const view = (now: WorkspaceView[]) => <QaWorks works={now} reports={found} pending={pending} selected={selected} onOpen={() => undefined} />
  const r = render(view(list))
  return { trees, user: userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) }), show: (now: WorkspaceView[]) => act(async () => r.rerender(view(now))) }
}
const chosen = (): (string | null)[] => [...screen.getByRole<HTMLSelectElement>('combobox', { name: 'Proyecto' }).selectedOptions].map((o) => o.textContent)

it('a work that promises nothing has not passed and draws no bar', async () => {
  expect([wentOf(report([], [], 0, null)), wentOf(null), wentOf(reports()['w1'])]).toEqual(['untested', 'untested', 'pass'])
  column([work('w9', 'Vacío')], reports())
  expect(document.querySelector('.qrun-bar')).toBeNull()
})

it('a work being tested says so, and only the open one is marked', async () => {
  column(works, reports(), 'w1', { 'w2:W1': { since: NOW, live: false } })
  expect([card('w2').className, said('w2')]).toEqual(['wk qa-run', 'Probando…'])
  expect([...document.querySelectorAll('.wk-open[aria-current]')].map((b) => b.textContent)).toEqual(['Login'])
  expect(within(screen.getByRole('list', { name: 'Trabajos' })).getAllByRole('listitem').length).toBeGreaterThan(3)
})

it('the project chosen is shown, and let go when its last work leaves', async () => {
  const { user, show } = column(works, reports())
  expect(chosen()).toEqual(['Todos los proyectos'])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Proyecto' }), 'phone-app')
  expect([chosen(), shown()]).toEqual([['phone-app'], ['w3']])
  expect(screen.queryByText('Ninguna prueba así')).toBeNull()
  await show(works.filter((w) => w.id !== 'w3').concat(work('w5', 'Otro', 'third')))
  expect([chosen(), shown().length]).toEqual([['Todos los proyectos'], 4])
})

it('a filter that leaves nothing says so, and one project needs no list of them', async () => {
  const { user } = column([work('w1', 'Login')], reports())
  expect(screen.queryByRole('combobox')).toBeNull()
  await user.click(button('Fallan 0'))
  expect(screen.getByText('Ninguna prueba así')).toBeTruthy()
})

it('the trees are asked for again when other works take their place', async () => {
  const { trees, show } = column([work('w1', 'Login')], reports())
  await show([work('w2', 'Ficha')])
  expect(trees).toHaveBeenCalledTimes(2)
})
