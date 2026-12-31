// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage, CodeChange, QaLive, UiState, WorkMedia } from '../preload/api'
import { App } from './App'
import { Chat } from './chat/Chat'
import { Opened } from './components/Opened'
import { add, bring, NO_TABS, OpenTab, Tabs, type Opened as Tab } from './components/Tabs'
import { Workspace } from './components/Workspace'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: ({ id }: { id: string }) => <div data-testid="term">{id}</div> }))

const at = '2026-12-27T10:00:00.000Z'
/** The centre changes its width. */
let widen: (width: number) => void
/** What is still looked at, for its size. */
let watched: Map<Element, unknown>
/** Any other thing changes its size. */
let resized: (el: Element) => void
beforeEach(() => {
  mockSystemTheme(false, true)
  const seen = new Map<Element, (e: unknown[]) => void>()
  watched = seen
  widen = (width) => act(() => seen.get(document.querySelector('main.center')!)!([{ contentRect: { width } }]))
  resized = (el) => act(() => seen.get(el)!([]))
  vi.stubGlobal('ResizeObserver', class {
    constructor(private readonly tell: (e: unknown[]) => void) {}
    observe(el: Element): void {
      seen.set(el, this.tell)
    }
    disconnect(): void {
      for (const [el, tell] of seen) if (tell === this.tell) seen.delete(el)
    }
  })
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private readonly tell: (e: { isIntersecting: boolean }[]) => void) {}
    observe(): void {
      this.tell([{ isIntersecting: true }])
    }
    disconnect(): void {}
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const say = (id: string, text: string): ChatMessage => ({ id, at, kind: 'agent', text })
const media: Record<string, WorkMedia> = { 'a.png': { kind: 'image', src: 'data:a' }, 'b.png': { kind: 'image', src: 'data:b' }, 'fotos/v.mp4': { kind: 'video', src: 'data:v' } }
const change = (path: string): CodeChange => ({ path, status: 'M', added: 1, removed: 0, at: 1 })
const live: QaLive = { run: 'r1', since: 1, held: false, screens: [{ platform: 'chrome', src: 'data:page' }] }

type Opts = NonNullable<Parameters<typeof mockApi>[0]>
async function open(more: Opts = {}, { stored, code = [], test = null }: { stored?: UiState; code?: CodeChange[]; test?: QaLive | null } = {}) {
  const user = userEvent.setup()
  const chat = { aaaaaaa1: { messages: [say('1', 'Mira `a.png`'), say('2', 'y `b.png`'), say('3', 'el vídeo `fotos/v.mp4`'), say('4', 'en `src/pay.ts:7` y `src/cart.ts`')], more: false, cursor: '' }, aaaaaaa2: { messages: [say('9', 'lo otro, `a.png`')], more: false, cursor: '' } }
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')], states: { aaaaaaa1: 'working', aaaaaaa2: 'idle' }, chat, media, ...more }, stored)
  vi.spyOn(window.atril.code, 'list').mockResolvedValue(code)
  vi.spyOn(window.atril.code, 'file').mockImplementation(async (_id, path) => ({ path, lines: [{ kind: 'added', new: 7, text: `soy ${path}` }] }) as never)
  const asked = vi.spyOn(window.atril.qa, 'live').mockResolvedValue(test)
  render(<App />)
  const pick = async (b: string): Promise<void> => user.click(await screen.findByText(b, { selector: '.ws-branch' }))
  await pick('PF-1')
  await screen.findByRole('button', { name: 'a.png' })
  return { user, api, pick, asked }
}
const list = (): HTMLElement => screen.getByRole('tablist', { name: 'Ver el trabajo como' })
const names = (): (string | null)[] => within(list()).getAllByRole('tab').map((x) => x.textContent)
const tab = (name: string): HTMLElement => within(list()).getByRole('tab', { name })
const front = (): string | null => within(list()).getByRole('tab', { selected: true }).textContent
const opened = (): HTMLElement | null => document.querySelector('.tab-in')
const talk = (): HTMLElement => document.querySelector('.talk-side')!
const shot = (name: string): HTMLElement => within(talk()).getByRole('button', { name })

/** What goes wrong in a press, that React only tells the window. */
function broken(does: () => void): unknown[] {
  const all: unknown[] = []
  const on = (e: ErrorEvent): void => {
    e.preventDefault()
    all.push(e.error)
  }
  window.addEventListener('error', on)
  does()
  window.removeEventListener('error', on)
  return all
}

it('tabs open, go and close', async () => {
  const { user } = await open()
  expect([names(), front(), opened()]).toEqual([['Chat', 'Terminal'], 'Chat', null])
  expect(within(list()).getAllByRole('tab').map((x) => x.querySelector('path') !== null)).toEqual([true, true])
  await user.click(shot('a.png'))
  expect([names(), front(), opened()!.getAttribute('aria-label'), document.activeElement]).toEqual([['Chat', 'Terminal', 'a.png'], 'a.png', 'a.png', opened()])
  await user.click(tab('Chat'))
  expect([front(), opened()]).toEqual(['Chat', null])
  await user.click(shot('b.png'))
  await user.click(tab('Chat'))
  // Open already, it is gone to; only the one in front is drawn.
  await user.click(shot('a.png'))
  expect([names(), front(), document.querySelectorAll('.tab-in')]).toEqual([['Chat', 'Terminal', 'a.png', 'b.png'], 'a.png', expect.objectContaining({ length: 1 })])
  await waitFor(() => expect(opened()!.querySelector('img')!.getAttribute('src')).toBe('data:a'))

  // The arrows move the focus and bring nothing; Enter does.
  const focused = (): string | null => document.activeElement!.textContent
  act(() => tab('a.png').focus())
  const steps: (string | null)[] = []
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'ArrowLeft']) {
    await user.keyboard(`{${key}}`)
    steps.push(focused())
  }
  expect([steps, front()]).toEqual([['b.png', 'Chat', 'b.png', 'Chat', 'b.png', 'a.png'], 'a.png'])
  expect(within(list()).getAllByRole('tab').map((x) => x.tabIndex)).toEqual([-1, -1, 0, -1])
  await user.keyboard('{End}{Enter}')
  expect([front(), focused()]).toEqual(['b.png', 'b.png'])
  await user.keyboard('x')
  expect(front()).toBe('b.png')
  // What is not for the tabs goes on its way.
  expect(['ArrowRight', 'x'].map((key) => fireEvent.keyDown(tab('b.png'), { key }))).toEqual([false, true])
  act(() => tab('b.png').focus())

  // Closed, what was in front before it comes back with the focus.
  await user.keyboard('{Delete}')
  expect([names(), front(), document.activeElement]).toEqual([['Chat', 'Terminal', 'a.png'], 'a.png', tab('a.png')])
  const close = screen.getByRole<HTMLButtonElement>('button', { name: 'Cerrar a.png' })
  expect([close.title, close.getAttribute('aria-label'), close.tabIndex, tab('a.png').title, fireEvent.mouseDown(close)]).toEqual(['Cerrar a.png', 'Cerrar a.png', -1, 'a.png', false])
  expect(broken(() => fireEvent.keyDown(close, { key: 'Home' }))).toEqual([])
  // The chat cannot be closed.
  await user.keyboard('{Home}{Delete}')
  expect(names()).toHaveLength(3)
  // The last one gives the focus back to what opened it.
  await user.click(screen.getByRole('button', { name: 'Cerrar a.png' }))
  expect([names(), front(), document.activeElement]).toEqual([['Chat', 'Terminal'], 'Chat', shot('a.png')])
  // The middle button closes the one it is on, and no other button does.
  await user.click(shot('a.png'))
  fireEvent(tab('a.png'), new MouseEvent('auxclick', { bubbles: true, button: 2 }))
  expect(names()).toHaveLength(3)
  fireEvent(tab('a.png'), new MouseEvent('auxclick', { bubbles: true, button: 1 }))
  expect(names()).toHaveLength(2)
})

