// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatFinds, ChatFound, ChatMessage, ChatPage, KeptMessage } from '../../preload/api'
import { menuTemplate } from '../../main/menu'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
const lit = new Map<string, Range>()
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('Highlight', class { constructor(public range: Range) {} })
  vi.stubGlobal('CSS', { highlights: { set: (k: string, h: { range: Range }) => lit.set(k, h.range), delete: (k: string) => lit.delete(k) }, escape: (s: string) => s })
})
afterEach(() => {
  cleanup()
  lit.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const at = '2026-12-26T10:05:00.000Z'
const said = (id: string, text: string, kind: 'agent' | 'person' = 'agent'): ChatMessage => ({ id, at, kind, text })
const found = (id: string, over: Partial<ChatFound> = {}): ChatFound => ({ id, at, who: 'agent', before: 'La ', match: 'sesión', after: ' ya no está', ...over })
let n = 0
async function boot(page: ChatPage = { messages: [said('p', 'quita la sesión', 'person'), said('a', 'La **sesión** ya no está. La sesión, digo.')], more: false, cursor: '' }, pages: Record<string, ChatPage> = {}) {
  const [id, other] = [`f${++n}`, `f${++n}`]
  const api = mockApi({ workspaces: [workspace(id, 'PF-1'), workspace(other, 'PF-2')], states: { [id]: 'done', [other]: 'done' }, chat: { [id]: page, [other]: { messages: [said('o', 'otra')], more: false, cursor: '' } }, chatPages: pages })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByRole('region', { name: 'Conversación' })
  const { chat } = api
  return { api, chat, user, id, open: () => act(() => api.menu({ kind: 'find' })) }
}
const box = (): HTMLInputElement | null => screen.queryByRole<HTMLInputElement>('searchbox', { name: 'Buscar en la conversación' })
const panel = (): HTMLElement => screen.getByRole('search')
const rows = (): string[] => within(panel()).queryAllByRole('listitem').map((x) => x.textContent!)
const status = (): string => within(panel()).getByRole('status').textContent!
const shown = (): HTMLElement | null => document.querySelector('.ch-found')
const press = (name: string | RegExp): HTMLElement => within(panel()).getByRole('button', { name })

it('searching the conversation is in the menu', () => {
  const send = vi.fn()
  const entry = (bigAvailable: boolean) => (menuTemplate({ selected: 'w1', count: 1, nextEnabled: false, focusOn: false, focusAvailable: false, overviewAvailable: false, bigAvailable, send })[2]!.submenu as Electron.MenuItemConstructorOptions[]).find((x) => x.accelerator === 'CmdOrCtrl+F')!
  expect([entry(true).label, entry(true).enabled, entry(false).enabled]).toEqual(['Buscar en la conversación', true, false])
  ;(entry(true).click as () => void)()
  expect(send).toHaveBeenCalledExactlyOnceWith({ kind: 'find' })
})

it('a word is found in the conversation', async () => {
  const { chat, user, id, open, api } = await boot()
  const find = vi.mocked(chat.find)
  // From its terminal too.
  await user.click(screen.getByRole('button', { name: 'Terminal' }))
  expect(screen.queryByRole('region', { name: 'Conversación' })).toBeNull()
  // With the sidebar away it stays away.
  const side = (): HTMLElement | null => screen.queryByRole('button', { name: /^PF-2/ })
  act(() => api.menu({ kind: 'sidebar' }))
  expect(side()).toBeNull()
  open()
  expect([document.activeElement === box(), side(), box()!.placeholder]).toEqual([true, null, 'Buscar en la conversación'])
  act(() => api.menu({ kind: 'sidebar' }))
  await screen.findByRole('region', { name: 'Conversación' })

  // One letter is nothing yet; and it is asked once the person stops.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  fireEvent.change(box()!, { target: { value: 's' } })
  vi.advanceTimersByTime(1000)
  vi.useRealTimers()
  fireEvent.change(box()!, { target: { value: '' } })
  await user.type(box()!, ' s')
  expect([find.mock.calls, status()]).toEqual([[], 'Lo que guardes estará aquí'])
  let answer: (r: ChatFinds | null) => void = () => undefined
  find.mockImplementation(() => new Promise((ok) => (answer = ok)))
  await user.type(box()!, 'esion ')
  expect(status()).toBe('Buscando…')
  await waitFor(() => expect(find.mock.calls).toEqual([[id, 'sesion']]))
  const first = answer
  await user.type(box()!, 'x')
  await waitFor(() => expect(find).toHaveBeenCalledTimes(2))
  // The answer to other words.
  await act(async () => first({ found: [found('a')], more: false }))
  expect([rows(), status()]).toEqual([[], 'Buscando…'])
  await act(async () => answer({ found: [], more: false }))
  expect(status()).toBe('Nadie ha dicho eso aquí')
  expect(panel().querySelector('ul')).toBeNull()
  // Nor one that comes after the answer to the last ones.
  await user.type(box()!, 'y')
  await waitFor(() => expect(find).toHaveBeenCalledTimes(3))
  const slow = answer
  await user.type(box()!, 'z')
  await waitFor(() => expect(find).toHaveBeenCalledTimes(4))
  await act(async () => answer({ found: [], more: false }))
  await act(async () => slow({ found: [found('a')], more: false }))
  expect(status()).toBe('Nadie ha dicho eso aquí')

  find.mockResolvedValue({ found: [found('a'), found('p', { who: 'person', before: 'quita la ', after: '', at: '' })], more: true })
  await user.clear(box()!)
  await user.type(box()!, 'sesion')
  await waitFor(() => expect(rows()).toHaveLength(2))
  expect(rows()).toEqual([expect.stringMatching(/^Claude26 dic,? \d\d:05La sesión ya no está$/), 'Túquita la sesión'])
  expect([...panel().querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['sesión', 'sesión'])
  expect(status()).toBe('Hay más: escribe algo más concreto')
  find.mockResolvedValue({ unreadable: 'x' })
  await user.type(box()!, 'es')
  await waitFor(() => expect(status()).toBe('No puedo leer esta conversación.'))
  find.mockRejectedValue(new Error('x'))
  await user.type(box()!, '!')
  await waitFor(() => expect(find).toHaveBeenLastCalledWith(id, 'sesiones!'))
  await waitFor(() => expect(status()).toBe('No puedo leer esta conversación.'))

  // Again: its words are selected. Three ways out.
  act(() => screen.getByRole('group', { name: 'Mensajes' }).focus())
  open()
  expect([document.activeElement, box()!.selectionStart, box()!.selectionEnd]).toEqual([box(), 0, 9])
  await user.keyboard('{Escape}')
  expect([box(), document.activeElement]).toEqual([null, screen.getByRole('group', { name: 'Mensajes' })])
  open()
  expect(box()!.value).toBe('')
  await user.click(press('Cerrar'))
  expect([box(), document.activeElement]).toEqual([null, screen.getByRole('group', { name: 'Mensajes' })])
  open()
  await user.click(screen.getByRole('button', { name: /^PF-2/ }))
  await screen.findByText('otra')
  expect(box()).toBeNull()
  await user.click(screen.getByRole('button', { name: /^PF-1/ }))
  expect(box()).toBeNull()

  // Under a dialog it does nothing.
  const dialog = document.createElement('div')
  dialog.setAttribute('aria-modal', 'true')
  document.body.append(dialog)
  act(() => api.menu({ kind: 'find' }))
  expect(box()).toBeNull()
  dialog.remove()
})

it('it goes to a message however far back it is', async () => {
  const lines = (from: string): ChatMessage[] => [said(`${from}1`, `${from} uno`), said(`${from}2`, `${from} con una sesión`, 'person')]
  const { chat, user, api, id, open } = await boot({ messages: lines('c'), more: true, cursor: 'b' }, { b: { messages: lines('b'), more: true, cursor: 'a' }, a: { messages: lines('a'), more: true, cursor: 'z' }, z: { messages: [], more: false, cursor: '' } })
  const top = vi.fn()
  Element.prototype.scrollIntoView = function (o) {
    top(this.textContent, o)
  }
  vi.mocked(chat.find).mockResolvedValue({ found: [found('c2', { after: ' c2' }), found('a2', { after: ' a2' }), found('z', { after: ' z' })], more: false })
  open()
  await user.type(box()!, 'sesion')
  await waitFor(() => expect(rows()).toHaveLength(3))
  top.mockClear()
  // Drawn at once, and no further than it.
  const ask = vi.mocked(chat.page).getMockImplementation()!
  const drawn: number[] = []
  vi.mocked(chat.page).mockImplementation((...a) => {
    drawn.push(document.querySelectorAll('[data-message]').length)
    return ask(...a)
  })
  await user.click(press(/a2$/))
  await waitFor(() => expect(shown()).not.toBeNull())
  expect([drawn, shown()!.tabIndex]).toEqual([[2, 2], -1])
  expect(vi.mocked(chat.page).mock.calls).toEqual([[id, 'b'], [id, 'a']])
  expect([...document.querySelectorAll('[data-message]')].map((x) => (x as HTMLElement).dataset['message'])).toEqual(['a1', 'a2', 'b1', 'b2', 'c1', 'c2'])
  expect([shown()!.textContent, document.activeElement === shown(), top.mock.calls.at(-1)![1]]).toEqual([expect.stringContaining('a con una sesión'), true, { block: 'start' }])
  expect([lit.get('found')!.toString(), lit.get('found')!.startContainer.textContent]).toEqual(['sesión', 'a con una sesión'])
  expect([press(/a2$/).getAttribute('aria-current'), press(/c2$/).getAttribute('aria-current'), box()!.value]).toEqual(['true', null, 'sesion'])

  // What comes since does not take the person away; going to the end does.
  const messages = screen.getByRole('group', { name: 'Mensajes' })
  let height = 900
  vi.spyOn(messages, 'scrollHeight', 'get').mockImplementation(() => height)
  messages.scrollTop = 5
  await user.click(press(/a2$/))
  await waitFor(() => expect(lit.has('found')).toBe(true))
  act(() => void messages.dispatchEvent(new Event('scroll')))
  height = 1200
  act(() => api.pushChat(id, { messages: [said('d', 'nuevo')] }))
  expect(messages.scrollTop).toBe(5)
  await user.click(screen.getByRole('button', { name: 'Mensajes nuevos' }))
  expect(messages.scrollTop).toBe(1200)
  height = 1300
  act(() => api.pushChat(id, { messages: [said('e', 'otro')] }))
  expect(messages.scrollTop).toBe(1300)

  // Another one takes the outline; one that is not there says so and leaves things as they are.
  await user.click(press(/c2$/))
  await waitFor(() => expect(shown()!.textContent).toContain('c con una sesión'))
  expect(document.querySelectorAll('.ch-found')).toHaveLength(1)
  await user.click(press(/z$/))
  await waitFor(() => expect(status()).toBe('Ese mensaje ya no está en la conversación'))
  expect([shown(), lit.size]).toEqual([null, 0])
  // It is said of its row, not of others.
  vi.mocked(chat.find).mockResolvedValue({ found: [found('c2', { after: ' c2' })], more: false })
  await user.type(box()!, 'es')
  await waitFor(() => expect(rows()).toHaveLength(1))
  expect(status()).toBe('')
  await user.click(press(/c2$/))
  await waitFor(() => expect(shown()).not.toBeNull())
  await user.click(press('Cerrar'))
  expect([shown(), lit.size]).toEqual([null, 0])
})

it('it goes to a message that is still being written', async () => {
  const { chat, user, api, id, open } = await boot({ messages: [said('p', 'hola', 'person')], more: false, cursor: '' })
  act(() => api.pushChat(id, { messages: [said('w', `una sesio\u0301n ${'larga '.repeat(300)}`)] }))
  vi.mocked(chat.find).mockResolvedValue({ found: [found('w')], more: false })
  open()
  await user.type(box()!, 'una sesion')
  await waitFor(() => expect(rows()).toHaveLength(1))
  await user.click(press(/ya no está$/))
  await waitFor(() => expect(shown()!.textContent).toContain('larga larga'))
  expect(lit.get('found')!.toString()).toBe('una sesión')
})

it('a match near the end stays where it was left when more comes', async () => {
  const { chat, user, api, id, open } = await boot()
  const messages = screen.getByRole('group', { name: 'Mensajes' })
  let height = 900
  vi.spyOn(messages, 'scrollHeight', 'get').mockImplementation(() => height)
  vi.spyOn(messages, 'clientHeight', 'get').mockReturnValue(400)
  Element.prototype.scrollIntoView = () => void (messages.scrollTop = 490)
  vi.mocked(chat.find).mockResolvedValue({ found: [found('a')], more: false })
  open()
  await user.type(box()!, 'sesion')
  await waitFor(() => expect(rows()).toHaveLength(1))
  await user.click(press(/ya no está$/))
  // One pixel is the browser's rounding.
  messages.scrollTop = 491
  act(() => void messages.dispatchEvent(new Event('scroll')))
  height = 1200
  act(() => api.pushChat(id, { messages: [said('d', 'nuevo')] }))
  expect(messages.scrollTop).toBe(491)
  // The person goes to the end by themself: from there on it follows again.
  messages.scrollTop = 800
  act(() => void messages.dispatchEvent(new Event('scroll')))
  height = 1300
  act(() => api.pushChat(id, { messages: [said('e', 'otro')] }))
  expect(messages.scrollTop).toBe(1300)
})

it('closing it while it asks stops asking', async () => {
  let page: (p: ChatPage) => void = () => undefined
  const { chat, user, open } = await boot({ messages: [said('c', 'c')], more: true, cursor: 'b' })
  vi.mocked(chat.page).mockImplementation(() => new Promise((ok) => (page = ok)))
  vi.mocked(chat.find).mockResolvedValue({ found: [found('a')], more: false })
  open()
  await user.type(box()!, 'sesion')
  await waitFor(() => expect(rows()).toHaveLength(1))
  await user.click(press(/ya no está$/))
  expect([status(), vi.mocked(chat.page).mock.calls.length]).toEqual(['Buscándolo…', 1])
  await user.click(press('Cerrar'))
  await act(async () => page({ messages: [said('b', 'b')], more: true, cursor: 'a' }))
  expect(chat.page).toHaveBeenCalledTimes(1)
  // What came of it is not drawn, and the button asks again.
  expect(document.querySelectorAll('[data-message]')).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Ver mensajes anteriores' }))
  await act(async () => page({ messages: [said('b', 'b')], more: true, cursor: 'a' }))
  expect([document.querySelectorAll('[data-message]').length, vi.mocked(chat.page).mock.calls.length]).toEqual([2, 2])
})

it('a message is kept from under it', async () => {
  const text = 'mira\n\n- /private/uno.png'
  const { chat, user, id } = await boot({ messages: [said('p', text, 'person'), said('a', 'Hecho'), { id: 'q', at, kind: 'person', asked: '¿Azul?', text: 'Sí' }], more: false, cursor: '' })
  const keep = vi.mocked(chat.keep)
  const buttons = (): HTMLElement[] => screen.getAllByRole('button', { name: 'Guardar' })
  expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false'])
  expect([buttons()[0]!.getAttribute('aria-label'), buttons()[0]!.title]).toEqual(['Guardar', 'Guardar'])
  const one: KeptMessage = { id: 'p', at, who: 'person', text: 'mira' }
  keep.mockResolvedValueOnce({ kept: [one] })
  await user.click(buttons()[0]!)
  expect([keep.mock.lastCall, buttons().map((b) => b.getAttribute('aria-pressed'))]).toEqual([[id, one, true], ['true', 'false', 'false']])
  keep.mockResolvedValueOnce({ kept: [] })
  await user.click(buttons()[0]!)
  expect([keep.mock.lastCall, buttons()[0]!.getAttribute('aria-pressed')]).toEqual([[id, one, false], 'false'])
  keep.mockResolvedValueOnce({ refused: 'full' })
  await user.click(buttons()[1]!)
  expect(keep.mock.lastCall![1]).toEqual({ id: 'a', at, who: 'agent', text: 'Hecho' })
  await screen.findByText('No caben más: quita alguno')
  keep.mockResolvedValueOnce({ refused: 'disk' })
  await user.click(buttons()[2]!)
  expect(keep.mock.lastCall![1]).toMatchObject({ id: 'q', who: 'person', text: 'Sí' })
  await screen.findByText('No se ha guardado')
  keep.mockRejectedValueOnce(new Error('x'))
  await user.click(buttons()[1]!)
  await waitFor(() => expect(screen.getAllByText('No se ha guardado')).toHaveLength(2))
})

it('what is kept is found again, also without its conversation', async () => {
  const kept: KeptMessage[] = [{ id: 'a', at, who: 'agent', text: `# Título\n\n${'largo '.repeat(40)}` }, { id: 'p', at, who: 'person', text: 'quita la sesión' }]
  const first = await boot()
  vi.mocked(first.chat.kept).mockResolvedValue(kept)
  first.open()
  await waitFor(() => expect(rows()).toHaveLength(2))
  expect(status()).toBe('')
  expect(rows()[0]).toMatch(/\d\dTítulo largo .{100,130}Quitar$/)
  expect(panel().querySelector('mark')).toBeNull()
  await first.user.click(press(/quita la sesión$/))
  await waitFor(() => expect(shown()!.textContent).toContain('quita la sesión'))
  expect([lit.size, panel().querySelector('.fi-whole')]).toEqual([0, null])
  vi.mocked(first.chat.keep).mockResolvedValueOnce({ kept: [kept[0]!] })
  await first.user.click(within(within(panel()).getAllByRole('listitem')[1]!).getByRole('button', { name: 'Quitar' }))
  expect([vi.mocked(first.chat.keep).mock.lastCall, rows().length, document.activeElement === box()]).toEqual([[first.id, kept[1], false], 1, true])
  vi.mocked(first.chat.keep).mockResolvedValueOnce({ refused: 'disk' })
  await first.user.click(press('Quitar'))
  expect([status(), rows().length]).toEqual(['No se ha guardado', 1])
  // It is about that press, not about what is looked for next.
  await first.user.type(box()!, 'nada')
  await waitFor(() => expect(status()).toBe('Nadie ha dicho eso aquí'))
  // The conversation goes while it is on screen: its messages are no longer drawn.
  await first.user.clear(box()!)
  act(() => first.api.pushChat(first.id, { page: { unreadable: 'gone.jsonl' } }))
  await first.user.click(press(/Título/))
  expect([status(), panel().querySelector('.fi-whole')!.textContent]).toEqual(['Ese mensaje ya no está en la conversación', kept[0]!.text])
  await first.user.type(box()!, 'nada')
  await waitFor(() => expect(status()).toBe('Nadie ha dicho eso aquí'))
  cleanup()

  const { chat, user, open } = await boot({ unreadable: 'gone.jsonl' })
  vi.mocked(chat.kept).mockResolvedValue(kept)
  open()
  await waitFor(() => expect(rows()).toHaveLength(2))
  await user.click(press(/Título/))
  expect(status()).toBe('Ese mensaje ya no está en la conversación')
  expect(panel().querySelector('.fi-whole')!.textContent).toBe(kept[0]!.text)
})

it('a kept message that is gone and removed is no longer spoken of', async () => {
  const kept: KeptMessage = { id: 'z', at, who: 'agent', text: 'se fue' }
  const { chat, user, open } = await boot()
  vi.mocked(chat.kept).mockResolvedValue([kept])
  open()
  await waitFor(() => expect(rows()).toHaveLength(1))
  await user.click(press(/se fue$/))
  await waitFor(() => expect(status()).toBe('Ese mensaje ya no está en la conversación'))
  vi.mocked(chat.keep).mockResolvedValueOnce({ kept: [] })
  await user.click(press('Quitar'))
  await waitFor(() => expect(status()).toBe('Lo que guardes estará aquí'))
})
