// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { turn } from '../../../test/wait'
import type { MrItem, MrLists } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, repoId: string, more: object = {}) => ({ ...workspace(id, `b-${id}`, true), repoId, title, ...more })
const mr = (n: number, project: string, branch: string, more: Partial<MrItem> = {}): MrItem => ({ forge: 'gitlab', url: `https://gitlab.com/${project}/-/merge_requests/${n}`, title: `Title ${n}`, project, author: 'me', branch, updatedAt: '2026-12-01T10:00:00Z', ...more })
const lists = (mine: MrItem[], more: Partial<MrLists> = {}): MrLists => ({ connected: ['gitlab', 'github'], mine, review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...more })
const repo = (id: string, origin?: string) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const, ...(origin && { origin }) })

async function open(mine: MrItem[], o: Options = {}) {
  const api = mockApi(
    {
      repos: [repo('pay', 'gitlab.com/acme/pay'), repo('web', 'github.com/acme/web'), repo('local')],
      workspaces: [work('p', 'Payments', 'pay'), work('s', 'Shop', 'web'), work('l', 'Local', 'local')],
      states: { p: 'working', s: 'working', l: 'working' },
      mrs: lists(mine),
      ...o
    },
    { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' }
  )
  render(<App />)
  await screen.findByRole('article', { name: 'Payments' })
  return api
}
const card = (name: string): HTMLElement | null => screen.getByRole('article', { name }).querySelector<HTMLElement>('.bt-mr')
const shown = (name: string): Promise<HTMLElement> =>
  waitFor(() => {
    expect(card(name)).toBeTruthy()
    return card(name)!
  })
/** Once the lists and the repos have come and been drawn. */
const settled = async (): Promise<void> => {
  await screen.findByRole('button', { name: 'Nueva tarea en pay' })
  await act(turn)
}

it('a work with an MR has a card that says so under its head', async () => {
  // The number is the one its address ends with.
  await open([mr(214, 'Acme2/Pay', 'b-p', { notes: 2, lineNotes: 1, waiting: 2 })], { repos: [repo('pay', 'gitlab.com/acme2/pay'), repo('web'), repo('local')] })
  const it = await shown('Payments')
  expect(it.textContent).toBe('MR !214 creada3 comentarios2 sin contestar')
  expect([it.tagName, it.title, it.querySelector('svg') !== null]).toEqual(['BUTTON', 'Title 214', true])
  expect(it.closest('.bt-head')).toBeTruthy()
})

it('a GitHub one is a PR, with one comment or none said', async () => {
  const gh = (n: number, branch: string, more: Partial<MrItem>): MrItem => mr(n, 'acme/web', branch, { forge: 'github', url: `https://github.com/acme/web/pull/${n}`, ...more })
  await open([gh(7, 'b-s', { notes: 1, waiting: 0 }), mr(8, 'acme/pay', 'b-p', { notes: 0 })])
  expect((await shown('Shop')).textContent).toBe('PR #7 creada1 comentario')
  expect(card('Payments')!.textContent).toBe('MR !8 creada')
})

it('Batuta is there while the lists have not come', async () => {
  await open([], { mrs: new Promise<MrLists>(() => {}) as never })
  await act(turn)
  expect(card('Payments')).toBeNull()
})

it('pressing it opens that MR inside Atril', async () => {
  await open([mr(214, 'acme/pay', 'b-p')])
  await userEvent.setup().click(await shown('Payments'))
  expect(await screen.findByRole('heading', { name: 'Title 214' })).toBeTruthy()
})

it('the branch is not enough: the project has to be its own', async () => {
  await open([mr(1, 'acme/other', 'b-p'), mr(2, 'acme/pay', 'b-s'), mr(3, 'acme/pay', 'b-l'), mr(4, 'acme/pay', 'b-p', { url: 'https://git.acme.dev/acme/pay/-/merge_requests/4' })])
  await settled()
  expect(document.querySelectorAll('.bt-mr')).toHaveLength(0)
  expect(within(screen.getByRole('article', { name: 'Payments' })).queryByText(/creada/)).toBeNull()
})

it('of two on one branch, the one updated last', async () => {
  await open([mr(1, 'acme/pay', 'b-p'), mr(2, 'acme/pay', 'b-p', { updatedAt: '2026-12-02T10:00:00Z' }), mr(3, 'acme/pay', 'b-p', { updatedAt: '2026-11-02T10:00:00Z' })])
  expect((await shown('Payments')).textContent).toBe('MR !2 creada')
  expect(document.querySelectorAll('.bt-mr')).toHaveLength(1)
})

it('a review and a merged work have none, nor does one in the lists of others', async () => {
  const theirs = mr(5, 'acme/web', 'b-s')
  await open([], {
    workspaces: [work('p', 'Payments', 'pay', { mode: 'review' }), work('s', 'Shop', 'web'), work('m', 'Merged', 'pay', { merged: true })],
    mrs: lists([mr(1, 'acme/pay', 'b-p'), mr(2, 'acme/pay', 'b-m')], { review: [theirs], following: [theirs] })
  })
  await settled()
  expect(document.querySelectorAll('.bt-mr')).toHaveLength(0)
})

it('the card wraps, is never cut and takes its colour from a token', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const rule = /\n\.bt-mr \{[^}]*\}/.exec(css)?.[0] ?? ''
  expect(rule).toContain('flex-wrap: wrap;')
  expect(rule).toContain('var(--face-violet)')
  expect(rule).not.toMatch(/#[0-9a-f]{3}|rgba?\(|ellipsis|nowrap/i)
})

it('the lists are read again when an agent stops, and only on Batuta', async () => {
  const api = await open([])
  await settled()
  const list = vi.mocked(window.atril.mr.list)
  // Nobody has stopped yet: they are read once, on arriving.
  expect(list).toHaveBeenCalledTimes(1)
  const reads = async (what: () => void): Promise<number> => {
    const before = list.mock.calls.length
    act(what)
    await act(turn)
    return list.mock.calls.length - before
  }
  list.mockResolvedValue(lists([mr(214, 'acme/pay', 'b-p')]))
  expect(await reads(() => api.pushState('p', 'done'))).toBe(1)
  expect((await shown('Payments')).textContent).toBe('MR !214 creada')
  // One that stops while they are read has them read once more afterwards.
  act(() => (api.pushState('p', 'working'), api.pushState('s', 'working')))
  let go: (v: MrLists) => void = () => {}
  list.mockImplementationOnce(() => new Promise((r) => (go = r)))
  expect(await reads(() => api.pushState('p', 'done'))).toBe(1)
  expect(await reads(() => api.pushState('s', 'done'))).toBe(0)
  expect(await reads(() => go(lists([mr(214, 'acme/pay', 'b-p')])))).toBe(1)
  // Not when one begins, nor when one that was stopped changes.
  expect(await reads(() => api.pushState('p', 'needs-you'))).toBe(0)
  expect(await reads(() => api.pushState('p', 'working'))).toBe(0)
  await userEvent.setup().click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name: 'Ajustes' }))
  expect(await reads(() => api.pushState('p', 'done'))).toBe(0)
})