it('closing another one leaves the focus where it was', async () => {
  const { user } = await open()
  const box = screen.getByRole('textbox', { name: 'Escribe al agente' })
  await user.click(shot('a.png'))
  await user.click(tab('Chat'))
  await user.click(box)
  await user.click(screen.getByRole('button', { name: 'Cerrar a.png' }))
  expect([names(), front(), document.activeElement]).toEqual([['Chat', 'Terminal'], 'Chat', box])
  // From its own tab, the focus has somewhere to go.
  await user.click(shot('a.png'))
  await user.click(tab('Chat'))
  act(() => tab('a.png').focus())
  await user.keyboard('{Delete}')
  expect([names(), document.activeElement]).toEqual([['Chat', 'Terminal'], tab('Chat')])
  // Who opened it is in another drawing of the conversation: the tab, then.
  await user.click(shot('a.png'))
  await user.click(tab('Terminal'))
  await user.click(tab('a.png'))
  await user.click(screen.getByRole('button', { name: 'Cerrar a.png' }))
  expect([front(), document.activeElement]).toEqual(['Terminal', tab('Terminal')])
})

it('a tab is told to who does not see it', async () => {
  const { user } = await open()
  const held = (): (string | null | undefined)[] => within(list()).getAllByRole('tab').map((x) => x.getAttribute('aria-controls') && document.getElementById(x.getAttribute('aria-controls')!)?.getAttribute('aria-label'))
  expect([held(), talk().getAttribute('role')]).toEqual([['Chat', null], 'tabpanel'])
  await user.click(shot('a.png'))
  expect([held(), within(list()).getAllByRole('tab').map((x) => x.getAttribute('aria-keyshortcuts'))]).toEqual([[null, null, 'a.png'], [null, null, 'Delete']])
  await user.click(tab('Terminal'))
  expect(held()).toEqual([null, 'Terminal', null])
})

