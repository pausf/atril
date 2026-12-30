// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, QaEntry, QaReport, WorkspaceView } from '../preload/api'
import { App } from './App'
import { Chat } from './chat/Chat'
import { QaScreen } from './qa/QaScreen'
import { blankSays, drawn, mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: () => null }))

const NOW = Date.parse('2026-12-24T12:00:00.000Z')
const min = (n: number): number => NOW - n * 60_000
const png = (n: string): string => `data:image/png;base64,${n}`
const pass = (id: string, more: Partial<QaEntry> = {}): QaEntry => ({ id, status: 'pass', note: '', steps: [{ text: 'Abre la ficha', ms: 1200 }, { text: 'Mira la foto', ms: 2900 }], ...more })
const fail = (id: string): QaEntry => ({ id, status: 'fail', note: 'El aviso tapa el botón', steps: [{ text: 'Pulsa Añadir', shot: 'a.png', shotAt: 1 }, { text: 'Mira la cesta', shot: 'b.png', shotAt: 1 }, { text: 'Sigue', shot: 'perdida.png', shotAt: 1 }] })
const report = (texts: Record<string, string>, entries: QaEntry[], at: number): QaReport => ({ change: 'c', criteria: Object.entries(texts).map(([id, text]) => ({ id, text })), entries, at, target: null, targets: [], note: null, branch: 'b', head: 'h' })
const W = (n: number): string => `aaaaaaa${n}`
const work = (n: number, title: string, repoId = 'shop-web') => ({ ...workspace(W(n), `feat/pf-${n}`), title, repoId })
const works = [work(1, 'Login'), work(2, 'Ficha'), work(3, 'CSV', 'orders-api'), work(4, 'Guía'), work(5, 'Sin nada'), work(6, 'Vieja', 'orders-api')]
const shots = { target: null, live: false, shots: [{ name: 'b.png', at: 1, src: png('b') }, { name: 'a.png', at: 1, src: png('a') }] }
let day = 0
/** Each test has its own times: what was sent to an agent is remembered by the run's. */
const reports = (): Record<string, QaReport> => ({
  [W(1)]: report({ W1: 'Entra con Google' }, [pass('W1')], min(30) - day),
  [W(2)]: report({ W2: 'La foto se ve', W3: 'Se compra desde el móvil', W4: 'La talla agotada no se pulsa', W5: 'Otra' }, [pass('W2'), fail('W3'), { id: 'W4', status: 'untested', note: 'No hay tallas agotadas', steps: [] }], min(40) - day),
  [W(3)]: report({ W6: 'Exporta' }, [pass('W6')], min(2) - day),
  [W(4)]: report({ W7: 'Se lee' }, [], 0),
  [W(5)]: report({}, [], 0),
  [W(6)]: report({ W8: 'Vieja' }, [pass('W8', { steps: [{ text: 'x' }] })], min(90) - day)
})

beforeEach(() => {
  day += 1
  mockSystemTheme(false)
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'hidden')
})
const settle = async (ms = 0): Promise<void> => void (await act(() => vi.advanceTimersByTimeAsync(ms)))

async function start(o: Parameters<typeof mockApi>[0] = {}) {
  const api = mockApi({ workspaces: works, qaReports: reports(), qa: { [W(2)]: shots }, qaBug: { ok: true }, ...o })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
  render(createElement(App))
  return { api, user }
}
async function list(o?: Parameters<typeof mockApi>[0]) {
  const r = await start(o)
  await r.user.click(await screen.findByRole('button', { name: 'QA' }))
  await screen.findByText(/^\d+ de \d+ pasan ·|Todavía no se/)
  return r
}
const runs = (): string[] => screen.getAllByRole('region').filter((r) => r.querySelector('.qrun')).map((r) => r.getAttribute('aria-label')!)
const region = (name: string): HTMLElement => screen.getByRole('region', { name })
const foot = (name: string): HTMLElement => region(name).querySelector('.qrun-f')!
const row = (text: string): HTMLDetailsElement => screen.getByText(text).closest('details')!
const inside = (el: HTMLElement, name: string | RegExp): HTMLElement => within(el).getByRole('button', { name })

