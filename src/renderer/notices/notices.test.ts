// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Notice, MrItem, MrLists } from '../../preload/api'
import { App } from '../App'
import { blankSays, drawn, mockApi, mockSystemTheme, workspace } from '../mockApi'

const MIN = 60_000
const GH = 'https://github.com/acme/web/pull/1'
const GONE = 'https://github.com/acme/web/pull/2'
const mr = (url: string, o: Partial<MrItem> = {}): MrItem => ({ forge: 'github', url, title: `Título de ${url}`, project: 'acme/web', author: 'ana', updatedAt: new Date().toISOString(), ...o })
const lists = (o: Partial<MrLists> = {}): MrLists => ({ connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })
const notice = (id: string, kind: Notice['kind'], title: string, minutesAgo: number, o: Partial<Notice> = {}): Notice => ({ id, kind, title, at: Date.now() - minutesAgo * MIN, read: false, ...o })

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const feed = (): HTMLElement => screen.getByRole('list', { name: 'Avisos' })
const rows = (): string[] => within(feed()).queryAllByRole('button').map((b) => b.textContent ?? '')

describe('notices', () => {
  it('what another AI asks for is said in the feed', async () => {
    mockApi({ notices: [notice('l', 'leave', 'Merge an MR', 1, { vars: { asked: 4 } })] })
    render(createElement(App))
    await userEvent.click(await screen.findByRole('button', { name: 'Avisos: 1 sin leer' }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(rows()[0]).toMatch(/Otra IA pide permiso.*Fusionar una MR/)
  })

  it('a notice clicked before the lists waits for them', async () => {
    const user = userEvent.setup()
    /** Opens the one notice while the lists are still being read, then gives what `then` does with that reading. */
    let api!: ReturnType<typeof mockApi>
    const click = async (then: (come: (l: MrLists) => void, fail: (e: Error) => void) => void): Promise<void> => {
      cleanup()
      api = mockApi({ notices: [notice('r', 'review', 'Envío con IVA', 5, { url: GH })] })
      const asked: [(l: MrLists) => void, (e: Error) => void][] = []
      vi.mocked(api.mrApi.list).mockImplementation(() => new Promise((come, fail) => asked.push([come, fail])))
      render(createElement(App))
      await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
      await user.click(await screen.findByRole('button', { name: /Envío con IVA/ }))
      expect(screen.getByRole('heading', { level: 1, name: /^MR/ })).toBeTruthy()
      expect(screen.getByText('Cargando tus MR…')).toBeTruthy()
      expect(screen.queryByText('Esta MR ya no está en la lista')).toBeNull()
      await act(async () => then(asked[0]![0], asked[0]![1]))
    }

    await click((come) => come(lists({ review: [mr(GH, { title: 'Envío con IVA' })] })))
    expect(await screen.findByRole('region', { name: 'Envío con IVA' })).toBeTruthy()
    expect(screen.queryByText('Esta MR ya no está en la lista')).toBeNull()

    await click((come) => come(lists()))
    expect((await screen.findByRole('status')).textContent).toBe('Esta MR ya no está en la lista')

    // Another one opened by hand is not told that the first is gone.
    await click((come) => come(lists({ mine: [mr(`${GH}9`, { title: 'Otra' })] })))
    await user.click(await screen.findByRole('button', { name: /Otra/ }))
    expect(await screen.findByRole('region', { name: 'Otra' })).toBeTruthy()
    expect(screen.queryByText('Esta MR ya no está en la lista')).toBeNull()

    // With no forge connected nobody has said that it is gone.
    await click((come) => come(lists({ connected: [] })))
    expect(await screen.findByRole('heading', { level: 2, name: 'Tus revisiones, sin salir de Atril' })).toBeTruthy()
    expect(screen.queryByText('Esta MR ya no está en la lista')).toBeNull()

    await click((come) => come(lists({ errors: [{ forge: 'github', error: 'GitHub no responde', fix: 'retry', detail: '' }] })))
    expect(await screen.findByText('GitHub no responde')).toBeTruthy()
    expect(screen.queryByText('Esta MR ya no está en la lista')).toBeNull()

    await click((_come, fail) => fail(new Error('boom')))
    expect(await screen.findByText('Atril no ha podido leer tus MR.')).toBeTruthy()
    expect(screen.queryByText('Cargando tus MR…')).toBeNull()
    // Asked again and answered, the failure goes; a later one does not bring it back over what was read.
    vi.mocked(api.mrApi.list).mockResolvedValueOnce(lists({ review: [mr(GH, { title: 'Envío con IVA' })] }))
    await user.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
    expect(await screen.findByRole('region', { name: 'Envío con IVA' })).toBeTruthy()
    expect(screen.queryByText('Atril no ha podido leer tus MR.')).toBeNull()
  })

  it('the feed lists, filters and marks read', async () => {
    const api = mockApi({
      notices: [
        notice('c', 'ci', 'Cola de pagos', 90, { url: GONE }),
        notice('r', 'review', 'Envío con IVA', 5, { url: GH }),
        notice('o', 'opened', 'Filtro nuevo', 300, { url: GH, read: true }),
        notice('a', 'agent', 'feat/envio', 20, { workspaceId: 'w1' })
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))

    // Nothing is counted before the list comes.
    expect(screen.getByRole('button', { name: 'Avisos' })).toBeTruthy()

    // The rail counts unread notices before the screen is ever opened.
    const entry = await screen.findByRole('button', { name: 'Avisos: 3 sin leer' })
    expect(entry.textContent).toBe('Avisos3')
    await user.click(entry)

    // Newest first, with kind, title and time.
    expect(rows()).toEqual([
      expect.stringMatching(/Te piden revisión.*Envío con IVA.*hace 5 min/),
      expect.stringMatching(/Agente.*feat\/envio te necesita.*hace 20 min/),
      expect.stringMatching(/La CI falla.*Cola de pagos.*hace 1 h/),
      expect.stringMatching(/Has abierto una MR.*Filtro nuevo.*hace 5 h/)
    ])

    expect([...document.querySelectorAll('.notice-row')].map((b) => b.className)).toEqual([...Array<string>(3).fill('mr-row notice-row unread'), 'mr-row notice-row'])

    // A filter hides the other kinds; «Todos» brings them back.
    const filters = screen.getByRole('group', { name: 'Filtrar por tipo' })
    await user.click(within(filters).getByRole('button', { name: 'La CI falla' }))
    expect(within(filters).getByRole('button', { name: 'La CI falla' }).getAttribute('aria-pressed')).toBe('true')
    expect(rows()).toEqual([expect.stringMatching(/Cola de pagos/)])
    await user.click(within(filters).getByRole('button', { name: 'Todos' }))
    expect(rows()).toHaveLength(4)

    // A notice that arrives while the screen is open shows up and counts.
    api.pushNotices([notice('n', 'comment', 'Envío con IVA', 0, { url: GH }), ...(await api.noticesApi.list())])
    expect(await screen.findByRole('button', { name: 'Avisos: 4 sin leer' })).toBeTruthy()
    expect(rows()[0]).toMatch(/Comentario nuevo.*Envío con IVA.*ahora/)

    // Only what an agent or an automation did tells its detail.
    api.pushNotices([notice('d', 'qa', 'Envío con IVA', 0, { detail: 'a.ts' }), ...(await api.noticesApi.list())])
    await waitFor(() => expect(rows()[0]).toMatch(/Envío con IVA.*ahora/))
    expect(document.querySelector('.notice-row .detail')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Marcar todo leído' }))
    expect(api.noticesApi.markRead).toHaveBeenCalledWith('all')
    expect((await screen.findByRole('button', { name: 'Avisos' })).textContent).toBe('Avisos')
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Marcar todo leído' }).disabled).toBe(true)

    // Opening one already read marks nothing.
    vi.mocked(api.noticesApi.markRead).mockClear()
    await user.click(within(feed()).getByRole('button', { name: /Filtro nuevo/ }))
    expect(api.noticesApi.markRead).not.toHaveBeenCalled()
  })

  it('an empty feed says what will arrive and hides its controls', async () => {
    const api = mockApi({ notices: [] })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: 'Avisos' }))
    const title = 'Lo que te necesita, en un solo sitio'
    const block = (await screen.findByRole('heading', { level: 2, name: title })).closest('.blank')!
    expect(blankSays(block)).toEqual({
      icon: drawn('notices'),
      words: [title, 'Aquí te avisaremos de los agentes que te necesitan, las revisiones y comentarios de tus MR, los fallos de CI, las pruebas de QA que terminan y los pods que vigilas cuando se caen.', 'Así se verá (ejemplo)'],
      buttons: [],
      rows: [
        ['Guardar la dirección para la próxima vez', 'El agente te hace una pregunta', 'Agente [tag k-agent]'],
        ['Nuevo filtro por marca', 'shop-web · 2 comentarios nuevos', 'Comentario nuevo [tag k-comment]'],
        ['La fecha de entrega se salta los festivos', 'shop-web · Las pruebas no pasan', 'La CI falla [tag k-ci]']
      ]
    })
    expect(screen.queryByRole('button', { name: 'Marcar todo leído' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Filtrar por tipo' })).toBeNull()

    // The first notice brings the filters and the button back.
    api.pushNotices([notice('r', 'review', 'Envío con IVA', 5, { url: GH })])
    expect(await screen.findByRole('button', { name: 'Marcar todo leído' })).toBeTruthy()
    const filters = screen.getByRole('group', { name: 'Filtrar por tipo' })
    expect(screen.queryByRole('heading', { name: title })).toBeNull()

    // A kind whose last notice goes takes its filter with it: what is left shows, and stays when the kind comes back.
    await user.click(within(filters).getByRole('button', { name: 'Te piden revisión' }))
    const ci = notice('c', 'ci', 'Cola de pagos', 1, { url: GH })
    api.pushNotices([ci])
    expect(await screen.findByText('Cola de pagos')).toBeTruthy()
    expect(within(filters).getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true')
    api.pushNotices([ci, notice('r2', 'review', 'Sello nuevo', 5, { url: GH })])
    expect(await screen.findByText('Sello nuevo')).toBeTruthy()
    expect(rows()).toHaveLength(2)
  })

  it('an empty feed is not told before it is read', async () => {
    let answer!: (list: Notice[]) => void
    mockApi()
    vi.mocked(window.atril.notices.list).mockReturnValue(new Promise((ok) => (answer = ok)))
    render(createElement(App))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Avisos' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Avisos' })).toBeTruthy()
    expect(document.querySelector('.blank')).toBeNull()
    await act(async () => answer([]))
    await waitFor(() => expect(document.querySelector('.blank')).not.toBeNull())
  })

  it('a quota notice that says nothing more is the general one', async () => {
    mockApi({ notices: [notice('q', 'quota', '', 1)] })
    render(createElement(App))
    await userEvent.setup().click(await screen.findByRole('button', { name: /^Avisos/ }))
    expect(within(feed()).getByRole('button', { name: /Cuota de Claude al 80/ })).toBeTruthy()
  })

  it('a notice opens what it is about', async () => {
    const api = mockApi({
      mrs: lists({ review: [mr(GH, { title: 'Envío con IVA' })] }),
      workspaces: [workspace('w1', 'feat/envio', false)],
      notices: [
        notice('r', 'review', 'Envío con IVA', 1, { url: GH }),
        notice('g', 'comment', 'Cola de pagos', 2, { url: GONE }),
        notice('a', 'agent', 'feat/envio', 3, { workspaceId: 'w1' }),
        notice('x', 'agent', 'feat/borrada', 4, { workspaceId: 'w9' }),
        notice('q', 'qa', 'WEB-9', 5, { workspaceId: 'w1', vars: { p: 1, f: 0 } }),
        notice('z', 'quota', '', 6, { vars: { window: 'fiveHour', pct: 82, resetsAt: null } }),
        notice('s', 'quota', '', 7, { workspaceId: 'w1', vars: { work: 'Envío', share: 20 } })
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))
    const open = async (title: RegExp): Promise<void> => {
      await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
      await user.click(within(feed()).getByRole('button', { name: title }))
    }

    // An MR in the latest listing: marked read, its MR page opens on the MR screen (M43).
    await open(/Envío con IVA/)
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['r'])
    expect(await screen.findByRole('region', { name: 'Envío con IVA' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: /^MR/ })).toBeTruthy()

    // An MR no longer listed: read, and a word instead of a view.
    await open(/Cola de pagos/)
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['g'])
    expect((await screen.findByRole('status')).textContent).toBe('Esta MR ya no está en la lista')
    expect(screen.queryByRole('region', { name: 'Cola de pagos' })).toBeNull()

    // A workspace that is gone.
    await user.click(within(feed()).getByRole('button', { name: /feat\/borrada/ }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['x'])
    expect(screen.getByRole('status').textContent).toBe('Ese trabajo ya no está')

    // The quota opens nothing beyond marking it read.
    await user.click(within(feed()).getByRole('button', { name: /Cuota de Claude al 80/ }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['z'])
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('list', { name: 'Avisos' })).toBeTruthy()

    // A QA notice opens that work's QA screen.
    await user.click(within(feed()).getByRole('button', { name: /QA terminada en WEB-9/ }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['q'])
    expect(screen.getByRole('button', { name: 'QA' }).getAttribute('aria-current')).toBe('page')
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))

    // A live workspace: selected on the Trabajo screen.
    await user.click(within(feed()).getByRole('button', { name: /feat\/envio/ }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['a'])
    expect(api.menuApi.setState).toHaveBeenLastCalledWith('w1', 1)
    expect(screen.queryByRole('list', { name: 'Avisos' })).toBeNull()
    // Only shown: nothing asks to close it.
    expect(document.querySelector('.ws-confirm') === null).toBe(true)

    // A share that is spent opens its work.
    await user.click(screen.getByRole('button', { name: /^Avisos/ }))
    await user.click(within(feed()).getByRole('button', { name: /Envío ha gastado su parte de la semana/ }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(['s'])
    expect(await screen.findByRole('button', { name: /^Modelo y esfuerzo/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Trabajo' }).getAttribute('aria-current')).toBe('page')
  })
})

describe('avisos badge', () => {
  it('the badge counts what waits for you', async () => {
    mockApi({
      notices: [
        // Two agent notices of one workspace (an old one from before V18) count once; another workspace once more.
        notice('a1', 'ask', 'WEB-1', 1, { workspaceId: 'w1' }),
        notice('a2', 'agent', 'feat/w1', 30, { workspaceId: 'w1' }),
        notice('a3', 'done', 'WEB-2', 2, { workspaceId: 'w2' }),
        notice('a5', 'stuck', 'WEB-2', 3, { workspaceId: 'w2', detail: 'Atascado en pnpm test' }),
        notice('a4', 'idle', 'WEB-3', 2, { workspaceId: 'w3', read: true }),
        // Everything else counts once per notice.
        notice('s1', 'stopped', 'WEB-1', 3, { workspaceId: 'w1' }),
        notice('r1', 'review', 'Envío con IVA', 4, { url: GH }),
        notice('q1', 'quota', '', 5),
        notice('r2', 'comment', 'Leído', 6, { url: GH, read: true })
      ]
    })
    render(createElement(App))
    expect(await screen.findByRole('button', { name: 'Avisos: 5 sin leer' })).toBeTruthy()
  })
})

describe('avisos kinds', () => {
  it('a grouped notice of the Mac opens the feed', async () => {
    mockApi({ notices: [notice('r', 'review', 'Envío con IVA', 5, { url: GH })] })
    let open: Parameters<typeof window.atril.notify.onOpen>[0] = () => undefined
    window.atril.notify.onOpen = (cb) => {
      open = cb
      return () => undefined
    }
    render(createElement(App))
    await screen.findByRole('button', { name: 'Avisos: 1 sin leer' })
    act(() => open({ kind: 'notices' }))
    expect(rows()).toEqual([expect.stringMatching(/Envío con IVA/)])
  })

  it('a work on screen has its questions seen, and only on screen', async () => {
    // A live work mounts its terminal.
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const none = mockApi()
    render(createElement(App))
    await act(async () => undefined)
    expect(none.noticesApi.seen).not.toHaveBeenCalled()
    cleanup()

    const api = mockApi({ workspaces: [workspace('w1', 'feat/cola'), workspace('w2', 'feat/iva')] })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^feat\/iva/ }))
    await waitFor(() => expect(api.noticesApi.seen).toHaveBeenLastCalledWith('w2'))
    vi.mocked(api.noticesApi.seen).mockClear()
    await user.click(screen.getByRole('button', { name: /^Avisos/ }))
    expect(api.noticesApi.seen).not.toHaveBeenCalled()
  })

  it('merged, closed and gone open the forge', async () => {
    const api = mockApi({
      mrs: lists({ mine: [mr(GH)] }),
      notices: [
        notice('m', 'merged', 'Cola de pagos', 1, { url: GONE }),
        notice('c', 'closed', 'Envío con IVA', 2, { url: GH }),
        notice('g', 'gone', 'Filtro nuevo', 3, { url: GONE })
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    for (const [id, title, url] of [['m', /Cola de pagos/, GONE], ['c', /Envío con IVA/, GH], ['g', /Filtro nuevo/, GONE]] as const) {
      await user.click(within(feed()).getByRole('button', { name: title }))
      expect(api.noticesApi.markRead).toHaveBeenLastCalledWith([id])
      // In the browser, even when the MR is still listed: it is no longer open.
      expect(api.mrApi.open).toHaveBeenLastCalledWith(url)
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.queryByRole('status')).toBeNull()
    }
    expect(screen.getByRole('list', { name: 'Avisos' })).toBeTruthy()
  })

  it('a question keeps what it asked', async () => {
    mockApi({
      workspaces: [workspace('w1', 'feat/envio'), workspace('w2', 'feat/iva'), workspace('w3', 'feat/sin')],
      notices: [
        notice('a', 'ask', 'WEB-1', 1, { workspaceId: 'w1', detail: 'Te pregunta: ¿Uso <b>la tabla</b> del BOE?' }),
        notice('d', 'done', 'WEB-2', 2, { workspaceId: 'w2', detail: 'Claude dice: Plan listo, 9 tareas.' }),
        notice('n', 'ask', 'WEB-3', 3, { workspaceId: 'w3' })
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const row = (name: RegExp): HTMLElement => within(feed()).getByRole('button', { name })
    // The agent's words, under the title, as text (no markup comes alive).
    expect(within(row(/WEB-1/)).getByText('Te pregunta: ¿Uso <b>la tabla</b> del BOE?')).toBeTruthy()
    expect(row(/WEB-1/).querySelector('b')).toBeNull()
    expect(within(row(/WEB-2/)).getByText('Claude dice: Plan listo, 9 tareas.')).toBeTruthy()
    // Without detail, the title alone.
    expect(row(/WEB-3/).querySelector('.detail')).toBeNull()

    // Localised as the needs-you body is: Atril's prefix in English, Claude's words as written.
    cleanup()
    mockApi({ ui: { language: 'en' }, notices: [notice('a', 'ask', 'WEB-1', 1, { workspaceId: 'w1', detail: 'Te pregunta: ¿Uso la tabla del BOE?' })] })
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Notices/ }))
    expect(within(screen.getByRole('list', { name: 'Notices' })).getByText('Asks you: ¿Uso la tabla del BOE?')).toBeTruthy()
  })

  it('a notice that Claude failed asks nothing', async () => {
    mockApi({ notices: [notice('s', 'ask', 'WEB-7', 1, { workspaceId: 'w7', detail: 'Se ha parado: has llegado al límite de Claude' })] })
    render(createElement(App))
    await userEvent.setup().click(await screen.findByRole('button', { name: /^Avisos/ }))
    const row = within(feed()).getByRole('button', { name: /WEB-7 se ha parado/ })
    expect(within(row).getByText('Se ha parado: has llegado al límite de Claude')).toBeTruthy()
    expect(row.querySelector('.tag')!.textContent).toBe('Se ha parado')
  })

  it('a stuck notice says its work is stuck', async () => {
    mockApi({ notices: [notice('s', 'stuck', 'WEB-7', 1, { workspaceId: 'w7', detail: 'Atascado en pnpm test' })] })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const row = within(feed()).getByRole('button', { name: /WEB-7 está atascado/ })
    expect(within(row).getByText('Atascado en pnpm test')).toBeTruthy()
    expect(within(screen.getByRole('group', { name: 'Filtrar por tipo' })).getByRole('button', { name: 'Atascado' })).toBeTruthy()
    // In English, Atril's words are translated and the command kept.
    cleanup()
    mockApi({ ui: { language: 'en' }, notices: [notice('s', 'stuck', 'WEB-7', 1, { workspaceId: 'w7', detail: 'Atascado en pnpm test' })] })
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Notices/ }))
    expect(within(screen.getByRole('list', { name: 'Notices' })).getByText('Stuck on pnpm test')).toBeTruthy()
  })

  it('every kind has its label and its filter', async () => {
    const w = { workspaceId: 'w1' }
    mockApi({
      notices: [
        notice('1', 'ask', 'WEB-1', 1, w),
        notice('2', 'done', 'WEB-2', 2, { workspaceId: 'w2' }),
        notice('3', 'stopped', 'WEB-3', 3, { workspaceId: 'w3' }),
        notice('4', 'idle', 'WEB-4', 4, { workspaceId: 'w4', vars: { m: 15 } }),
        notice('5', 'radar', 'WEB-5', 5, { workspaceId: 'w5', vars: { b: 'WEB-6', file: 'src/a.ts', more: 0 } }),
        notice('6', 'qa', 'WEB-6', 6, { workspaceId: 'w6', vars: { p: 5, f: 1 } }),
        notice('7', 'cipass', 'Envío con IVA', 7, { url: GH }),
        notice('8', 'merged', 'Cola de pagos', 8, { url: GONE }),
        notice('9', 'closed', 'Filtro nuevo', 9, { url: GONE }),
        notice('10', 'review', 'Revisa esto', 10, { url: GH }),
        notice('11', 'following', 'La sigues', 11, { url: GH }),
        notice('12', 'gone', 'Se fue', 12, { url: GONE }),
        notice('13', 'quota', '80', 13)
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    expect(rows()).toEqual([
      expect.stringMatching(/WEB-1 te pregunta/),
      expect.stringMatching(/WEB-2 ha terminado su turno/),
      expect.stringMatching(/WEB-3 se ha parado/),
      expect.stringMatching(/WEB-4 te espera/),
      expect.stringMatching(/WEB-5 choca con otro trabajo/),
      expect.stringMatching(/QA terminada en WEB-6/),
      expect.stringMatching(/La CI vuelve a pasar.*Envío con IVA/),
      expect.stringMatching(/MR fusionada.*Cola de pagos/),
      expect.stringMatching(/MR cerrada.*Filtro nuevo/),
      expect.stringMatching(/Te piden revisión.*Revisa esto/),
      expect.stringMatching(/MR nueva en lo que sigues.*La sigues/),
      expect.stringMatching(/Ya no está abierta.*Se fue/),
      expect.stringMatching(/Cuota de Claude.*80 %/)
    ])
    // Only the kinds stored, each once.
    const filters = screen.getByRole('group', { name: 'Filtrar por tipo' })
    expect(within(filters).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Todos',
      'Te pregunta algo',
      'Ha terminado su turno',
      'Se ha parado',
      'Te espera',
      'Choca con otro trabajo',
      'QA terminada',
      'Te piden revisión',
      'La CI vuelve a pasar',
      'MR nueva en lo que sigues',
      'MR fusionada',
      'MR cerrada',
      'Ya no está abierta',
      'Cuota de Claude'
    ])
    await user.click(within(filters).getByRole('button', { name: 'MR cerrada' }))
    expect(rows()).toEqual([expect.stringMatching(/Filtro nuevo/)])
  })

  it('a permission notice is tagged as a permission', async () => {
    mockApi({
      notices: [
        notice('p', 'ask', 'WEB-1', 1, { workspaceId: 'w1', detail: 'Te pregunta: Claude needs your permission to use Bash' }),
        notice('q', 'ask', 'WEB-2', 2, { workspaceId: 'w2', detail: 'Te pregunta: ¿Uso la tabla del BOE?' }),
        notice('r', 'ask', 'WEB-3', 3, { workspaceId: 'w3' }),
        // The reminder keeps the question's words, and is still a reminder.
        notice('s', 'idle', 'WEB-4', 4, { workspaceId: 'w4', detail: 'Te pregunta: Claude needs your permission to use Bash' })
      ]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const tags = [...feed().querySelectorAll('.tag')].map((t) => t.textContent)
    expect(tags).toEqual(['Te pide permiso', 'Te pregunta algo', 'Te pregunta algo', 'Te espera'])
    const filters = screen.getByRole('group', { name: 'Filtrar por tipo' })
    expect(within(filters).getAllByRole('button').map((b) => b.textContent)).toEqual(['Todos', 'Te pregunta algo', 'Te espera'])
  })

  it('a merged MR offers to close its work', async () => {
    // A live work mounts its terminal.
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const api = mockApi({
      workspaces: [workspace('w1', 'feat/cola')],
      closable: { m: 'w1' },
      notices: [notice('m', 'merged', 'Cola de pagos', 1, { url: GONE, branch: 'feat/cola', project: 'acme/web' }), notice('c', 'closed', 'Filtro nuevo', 2, { url: GH, branch: 'feat/otra', project: 'acme/web' })]
    })
    // One that cannot be asked does not take the button from the others.
    const asked = window.atril.notices.closable
    window.atril.notices.closable = (id) => (id === 'c' ? Promise.reject(new Error('gone')) : asked(id))
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^Avisos/ }))
    const item = (name: RegExp): HTMLElement => within(feed()).getByRole('button', { name }).closest('li') as HTMLElement
    // Only where main matched a non-review work of the same repo.
    const close = await within(item(/Cola de pagos/)).findByRole('button', { name: 'Cerrar su trabajo' })
    expect(within(item(/Filtro nuevo/)).queryByRole('button', { name: 'Cerrar su trabajo' })).toBeNull()

    // It opens the usual confirmation; nothing closes by itself.
    await user.click(close)
    expect(await screen.findByText('¿Cerrar feat/cola? Su agente se para y el trabajo pasa a Terminados.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Trabajo' }).getAttribute('aria-current')).toBe('page')
    expect(api.ws.remove).not.toHaveBeenCalled()
  })
})