it('two messages that name the same picture have a tab each', async () => {
  const chat = { aaaaaaa1: { messages: [say('1', 'Mira `a.png`'), say('2', 'Otra vez `a.png` y `b.png`')], more: false, cursor: '' } }
  const user = userEvent.setup()
  mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')], chat, media })
  render(<Workspace ws={workspace('aaaaaaa1', 'PF-1')} />)
  const same = await waitFor(() => {
    const all = within(talk()).getAllByRole('button', { name: 'a.png' })
    expect(all).toHaveLength(2)
    return all
  })
  await user.click(same[0]!)
  await user.click(tab('Chat'))
  await user.click(same[1]!)
  expect([names(), opened()!.textContent]).toEqual([['Chat', 'Terminal', 'a.png', 'a.png'], expect.stringContaining('Captura 1 de 2')])
})

it('each work keeps its tabs and its conversation', async () => {
  const { user, api, pick } = await open()
  const box = screen.getByRole('textbox', { name: 'Escribe al agente' })
  const room = screen.getByRole('region', { name: 'Conversación' })
  await user.type(box, 'a medias')
  await user.click(shot('a.png'))
  expect([talk().hidden, box.isConnected, room.isConnected]).toEqual([true, true, true])
  await pick('PF-2')
  expect([names(), front(), talk().hidden]).toEqual([['Chat', 'Terminal'], 'Chat', false])
  await pick('PF-1')
  expect([names(), front()]).toEqual([['Chat', 'Terminal', 'a.png'], 'a.png'])
  // The search is in the conversation.
  act(() => api.menu({ kind: 'find' }))
  expect([front(), talk().hidden, names()]).toEqual(['Chat', false, ['Chat', 'Terminal', 'a.png']])
  expect((screen.getByRole('textbox', { name: 'Escribe al agente' }) as HTMLTextAreaElement).value).toBe('a medias')
  // The terminal is one of the two, and what was open goes back to it.
  await user.click(tab('Terminal'))
  expect([front(), screen.getByTestId('term').textContent]).toEqual(['Terminal', 'aaaaaaa1'])
  await user.click(tab('a.png'))
  await user.click(tab('Terminal'))
  expect(front()).toBe('Terminal')
  await user.click(tab('a.png'))
  await user.click(tab('Chat'))
  expect([front(), screen.queryByTestId('term')]).toEqual(['Chat', null])
})

