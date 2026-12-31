// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatPage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import type { T } from '../ui'
import { Chat, type Sent } from './Chat'
import { didLabel } from './did'

vi.mock('../components/Terminal', () => ({ Terminal: () => <div data-testid="term" /> }))

const at = '2026-12-24T10:00:00.000Z'
const T0 = Date.parse(at)
const agent = (id: string, text = id, when = at): ChatMessage => ({ id, at: when, kind: 'agent', text })
const person = (id: string, text = id, when = at): ChatMessage => ({ id, at: when, kind: 'person', text })
const page = (messages: ChatMessage[], cursor = ''): ChatPage => ({ messages, more: cursor !== '', cursor })
const box = (): HTMLElement => document.querySelector('.ch-box')!
const texts = (): (string | null)[] => [...box().querySelectorAll('.md, .ch-me')].map((e) => e.textContent)
const newer = (): HTMLElement | null => screen.queryByRole('button', { name: 'Mensajes nuevos' })
const settle = (): Promise<void> => act(async () => {})

/** jsdom has no layout: the box is 100 px high and every message adds 50. */
function layout(): void {
  const el = box()
  let top = 0
  Object.defineProperties(el, {
    clientHeight: { get: () => 100 },
    scrollHeight: { get: () => texts().length * 50 },
    scrollTop: { get: () => top, set: (v: number) => (top = Math.max(0, Math.min(v, el.scrollHeight - 100))) }
  })
  el.scrollTop = 1e6
}
const scroll = (to: number): void =>
  act(() => {
    box().scrollTop = to
    box().dispatchEvent(new Event('scroll', { bubbles: true }))
  })

