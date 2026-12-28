// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentState, Notice, MrItem, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

const MIN = 60_000
const T0 = new Date('2026-12-24T12:00:00').getTime()
const url = (n: number): string => `https://github.com/acme/web/pull/${n}`
let n = 0
/** `ago` is minutes before now. */
const notice = (kind: Notice['kind'], ago: number, o: Partial<Notice> = {}): Notice => ({ id: `n${n++}`, kind, title: o.workspaceId ?? 'MR', at: Date.now() - ago * MIN, read: false, ...o })
const ws = (id: string, o: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `feat/${id}`, true), title: `Tarea ${id}`, ...o })
const card = (): HTMLElement | null => screen.queryByRole('region', { name: 'Mientras no estabas' })
/** What a screen reader is told: nothing while there is no card. */
const told = (): string => [...document.querySelectorAll('.sr-only[aria-live=polite]')].map((x) => x.textContent).join('')
/** Every group with its heading's number and its rows. */
const read = (): Record<string, string[]> =>
  Object.fromEntries(within(card()!).getAllByRole('group').map((g) => [within(g).getByRole('heading').textContent, within(g).getAllByRole('button').map((b) => b.textContent ?? '')]))

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ toFake: ['Date'], now: T0 })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

/** The app with those works; `leave(min)` takes the window away that long and brings it back. */
async function app(works: WorkspaceView[], states: Record<string, AgentState>, o: Partial<Parameters<typeof mockApi>[0]> = {}) {
  const api = mockApi({ workspaces: works, states, ...o })
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('.ws-row').length).toBeGreaterThanOrEqual(works.length))
  await act(async () => undefined)
  const leave = async (min: number, notices: () => Notice[] = () => []): Promise<void> => {
    fireEvent.blur(window)
    vi.setSystemTime(Date.now() + min * MIN)
    const had = await api.noticesApi.list()
    act(() => api.pushNotices([...notices(), ...had]))
    act(() => void fireEvent.focus(window))
  }
  return { api, leave, user: userEvent.setup() }
}