it('a video opens large', async () => {
  const { user } = await open()
  await user.click(await screen.findByRole('button', { name: 'Abrir en grande' }))
  expect(vi.mocked(HTMLMediaElement.prototype.pause).mock.contexts).toEqual([talk().querySelector('video')])
  expect(front()).toBe('v.mp4')
  expect(tab('v.mp4').title).toBe('v.mp4')
  await waitFor(() => expect(opened()!.querySelector('video')).not.toBeNull())
  expect([opened()!.querySelector('video')!.controls, opened()!.querySelector('video')!.autoplay, opened()!.querySelector('video')!.getAttribute('src')]).toEqual([true, false, 'data:v'])
  fireEvent.error(opened()!.querySelector('video')!)
  expect(opened()!.textContent).toBe('Ya no se puede leer.')
})

it('a file named in the chat opens beside it', async () => {
  const { user, api } = await open({}, { code: [change('src/pay.ts'), change('src/cart.ts')] })
  await user.click(await screen.findByRole('button', { name: 'src/pay.ts:7' }))
  expect([names(), front()]).toEqual([['Chat', 'Terminal', 'pay.ts'], 'pay.ts'])
  const text = async (words: string): Promise<HTMLElement> => within(opened()!).findByText(words)
  await text('soy src/pay.ts')
  expect(opened()!.querySelector('.code-l.here')!.getAttribute('data-line')).toBe('7')
  expect([tab('pay.ts').title, within(opened()!).queryAllByRole('img', { name: 'Lo está tocando ahora' }).length]).toEqual(['src/pay.ts', 1])
  // Escape is of the pictures.
  fireEvent.keyDown(opened()!, { key: 'Escape' })
  expect(front()).toBe('pay.ts')
  expect(within(opened()!).queryByRole('button', { name: 'Ver en grande' })).toBeNull()
  // Another file, the same tab; it stays when it is left and come back to.
  await user.click(within(opened()!).getByRole('button', { name: /^cart\.ts/ }))
  await text('soy src/cart.ts')
  expect(names()).toEqual(['Chat', 'Terminal', 'cart.ts'])
  await user.click(tab('Chat'))
  await user.click(tab('cart.ts'))
  await text('soy src/cart.ts')
  await user.click(tab('Chat'))
  await user.click(await screen.findByRole('button', { name: 'src/pay.ts:7' }))
  expect(names()).toEqual(['Chat', 'Terminal', 'pay.ts'])
  // «+» goes to it and changes nothing in it.
  await user.click(tab('Chat'))
  await user.click(screen.getByRole('button', { name: 'Abrir otra cosa' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Código' }))
  expect([names(), front(), document.activeElement]).toEqual([['Chat', 'Terminal', 'pay.ts'], 'pay.ts', opened()])
  // The panel keeps its own.
  act(() => api.menu({ kind: 'code' }))
  expect([front(), document.querySelector('#panel-code')]).toEqual(['pay.ts', expect.anything()])
})

it('the device under test opens large', async () => {
  const { user, asked } = await open({}, { test: live })
  const card = await screen.findByRole('region', { name: 'En directo' })
  const large = within(card).getByRole('button', { name: 'Abrir en grande' })
  expect([large.title, large.getAttribute('aria-label')]).toEqual(['Abrir en grande', 'Abrir en grande'])
  await user.click(large)
  expect(front()).toBe('En directo')
  const big = await within(opened()!).findByRole('region', { name: 'En directo' })
  expect([within(big).queryByRole('button', { name: 'Abrir en grande' }), within(talk()).queryByRole('region', { name: 'En directo' })]).toEqual([null, null])
  // Side by side it is only seen there.
  widen(900)
  await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
  expect([talk().hidden, within(talk()).queryByRole('region', { name: 'En directo' })]).toEqual([false, null])
  await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
  // Behind another screen nobody sees it: nothing is asked.
  await user.click(screen.getByRole('button', { name: 'Todos' }))
  asked.mockClear()
  await user.click(screen.getByRole('button', { name: 'Uno' }))
  expect(asked).toHaveBeenCalledTimes(1)
  // What is pointed at goes to the box, that has to be in sight.
  vi.spyOn(window.atril.qa, 'point').mockResolvedValue({ picture: '/tmp/p.png' })
  await user.click(within(big).getByRole('button', { name: 'Señalar' }))
  await user.click(within(big).getByRole('img'))
  await waitFor(() => expect(front()).toBe('Chat'))
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Escribe al agente' }))
  asked.mockResolvedValue(null)
  await user.click(tab('En directo'))
  await within(opened()!).findByText('Ahora no hay ninguna prueba que ver.')
})

it('a device that nobody sees is not asked for', async () => {
  vi.useFakeTimers()
  try {
    mockApi()
    const asked = vi.spyOn(window.atril.qa, 'live').mockResolvedValue(live)
    const view = (shown: boolean) => <Opened id="w1" o={{ kind: 'live' }} files={null} working takes shown={shown} onChange={() => undefined} onClose={() => undefined} onPointed={() => undefined} />
    const r = render(view(false))
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(asked).not.toHaveBeenCalled()
    r.rerender(view(true))
    await act(() => vi.advanceTimersByTimeAsync(1500))
    expect(asked).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})

it('the code of a box takes the place of the tabs', async () => {
  const chat = { w1: { messages: [say('1', 'Mira `a.png`')], more: false, cursor: '' } }
  const api = mockApi({ chat, media })
  const view = (big?: string) => <Workspace ws={workspace('w1', 'PF-1')} big={big && <p>{big}</p>} />
  const r = render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'a.png' }))
  expect(front()).toBe('a.png')
  r.rerender(view('el código de una caja'))
  expect([screen.queryByRole('tablist'), opened(), talk().hidden, talk().getAttribute('role')]).toEqual([null, null, false, null])
  // The search is in the conversation, also once the code goes.
  act(() => api.menu({ kind: 'find' }))
  r.rerender(view())
  expect([front(), talk().hidden, names()]).toEqual(['Chat', false, ['Chat', 'Terminal', 'a.png']])
  r.rerender(<Workspace ws={undefined} />)
  expect([screen.queryByRole('tablist'), talk().getAttribute('role')]).toEqual([null, null])
})

it('Claude asks while something else is looked at', async () => {
  const { user, api } = await open({ waits: { aaaaaaa1: { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false } } })
  await user.click(shot('a.png'))
  expect(screen.queryByText('Claude te espera')).toBeNull()
  await act(async () => api.pushState('aaaaaaa1', 'needs-you'))
  expect(talk().hidden).toBe(true)
  await waitFor(() => expect(document.querySelector('.term-ask .ask')).not.toBeNull())
  await user.click(within(screen.getByText('Claude te espera').parentElement!).getByRole('button', { name: 'Contestar' }))
  expect([front(), talk().hidden, screen.queryByText('Claude te espera')]).toEqual(['Chat', false, null])
  expect(document.activeElement!.className).toBe('ask')
  await user.click(tab('a.png'))
  await act(async () => api.pushState('aaaaaaa1', 'done'))
  expect(screen.queryByText('Claude te espera')).toBeNull()
})

it('the chat and what is open, side by side', async () => {
  const { user, api } = await open()
  const button = (): HTMLElement | null => screen.queryByRole('button', { name: 'Lado a lado' })
  widen(900)
  expect(button()).toBeNull()
  await user.click(shot('a.png'))
  expect([talk().hidden, button()!.getAttribute('aria-pressed')]).toEqual([true, 'false'])
  await user.click(button()!)
  expect(window.atril.ui.set).toHaveBeenLastCalledWith({ folded: { beside: false } })
  expect([talk().hidden, opened() !== null, button()!.getAttribute('aria-pressed')]).toEqual([false, true, 'true'])
  // Its card is in sight: no line for it; the search finds it there.
  await act(async () => api.pushState('aaaaaaa1', 'needs-you'))
  expect(screen.queryByText('Claude te espera')).toBeNull()
  act(() => api.menu({ kind: 'find' }))
  expect(front()).toBe('a.png')
  widen(759)
  expect([button(), talk().hidden]).toEqual([null, true])
  widen(760)
  expect([button()!.getAttribute('aria-pressed'), talk().hidden]).toEqual(['true', false])
  await user.click(button()!)
  expect(talk().hidden).toBe(true)
})

it('the plus opens what there is', async () => {
  const { user, asked } = await open()
  const plus = (): HTMLElement => screen.getByRole('button', { name: 'Abrir otra cosa' })
  const seenAs = [plus().title, plus().getAttribute('aria-label')]
  expect([seenAs, asked.mock.calls.filter((c) => c.length === 1)]).toEqual([['Abrir otra cosa', 'Abrir otra cosa'], []])
  // Closed, its keys are for others.
  const out = vi.fn()
  document.addEventListener('keydown', out)
  fireEvent.keyDown(plus(), { key: 'Escape' })
  expect(out).toHaveBeenCalledTimes(1)
  await user.click(plus())
  await screen.findByText('Aún no hay nada que abrir')
  expect(screen.getByRole('menu', { name: 'Abrir otra cosa' })).toBeTruthy()
  expect(broken(() => fireEvent.keyDown(plus(), { key: 'ArrowDown' }))).toEqual([])
  out.mockClear()
  await user.keyboard('{Escape}')
  expect([screen.queryByRole('menu'), document.activeElement, out.mock.calls]).toEqual([null, plus(), []])
  document.removeEventListener('keydown', out)
  vi.mocked(window.atril.code.list).mockResolvedValue([change('src/pay.ts')])
  let answer!: (l: QaLive | null) => void
  asked.mockImplementation(() => new Promise((r) => (answer = r)))
  await user.click(plus())
  const said = (): string | null => screen.getByRole('menu').parentElement!.querySelector('[role="status"]')!.textContent
  // Asked again, what was known does not count.
  expect(said()).toBe('Mirando…')
  await screen.findByRole('menuitem', { name: 'Código' }, { timeout: 5000 })
  expect(said()).toBe('')
  await act(async () => answer(live))
  const items = screen.getAllByRole('menuitem')
  expect(items.map((x) => x.textContent)).toEqual(['Código', 'En directo'])
  expect(items.map((x) => [x.tabIndex, fireEvent.mouseDown(x)])).toEqual([[-1, false], [-1, false]])
  const went: number[] = []
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown']) {
    expect(fireEvent.keyDown(document.activeElement!, { key })).toBe(false)
    went.push(items.indexOf(document.activeElement as HTMLElement))
  }
  expect(went).toEqual([1, 0, 1, 0])
  act(() => plus().focus())
  await user.keyboard('{ArrowDown}')
  expect(document.activeElement).toBe(items[0])
  await user.keyboard('{Enter}')
  expect([front(), screen.queryByRole('menu')]).toEqual(['Código', null])
  await within(opened()!).findByText('soy src/pay.ts')
  // Leaving it closes it.
  await user.click(plus())
  await user.click(tab('Chat'))
  expect(screen.queryByRole('menu')).toBeNull()
})

