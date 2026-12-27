// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatSaid, FlowBoxes, FlowStage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { saidItems, type ItemKind, type PaletteItem } from './items'
import { Palette } from './Palette'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
const lit = new Map<string, Range>()
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('Highlight', class { constructor(public range: Range) {} })
  vi.stubGlobal('CSS', { highlights: { set: (k: string, h: { range: Range }) => lit.set(k, h.range), delete: (k: string) => lit.delete(k) }, escape: (s: string) => s })
  Element.prototype.scrollIntoView = () => undefined
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  lit.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const at = '2026-12-26T10:05:00.000Z'
const said = (id: string, text: string, kind: 'agent' | 'person' = 'agent'): ChatMessage => ({ id, at, kind, text })
const found = (work: string, id: string, over: Partial<ChatSaid> = {}): ChatSaid => ({ work, id, at, who: 'agent', before: 'quité la ', match: 'sesión', after: ' vieja', ...over })
async function boot(over: Parameters<typeof mockApi>[0] = {}) {
  const talk = (w: string) => ({ messages: [said(`${w}1`, `${w} hola`, 'person'), said(`${w}2`, `${w} quité la sesión vieja`)], more: false, cursor: '' })
  const api = mockApi({ workspaces: [workspace('w1', 'PF-1'), workspace('w2', 'PF-2')], states: { w1: 'done', w2: 'done' }, chat: { w1: talk('uno'), w2: talk('dos') }, ...over })
  render(<App />)
  await screen.findByRole('button', { name: /^(PF-1|Los festivos)/ })
  const open = async (): Promise<HTMLElement> => {
    act(() => api.menu({ kind: 'palette' }))
    return screen.findByRole('dialog', { name: 'Buscar' })
  }
  return { api, findAll: vi.mocked(api.chat.findAll), user: userEvent.setup(), open }
}
const box = (): HTMLInputElement => screen.getByRole<HTMLInputElement>('combobox', { name: 'Buscar en Atril' })
const type = (value: string): void => void fireEvent.change(box(), { target: { value } })
const rows = (): string[] => screen.queryAllByRole('option').map((o) => o.textContent!)
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const label = (id: string): string => `PF-${id.slice(1)} · web`

it('what was said in any work is found from the palette', async () => {
  const { findAll, open } = await boot()
  await open()
  vi.useFakeTimers()
  // From three letters on, and once the person stops.
  type('se ')
  await later(1000)
  expect(findAll).not.toHaveBeenCalled()
  let answer!: (r: ChatSaid[] | null) => void
  findAll.mockImplementation(() => new Promise((ok) => (answer = ok)))
  type('jir')
  await later(399)
  type('jira')
  const own = rows()
  expect(own.length).toBeGreaterThan(0)
  await later(399)
  expect(findAll).not.toHaveBeenCalled()
  await later(1)
  expect(findAll.mock.calls).toEqual([['jira']])
  expect(rows()).toEqual(own)
  await act(async () => answer([found('w2', 'b', { who: 'person', before: `${'x'.repeat(40)} la `, after: '' }), found('w1', 'a'), found('gone', 'c')]))
  // After its own, and nothing of a work that is no longer in the list.
  expect(rows()).toEqual([...own, `Tú: …${'x'.repeat(25)} la sesión${label('w2')}Mensaje`, `Claude: quité la sesión vieja${label('w1')}Mensaje`])
  expect([...document.querySelectorAll('.pl-item mark')].map((m) => m.textContent)).toEqual(['sesión', 'sesión'])
  // What is highlighted stays, and the arrows go round all of them.
  expect(screen.getAllByRole('option')[0]!.getAttribute('aria-selected')).toBe('true')
  fireEvent.keyDown(box(), { key: 'ArrowUp' })
  expect(screen.getAllByRole('option').at(-1)!.getAttribute('aria-selected')).toBe('true')

  // Other words: the answer to the ones before is not theirs.
  type('sesion')
  expect(rows()).toEqual([])
  await later(400)
  const late = answer
  type('sesiones')
  await later(400)
  await act(async () => answer([found('w1', 'a')]))
  await act(async () => late([]))
  expect(rows()).toHaveLength(1)
  findAll.mockRejectedValue(new Error('x'))
  type('otra')
  await later(400)
  expect([rows(), screen.getByText('Nada coincide con «otra»') !== null]).toEqual([[], true])
})

it('each result says what kind of thing it is, and a short start is said whole', async () => {
  mockApi({}).chat.findAll = async () => [found('w', 'a', { before: 'y'.repeat(30) })]
  const kinds: ItemKind[] = ['screen', 'action', 'workspace', 'mr', 'task']
  const items = kinds.map((kind): PaletteItem => ({ id: kind === 'workspace' ? 'ws:w' : kind, kind, label: 'sesión', run: () => undefined }))
  expect(saidItems(items, [found('w', 'a'), found('w', 'b')], () => undefined).map((i) => i.id)).toEqual(['said:w:a', 'said:w:b'])
  render(<Palette items={items} onClose={() => undefined} onSaid={() => undefined} initialQuery="" />)
  expect([...document.querySelectorAll('.pl-kind')].map((k) => k.textContent)).toEqual(['Pantalla', 'Acción', 'Trabajo', 'MR', 'Tarea'])
  expect(box().placeholder).toBe('Pantallas, trabajos, mensajes, MR, tareas o acciones')
  type('sesion')
  await waitFor(() => expect(rows().at(-1)).toBe(`Claude: ${'y'.repeat(30)}sesión viejasesiónMensaje`))
})

