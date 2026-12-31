// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Icon } from '../components/Icon'
import { hush, listen, read, readingNow } from './aloud'
import { saidIn } from './Markdown'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
const at = (n: number): string => new Date(Date.parse('2026-12-31T10:00:00Z') + n * 60_000).toISOString()

interface Said { text: string; voice: { name: string } | null; lang: string; onend?: () => void; onerror?: () => void }
const voice = (name: string, lang: string, localService = true): object => ({ name, lang, localService })
let voices: object[] = []
let said: Said[] = []
const heard = new Set<() => void>()
const synth = { getVoices: () => voices, speak: vi.fn((one: Said) => void said.push(one)), cancel: vi.fn(), addEventListener: (what: string, on: () => void) => void (what === 'voiceschanged' && heard.add(on)), removeEventListener: (what: string, on: () => void) => void (what === 'voiceschanged' && heard.delete(on)) }

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('SpeechSynthesisUtterance', class { voice = null; lang = ''; constructor(public text: string) {} })
  vi.stubGlobal('speechSynthesis', synth)
  voices = [voice('Out', 'es-ES', false), voice('Paulina', 'es-MX'), voice('Mónica', 'es-ES'), voice('Daniel', 'en-GB')]
  said = []
  synth.cancel.mockClear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

let n = 0
async function boot() {
  const ids = [`aaaaaa${++n}a`, `aaaaaa${n}b`]
  const messages: ChatMessage[] = [
    { kind: 'person', id: 'p', at: at(0), text: 'Hazlo' },
    { kind: 'agent', id: 'a', at: at(1), text: '# Hecho\n\nHe tocado **dos** cosas.' },
    { kind: 'agent', id: 'c', at: at(2), text: '```\nx\n```' },
    { kind: 'agent', id: 'b', at: at(3), text: 'Vale.' }
  ]
  mockApi({ workspaces: ids.map((id, i) => workspace(id, `PF-${i}`, true)), states: Object.fromEntries(ids.map((id) => [id, 'done'])), chat: Object.fromEntries(ids.map((id) => [id, { messages, more: false, cursor: '' }])) }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' })
  render(<App />)
  await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
  await go(ids[0]!)
  return ids
}
async function go(id: string): Promise<void> {
  fireEvent.click(await waitFor(() => document.querySelector(`.works [data-work="${id}"] button, .works button[data-work="${id}"]`)!))
  await waitFor(() => expect(screen.getAllByText('Vale.').length).toBe(1))
}
const all = (name: string): HTMLElement[] => screen.queryAllByRole('button', { name })
const READ = 'Leer en voz alta'
const STOP = 'Dejar de leer'

it('a message is read with the voice of the Mac', async () => {
  await boot()
  // Neither the person's nor the one with only code.
  await waitFor(() => expect(all(READ)).toHaveLength(2))
  const drawn = (name: 'aloud' | 'stopped'): string => {
    const r = render(<Icon name={name} size={15} />)
    const html = r.container.innerHTML
    r.unmount()
    return html
  }
  expect([all(READ)[0]!.innerHTML, all(READ)[0]!.className]).toEqual([drawn('aloud'), ''])
  fireEvent.click(all(READ)[0]!)
  expect([all(STOP)[0]!.innerHTML, all(STOP)[0]!.className]).toEqual([drawn('stopped'), 'on'])
  expect(said.map((s) => [s.text, s.voice!.name, s.lang])).toEqual([['Hecho', 'Mónica', 'es-ES'], ['He tocado dos cosas.', 'Mónica', 'es-ES']])
  expect([all(READ).length, all(STOP).length]).toEqual([1, 1])
  expect(all(STOP)[0]!.title).toBe(STOP)
  // The first part ends, the message goes on.
  act(() => said[0]!.onend?.())
  expect(all(STOP)).toHaveLength(1)
  act(() => said[1]!.onend!())
  expect(all(STOP)).toHaveLength(0)
  cleanup()
  // Another of the language will do; one that sends the words out, never.
  voices = [voice('Out', 'es-ES', false), voice('Paulina', 'es_MX')]
  await boot()
  fireEvent.click(all(READ)[1]!)
  expect(said.at(-1)!.voice!.name).toBe('Paulina')
  cleanup()
  voices = [voice('Out', 'es-ES', false), voice('Daniel', 'en-GB')]
  await boot()
  // It listens after it is drawn: before that there is nobody to tell.
  await waitFor(() => expect(heard.size).toBeGreaterThan(0))
  expect(all(READ)).toHaveLength(0)
  // The Mac may give its voices late.
  voices = [voice('Mónica', 'es-ES')]
  act(() => heard.forEach((on) => on()))
  await waitFor(() => expect(all(READ)).toHaveLength(2))
  cleanup()
  expect(heard.size).toBe(0)
})

it('the reading stops', async () => {
  const [, other] = await boot()
  fireEvent.click(all(READ)[0]!)
  const old = said.at(-1)!
  // Another one takes its place, and what the voice says of the first is not heard.
  fireEvent.click(all(READ)[0]!)
  expect(synth.cancel).toHaveBeenCalledTimes(1)
  act(() => (old.onend!(), old.onerror!()))
  expect(all(STOP)).toHaveLength(1)
  fireEvent.click(all(STOP)[0]!)
  expect(synth.cancel).toHaveBeenCalledTimes(2)
  expect(all(READ)).toHaveLength(2)
  // What goes wrong ends it.
  fireEvent.click(all(READ)[0]!)
  act(() => said.at(-1)!.onerror!())
  expect(all(READ)).toHaveLength(2)
  // Another section, and another work.
  synth.cancel.mockClear()
  fireEvent.click(all(READ)[0]!)
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /^Ajustes/ }))
  await waitFor(() => expect(synth.cancel).toHaveBeenCalledTimes(1))
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /^Trabajo/ }))
  await waitFor(() => expect(all(READ)).toHaveLength(2))
  fireEvent.click(all(READ)[0]!)
  await go(other!)
  await waitFor(() => expect(synth.cancel).toHaveBeenCalledTimes(2))
})

it('one reading at a time, whoever asks', () => {
  const told = vi.fn()
  const leave = listen(told)
  voices = [voice('Paulina', 'es_MX'), voice('Mónica', 'es_ES')]
  read('one', ['a', 'b'], 'es-ES')
  expect([readingNow(), said.map((s) => s.voice!.name), told.mock.calls.length]).toEqual(['one', ['Mónica', 'Mónica'], 1])
  // Leaving another message is not leaving this one.
  hush('two')
  expect([readingNow(), synth.cancel.mock.calls.length]).toEqual(['one', 0])
  said[1]!.onend!()
  expect([readingNow(), told.mock.calls.length]).toEqual(['', 2])
  hush()
  expect(synth.cancel).not.toHaveBeenCalled()
  leave()
  read('two', ['a'], 'es-ES')
  hush('two')
  expect([readingNow(), told.mock.calls.length]).toEqual(['', 2])
})

it('what is read has no code nor marks', () => {
  expect(saidIn('See https://example.com/y')).toEqual(['See'])
  expect(saidIn('# Done\n\nI changed **two** things, `a.ts` and _b_, ~~c~~\nin [the page](https://example.com/x), https://example.com/y.\n\n```ts\nlet x\n```\n\n- one\n- two\n\n> said\n\n---\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toEqual(['Done', 'I changed two things, a.ts and b, c in the page, .', 'one', 'two', 'said', 'a', 'b', '1', '2'])
  expect(saidIn('```\nx\n```')).toEqual([])
})