it('the tab in front is always in sight', async () => {
  // Each tab is 100 wide, its close button included, and the pill shows 250 of them.
  let room = 250
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const pill = this.closest('.tab-pill-list')
    if (!pill || this === pill) return new DOMRect(0, 0, room, 30)
    return new DOMRect([...pill.children].indexOf(this) * 100 - pill.scrollLeft, 0, 100, 30)
  })
  const { user } = await open({}, { code: [change('src/pay.ts'), change('src/cart.ts')] })
  await user.click(shot('a.png'))
  expect(list().scrollLeft).toBe(50)
  await user.click(tab('Chat'))
  expect(list().scrollLeft).toBe(0)
  await user.click(tab('Terminal'))
  expect(list().scrollLeft).toBe(0)
  await user.click(tab('a.png'))
  // Less room for them all.
  room = 180
  resized(list())
  expect(list().scrollLeft).toBe(120)
  // The same tab with another name may be wider.
  await user.click(tab('Chat'))
  await user.click(await screen.findByRole('button', { name: 'src/pay.ts:7' }))
  room = 150
  await user.click(within(opened()!).getByRole('button', { name: /^cart\.ts/ }))
  expect(list().scrollLeft).toBe(250)
  cleanup()
  expect(watched.size).toBe(0)
})

