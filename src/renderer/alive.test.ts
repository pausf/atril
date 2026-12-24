// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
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
  const { container, rerender } = render(el(props))
  push({ page: { messages: first, more: false, cursor: '' } })
  const q = (s: string): Element[] => [...container.querySelectorAll(s)]
  return { q, set: (p: Props) => rerender(el(p)), words: () => q('.md .w').map((e) => e.textContent), skip: () => screen.queryByRole('button', { name: 'Saltar animación' }) }
}
const pass = (ms: number): void => act(() => void vi.advanceTimersByTime(ms))
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')

describe('a livelier conversation', () => {
  it('what the agent says arrives word by word', () => {
    const { q, words } = chat([agent('a', 'lo de antes')])
    expect(words()).toEqual([])
    push({ messages: [agent('b', '# Hola\n\nya **está** hecho `a b`\n\n- uno\n\n```ts\nconst a = 1\n```\n\n|x|y|\n|-|-|\n|1|2|')] })
    // Every word in order, across bold and lists; code and tables whole.
    expect(words()).toEqual(['Hola', 'ya', 'está', 'hecho', 'a', 'b', 'uno'])
    expect(q('.md .w').map((e) => (e as HTMLElement).style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5', '6'])
    expect(q('.md')[1]!.querySelector('strong')?.textContent).toBe('está')
    expect(q('pre')[0]!.textContent).toBe('const a = 1')
    pass(5000)
    // Plain text again, the same.
    expect(words()).toEqual([])
    expect(q('.md')[1]!.querySelector('p')?.textContent).toBe('ya está hecho a b')
    // The same message said again does not arrive twice.
    push({ messages: [agent('b', 'otra vez')] })
    expect(words()).toEqual([])

    // The pace: 40 ms at most, all of it within 2 s, and by blocks past 600 words.
    expect(pace('uno dos tres')).toEqual({ words: true, gap: 40, ms: 520 })
    expect(pace('x '.repeat(399) + 'x')).toEqual({ words: true, gap: 4, ms: 2000 })
    expect(pace('x '.repeat(599) + 'x').words).toBe(true)
    const long = `${'x '.repeat(400)}\n\n${'y '.repeat(400)}`
    expect(pace(long)).toEqual({ words: false, gap: 40, ms: 480 })
    push({ messages: [agent('c', `${long}\n\n---`)] })
    expect(q('.md > .w')).toHaveLength(2)

    // Reading further up, nothing moves.
    pass(5000)
    const box = q('.ch-box')[0]!
    Object.defineProperties(box, { scrollHeight: { value: 900, configurable: true }, clientHeight: { value: 100, configurable: true } })
    box.scrollTop = 200
    act(() => void box.dispatchEvent(new Event('scroll', { bubbles: true })))
    push({ messages: [agent('d', 'abajo del todo')] })
    expect(words()).toEqual([])
  })

  it('an effect never holds anyone back', () => {
    const { q, words, skip, set } = chat([])
    expect(skip()).toBeNull()
    push({ messages: [agent('a', 'uno dos')] })
    act(() => skip()!.click())
    expect([words(), skip()]).toEqual([[], null])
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

  it('a screen reader gets each message once and whole', () => {
    const { q } = chat([agent('a', 'lo de antes')])
    const live = (): string | null => q('[aria-live="polite"]')[0]!.textContent
    expect(live()).toBe('')
    push({ messages: [agent('b', 'uno **dos**'), did('s', 1), agent('c', 'tres')] })
    expect(live()).toBe('uno **dos**\ntres')
    push({ messages: [did('s', 2)] })
    expect(live()).toBe('uno **dos**\ntres')
    push({ page: { messages: [agent('d', 'otra')], more: false, cursor: '' } })
    expect(live()).toBe('')
  })

  it('the steps come in one by one and fold', () => {
    const { q, set } = chat([did('old', 2)])
    const open = (): boolean[] => q('details').map((d) => (d as HTMLDetailsElement).open)
    expect(open()).toEqual([false])
    // One that grows as news counts as news.
    push({ messages: [did('old', 3)] })
    expect([open(), q('.ch-did.live li').length, q('.ch-doing')[0]!.className]).toEqual([[true], 3, 'ch-doing'])
    push({ messages: [agent('a', 'listo')] })
    expect([open(), q('.ch-doing')[0]!.className]).toEqual([[false], 'ch-doing talks'])
    push({ messages: [did('n', 1)] })
    expect(open()).toEqual([false, true])
    set({ doing: null })
    expect(open()).toEqual([false, false])
    // What the person opens or closes stays.
    act(() => (q('summary')[1] as HTMLElement).click())
    expect(open()).toEqual([false, true])
    set({ doing: 'Leyendo' })
    act(() => (q('summary')[1] as HTMLElement).click())
    push({ messages: [did('n', 2)] })
    expect(open()).toEqual([false, false])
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
  })
})