describe('coming back', () => {
  it('a long absence is summed up on coming back', async () => {
    const { leave, api, user } = await app([ws('a'), ws('b')], { a: 'done', b: 'done' }, { notices: [notice('done', 1, { workspaceId: 'b' })] })
    // The focus is on nothing, and nobody gives it a place.
    const focus = document.body
    ;(document.activeElement as HTMLElement).blur()
    // Just looking somewhere else, and an absence with nothing new.
    await leave(9.9, () => [notice('done', 1, { workspaceId: 'a' })])
    expect(card()).toBeNull()
    await leave(30)
    expect(card()).toBeNull()
    expect(told()).toBe('')
    expect(document.activeElement).toBe(focus)

    // Ten minutes, and only what came after leaving and nobody read.
    await leave(10, () => [notice('done', 10, { workspaceId: 'a' }), notice('review', 2, { url: url(1), title: 'Leída', read: true })])
    expect(read()).toEqual({ 'Ha terminado 1': ['Tarea a Ha terminado su turno'] })
    expect(card()!.textContent).toMatch(/^Mientras no estabas ?desde hace 10 min/)
    expect(told()).toBe('Mientras no estabas')
    expect(document.activeElement).toBe(focus)

    // On any screen, and a second absence adds to the first.
    await user.click(screen.getByRole('button', { name: 'Skills' }))
    expect(card()).not.toBeNull()
    await leave(20, () => [notice('review', 3, { url: url(2), title: 'Festivos' })])
    expect(read()).toEqual({ 'Te esperan 1': ['Festivos Te piden revisión'], 'Ha terminado 1': ['Tarea a Ha terminado su turno'] })
    expect(card()!.textContent).toContain('desde hace 30 min')
    expect(api.noticesApi.markRead).not.toHaveBeenCalled()

    // The focus again with no leaving in between changes nothing.
    vi.setSystemTime(Date.now() + 60 * MIN)
    const had = await api.noticesApi.list()
    act(() => api.pushNotices([notice('review', 1, { url: url(3), title: 'Delante' }), ...had]))
    act(() => void fireEvent.focus(window))
    expect(read()).toEqual({ 'Te esperan 1': ['Festivos Te piden revisión'], 'Ha terminado 1': ['Tarea a Ha terminado su turno'] })
  })

  it('each work and MR has one row, by how it is now', async () => {
    const works = ['pide', 'recuerda', 'permiso', 'parada', 'falla', 'fallan', 'atascada', 'hecha', 'espera', 'qa', 'sigue', 'choca', 'fundida'].map((id) => ws(id, id === 'fundida' ? { merged: true } : id === 'pide' ? { title: undefined } : {}))
    const states: Record<string, AgentState> = { pide: 'needs-you', recuerda: 'needs-you', permiso: 'needs-you', parada: 'stopped', falla: 'working', fallan: 'done', atascada: 'working', hecha: 'done', espera: 'idle', qa: 'done', sigue: 'working', choca: 'done', fundida: 'stopped' }
    const show = async (list: () => Notice[]) => {
      cleanup()
      vi.setSystemTime(T0)
      const { leave } = await app(works, states)
      await leave(60, list)
      return card() && read()
    }
    const w = (kind: Notice['kind'], ago: number, workspaceId: string, o: Partial<Notice> = {}): Notice => notice(kind, ago, { workspaceId, ...o })
    // What waits; the newest first, and by the state even when the last notice says something else.
    expect(await show(() => [w('done', 5, 'pide'), w('idle', 3, 'recuerda'), w('idle', 4, 'permiso', { detail: 'Te pregunta: Claude needs your permission to use Bash' }), w('stuck', 6, 'permiso'), w('qa', 1, 'pide', { vars: { p: 0, f: 2 } })])).toEqual({ 'Te esperan 3': ['feat/pide Te pregunta algo', 'Tarea recuerda Te pregunta algo', 'Tarea permiso Te pide permiso'] })
    // What failed.
    expect(await show(() => [w('stopped', 1, 'parada'), w('qa', 2, 'falla', { vars: { p: 3, f: 1 } }), w('done', 2, 'fallan'), w('qa', 3, 'fallan', { vars: { p: 3, f: 4 } }), w('stuck', 4, 'atascada'), w('done', 6, 'atascada')])).toEqual({
      'Ha fallado 4': ['Tarea parada Se ha parado', 'Tarea falla 1 falla', 'Tarea fallan 4 fallan', 'Tarea atascada Atascado']
    })
    // Claude failed it: it asks nothing. What it asked before, no matter.
    expect(await show(() => [w('ask', 1, 'pide', { detail: 'Se ha parado por un error' }), w('ask', 2, 'pide', { detail: 'Te pregunta: ¿?' }), w('ask', 1, 'recuerda', { detail: 'Te pregunta: ¿?' }), w('ask', 2, 'recuerda', { detail: 'Se ha parado por un error' })])).toEqual({ 'Te esperan 1': ['Tarea recuerda Te pregunta algo'], 'Ha fallado 1': ['feat/pide Se ha parado'] })
    // It went on since, or it said it with something that asks nothing.
    const failed = 'Se ha parado por un error'
    expect(await show(() => [w('done', 1, 'hecha'), w('ask', 2, 'hecha', { detail: failed }), w('done', 1, 'pide', { detail: failed }), w('ask', 2, 'pide', { detail: 'Te pregunta: ¿?' })])).toEqual({ 'Te esperan 1': ['feat/pide Te pregunta algo'], 'Ha terminado 1': ['Tarea hecha Ha terminado su turno'] })
    // Only the last run of QA counts.
    expect(await show(() => [w('qa', 2, 'fallan', { vars: { p: 5, f: 0 } }), w('qa', 3, 'fallan', { vars: { p: 3, f: 4 } })])).toEqual({ 'Ha terminado 1': ['Tarea fallan QA terminada'] })
    // What is finished; a merged work is, whatever its agent says, and one that was stuck and went on.
    expect(await show(() => [w('done', 1, 'hecha'), w('stuck', 5, 'hecha'), w('stopped', 2, 'espera'), w('qa', 3, 'qa', { vars: { p: 5, f: 0 } }), w('stopped', 4, 'fundida'), w('qa', 5, 'choca')])).toEqual({
      'Ha terminado 5': ['Tarea hecha Ha terminado su turno', 'Tarea espera Ha terminado su turno', 'Tarea qa QA terminada', 'Tarea fundida Ha terminado su turno', 'Tarea choca QA terminada']
    })
    // MRs, one row each by their last notice, in this order of groups.
    const m = (kind: Notice['kind'], ago: number, i: number): Notice => notice(kind, ago, { url: url(i), title: `MR ${i}` })
    expect(await show(() => [m('merged', 1, 1), m('ci', 2, 1), m('ci', 3, 2), m('ci', 4, 3), m('comment', 4, 3), m('cipass', 5, 4)])).toEqual({
      'Te esperan 1': ['MR 3 Comentario nuevo'],
      'Ha fallado 1': ['MR 2 La CI falla'],
      'Ha terminado 2': ['MR 1 MR fusionada', 'MR 4 La CI vuelve a pasar']
    })
    // None of these says anything here.
    const quiet = () => [w('done', 1, 'sigue'), w('radar', 1, 'choca'), w('done', 1, 'ya-no-esta'), notice('quota', 1), w('quota', 1, 'hecha'), m('following', 1, 1), m('opened', 1, 2), m('closed', 1, 3), m('gone', 1, 4)]
    expect(await show(quiet)).toBeNull()

    // Six rows, and how many more.
    expect(Object.values((await show(() => Array.from({ length: 6 }, (_, i) => m('review', i + 1, i))))!).flat()).toHaveLength(6)
    expect(within(card()!).queryByRole('button', { name: /^y / })).toBeNull()
    expect(await show(() => [...Array.from({ length: 7 }, (_, i) => m('review', i + 1, i)), m('ci', 1, 20)])).toEqual({ 'Te esperan 7': Array.from({ length: 6 }, (_, i) => `MR ${i} Te piden revisión`) })
    expect(within(card()!).getByRole('button', { name: 'y 2 más' })).toBeTruthy()
  })

  it('a row opens its work and understood marks all as read', async () => {
    const item: MrItem = { forge: 'github', url: url(1), title: 'Festivos', project: 'acme/web', author: 'ana', updatedAt: new Date(T0).toISOString() }
    const { api, leave, user } = await app([ws('a'), ws('b'), ws('c')], { a: 'done', b: 'needs-you', c: 'done' }, { mrs: { connected: ['github'], mine: [], review: [item], following: [], more: { mine: [], review: [], following: [] }, errors: [] } })
    let last: Notice[] = []
    const some = () => (last = [notice('done', 5, { workspaceId: 'a' }), notice('qa', 4, { workspaceId: 'a', vars: { p: 1, f: 0 } }), notice('ask', 3, { workspaceId: 'b' }), notice('review', 2, { url: url(9), title: 'Fuera' }), notice('radar', 2, { workspaceId: 'c' })])
    await leave(30, some)
    const press = (name: RegExp) => user.click(within(card()!).getByRole('button', { name }))
    await press(/Tarea a/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Tarea a')
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith([last[1]!.id, last[0]!.id])
    expect(Object.keys(read())).toEqual(['Te esperan 2'])

    // One that cannot be opened says so and stays.
    const before = vi.mocked(api.noticesApi.markRead).mock.calls.length
    await press(/Fuera/)
    expect(within(card()!).getByRole('status').textContent).toBe('Esta MR ya no está en la lista')
    expect(vi.mocked(api.noticesApi.markRead).mock.calls).toHaveLength(before)

    // A row follows its work; the card goes with the last one.
    act(() => api.pushState('b', 'working'))
    expect(read()).toEqual({ 'Te esperan 1': ['Fuera Te piden revisión'] })
    act(() => api.pushState('b', 'needs-you'))
    // Answered or read somewhere else.
    act(() => api.pushNotices(last.map((x) => (x.workspaceId ? { ...x, read: true } : x))))
    expect(read()).toEqual({ 'Te esperan 1': ['Fuera Te piden revisión'] })
    await user.click(within(card()!).getByRole('button', { name: 'Entendido' }))
    expect(card()).toBeNull()
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith([last[3]!.id])

    // What was closed does not come back with the next one, nor its «desde».
    await leave(10, () => [notice('done', 1, { workspaceId: 'c' })])
    expect(read()).toEqual({ 'Ha terminado 1': ['Tarea c Ha terminado su turno'] })
    expect(card()!.textContent).toContain('desde hace 10 min')
    await press(/Tarea c/)
    expect(card()).toBeNull()

    // What the row speaks of is what opens: the tests, the merged MR in the browser, the MR's page.
    await leave(10, () => [notice('qa', 3, { workspaceId: 'c', vars: { p: 1, f: 2 } }), notice('qa', 4, { workspaceId: 'a', vars: { p: 1, f: 0 } }), notice('merged', 2, { url: url(3), title: 'Fundida' }), notice('review', 1, { url: url(1), title: 'Festivos' })])
    await press(/Tarea c/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('QA')
    await user.click(screen.getByRole('button', { name: 'Trabajo' }))
    await press(/Tarea a/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('QA')
    await press(/Fundida/)
    expect(api.mrApi.open).toHaveBeenLastCalledWith(url(3))
    await press(/Festivos/)
    expect(api.mrApi.page).toHaveBeenLastCalledWith(url(1))
    expect(card()).toBeNull()
    expect(document.activeElement).not.toBe(document.body)

    // «Entendido» takes those past the sixth too, whichever is on screen.
    let many: Notice[] = []
    await leave(10, () => (many = Array.from({ length: 8 }, (_, i) => notice('review', i + 1, { url: url(20 + i), title: `MR ${i}` }))))
    await user.click(within(card()!).getByRole('button', { name: 'Entendido' }))
    expect(api.noticesApi.markRead).toHaveBeenLastCalledWith(many.map((x) => x.id))
    expect(document.activeElement?.getAttribute('aria-current')).toBe('page')

    // Opened from the sidebar: seen. Escape closes and marks nothing.
    act(() => api.pushState('c', 'stopped'))
    await leave(10, () => [notice('stopped', 2, { workspaceId: 'c' }), notice('review', 1, { url: url(30), title: 'Otra' })])
    expect(Object.keys(read())).toEqual(['Te esperan 1', 'Ha fallado 1'])
    expect([...document.querySelectorAll('[aria-live=polite]')].map((x) => x.textContent)).toContain('Mientras no estabas')
    await user.click(screen.getByRole('button', { name: 'Trabajo' }))
    await user.click(document.querySelectorAll<HTMLElement>('.ws-row')[2]!)
    expect(Object.keys(read())).toEqual(['Te esperan 1'])
    const marked = vi.mocked(api.noticesApi.markRead).mock.calls.length
    const ok = within(card()!).getByRole('button', { name: 'Entendido' })
    ok.focus()
    // What happens meanwhile does not move the focus, and only Escape closes.
    act(() => api.pushState('a', 'working'))
    expect(document.activeElement).toBe(ok)
    await user.keyboard('{ArrowDown}')
    expect(card()).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(card()).toBeNull()
    expect(vi.mocked(api.noticesApi.markRead).mock.calls).toHaveLength(marked)

    // «Entendido» closes even when they cannot be marked.
    vi.mocked(api.noticesApi.markRead).mockRejectedValueOnce(new Error('disco lleno'))
    await leave(10, () => [notice('review', 1, { url: url(31), title: 'Más' })])
    await user.click(within(card()!).getByRole('button', { name: 'Entendido' }))
    expect(card()).toBeNull()

    // The list, with nothing marked.
    await leave(10, () => [notice('ask', 1, { workspaceId: 'b' }), notice('review', 1, { url: url(1), title: 'Festivos' })])
    const calls = vi.mocked(api.noticesApi.markRead).mock.calls.length
    await user.click(within(card()!).getByRole('button', { name: 'Ver avisos' }))
    expect(card()).toBeNull()
    expect(screen.getByRole('list', { name: 'Avisos' })).toBeTruthy()
    expect(vi.mocked(api.noticesApi.markRead).mock.calls).toHaveLength(calls)
  })

  it('the card fits a small window', () => {
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
    const body = /\n\.sumup \{([^}]*)\}/.exec(css)![1]!
    expect(body).toMatch(/position: fixed;/)
    expect(body).toMatch(/max-width: calc\(100vw - 28px\);/)
    expect(body).toMatch(/max-height: 70vh;/)
    // Under a dialog, and only on the card: `.back` is what the MR page and focus mode call their way back.
    expect(Number(/z-index: (\d+)/.exec(body)![1])).toBeLessThan(Number(/\n\.modal \{[^}]*z-index: (\d+)/.exec(css)![1]))
    expect(css).not.toMatch(/(^|\})\s*\.back \{/m)
    expect(/\n\.away \{([^}]*)\}/.exec(css)![1]).toMatch(/overflow-y: auto;/)
  })
})