it('what the work has to say stays over what is open', async () => {
  const { user } = await open({ workspaces: [{ ...workspace('aaaaaaa1', 'PF-1'), carried: { copied: ['.npmrc'], failed: [] } }] })
  await user.click(shot('a.png'))
  const notes = document.querySelector<HTMLElement>('.wnotes')!
  expect([talk().hidden, talk().contains(notes), notes.textContent]).toEqual([true, false, expect.stringContaining('.npmrc')])
})

it('each thing has a tab of its own, and the last seen goes last', () => {
  const all: Tab[] = [{ kind: 'video', at: 'a.mp4' }, { kind: 'video', at: 'b.mp4' }, { kind: 'code', pick: null }, { kind: 'live' }]
  const w = all.reduce(add, NO_TABS)
  expect([w.tabs, w.seen]).toEqual([all, ['video a.mp4', 'video b.mp4', 'code', 'live']])
  expect(bring(w, 'video b.mp4').seen).toEqual(['video a.mp4', 'code', 'live', 'video b.mp4'])
})

it('the plus hears only its last question', async () => {
  const user = userEvent.setup()
  mockApi()
  const answers: { yes: (l: QaLive | null) => void; no: (e: Error) => void }[] = []
  vi.spyOn(window.atril.qa, 'live').mockImplementation(() => new Promise((yes, no) => answers.push({ yes, no })))
  const onOpen = vi.fn()
  render(<Tabs id="w1" tabs={NO_TABS} chat onBase={() => undefined} onBring={() => undefined} onClose={() => undefined} onOpen={onOpen} files={null} beside={null} onBeside={() => undefined} list={{ current: null }} />)
  const plus = screen.getByRole('button', { name: 'Abrir otra cosa' })
  await user.click(plus)
  await user.click(plus)
  await user.click(plus)
  await act(async () => answers[0]!.yes(live))
  expect([screen.queryByRole('menuitem'), screen.getByRole('status').textContent]).toEqual([null, 'Mirando…'])
  await act(async () => answers[1]!.yes(live))
  await user.click(screen.getByRole('menuitem', { name: 'En directo' }))
  expect([onOpen.mock.calls, screen.queryByRole('menu')]).toEqual([[[{ kind: 'live' }]], null])
  await user.click(plus)
  await act(async () => answers[2]!.no(new Error('x')))
  expect(screen.getByRole('status').textContent).toBe('Aún no hay nada que abrir')
})

