// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { UiState, WorkTree } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

const T0 = new Date('2026-12-27T10:00:00').getTime()
let hidden = false
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const A = 'aaaaaaa1'
const B = 'aaaaaaa2'
const tree = (name: string, min: number, over: Partial<WorkTree> = {}): WorkTree => ({ path: `/t/${name}`, name, finished: false, at: T0 / 1000 - min * 60, ...over })
async function open(trees: Record<string, WorkTree[]>, more: Parameters<typeof mockApi>[0] = {}, folded: Record<string, boolean> = {}) {
  const stored: UiState = { tutorialSeen: true, theme: 'auto', folded }
  const api = mockApi({ workspaces: [workspace(A, 'feat/cart'), workspace(B, 'feat/mail')], states: { [A]: 'working', [B]: 'done' }, ...more }, stored)
  vi.mocked(window.atril.workspaces.trees).mockResolvedValue(trees)
  render(<App />)
  await later(0)
  return api
}
const group = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-work="${id}"] .trees`)!
const rows = (id: string): string[] => [...group(id).querySelectorAll('.tree')].map((r) => `${r.querySelector('b')!.textContent} · ${r.querySelector('.sr-only')!.textContent} · ${r.querySelector('time')!.textContent}`)
const rings = (at: HTMLElement): [string, string][] => [...at.querySelectorAll<HTMLElement>('.ring')].map((r) => [r.className, r.style.getPropertyValue('--p')])

it('the worktrees hang from their work', async () => {
  const api = await open({ [A]: [tree('old', 90), tree('new', 0), tree('mid', 4)], [B]: [tree('one', 1)] })
  expect(rows(A).map((r) => r.split(' ·')[0])).toEqual(['new', 'mid', 'old'])
  expect(rows(A)[1]).toBe('mid · trabajando · hace 4 min')
  const head = (name: string): HTMLElement => screen.getByRole('button', { name })
  expect([head('3 worktrees de feat/cart').textContent, head('1 worktree de feat/mail').textContent]).toEqual(['▾3 worktrees', '▾1 worktree'])
  expect(head('3 worktrees de feat/cart').getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(head('3 worktrees de feat/cart'))
  await later(0)
  expect(head('3 worktrees de feat/cart').getAttribute('aria-expanded')).toBe('false')
  expect([rows(A), rows(B).length]).toEqual([[], 1])
  expect(api.ui.set).toHaveBeenCalled()

  // Every ten seconds, and not while nobody looks.
  const asked = vi.mocked(window.atril.workspaces.trees)
  const n = asked.mock.calls.length
  await later(9999)
  expect(asked).toHaveBeenCalledTimes(n)
  asked.mockResolvedValue({ [B]: Array.from({ length: 23 }, (_, k) => tree(`t${k}`, k)) })
  await later(1)
  expect(asked).toHaveBeenCalledTimes(n + 1)
  expect(group(A)).toBeNull()
  expect([rows(B).length, rows(B)[19], group(B).querySelector('.trees-more')!.textContent]).toEqual([20, 't19 · terminado · hace 19 min', '3 más'])
  hidden = true
  await later(30_000)
  expect(asked).toHaveBeenCalledTimes(n + 1)
  hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  await later(0)
  expect(asked).toHaveBeenCalledTimes(n + 2)
  // Twenty are all shown, with nothing about more.
  asked.mockResolvedValue({ [B]: Array.from({ length: 20 }, (_, k) => tree(`t${k}`, k)) })
  await later(10_000)
  expect([rows(B).length, group(B).querySelector('.trees-more')]).toEqual([20, null])
  // Another work is a reason to look again at once.
  vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue([workspace(B, 'feat/mail')])
  const before = asked.mock.calls.length
  api.pushHistory([])
  await later(0)
  expect(asked.mock.calls.length).toBeGreaterThan(before)
  // As many as before, and not the same one; what was asked for the other comes late and is not shown.
  let late: (trees: Record<string, WorkTree[]>) => void = () => undefined
  asked.mockReturnValueOnce(new Promise((r) => (late = r)))
  await later(10_000)
  vi.mocked(window.atril.workspaces.list).mockResolvedValue([workspace(A, 'feat/cart')])
  asked.mockResolvedValue({ [A]: [tree('own', 1)] })
  api.pushHistory([])
  await later(0)
  expect(rings(group(A))).toHaveLength(1)
  late({})
  await later(0)
  expect(rings(group(A))).toHaveLength(1)
  cleanup()
  const last = asked.mock.calls.length
  await later(30_000)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(asked).toHaveBeenCalledTimes(last)
})

it('each ring says how far it is', async () => {
  await open({
    [A]: [tree('part', 1, { closed: 3, total: 4 }), tree('none', 2), tree('zero', 3, { closed: 0, total: 2 }), tree('all', 4, { closed: 2, total: 2, finished: true }), tree('sub', 5, { finished: true })],
    [B]: [tree('still', 1, { closed: 1, total: 2 }), tree('plain', 2)]
  })
  expect(rows(A).map((r) => r.split(' · ').slice(0, 2).join(' · '))).toEqual(['part · 3 de 4 partes', 'none · trabajando', 'zero · 0 de 2 partes', 'all · Terminado', 'sub · Terminado'])
  expect(rings(group(A))).toEqual([['ring on', '75%'], ['ring on', '100%'], ['ring on', '0%'], ['ring done', '100%'], ['ring done', '100%']])
  expect(rings(group(B))).toEqual([['ring', '50%'], ['ring', '100%']])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.ring \{\n {2}--c: var\(--sub\);[^}]*conic-gradient\(var\(--c\) var\(--p\), var\(--line\) 0\)/)
  expect(css).toMatch(/\.ring\.on \{\n {2}--c: var\(--run\);/)
  expect(css).toMatch(/\.ring\.done \{\n {2}background: var\(--ok\);/)
  expect(css).toMatch(/\.tree > b \{[^}]*text-overflow: ellipsis;\n {2}white-space: nowrap;/)
})

it('folded, the rings are still seen', async () => {
  await open({ [A]: Array.from({ length: 8 }, (_, k) => tree(`t${k}`, 8 - k, { closed: k, total: 10 })) })
  fireEvent.click(within(group(A)).getByRole('button', { name: '8 worktrees de feat/cart' }))
  await later(0)
  expect(rings(group(A)).map((r) => r[1])).toEqual(['70%', '60%', '50%', '40%', '30%', '20%'])
  expect(within(group(A)).getByRole('button').textContent).toBe('▾')
  cleanup()

  // Which are finished is heard too; and it is as it was left.
  await open({ [A]: [tree('a', 1, { finished: true }), tree('b', 2)] }, {}, { [`trees:${A}`]: true })
  expect(rings(group(A)).map((r) => r[0])).toEqual(['ring done', 'ring on'])
  fireEvent.click(within(group(A)).getByRole('button', { name: '2 worktrees de feat/cart: terminados: 1' }))
  await later(0)
  expect(within(group(A)).getByRole('button', { name: '2 worktrees de feat/cart' })).toBeTruthy()
})

it('they show and go with their work under the filter', async () => {
  const works = Array.from({ length: 8 }, (_, n) => workspace(`bbbbbbb${n}`, `feat/n${n}`))
  await open({ bbbbbbb1: [tree('one', 1)], bbbbbbb2: [tree('two', 1)] }, { workspaces: works })
  expect(document.querySelectorAll('.trees')).toHaveLength(2)
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar tareas' }), { target: { value: 'n2' } })
  await later(0)
  expect([document.querySelectorAll('.trees').length, rows('bbbbbbb2').length]).toEqual([1, 1])
})

it('a reading that fails leaves what was there', async () => {
  await open({ [A]: [tree('mail', 1)] })
  vi.mocked(window.atril.workspaces.trees).mockRejectedValue(new Error('gone'))
  vi.mocked(window.atril.workspaces.revealTree).mockRejectedValue(new Error('gone'))
  await later(10_000)
  const asked = vi.mocked(window.atril.workspaces.trees).mock.calls.length
  fireEvent.click(within(group(A)).getByRole('button', { name: /^mail/ }))
  await later(0)
  expect(rows(A)).toHaveLength(1)
  expect(window.atril.workspaces.trees).toHaveBeenCalledTimes(asked + 1)
})

it('pressing one shows its folder', async () => {
  await open({ [A]: [tree('mail', 1)] })
  const asked = vi.mocked(window.atril.workspaces.trees)
  const n = asked.mock.calls.length
  const press = async (): Promise<void> => {
    fireEvent.click(within(group(A)).getByRole('button', { name: /^mail/ }))
    await later(0)
  }
  await press()
  expect(vi.mocked(window.atril.workspaces.revealTree).mock.calls).toEqual([[A, '/t/mail']])
  expect(asked).toHaveBeenCalledTimes(n)
  vi.mocked(window.atril.workspaces.revealTree).mockResolvedValue(false)
  asked.mockResolvedValue({})
  await press()
  expect(asked).toHaveBeenCalledTimes(n + 1)
  expect(group(A)).toBeNull()
})