it('nothing is said to be missing while it is still looked for', async () => {
  const { findAll, open } = await boot()
  const dialog = within(await open())
  vi.useFakeTimers()
  const says = (): string => dialog.getByRole('status').textContent!
  expect(says()).toBe('')
  type('zz')
  expect(says()).toBe('Nada coincide con «zz»')
  let answer!: (r: ChatSaid[] | null) => void
  findAll.mockImplementation(() => new Promise((ok) => (answer = ok)))
  type('zzz')
  expect(says()).toBe('Buscando en las conversaciones…')
  await later(400)
  expect(says()).toBe('Buscando en las conversaciones…')
  await act(async () => answer([]))
  expect(says()).toBe('Nada coincide con «zzz»')
  // With something of its own to show, it is not said.
  type('jira')
  expect(says()).toBe('')
})

it('a message chosen in the palette is gone to in its work', async () => {
  const { findAll, open, user, api } = await boot()
  const shown = (): string | undefined => document.querySelector('.ch-found')?.textContent ?? undefined
  const search = (): HTMLInputElement => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Buscar en la conversación' })
  const choose = async (work: string, id: string, words: string): Promise<void> => {
    findAll.mockResolvedValue([found(work, id)])
    await open()
    type(words)
    await user.click(await screen.findByRole('option', { name: /Mensaje$/ }))
    expect(screen.queryByRole('dialog', { name: 'Buscar' })).toBeNull()
  }
  vi.mocked(api.chat.find).mockResolvedValue({ found: [], more: false })
  // From another screen, with nothing open.
  act(() => screen.getByRole('button', { name: /^Avisos/ }).click())
  await choose('w2', 'dos2', 'sesion')
  await waitFor(() => expect(shown()).toContain('dos quité la sesión vieja'))
  expect([search().value, lit.get('found')!.toString(), document.activeElement === document.querySelector('.ch-found')]).toEqual(['sesion', 'sesión', true])
  // In the one that is open, from its terminal; the words of the box are the new ones.
  await user.click(screen.getByRole('button', { name: 'Terminal' }))
  await choose('w2', 'dos1', 'hola')
  await waitFor(() => expect(shown()).toContain('dos hola'))
  expect(search().value).toBe('hola')
  // It is gone to once: coming back from the terminal does not go again.
  await user.click(screen.getByRole('button', { name: 'Terminal' }))
  await user.click(screen.getByRole('button', { name: 'Chat' }))
  await screen.findByText('dos hola')
  expect([search().value, shown()]).toEqual(['', undefined])
  await choose('w2', 'dos1', 'hola')
  await waitFor(() => expect(shown()).toContain('dos hola'))
  // Closing takes the marks off, and it is not gone to again.
  await user.click(within(screen.getByRole('search')).getByRole('button', { name: 'Cerrar' }))
  expect([shown(), lit.size]).toEqual([undefined, 0])
  await user.click(screen.getByRole('button', { name: /^PF-1/ }))
  await screen.findByText('uno hola')
  await user.click(screen.getByRole('button', { name: /^PF-2/ }))
  await screen.findByText('dos hola')
  expect([screen.queryByRole('search'), shown()]).toEqual([null, undefined])
  // One that is not there says so.
  await choose('w1', 'z', 'sesion')
  await screen.findByText('uno hola')
  const status = (): string => within(screen.getByRole('search')).getByRole('status').textContent!
  await waitFor(() => expect(status()).toBe('Ese mensaje ya no está en la conversación'))
  // It is about those words, not about others.
  await user.type(search(), 'es')
  await waitFor(() => expect(status()).toBe('Nadie ha dicho eso aquí'))
})

it('the enlarged code makes room for the conversation', async () => {
  const flow: FlowStage = { stage: 'build', change: 'x', others: [], checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'uno' } }
  const boxes: FlowBoxes = { boxes: [{ index: 0, text: 'uno', state: 'current', files: [] }], total: 0 }
  const { api, user, findAll, open } = await boot({ flow, boxes })
  await user.click(screen.getByRole('button', { name: /^PF-1/ }))
  await screen.findByRole('list', { name: 'Casillas del checklist' })
  const large = (): HTMLElement | null => screen.queryByRole('region', { name: 'Código ampliado' })
  act(() => api.menu({ kind: 'bigCode' }))
  expect(large()).not.toBeNull()
  findAll.mockResolvedValue([found('w1', 'uno2')])
  await open()
  type('sesion')
  await user.click(await screen.findByRole('option', { name: /Mensaje$/ }))
  await waitFor(() => expect(document.querySelector('.ch-found')).not.toBeNull())
  expect([large(), document.activeElement === document.querySelector('.ch-found')]).toEqual([null, true])
  // So does its own search.
  act(() => api.menu({ kind: 'bigCode' }))
  act(() => api.menu({ kind: 'find' }))
  expect([large(), document.activeElement === screen.getByRole('searchbox', { name: 'Buscar en la conversación' })]).toEqual([null, true])
})

it('a work is in the palette by the name it has everywhere', async () => {
  const { open } = await boot({ workspaces: [{ ...workspace('w1', 'feat/days'), title: 'Los festivos' }] })
  await open()
  type('festivos')
  expect(rows()).toEqual([expect.stringMatching(/^Los festivos · web/)])
  type('feat/days')
  expect(rows()).toEqual([expect.stringMatching(/^Los festivos · web/)])
})