it('what is open says how it is while it is read', async () => {
  mockApi()
  const answers: Record<string, { yes: (m: WorkMedia | null) => void; no: (e: Error) => void }> = {}
  vi.spyOn(window.atril.chat, 'media').mockImplementation((_id, name) => new Promise((yes, no) => (answers[name] = { yes, no })))
  let device!: (l: QaLive | null) => void
  vi.spyOn(window.atril.qa, 'live').mockImplementation(() => new Promise((r) => (device = r)))
  const onChange = vi.fn()
  const onClose = vi.fn()
  const view = (o: Tab) => <Opened id="w1" o={o} files={[change('src/pay.ts'), change('src/cart.ts')]} working={false} takes shown onChange={onChange} onClose={onClose} onPointed={() => undefined} />
  const picture = (at: number): Tab => ({ kind: 'picture', of: '1', from: 'media', all: ['a.png', 'b.png', 'c.png'], at })
  const src = (): string | null | undefined => opened()!.querySelector('img')?.getAttribute('src')
  const r = render(view(picture(0)))
  r.rerender(view(picture(1)))
  // The one before answers late: it is not the one on screen.
  await act(async () => answers['b.png']!.yes({ kind: 'image', src: 'data:b' }))
  await act(async () => answers['a.png']!.yes({ kind: 'image', src: 'data:a' }))
  expect(src()).toBe('data:b')
  fireEvent.keyDown(opened()!, { key: 'x' })
  expect(onClose).not.toHaveBeenCalled()
  // Too big, or not read: it is said.
  r.rerender(view(picture(2)))
  await act(async () => answers['c.png']!.yes({ big: true }))
  expect(opened()!.textContent).toContain('Ya no se puede leer')
  r.rerender(view({ kind: 'video', at: 'v.mp4' }))
  expect([opened()!.querySelector('video'), opened()!.querySelector('.shot-wait') !== null]).toEqual([null, true])
  await act(async () => answers['v.mp4']!.no(new Error('x')))
  expect(opened()!.textContent).toBe('Ya no se puede leer.')
  r.rerender(view({ kind: 'live' }))
  expect(opened()!.textContent).toBe('Mirando…')
  await act(async () => device(null))
  expect(opened()!.textContent).toBe('Ahora no hay ninguna prueba que ver.')
  // A file is chosen where none was, and then another.
  const pick = async (name: RegExp): Promise<number> => {
    await userEvent.click(within(opened()!).getByRole('button', { name }))
    return (onChange.mock.lastCall![0] as { pick: { n: number } }).pick.n
  }
  r.rerender(view({ kind: 'code', pick: null }))
  const n = await pick(/^cart/)
  r.rerender(view({ kind: 'code', pick: { n, file: 'src/cart.ts' } }))
  expect([n, await pick(/^pay/)]).toEqual([1, 2])
})