async function chat(first: ChatPage, sent: Sent[] = [], chatPages: Record<string, ChatPage> = {}) {
  const api = mockApi({ chat: { w1: first }, chatPages })
  const onLanded = vi.fn()
  const el = (s: Sent[]) => <Chat id="w1" doing={null} sent={s} onLanded={onLanded} onTerminal={() => undefined} />
  const { rerender, unmount } = render(el(sent))
  await settle()
  const push = (...messages: ChatMessage[]): void => act(() => api.pushChat('w1', { messages }))
  return { api, onLanded, unmount, push, send: (s: Sent[]) => rerender(el(s)) }
}

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('a followed conversation', () => {
  it('each kind of tool is counted in its words', () => {
    const t: T = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k]))
    const label = (...names: string[]): string => didLabel(t, names.map((name) => ({ name, arg: '', failed: false })))
    const kinds = { Read: ['Read 1 file', 'Read 2 files'], Edit: ['1 edit', '2 edits'], Bash: ['1 command', '2 commands'], Grep: ['1 search', '2 searches'], WebFetch: ['1 web lookup', '2 web lookups'], Task: ['1 subagent', '2 subagents'], Odd: ['1 more step', '2 more steps'] }
    for (const [name, [one, two]] of Object.entries(kinds)) expect([label(name), label(name, name)]).toEqual([one, two])
  })

  it('what failed is marked, and only that', async () => {
    const step = (failed: boolean) => ({ name: 'Bash', arg: 'x', failed })
    await chat(page([{ id: '1', at, kind: 'did', steps: [step(false)] }, { id: '2', at, kind: 'did', steps: [step(true), step(false), step(true)] }, person('3')]))
    const [fine, bad] = [...box().querySelectorAll('.ch-did')]
    expect([fine!.querySelector('.bad'), bad!.querySelector('summary .bad')!.textContent]).toEqual([null, '2 han fallado'])
    expect([...bad!.querySelectorAll('li')].map((l) => l.className)).toEqual(['bad', '', 'bad'])
    expect(box().querySelector('.ch-me small')).toBeNull()
    expect(screen.queryByText('Aún no se ha dicho nada')).toBeNull()
  })

  it('what comes takes its place without moving who reads above', async () => {
    const { api, push, unmount } = await chat(page(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => agent(id))))
    layout()
    push(agent('g'))
    expect([box().scrollTop, newer()]).toEqual([250, null])
    // 48 px from the end is still the end; 49 is not, and moving up there keeps the notice.
    scroll(202)
    push(agent('h'))
    expect([box().scrollTop, newer()]).toEqual([300, null])
    scroll(251)
    push(agent('a', 'a2'))
    expect([box().scrollTop, texts()[0], newer()]).toEqual([251, 'a2', expect.anything()])
    scroll(120)
    expect(newer()).not.toBeNull()
    act(() => newer()!.click())
    push(agent('i'))
    expect([box().scrollTop, newer()]).toEqual([350, null])
    // A whole new page is read from its end.
    scroll(100)
    push(agent('j'))
    act(() => api.pushChat('w1', { page: page(['x', 'y', 'z'].map((id) => agent(id))) }))
    expect([box().scrollTop, newer()]).toEqual([50, null])
    unmount()
    expect(api.chatHeard()).toBe(0)
  })

  it('a box that changes size stays at its end', async () => {
    const seen: { cb: () => void; els: Element[]; off: boolean }[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        me: (typeof seen)[number]
        constructor(cb: () => void) {
          seen.push((this.me = { cb, els: [], off: false }))
        }
        observe(el: Element): void {
          this.me.els.push(el)
        }
        disconnect(): void {
          this.me.off = true
        }
      }
    )
    const { unmount } = await chat(page(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => agent(id))))
    layout()
    const mine = seen.find((s) => s.els.includes(box()))!
    // What is inside grows as well, when a picture comes.
    expect(mine.els).toContain(box().querySelector('.ch-in'))
    box().scrollTop = 0
    mine.cb()
    expect(box().scrollTop).toBe(200)
    scroll(100)
    mine.cb()
    expect(box().scrollTop).toBe(100)
    unmount()
    expect(mine.off).toBe(true)
  })

  it('an earlier page is for the conversation that asked for it', async () => {
    const { api } = await chat(page(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => agent(id)), 'c1'))
    layout()
    let answer: (p: ChatPage) => void = () => undefined
    vi.mocked(api.chat.page).mockImplementation(() => new Promise((r) => (answer = r)))
    scroll(49)
    expect(api.chat.page).not.toHaveBeenCalled()
    scroll(48)
    expect(api.chat.page).toHaveBeenCalledTimes(1)
    act(() => api.pushChat('w1', { page: page([agent('new')], 'n1') }))
    await act(async () => answer(page([agent('old')])))
    expect(texts()).toEqual(['new'])
    act(() => screen.getByRole('button', { name: 'Ver mensajes anteriores' }).click())
    await act(async () => answer({ unreadable: 'EACCES' }))
    expect(screen.getByRole('alert').textContent).toContain('EACCES')
    // «Try again» asks each time it is pressed.
    const user = userEvent.setup()
    for (let i = 0; i < 2; i++) {
      vi.mocked(api.chat.follow).mockClear()
      await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
      expect(vi.mocked(api.chat.follow).mock.calls.at(-1)).toEqual(['w1'])
      act(() => api.pushChat('w1', { page: { unreadable: 'EACCES' } }))
    }
  })

  it('what I send gives way to its own message', async () => {
    vi.useFakeTimers({ now: T0 })
    const errors = vi.spyOn(console, 'error')
    const sent = (key: number, text: string, ago = 0): Sent => ({ key, text, at: T0 - ago })
    const { onLanded, push, send } = await chat(page([]), [sent(1, 'dos  palabras '), sent(2, 'dos palabras')])
    expect(texts()).toEqual(['dos  palabras Enviando…', 'dos palabrasEnviando…'])
    expect(screen.getAllByRole('article').map((e) => e.getAttribute('aria-label'))).toEqual(['Tú', 'Tú'])
    expect(screen.queryByText('Aún no se ha dicho nada')).toBeNull()
    const landed = (): number[] => onLanded.mock.calls.map(([k]) => k as number)
    // Other words, the agent's, joined words, or ones said before are not it.
    push(person('1', 'otra'), agent('2', 'dos palabras'), person('3', 'dospalabras'), person('4', 'dos palabras', new Date(T0 - 1).toISOString()))
    expect(landed()).toEqual([])
    // One message, one of the two; the same instant counts.
    push(person('5', ' dos \n palabras'))
    expect(landed()).toEqual([1])
    send([sent(2, 'dos palabras')])
    push(agent('6'))
    expect(landed()).toEqual([1])
    push(person('7', 'dos palabras'))
    expect(landed()).toEqual([1, 2])
    expect(errors).not.toHaveBeenCalled()
  })

  it('an empty page with more before it lands nothing', async () => {
    const { onLanded } = await chat(page([], 'c1'), [{ key: 1, text: 'x', at: T0 }])
    expect([texts(), onLanded.mock.calls]).toEqual([['x'], []])
  })

  it('sending takes me to the end once', async () => {
    vi.useFakeTimers({ now: T0 })
    const { push, send } = await chat(page(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => agent(id))))
    layout()
    scroll(100)
    // Sent a second ago, before this was on screen: where I read is kept.
    send([{ key: 1, text: 'x', at: T0 - 1000 }])
    expect(box().scrollTop).toBe(100)
    const both = [{ key: 1, text: 'x', at: T0 - 1000 }, { key: 2, text: 'y', at: T0 - 999 }]
    send(both)
    expect(box().scrollTop).toBe(300)
    scroll(100)
    push(agent('g'))
    send([...both])
    expect(box().scrollTop).toBe(100)
  })

  it('«Sending…» ends at ten seconds for each, and leaves no clock', async () => {
    vi.useFakeTimers({ now: T0 })
    const { unmount } = await chat(page([]), [{ key: 1, text: 'x', at: T0 }, { key: 2, text: 'y', at: T0 + 500 }, { key: 3, text: 'z', at: T0 + 900 }])
    const left = (): number => box().querySelectorAll('.ch-me small').length
    const pass = (ms: number): void => act(() => void vi.advanceTimersByTime(ms))
    pass(9999)
    expect(left()).toBe(3)
    pass(1)
    expect(left()).toBe(2)
    pass(500)
    expect(left()).toBe(1)
    pass(400)
    // The one left reads what runs in the background, W1936.
    expect([left(), vi.getTimerCount()]).toEqual([0, 1])
    unmount()
    const again = await chat(page([]), [{ key: 1, text: 'x', at: Date.now() }])
    expect(vi.getTimerCount()).toBeGreaterThan(1)
    again.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('the chat in its work', () => {
  const works = [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')]
  const center = (): HTMLElement => document.querySelector('main.center')!
  async function open() {
    const user = userEvent.setup()
    const api = mockApi({ workspaces: works, chat: { aaaaaaa1: page([agent('1', 'uno')]), aaaaaaa2: page([agent('2', 'dos')]) } })
    render(<App />)
    const pick = async (b: string): Promise<void> => user.click(await screen.findByText(b, { selector: '.ws-branch' }))
    await pick('PF-1')
    await waitFor(() => expect(texts()).toEqual(['uno']))
    const send = async (text: string): Promise<void> => {
      await user.type(center().querySelector('textarea')!, text)
      await user.click(screen.getByRole('button', { name: 'Enviar' }))
    }
    return { api, user, pick, send }
  }

  it('each work has its own box, and what I sent to it', async () => {
    const { api, pick, send } = await open()
    layout()
    for (const id of ['3', '4', '5']) act(() => api.pushChat('aaaaaaa1', { messages: [agent(id)] }))
    scroll(0)
    await send('para uno')
    expect(box().scrollTop).toBe(150)
    scroll(0)
    await send('y otra')
    expect([box().scrollTop, texts().slice(-2)]).toEqual([200, ['para unoEnviando…', 'y otraEnviando…']])
    act(() => api.pushChat('aaaaaaa1', { messages: [person('6', 'para uno', new Date().toISOString())] }))
    await waitFor(() => expect(texts().slice(-2)).toEqual(['para uno', 'y otraEnviando…']))
    const [was, line] = [box(), center().querySelector('.ctx-line')]
    await pick('PF-2')
    await waitFor(() => expect(texts()).toEqual(['dos']))
    expect([box() === was, center().querySelector('.ctx-line') === line]).toEqual([false, false])
    await send('para dos')
    expect(texts()).toEqual(['dos', 'para dosEnviando…'])
  })

  it('the terminal has its name over it, and the chat does not', async () => {
    const { user } = await open()
    const pane = (): (string | null | undefined)[] => [center().querySelector('[data-tour="terminal"]')!.className, center().querySelector('.ph')?.textContent]
    expect(pane()).toEqual(['pane talk', undefined])
    // Only opening a work's code and closing it moves the focus.
    expect(document.activeElement).not.toBe(box())
    await user.click(screen.getByRole('tab', { name: 'Terminal' }))
    expect(pane()).toEqual(['pane', `terminaltmux · ${works[0]!.session}`])
  })

  it('with no work there is only where its conversation will be', async () => {
    mockApi({ workspaces: [], chat: {} })
    render(<App />)
    await waitFor(() => expect(center().querySelector('.blank h2')?.textContent).toBe('Aquí saldrá la conversación con tu agente'))
    expect(center().querySelector('.ph')).toBeNull()
    expect(center().querySelector('.wtools')).toBeNull()
  })
})