describe('every QA run', () => {
  it('a run shows what was tested and how', async () => {
    const { api, user } = await list()
    const run = region('Ficha')
    expect(document.querySelector('.tasks-screen .blank')).toBeNull()
    expect(run.querySelector('.qrun-h')!.textContent).toBe('1 de 4 pasanhace 40 min')
    expect([...run.querySelectorAll('summary')].map((s) => [within(s).getByRole('img').getAttribute('aria-label'), s.children[1]!.textContent, s.children[2]!.textContent])).toEqual([
      ['Pasa', 'La foto se ve', '4 s'],
      ['Falla', 'Se compra desde el móvil', ''],
      ['Sin probar', 'La talla agotada no se pulsa', 'Sin probar'],
      ['Sin probar', 'Otra', 'Sin probar']
    ])
    expect([...run.querySelectorAll('details')].map((d) => d.open)).toEqual([false, true, false, false])
    // Nothing empty is drawn: steps, a note and captures, each only when there are any.
    await settle()
    expect([...run.querySelectorAll('.qrun-in')].map((d) => [...d.children].map((c) => c.tagName).join(' '))).toEqual(['OL', 'OL P DIV BUTTON', 'P BUTTON', 'P BUTTON'])
    expect([...run.querySelectorAll('.qrun-m')].map((d) => d.className)).toEqual(['qrun-m pass', 'qrun-m fail', 'qrun-m untested', 'qrun-m untested'])
    expect([...run.querySelectorAll('.qrun-bar i')].map((d) => d.className)).toEqual(['pass', 'fail', 'untested', 'untested'])
    const failing = row('Se compra desde el móvil')
    expect([...failing.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Pulsa Añadir', 'Mira la cesta', 'Sigue'])
    expect(within(failing).getByText('El aviso tapa el botón')).toBeTruthy()
    expect(within(row('La talla agotada no se pulsa')).getByText('No hay tallas agotadas')).toBeTruthy()
    expect(within(row('Otra')).getByText('QA no ha llegado a probarlo')).toBeTruthy()

    // Its captures, in the order of the steps; only a work with one on screen is asked for them.
    await settle()
    expect(vi.mocked(api.qaApi.status).mock.calls).toEqual([[W(2)]])
    expect([...failing.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([png('a'), png('b')])
    await user.click(inside(failing, 'Captura 2 de 2'))
    expect(screen.getByRole('dialog').querySelector('img')!.getAttribute('src')).toBe(png('b'))
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Captura 1 de 2')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('with no work it says what qa is for', async () => {
    const { user } = await start({ workspaces: [], qaReports: {} })
    await user.click(await screen.findByRole('button', { name: 'QA' }))
    const block = (await screen.findByRole('heading', { level: 2, name: 'Prueba lo que construye cada trabajo' })).closest('.blank')!
    expect(blankSays(block)).toEqual({
      icon: drawn('qa'),
      words: ['Prueba lo que construye cada trabajo', 'Atril abre un navegador o un emulador y te dice, punto por punto, qué funciona y qué no.', 'Así se verá (ejemplo)'],
      buttons: ['Nueva tarea .btn p'],
      rows: [
        ['La foto se ve en grande', 'WEB-12 · shop-web', 'Pasa [tag ci-pass]'],
        ['Se puede comprar desde el móvil', 'WEB-12 · shop-web', 'Falla [tag ci-fail]'],
        ['La talla agotada no se puede pulsar', 'WEB-12 · shop-web', 'Sin probar [tag]']
      ]
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(within(block as HTMLElement).getByRole('button', { name: 'Nueva tarea' }))
    expect(await screen.findByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
  })

  it('qa does not say there is no work before it knows', async () => {
    const block = (): Element | null => document.querySelector('.tasks-screen .blank')
    const { user } = await start({ workspaces: [], qaReports: {}, wsProblem: { error: 'No puedo leer workspaces.json: está dañado.', detail: 'x', fix: 'reveal', file: 'workspaces' } })
    await screen.findByText('No puedo leer workspaces.json: está dañado.')
    await user.click(await screen.findByRole('button', { name: 'QA' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'QA' })).toBeTruthy()
    expect(block()).toBeNull()

    cleanup()
    mockApi({ workspaces: [] })
    let answer!: (list: WorkspaceView[]) => void
    vi.spyOn(window.atril.workspaces, 'list').mockReturnValue(new Promise((ok) => (answer = ok)))
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: 'QA' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'QA' })).toBeTruthy()
    expect(block()).toBeNull()
    await act(async () => answer([]))
    await waitFor(() => expect(block()).not.toBeNull())
  })

  it('captures are asked for when their row opens', async () => {
    const one = (at: number): QaReport => report({ W1: 'Con una', W2: 'Sin ninguna', W3: 'Nada' }, [pass('W1', { steps: [{ text: 'Mira', shot: 'a.png', shotAt: 1, ms: 900 }, { text: 'Sigue' }] }), fail('W2')], at)
    const bare = one(min(30))
    bare.entries[1] = { ...fail('W2'), steps: [] }
    const { api } = await list({ workspaces: [works[0]!, works[1]!], qaReports: { [W(1)]: bare } })
    const ask = vi.mocked(api.qaApi.status)
    // The one that failed is open, and has none.
    await settle()
    // A step with no time leaves the row with none.
    expect(['Con una', 'Sin ninguna'].map((x) => row(x).querySelector('small')!.textContent)).toEqual(['', ''])
    const open = async (text: string, on = true): Promise<void> => {
      row(text).open = on
      fireEvent(row(text), new Event('toggle'))
      await settle()
    }
    await open('Nada')
    await open('Con una', false)
    expect(ask).not.toHaveBeenCalled()
    // Main may have none any more.
    await open('Con una')
    expect(ask.mock.calls).toEqual([[W(1)]])
    expect(row('Con una').querySelectorAll('img')).toHaveLength(0)

    // A newer run has its own; the answer about the one before comes late and is dropped.
    const answers: ((s: typeof shots) => void)[] = []
    ask.mockImplementation(() => new Promise((r) => answers.push(r)))
    const run = async (at: number): Promise<void> => {
      vi.mocked(api.qaApi.report).mockImplementation(async (id) => (id === W(1) ? { ...bare, at } : null))
      await settle(3000)
    }
    await run(min(20))
    await run(min(10))
    expect(answers).toHaveLength(2)
    const img = (): (string | null)[] => [...row('Con una').querySelectorAll('img')].map((i) => i.getAttribute('src'))
    await act(async () => answers[1]!(shots))
    await act(async () => answers[0]!({ ...shots, shots: [{ name: 'a.png', at: 1, src: png('vieja') }] }))
    expect(img()).toEqual([png('a')])
    // The one seen large is not in the next run.
    fireEvent.click(inside(row('Con una'), 'Captura 1 de 1'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    await run(min(5))
    await act(async () => answers[2]!({ ...shots, shots: [] }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('every run is in one list', async () => {
    // The terminal was the last thing seen: «Abrir el chat» opens the conversation all the same.
    const { user } = await list()
    // What fails first though it is older, then the newest.
    expect(runs()).toEqual(['Ficha', 'CSV', 'Login', 'Vieja'])
    expect(document.querySelector('.qrun-sum')!.textContent).toBe('4 de 7 pasan · 4 tareas')
    expect(within(region('CSV')).getByText('orders-api')).toBeTruthy()
    // The rest by name, and no second list of works above.
    const never = region('Sin probar nunca')
    expect(within(never).getAllByRole('listitem').map((l) => l.firstChild!.textContent)).toEqual(['Guía', 'Sin nada'])
    expect(screen.queryByRole('group', { name: 'Trabajos' })).toBeNull()
    expect(within(never).getByRole('heading').textContent).toBe('Sin probar nunca')
    expect(inside(never, 'Ver su QA: Guía').textContent).toBe('Ver su QA')
    expect(inside(region('CSV'), 'Ver su QA: CSV').textContent).toBe('Ver su QA')
    expect(screen.queryByText('Ninguna prueba así')).toBeNull()
    await user.click(inside(never, 'Ver su QA: Guía'))
    expect(screen.getByRole('button', { name: /^feat\/pf-4/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Todas las pruebas' }).getAttribute('aria-pressed')).toBe('false')
    await user.click(screen.getByRole('button', { name: 'Todas las pruebas' }))
    await user.click(inside(await screen.findByRole('region', { name: 'CSV' }), 'Ver su QA: CSV'))
    expect(screen.getByRole('button', { name: /^feat\/pf-3/ }).getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Todas las pruebas' }))
    await user.click(inside(await screen.findByRole('region', { name: 'CSV' }), 'Abrir el chat'))
    expect(await screen.findByRole('region', { name: 'Conversación' })).toBeTruthy()

    cleanup()
    await list({ workspaces: [works[0]!] })
    expect(document.querySelector('.qrun-sum')!.textContent).toBe('1 de 1 pasan · 1 tarea')
    expect(screen.queryByRole('region', { name: 'Sin probar nunca' })).toBeNull()
    cleanup()
    await list({ qaReports: {} })
    expect(screen.getByText('Todavía no se ha probado nada')).toBeTruthy()
    expect(screen.queryByText('Ninguna prueba así')).toBeNull()
    expect(within(region('Sin probar nunca')).getAllByRole('listitem')).toHaveLength(6)
    cleanup()
    const none = await start({ workspaces: [], qaReports: {} })
    await none.user.click(await screen.findByRole('button', { name: 'QA' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Prueba lo que construye cada trabajo' })).toBeTruthy()
    expect(screen.queryByText('Todavía no se ha probado nada')).toBeNull()
  })

  it('the list is filtered', async () => {
    const { user } = await list()
    const chips = within(screen.getByRole('group', { name: 'Filtrar las pruebas' }))
    expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual(['Todas 7', 'Fallan 1', 'Sin probar 2', 'Pasan 4', 'shop-web', 'orders-api'])
    const press = async (name: string): Promise<[string[], number]> => {
      await user.click(chips.getByRole('button', { name }))
      expect(chips.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual([name])
      return [runs(), document.querySelectorAll('.qrun-row').length]
    }
    expect(await press('Fallan 1')).toEqual([['Ficha'], 1])
    expect(row('Se compra desde el móvil').open).toBe(true)
    // What it counts is the run's, not what is left on screen.
    expect(region('Ficha').querySelector('.qrun-h')!.textContent).toContain('1 de 4 pasan')
    expect(screen.queryByRole('region', { name: 'Sin probar nunca' })).toBeNull()
    expect(await press('Sin probar 2')).toEqual([['Ficha'], 2])
    expect(await press('Pasan 4')).toEqual([['Ficha', 'CSV', 'Login', 'Vieja'], 4])
    expect(await press('orders-api')).toEqual([['CSV', 'Vieja'], 2])
    expect(await press('Todas 7')).toEqual([['Ficha', 'CSV', 'Login', 'Vieja'], 7])

    cleanup()
    const one = await list({ qaReports: { [W(1)]: reports()[W(1)]! } })
    expect(screen.queryByRole('button', { name: 'shop-web' })).toBeNull()
    await one.user.click(screen.getByRole('button', { name: 'Fallan 0' }))
    expect(screen.getByText('Ninguna prueba así')).toBeTruthy()
  })

  const said = (id: string, n: number): ChatMessage => ({ id, at: new Date(min(n) - day).toISOString(), kind: 'agent', text: id })
  const talk = (more = false) => ({ [W(2)]: { messages: [said('antes', 50), said('luego', 40), said('después', 10)], more, cursor: more ? 'c' : '' } })
  const order = (): string[] => [...document.querySelectorAll('.ch-in > .md, .ch-in > .qrun')].map((e) => (e.matches('.qrun') ? 'QA' : e.textContent!))
  async function chat(o: Parameters<typeof mockApi>[0]) {
    const r = await start({ states: { [W(2)]: 'idle' }, ...o })
    await r.user.click(await screen.findByText('Ficha', { selector: '.ws-branch' }))
    await screen.findByText('después')
    await settle()
    return r
  }

  it('the run is in the conversation where it happened', async () => {
    const { user } = await chat({ chat: talk() })
    expect(order()).toEqual(['antes', 'luego', 'QA', 'después'])
    await user.click(screen.getByRole('button', { name: 'Ver todas las pruebas' }))
    await screen.findByRole('region', { name: 'CSV' })

    const early = { [W(2)]: { ...reports()[W(2)]!, at: min(60) } }
    cleanup()
    await chat({ chat: talk(), qaReports: early })
    expect(order()).toEqual(['QA', 'antes', 'luego', 'después'])
    cleanup()
    await chat({ chat: talk(true), qaReports: early })
    expect(order()).toEqual(['antes', 'luego', 'después'])
    cleanup()
    // With earlier ones to load it still goes after the first one shown.
    await chat({ chat: talk(true), qaReports: { [W(2)]: { ...early[W(2)]!, at: min(45) } } })
    expect(order()).toEqual(['antes', 'QA', 'luego', 'después'])
    cleanup()
    await chat({ chat: talk(), qaReports: { [W(2)]: { ...early[W(2)]!, entries: [] } } })
    expect(order()).toEqual(['antes', 'luego', 'después'])
  })

  it('a failing run can be fixed and tested again', async () => {
    const { api, user } = await chat({ chat: talk() })
    const fixer = (): (string | null)[] => {
      const b = inside(run(), /arregle|Enviado/)
      return [b.className, b.getAttribute('aria-disabled'), inside(run(), 'Volver a probar').getAttribute('aria-disabled'), within(run()).getByRole('status').textContent]
    }
    const run = (): HTMLElement => document.querySelector<HTMLElement>('.qrun')!
    let answer: (r: { ok: true } | { error: string }) => void = () => undefined
    vi.mocked(api.qaApi.bug).mockImplementation(() => new Promise((r) => (answer = r)))
    expect(fixer()).toEqual(['btn p', 'false', 'false', ''])
    await user.click(inside(run(), 'Que lo arregle'))
    expect(fixer()).toEqual(['btn p', 'true', 'true', ''])
    await user.click(inside(run(), 'Que lo arregle'))
    // Nor from the same run on another screen, while the first is on its way.
    await user.click(screen.getByRole('button', { name: 'Ver todas las pruebas' }))
    await user.click(inside(await screen.findByRole('region', { name: 'Ficha' }), 'Que lo arregle'))
    await user.click(inside(region('Ficha'), 'Abrir el chat'))
    expect(vi.mocked(api.qaApi.bug).mock.calls).toEqual([[W(2), { to: 'agent', title: 'QA ha visto que esto falla. Arréglalo:', body: 'W3: Se compra desde el móvil\nEl aviso tapa el botón\n1. Pulsa Añadir\n2. Mira la cesta\n3. Sigue' }]])
    await act(async () => answer({ error: 'El agente está cerrado' }))
    expect(within(run()).getByRole('alert').textContent).toContain('El agente está cerrado')
    await user.click(inside(run(), 'Que lo arregle'))
    expect(within(run()).queryByRole('alert')).toBeNull()
    await act(async () => answer({ ok: true }))
    expect(fixer()).toEqual(['btn', 'true', 'false', 'Enviado al agente'])
    // The same in the list, until a newer run comes.
    await user.click(screen.getByRole('button', { name: 'Ver todas las pruebas' }))
    const listed = await screen.findByRole('region', { name: 'Ficha' })
    expect(within(listed).getByRole('status').textContent).toBe('Enviado al agente')
    await user.click(inside(listed, 'Enviado al agente'))
    expect(api.qaApi.bug).toHaveBeenCalledTimes(2)
    vi.mocked(api.qaApi.report).mockImplementation(async (id) => (id === W(2) ? { ...reports()[W(2)]!, at: min(1) } : null))
    await settle(3000)
    expect(inside(region('Ficha'), 'Que lo arregle')).toBeTruthy()
    // Two that fail go in one message, one after the other, and what breaks on the way is said.
    vi.mocked(api.qaApi.report).mockImplementation(async (id) => (id === W(2) ? { ...reports()[W(2)]!, entries: [{ ...fail('W2'), note: '', steps: [] }, { ...fail('W3'), steps: [] }], at: min(1) + 1 } : reports()[id]!))
    await settle(3000)
    vi.mocked(api.qaApi.bug).mockRejectedValue(new Error('roto'))
    await user.click(inside(region('Ficha'), 'Que lo arregle'))
    await settle()
    expect(vi.mocked(api.qaApi.bug).mock.lastCall![1]).toMatchObject({ body: 'W2: La foto se ve\n\nW3: Se compra desde el móvil\nEl aviso tapa el botón' })
    expect(within(region('Ficha')).getByRole('alert').textContent).toContain('roto')
    vi.mocked(api.qaApi.report).mockImplementation(async (id) => (id === W(2) ? { ...reports()[W(2)]!, at: min(1) + 2 } : (reports()[id] ?? null)))
    await settle(3000)

    // Tested again: it says so until the report is newer than the press.
    let launched = (): void => undefined
    vi.mocked(api.qaApi.retest).mockImplementation(() => new Promise((r) => (launched = () => r({ ok: true }))))
    await user.click(inside(region('Ficha'), 'Volver a probar'))
    await user.click(inside(region('Ficha'), 'Volver a probar'))
    await user.click(screen.getByRole('button', { name: 'Fallan 1' }))
    await user.click(inside(region('Ficha'), 'Volver a probar'))
    await user.click(screen.getByRole('button', { name: 'Todas 7' }))
    await user.click(inside(region('Ficha'), 'Volver a probar'))
    expect(document.activeElement).toBe(inside(region('Ficha'), 'Volver a probar'))
    await act(async () => launched())
    await user.click(inside(foot('Ficha'), 'Probando…'))
    await settle()
    expect(vi.mocked(api.qaApi.retest).mock.calls).toEqual([[W(2), null]])
    expect(region('Ficha').querySelector('.qrun-h b')!.textContent).toBe('Probando…')
    expect(inside(foot('Ficha'), 'Probando…')).toHaveProperty('ariaDisabled', 'true')
    // Only that one, and still after an answer in which its pane has not started.
    expect(region('CSV').querySelector('.qrun-h b')!.textContent).toBe('1 de 1 pasan')
    await settle(3000)
    expect(region('Ficha').querySelector('.qrun-h b')!.textContent).toBe('Probando…')
    vi.mocked(api.qaApi.report).mockImplementation(async (id) => (id === W(2) ? { ...reports()[W(2)]!, entries: ['W2', 'W3', 'W4', 'W5'].map((c) => pass(c)), at: Date.now() } : null))
    await settle(3000)
    await settle(3000)
    expect(region('Ficha').querySelector('.qrun-h b')!.textContent).toBe('4 de 4 pasan')
    expect(within(region('Ficha')).queryByRole('button', { name: 'Que lo arregle' })).toBeNull()
    vi.mocked(api.qaApi.retest).mockResolvedValue({ error: 'Falta Node' })
    await user.click(inside(region('Ficha'), 'Volver a probar'))
    await settle()
    const alert = within(region('Ficha')).getByRole('alert')
    expect(alert.textContent).toContain('Falta Node')
    await user.click(inside(alert, 'Ver su QA'))
    expect(screen.getByRole('button', { name: /^feat\/pf-2/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('the runs keep up', async () => {
    const { api } = await list()
    const ask = vi.mocked(api.qaApi.report)
    let free = (): void => undefined
    ask.mockClear()
    ask.mockImplementation(async (id) => {
      if (id === W(1)) throw new Error('no')
      if (id === W(3)) await new Promise<void>((r) => (free = r))
      return id === W(2) ? { ...reports()[W(2)]!, entries: [pass('W2')] } : (reports()[id] ?? null)
    })
    await settle(3000)
    expect(ask).toHaveBeenCalledTimes(6)
    expect(region('Ficha').querySelector('.qrun-h')!.textContent).toContain('1 de 4 pasan')
    expect(runs()).toContain('Login')
    // The next ask waits for the slow one, and for the window to be seen.
    await settle(9000)
    expect(ask).toHaveBeenCalledTimes(6)
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    await act(async () => free())
    await settle(9000)
    expect(ask).toHaveBeenCalledTimes(6)
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    await settle(3000)
    expect(ask).toHaveBeenCalledTimes(12)
  })

  it('a run that changes place in the conversation stays as it was', async () => {
    const { api, user } = await chat({ chat: talk() })
    const run = document.querySelector('.qrun')
    await user.click(screen.getByText('La foto se ve'))
    row('La foto se ve').open = true
    const button = inside(run as HTMLElement, 'Volver a probar')
    button.focus()
    vi.mocked(api.qaApi.report).mockResolvedValue({ ...reports()[W(2)]!, at: min(1) })
    await settle(3000)
    expect(order()).toEqual(['antes', 'luego', 'después', 'QA'])
    expect(document.querySelector('.qrun')).toBe(run)
    expect(row('La foto se ve').open).toBe(true)
    expect(document.activeElement).toBe(button)

    // Behind another screen the conversation asks nothing.
    await user.click(screen.getByRole('button', { name: 'Avisos' }))
    vi.mocked(api.qaApi.report).mockClear()
    await settle(9000)
    expect(api.qaApi.report).not.toHaveBeenCalled()
  })

  it('what the person unfolds at the end stays in sight', async () => {
    let grown = (): void => undefined
    vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { grown = cb } observe(): void {} disconnect(): void {} })
    const { user } = await chat({ chat: talk() })
    const box = document.querySelector<HTMLElement>('.ch-box')!
    Object.defineProperties(box, { scrollHeight: { configurable: true, value: 1000 }, clientHeight: { configurable: true, value: 300 } })
    box.scrollTop = 700
    grown()
    expect(box.scrollTop).toBe(1000)
    box.scrollTop = 700
    await user.click(screen.getByText('La foto se ve'))
    Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 1400 })
    grown()
    expect(box.scrollTop).toBe(700)
    grown()
    expect(box.scrollTop).toBe(700)

    // What still leaves the end in sight goes on following it, and so does a press on anything else.
    const grow = (to: number): number => {
      Object.defineProperty(box, 'scrollHeight', { configurable: true, value: to })
      grown()
      return box.scrollTop
    }
    box.scrollTop = 1100
    fireEvent.scroll(box)
    await user.click(screen.getByText('La foto se ve'))
    expect(grow(1448)).toBe(1448)
    box.scrollTop = 1148
    expect(grow(2000)).toBe(2000)
    box.scrollTop = 1700
    await user.click(screen.getByText('después'))
    expect(grow(2600)).toBe(2600)
    vi.unstubAllGlobals()
  })

  it('a work whose first report cannot be read does not hold the list back', async () => {
    const { api, user } = await start()
    vi.mocked(api.qaApi.report).mockImplementation(async (id) => {
      if (id === W(1)) throw new Error('no')
      return reports()[id] ?? null
    })
    await user.click(await screen.findByRole('button', { name: 'QA' }))
    expect(await screen.findByRole('region', { name: 'Ficha' })).toBeTruthy()

    // Until every one has answered nothing is counted.
    cleanup()
    const slow = await start()
    const held: ((r: null) => void)[] = []
    vi.mocked(slow.api.qaApi.report).mockImplementation(async (id) => (id === W(5) ? new Promise((r) => held.push(r)) : (reports()[id] ?? null)))
    await slow.user.click(await screen.findByRole('button', { name: 'QA' }))
    await settle(1000)
    expect(document.querySelector('.qrun-all')).toBeNull()
    await act(async () => held.forEach((free) => free(null)))
    expect(runs()).toHaveLength(4)
  })

  it('a QA notice opens its work', async () => {
    const { user } = await start({ notices: [{ id: 'q', kind: 'qa', title: 'Ficha', at: NOW, read: false, workspaceId: W(2) }] })
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    await user.click(within(await screen.findByRole('list', { name: 'Avisos' })).getByRole('button'))
    expect(screen.getByRole('button', { name: /^feat\/pf-2/ }).getAttribute('aria-pressed')).toBe('true')
    // From the rail, all of them.
    await user.click(screen.getByRole('button', { name: 'QA' }))
    expect(await screen.findByRole('region', { name: 'Ficha' })).toBeTruthy()

    // One that was closed since opens on all of them too.
    cleanup()
    const none = (): void => undefined
    render(createElement(QaScreen, { workspaces: works, start: { id: 'aaaaaaa9' }, onChat: none, pending: {}, setPending: none, openSettings: none, known: true, onNewTask: none }))
    expect(await screen.findByRole('region', { name: 'Ficha' })).toBeTruthy()
  })

  it('a first run shows in the conversation that is open', async () => {
    const { api } = await chat({ chat: talk(), qaReports: {} })
    expect(order()).toEqual(['antes', 'luego', 'después'])
    vi.mocked(api.qaApi.report).mockResolvedValue({ ...reports()[W(2)]!, at: Date.now() })
    await settle(3000)
    expect(order()).toEqual(['antes', 'luego', 'después', 'QA'])

    // A conversation with no runs to show asks for none.
    cleanup()
    vi.mocked(api.qaApi.report).mockClear()
    render(createElement(Chat, { id: W(2), doing: null, sent: [], onLanded: () => undefined, onTerminal: () => undefined }))
    await settle(3000)
    expect(api.qaApi.report).not.toHaveBeenCalled()
  })
})