it('going to words in the conversation brings it to the front', async () => {
  vi.stubGlobal('Highlight', class {})
  vi.stubGlobal('CSS', { highlights: new Map(), escape: (x: string) => x })
  mockApi({ chat: { w1: { messages: [say('1', 'Mira `a.png`')], more: false, cursor: '' } }, media })
  const view = (goTo: { of: string; id: string; words: string } | null) => <Workspace ws={workspace('w1', 'PF-1')} goTo={goTo} onWent={() => undefined} />
  const r = render(view(null))
  await userEvent.click(await screen.findByRole('button', { name: 'a.png' }))
  // How wide it is, nobody has said yet.
  expect([front(), screen.queryByRole('button', { name: 'Lado a lado' })]).toEqual(['a.png', null])
  r.rerender(view({ of: 'w1', id: '1', words: 'Mira' }))
  expect(front()).toBe('Chat')
})

it('what the person sends has its own pictures', async () => {
  mockApi({ media: { '/p/a.png': { kind: 'image', src: 'data:a' } } })
  const opens = vi.fn()
  const sent = [1, 2].map((key) => ({ key, text: 'mira\n\n- /p/a.png', at: Date.now() }))
  const chat = <Chat id="w1" doing={null} state="done" sent={sent} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />
  const r = render(<OpenTab.Provider value={opens}>{chat}</OpenTab.Provider>)
  await waitFor(() => expect(document.querySelectorAll('button.shot')).toHaveLength(2))
  document.querySelectorAll('button.shot').forEach((b) => fireEvent.click(b))
  expect(opens.mock.calls.map(([o]) => [o.of, o.from])).toEqual([['sent 1', 'media'], ['sent 2', 'media']])
  // Where there are no tabs, a press does nothing.
  r.unmount()
  render(chat)
  await waitFor(() => expect(document.querySelectorAll('button.shot')).toHaveLength(2))
  expect(broken(() => fireEvent.click(document.querySelector('button.shot')!))).toEqual([])
})

it('the conversation says what the agent is doing, in the words asked for', async () => {
  const doing = (): string | null | undefined => document.querySelector('.ch-doing')?.textContent
  const usual = await open()
  await waitFor(() => expect(doing()).toBe('Trabajando…'))
  // One that is not working says nothing.
  await usual.pick('PF-2')
  await screen.findByText(/lo otro/)
  expect(document.querySelector('.ch-doing')).toBeNull()
  cleanup()
  await open({}, { stored: { tutorialSeen: true, theme: 'light', folded: {}, own: { working: 'Dándole' } } })
  await waitFor(() => expect(doing()).toBe('Dándole'))
})

it('another work starts with its own conversation, not the one left behind', async () => {
  const { pick } = await open()
  vi.spyOn(window.atril.chat, 'follow').mockImplementation(() => undefined)
  await pick('PF-2')
  expect(screen.queryByText(/Mira/)).toBeNull()
})

it('the test in the conversation is asked again on coming back to it', async () => {
  const { user, asked } = await open({}, { test: live })
  await screen.findByRole('region', { name: 'En directo' })
  await user.click(screen.getByRole('button', { name: 'Todos' }))
  asked.mockClear()
  await user.click(screen.getByRole('button', { name: 'Uno' }))
  expect(asked).toHaveBeenCalledTimes(1)
})
