// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentState, ChatMessage, ChatNews } from '../preload/api'
import { Chat, type Sent } from './chat/Chat'
import { pace } from './chat/Markdown'
import { mockApi, mockSystemTheme } from './mockApi'

let push: (news: ChatNews) => void
beforeEach(() => {
  vi.useFakeTimers()
  mockSystemTheme(false)
  const api = mockApi()
  api.chat.onNews = (cb) => {
    push = (news) => act(() => cb('w1', news))
    return () => undefined
  }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = '2026-12-24T10:00:00.000Z'
const agent = (id: string, text: string): ChatMessage => ({ id, at, kind: 'agent', text })
const did = (id: string, n: number): ChatMessage => ({ id, at, kind: 'did', steps: Array.from({ length: n }, (_, i) => ({ name: 'Read', arg: `${i}.ts`, failed: false })) })
type Props = { doing?: string | null; state?: AgentState; sent?: Sent[] }
function chat(first: ChatMessage[], props: Props = {}) {
  const el = (p: Props) => createElement(Chat, { id: 'w1', doing: 'Leyendo', sent: [], onLanded: () => undefined, onTerminal: () => undefined, ...p })
  const { container, rerender, unmount } = render(el(props))
  push({ page: { messages: first, more: false, cursor: '' } })
  const q = (s: string): Element[] => [...container.querySelectorAll(s)]
  /** Puts the reader `up` px over the end. */
  const read = (up: number): void => {
    const box = q('.ch-box')[0]!
    Object.defineProperties(box, { scrollHeight: { value: 900, configurable: true }, clientHeight: { value: 100, configurable: true } })
    box.scrollTop = 800 - up
    act(() => void box.dispatchEvent(new Event('scroll', { bubbles: true })))
  }
  return { q, read, unmount, set: (p: Props) => rerender(el(p)), words: () => q('.md .w').map((e) => e.textContent), skip: () => screen.queryByRole('button', { name: 'Saltar animación' }) }
}
const pass = (ms: number): void => act(() => void vi.advanceTimersByTime(ms))
/** From here on, how many ends of two-word messages are still to come. */
const ending = (): (() => number) => {
  const set = vi.spyOn(globalThis, 'setTimeout')
  const clear = vi.spyOn(globalThis, 'clearTimeout')
  return () => {
    const made = set.mock.results.filter((_, i) => set.mock.calls[i]![1] === pace('uno dos').ms).map((r) => r.value as unknown)
    expect(made).toHaveLength(1)
    return made.filter((id) => !clear.mock.calls.some(([x]) => x === id)).length
  }
}
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')

describe('a livelier conversation', () => {
  it('what the agent says arrives word by word', () => {
    const errors = vi.spyOn(console, 'error')
    const { q, words, read } = chat([agent('a', 'lo de antes')])
    expect(words()).toEqual([])
    push({ messages: [agent('b', '# Hola\n\nya **está** hecho `a b`\n\n- uno\n\n```ts\nconst a = 1\n```\n\n|x|y|\n|-|-|\n|1|2|')] })
    // Every word in order, across bold and lists; code and tables whole.
    expect(words()).toEqual(['Hola', 'ya', 'está', 'hecho', 'a', 'b', 'uno'])
    expect(q('.md .w').map((e) => (e as HTMLElement).style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5', '6'])
    expect(q('.md')[1]!.querySelector('strong')?.textContent).toBe('está')
    expect(q('pre')[0]!.textContent).toBe('const a = 1')
    // What the numbers drive.
    expect((q('.md')[1] as HTMLElement).style.getPropertyValue('--gap')).toBe('40ms')
    expect(css).toMatch(/\.md \.w \{\s+animation: ch-word 0\.4s [^;]+ both;\s+animation-delay: calc\(var\(--i\) \* var\(--gap\)\);/)
    // Inline: a line breaks, and is struck or underlined, as it will be at the end.
    expect(css).not.toMatch(/\.md[^{}]* \.w \{[^}]*display/)
    pass(5000)
    // Plain text again, the same.
    expect(words()).toEqual([])
    expect(q('.md')[1]!.querySelector('p')?.textContent).toBe('ya está hecho a b')
    // The same message said again does not arrive twice, whether it came as news or in the page.
    push({ messages: [agent('b', 'otra vez'), agent('a', 'lo de antes, y más')] })
    expect(words()).toEqual([])
    // Two at once: each until its own end.
    push({ messages: [agent('b1', 'uno dos')] })
    pass(100)
    push({ messages: [agent('b2', 'x '.repeat(30))] })
    expect(words()).toHaveLength(32)
    pass(450)
    expect(words()).toHaveLength(30)
    pass(5000)
    expect(words()).toEqual([])

    // The pace: 40 ms at most, all of it within 2 s, and by blocks past 600 words.
    expect(pace('uno dos tres')).toEqual({ words: true, gap: 40, ms: 520 })
    expect(pace('uno  dos\n\ntres')).toEqual(pace('uno dos tres'))
    expect(pace('x '.repeat(399) + 'x')).toEqual({ words: true, gap: 4, ms: 2000 })
    expect(pace('x '.repeat(599) + 'x').words).toBe(true)
    const long = `${'x '.repeat(400)}\n\n${'y '.repeat(400)}`
    expect(pace(long)).toEqual({ words: false, gap: 40, ms: 480 })
    push({ messages: [agent('c', `${long}\n\n---`)] })
    expect(q('.md > .w')).toHaveLength(2)
    // The blocks counted are the ones drawn, with a blank line between them or not.
    expect(pace(`# t\n${'x '.repeat(700)}\n`.repeat(40)).gap).toBe(20)
    // A blank between two marks leaves nothing behind.
    pass(5000)
    push({ messages: [agent('k', '**Nota**\n\\* `a` `b` obligatorio')] })
    const drawn = q('.md').at(-1)!.textContent
    pass(5000)
    expect(q('.md').at(-1)!.textContent).toBe(drawn)
    expect(errors).not.toHaveBeenCalled()

    // Reading further up, nothing moves.
    pass(5000)
    read(600)
    push({ messages: [agent('d', 'abajo del todo')] })
    expect(words()).toEqual([])
  })

  it('an effect never holds anyone back', () => {
    const { q, words, skip, set } = chat([])
    expect(skip()).toBeNull()
    const left = ending()
    push({ messages: [agent('a', 'uno dos')] })
    const focus = vi.spyOn(q('.ch-box')[0] as HTMLElement, 'focus')
    act(() => skip()!.focus())
    act(() => skip()!.click())
    expect([words(), skip(), left()]).toEqual([[], null, 0])
    // Without moving what is being read.
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
    // The button goes, the keyboard stays in the conversation; when nobody was on it, nothing moves.
    expect(document.activeElement).toBe(q('.ch-box')[0])
    push({ messages: [agent('a2', 'uno dos')] })
    act(() => skip()!.focus())
    pass(5000)
    expect(document.activeElement).toBe(q('.ch-box')[0])
    act(() => (document.activeElement as HTMLElement).blur())
    push({ messages: [agent('a3', 'uno dos')] })
    pass(5000)
    expect(document.activeElement).toBe(document.body)
    push({ messages: [agent('b', 'tres cuatro')] })
    expect(words()).toHaveLength(2)
    set({ sent: [{ key: 1, text: 'sigue', at: Date.now() }] })
    expect(words()).toEqual([])
    // The skip is there even when the agent has stopped working.
    set({ doing: null })
    push({ messages: [agent('c', 'cinco')] })
    expect(skip()).not.toBeNull()
    // Another conversation starts still.
    push({ page: { messages: [agent('d', 'otra')], more: false, cursor: '' } })
    expect([words(), skip(), q('.ch-doing')]).toEqual([[], null, []])

    const real = window.matchMedia
    window.matchMedia = ((m: string) => ({ ...real(m), matches: m.includes('reduced-motion') })) as typeof window.matchMedia
    push({ messages: [agent('e', 'en calma')] })
    expect([words(), skip()]).toEqual([[], null])
    // No effect of the conversation outside the block that «reduce motion» turns off.
    const start = css.indexOf('/* Every effect of the conversation lives here')
    const end = css.indexOf('\n}\n', start)
    expect(css.slice(start, end)).toContain('@media (prefers-reduced-motion: no-preference)')
    expect((css.slice(0, start) + css.slice(end)).match(/animation[^;]*\bch-/)).toBeNull()
  })

  it('leaving in the middle leaves nothing behind', () => {
    const { skip, unmount } = chat([])
    const left = ending()
    push({ messages: [agent('a', 'uno dos')] })
    act(() => skip()!.focus())
    expect(unmount).not.toThrow()
    expect(left()).toBe(0)
  })

  it('a screen reader gets each message once and whole', () => {
    const { q } = chat([agent('a', 'lo de antes')])
    const live = (): string | null => q('[aria-live="polite"]')[0]!.textContent
    expect(live()).toBe('')
    push({ messages: [agent('b', 'uno **dos**'), did('s', 1), agent('c', 'tres')] })
    expect(live()).toBe('uno **dos**\ntres')
    push({ messages: [did('s', 2)] })
    expect(live()).toBe('uno **dos**\ntres')
    // The same words said twice are told twice.
    push({ messages: [agent('e', 'Listo.')] })
    const first = q('[aria-live="polite"]')[0]!.firstElementChild
    push({ messages: [agent('f', 'Listo.')] })
    expect(live()).toBe('Listo.')
    expect(q('[aria-live="polite"]')[0]!.firstElementChild).not.toBe(first)
    push({ page: { messages: [agent('d', 'otra')], more: false, cursor: '' } })
    expect(live()).toBe('')
  })

  it('the steps come in one by one and fold', () => {
    const { q, set, read } = chat([did('old', 2)])
    const open = (): boolean[] => q('details').map((d) => (d as HTMLDetailsElement).open)
    expect(open()).toEqual([false])
    // One that grows as news counts as news.
    push({ messages: [did('old', 3)] })
    expect([open(), q('.ch-did.live li').length, q('.ch-doing')[0]!.className]).toEqual([[true], 3, 'ch-doing'])
    expect(q('.ch-doing > i > i')).toHaveLength(3)
    push({ messages: [agent('a', 'listo')] })
    expect([open(), q('.ch-doing')[0]!.className]).toEqual([[false], 'ch-doing talks'])
    push({ messages: [did('n', 1)] })
    expect(open()).toEqual([false, true])
    set({ doing: null })
    expect(open()).toEqual([false, false])
    // Read from further up it stays as it is, and folds on the way back.
    set({ doing: 'Leyendo' })
    expect(open()).toEqual([false, true])
    read(600)
    set({ doing: null })
    expect(open()).toEqual([false, true])
    read(0)
    expect(open()).toEqual([false, false])
    // Or by the button of what is new.
    set({ doing: 'Leyendo' })
    read(600)
    set({ doing: null })
    push({ messages: [did('n', 2)] })
    expect(open()).toEqual([false, true])
    act(() => screen.getByRole('button', { name: 'Mensajes nuevos' }).click())
    expect(open()).toEqual([false, false])
    // A long one shows its newest step.
    const list = q('.ch-did ul')[1]!
    Object.defineProperty(list, 'scrollHeight', { value: 700, configurable: true })
    set({ doing: 'Leyendo' })
    push({ messages: [did('n', 40)] })
    expect(list.scrollTop).toBe(700)
    set({ doing: null })
    // What the person opens or closes stays.
    act(() => (q('summary')[1] as HTMLElement).click())
    expect(open()).toEqual([false, true])
    set({ doing: 'Leyendo' })
    act(() => (q('summary')[1] as HTMLElement).click())
    push({ messages: [did('n', 41)] })
    expect(open()).toEqual([false, false])
    set({ doing: null })
    set({ doing: 'Leyendo' })
    expect(open()).toEqual([false, false])
    // The browser's own toggle would undo it.
    let stopped = false
    act(() => void (stopped = !fireEvent.click(q('summary')[1]!)))
    expect([stopped, open()]).toEqual([true, [false, true]])
  })

  it('the end of a turn is seen', () => {
    const { q, set } = chat([agent('a', 'hola')])
    const end = (): (string | null)[] => q('.ch-end').map((e) => e.textContent)
    // Not told yet, then found done: nobody saw it end.
    set({ state: 'done' })
    expect(end()).toEqual([])
    set({ state: 'working' })
    expect(end()).toEqual([])
    set({ state: 'done', doing: null })
    expect(end()).toEqual(['Ha terminado'])
    set({ state: 'needs-you' })
    expect(end()).toEqual([])
    // Stopping to ask is not ending.
    set({ state: 'working' })
    set({ state: 'needs-you' })
    expect(end()).toEqual([])
    // Nor is being opened once done.
    cleanup()
    expect(chat([agent('a', 'hola')], { state: 'done', doing: null }).q('.ch-end')).toEqual([])
  })
})
