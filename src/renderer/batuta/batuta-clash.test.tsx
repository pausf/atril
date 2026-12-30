// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, FlowStage, RadarHit, StageName, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  cleanup()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, repoId = 'shop'): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId, title })
const repos = ['shop', 'api'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))
const at = (stage: StageName): FlowStage => ({ stage, change: 'x', others: [] })
const hit = (id: string, ...files: string[]): RadarHit => ({ id, branch: `b-${id}`, files, ids: [] })

function open(o: Options) {
  const api = mockApi({ repos, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  render(<App />)
  return api
}
const card = (name: string): Promise<HTMLElement> => screen.findByRole('article', { name })
const lines = (of: HTMLElement): (string | null)[] => [...of.querySelectorAll('.bt-clash p')].map((p) => p.textContent)
const titles = (of: HTMLElement): (string | null)[] => [...of.querySelectorAll('.bt-clash p')].map((p) => p.getAttribute('title'))
const go = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))

it('a card says whom it clashes with and who goes first', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const o: Options = {
    workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide'), work('d', 'Mail'), work('e', 'Stock'), work('f', 'Quiet'), work('x', 'Login', 'api')],
    states: { a: 'working', b: 'working', c: 'working', d: 'working', e: 'working', f: 'working', x: 'working' },
    flows: { a: at('plan'), b: at('build'), c: at('intake'), d: at('spec'), e: at('done'), f: at('plan') },
    subagents: { a: [{ id: 's1', type: 'builder', description: 'Dates', startedAt: 1 }] },
    radar: {
      a: [hit('c', 'src/a.ts'), hit('b', 'src/deep/radar.ts', 'src/z.ts'), hit('d', 'src/a.ts'), hit('e', 'README.md')],
      b: [hit('a', 'src/deep/radar.ts', 'src/z.ts')],
      // Only ids in common, and a work that is not on Batuta.
      f: [{ ...hit('a'), ids: ['W1'] }, hit('gone', 'src/a.ts')]
    }
  }
  const api = open(o)
  const a = await card('Prices')
  // Those it goes after come first, then as the column has them; two, and the other works counted.
  await waitFor(() => expect(lines(a)).toEqual(['También cambia radar.ts +1: Rates · va después', 'También cambia README.md: Stock · va después', '+2']))
  expect(titles(a)).toEqual(['src/deep/radar.ts\nsrc/z.ts', 'README.md', 'Guide\nMail'])
  // At the foot, after the subagents.
  expect(a.lastElementChild!.className).toBe('bt-clash')
  expect(a.lastElementChild!.previousElementSibling!.className).toBe('bt-crew')
  expect(lines(await card('Rates'))).toEqual(['También cambia radar.ts +1: Prices · este va primero'])
  // With no file in common, nothing.
  for (const name of ['Guide', 'Quiet', 'Login']) expect((await card(name)).querySelector('.bt-clash')).toBeNull()
  // The state of an agent does not move the order.
  act(() => api.pushState('b', 'done'))
  expect(lines(await card('Rates'))).toEqual(['También cambia radar.ts +1: Prices · este va primero'])
  // Asked again every 10 s, and only while Batuta is on screen.
  o.radar!['a'] = []
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  await waitFor(() => expect(a.querySelector('.bt-clash')).toBeNull())
  const asked = async (): Promise<number> => {
    const before = vi.mocked(window.atril.radar.get).mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    return vi.mocked(window.atril.radar.get).mock.calls.length - before
  }
  const here = await asked()
  go('Ajustes')
  // What is left is the hidden work header's own (W168).
  expect(here - (await asked())).toBe(3)
})

it('its message waits in the box', async () => {
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n) => `src/${n}.ts`)
  const asking: AgentWait = { kind: 'question', questions: [], next: 0, idle: false }
  open({
    workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide'), work('d', 'Mail'), work('e', 'Late'), work('x', 'Login', 'api')],
    states: { a: 'working', b: 'working', c: 'needs-you', d: 'stopped', e: 'working', x: 'working' },
    waits: { c: asking },
    flows: { b: at('build') },
    activity: { x: [{ kind: 'edit', text: 'x', at: 9 }] },
    radar: { a: [hit('b', ...files)], b: [hit('a', ...files)], c: [hit('b', 'src/a.ts')], d: [hit('b', 'src/a.ts')], e: [hit('a', 'src/a.ts'), hit('b', 'src/a.ts')] }
  })
  const button = { name: 'Dejarlo para lo último: después de Rates' }
  const a = await card('Prices')
  const press = await within(a).findByRole('button', button)
  expect(press.textContent).toBe('Dejarlo para lo último')
  // None for the one that goes first, one that asks or one where nobody works.
  for (const name of ['Guide', 'Mail']) await waitFor(async () => expect(lines(await card(name))).toHaveLength(1))
  for (const name of ['Rates', 'Guide', 'Mail']) expect(within(await card(name)).queryByRole('button', { name: /^Dejarlo/ })).toBeNull()
  const box = screen.getByRole('textbox', { name: 'Escribe a tus agentes' }) as HTMLTextAreaElement
  const project = (): string | null => document.querySelector('.bt-project')!.textContent
  expect(project()).toBe('@api')
  const message = 'Otro trabajo, «Rates», también cambia estos archivos y se fusionará antes: src/a.ts, src/b.ts, src/c.ts, src/d.ts, src/e.ts y 2 más. Déjalos para lo último.'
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
  // To another work, without what was for the first; what the person wrote stays.
  const late = await card('Late')
  fireEvent.click(await within(late).findByRole('button', { name: 'Dejarlo para lo último: después de Prices' }))
  const forLate = (of: string): string => `Otro trabajo, «${of}», también cambia estos archivos y se fusionará antes: src/a.ts. Déjalos para lo último.`
  fireEvent.click(within(late).getByRole('button', button))
  expect(box.value).toBe(`First this.\n${forLate('Prices')}\n${forLate('Rates')}`)
  fireEvent.click(press)
  expect(box.value).toBe(`First this.\n${message}`)
  // Nothing leaves by itself.
  expect(document.querySelector('.bt-pending')).toBeNull()
  cleanup()
  expect([vi.mocked(window.atril.status.compose).mock.calls, vi.mocked(window.atril.status.tell).mock.calls]).toEqual([[], []])
})

it('it can be left for last while its box takes words', async () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((n) => `src/${n}.ts`)
  const api = open({
    workspaces: [work('one', 'Prices'), work('two', 'Rates')],
    states: { one: 'working', two: 'working' },
    flows: { two: at('build') },
    radar: { one: [hit('two', ...five)] }
  })
  const ends = vi.spyOn(HTMLTextAreaElement.prototype, 'setSelectionRange')
  const button = (): HTMLElement | null => screen.queryByRole('button', { name: /^Dejarlo/ })
  await waitFor(() => expect(button()).toBeTruthy())
  act(() => api.pushState('one', 'stopped'))
  await waitFor(() => expect(button()).toBeNull())
  act(() => api.pushState('one', 'working'))
  await waitFor(() => expect(button()).toBeTruthy())
  fireEvent.click(button()!)
  const box = screen.getByRole('textbox', { name: 'Escribe a tus agentes' }) as HTMLTextAreaElement
  // Five are said whole, with nothing left to count.
  expect(box.value).toBe('Otro trabajo, «Rates», también cambia estos archivos y se fusionará antes: src/a.ts, src/b.ts, src/c.ts, src/d.ts, src/e.ts. Déjalos para lo último.')
  expect(ends).toHaveBeenCalledWith(box.value.length, box.value.length)
})
