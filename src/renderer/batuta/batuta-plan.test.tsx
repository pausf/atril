// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, RadarHit, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, repoId = 'shop'): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId, title })
const repos = ['shop', 'api'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))
const hit = (id: string, ...files: string[]): RadarHit => ({ id, branch: `b-${id}`, files, ids: [] })

function open(o: Options) {
  const api = mockApi({ repos, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  render(<App />)
  return api
}
const card = (name: string): Promise<HTMLElement> => screen.findByRole('article', { name })
const line = (of: HTMLElement): (string | null)[] => [...of.querySelectorAll('.bt-outside p')].map((p) => p.textContent)
const go = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))

it('a card says what its plan did not name', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const o: Options = {
    workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')],
    states: { a: 'working', b: 'working', c: 'working' },
    radar: { a: [hit('b', 'src/a.ts')] },
    outside: { a: ['src/deep/radar.ts', 'src/z.ts', 'z.md'], b: ['README.md'], c: [] }
  }
  open(o)
  const a = await card('Prices')
  await waitFor(() => expect(line(a)).toEqual(['Se sale del plan: radar.ts +2']))
  expect(a.querySelector('.bt-outside p')!.getAttribute('title')).toBe('src/deep/radar.ts\nsrc/z.ts\nz.md')
  // The last of its head, before what it shares with others.
  const foot = (of: HTMLElement): Element => of.querySelector('.bt-head')!.lastElementChild!
  await waitFor(() => expect(foot(a).className).toBe('bt-clash'))
  expect(foot(a).previousElementSibling!.className).toBe('bt-outside')
  const b = await card('Rates')
  expect([line(b), foot(b).className]).toEqual([['Se sale del plan: README.md'], 'bt-outside'])
  // With none, nothing.
  expect((await card('Guide')).querySelector('.bt-outside')).toBeNull()

  const asked = vi.mocked(window.atril.radar.outside)
  // An answer that fails leaves what was known.
  asked.mockRejectedValueOnce(new Error('boom'))
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(line(a)).toEqual(['Se sale del plan: radar.ts +2'])
  // Asked again every 10 s.
  o.outside!['a'] = []
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  await waitFor(() => expect(a.querySelector('.bt-outside')).toBeNull())
  // Hidden, once a minute; back in sight, at once.
  const look = (hidden: boolean): void => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
  }
  look(true)
  asked.mockClear()
  await act(() => vi.advanceTimersByTimeAsync(50_000))
  expect(asked).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(asked).toHaveBeenCalledTimes(1)
  look(false)
  expect(asked).toHaveBeenCalledTimes(2)
  // Only while Batuta is on screen.
  go('Ajustes')
  const before = asked.mock.calls.length
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  expect(asked.mock.calls.length).toBe(before)
})

it('why is asked from the box', async () => {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n) => `src/${n}.ts`)
  const asking: AgentWait = { kind: 'question', questions: [], next: 0, idle: false }
  open({
    workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide'), work('d', 'Mail'), work('x', 'Login', 'api')],
    states: { a: 'working', b: 'working', c: 'needs-you', d: 'stopped', x: 'working' },
    waits: { c: asking },
    activity: { x: [{ kind: 'edit', text: 'x', at: 9 }] },
    radar: { a: [hit('b', 'src/a.ts')], b: [hit('a', 'src/a.ts')] },
    outside: { a: files, b: ['src/a.ts'], c: ['src/a.ts'], d: ['src/a.ts'] }
  })
  const button = { name: 'Preguntarle por qué: Prices' }
  const a = await card('Prices')
  const press = await within(a).findByRole('button', button)
  expect(press.textContent).toBe('Preguntarle por qué')
  // Only where it can be written to.
  for (const name of ['Guide', 'Mail']) {
    await waitFor(async () => expect(line(await card(name))).toHaveLength(1))
    expect(within(await card(name)).queryByRole('button', { name: /^Preguntarle/ })).toBeNull()
  }
  const box = screen.getByRole('textbox', { name: 'Escribe a tus agentes' }) as HTMLTextAreaElement
  const project = (): string | null => document.querySelector('.bt-project')!.textContent
  expect(project()).toBe('@api')
  const why = (of: string): string => `Estás cambiando archivos que tu plan no nombraba: ${of}. Dime por qué y añádelos al plan si hacen falta.`
  const message = why('src/a.ts, src/b.ts, src/c.ts, src/d.ts, src/e.ts y 2 más')
  fireEvent.click(press)
  expect([box.value, project(), document.activeElement, box.selectionStart]).toEqual([message, '@shop', box, message.length])
  expect(within(screen.getByRole('group', { name: 'Va a' })).getByRole('button', { name: 'Prices' }).getAttribute('aria-pressed')).toBe('true')
  // Once there, it is not written again.
  fireEvent.click(press)
  expect(box.value).toBe(message)
  // After what was written, on a line of its own.
  fireEvent.change(box, { target: { value: 'First this.' } })
  box.blur()
  box.setSelectionRange(0, 0)
  fireEvent.click(press)
  expect([box.value, document.activeElement, box.selectionStart]).toEqual([`First this.\n${message}`, box, box.value.length])
  // A message goes to one work only, whichever button left it.
  const rates = await card('Rates')
  const last = await within(rates).findByRole('button', { name: 'Dejarlo para lo último: después de Prices' })
  fireEvent.click(last)
  expect(box.value).toBe('First this.\nOtro trabajo, «Prices», también cambia estos archivos y se fusionará antes: src/a.ts. Déjalos para lo último.')
  fireEvent.click(within(rates).getByRole('button', { name: 'Preguntarle por qué: Rates' }))
  expect(box.value.split('\n')).toHaveLength(3)
  fireEvent.click(press)
  expect(box.value).toBe(`First this.\n${message}`)
  // Nothing leaves by itself.
  expect(document.querySelector('.bt-pending')).toBeNull()
  cleanup()
  expect([vi.mocked(window.atril.status.compose).mock.calls, vi.mocked(window.atril.status.tell).mock.calls]).toEqual([[], []])
})
