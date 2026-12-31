// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, FileChange, FlowStage, WorkspaceView, WorkTree } from '../../preload/api'
import { mockApi, workspace } from '../mockApi'
import { UiProvider } from '../ui'
import { Works } from './Works'

const A = 'aaaaaaa1'
const B = 'aaaaaaa2'
const T0 = new Date('2026-12-30T10:00:00').getTime()
beforeEach(() => void vi.useFakeTimers({ now: T0, shouldAdvanceTime: true }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const tree = (name: string, min: number, over: Partial<WorkTree> = {}): WorkTree => ({ path: `/t/${name}`, name, finished: false, at: T0 / 1000 - min * 60, ...over })
const flow: FlowStage = { stage: 'build', change: 'cart', others: [], checklist: { closed: 1, total: 3 } } as unknown as FlowStage
const file = (path: string, added: number, removed: number): FileChange => ({ path, status: 'M', added, removed })

async function open(selected: string | null, trees: WorkTree[] = [], files: FileChange[] | null = null, more: Partial<WorkspaceView> = {}, slim: boolean | null = false, states: Record<string, AgentState> = { [A]: 'working', [B]: 'needs-you' }) {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  const { ui: kept } = mockApi({ flows: { [A]: flow } } as never, { tutorialSeen: true, theme: 'auto', folded: slim === null ? {} : { works: slim } })
  const ask = vi.fn(async () => ({ [A]: trees }))
  window.atril.workspaces.trees = ask
  window.atril.workspaces.revealTree = vi.fn(async () => true)
  window.atril.activity.latest = async () => ({ [A]: { at: T0 / 1000 - 240, text: 'Edita cart.ts' }, [B]: { at: T0 / 1000 - 60, text: 'Lee mail.ts' } }) as never
  window.atril.flow.get = async (id) => (id === A ? flow : states[B] === 'done' ? ({ stage: 'landed' } as FlowStage) : null)
  const calls = { open: vi.fn(), more: vi.fn() }
  const works = [{ ...workspace(A, 'feat/cart'), title: 'El carrito', repoId: 'shop-web', jiraKey: 'WEB-1', ...more }, { ...workspace(B, 'feat/mail'), repoId: 'orders-api' }]
  const ui = (at: string | null, list = works) => (
    <UiProvider>
      <Works works={list} states={states} selected={at} files={files} onOpen={calls.open} onNew={calls.more} projects={<button type="button">P</button>} />
    </UiProvider>
  )
  const { rerender } = render(ui(selected))
  await act(async () => void (await vi.advanceTimersByTimeAsync(10)))
  return { user, ask, kept, works, again: (at: string | null, list = works) => rerender(ui(at, list)), ...calls }
}
const card = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-work=${id}]`)!
const text = (id: string, at: string): string | undefined => card(id).querySelector(at)?.textContent ?? undefined

it('each work says what it is and how it goes', async () => {
  const { user, ...on } = await open(null, [tree('one', 1), tree('two', 2)])
  expect([text(A, '.wk-of'), text(A, '.wk-open'), text(A, '.wk-branch span:not(.wk-of)'), text(A, '.wk-trees > p'), text(A, '.wk-foot b')]).toEqual(['shop-web', 'El carrito', 'feat/cart', '2 worktrees', 'trabajando'])
  expect(text(A, '.wk-says')).toBe('Edita cart.ts')
  expect(text(A, 'time')).toBe('hace 4 min')
  expect(card(A).querySelectorAll('.stp')).toHaveLength(6)
  expect(card(A).className).toContain('run')
  expect([card(B).className, text(B, '.wk-foot b'), card(B).querySelector('.wk-trees')]).toEqual(['wk you', 'te necesita', null])
  // What it asks, not what it last did.
  expect(text(B, '.wk-says')).not.toContain('Lee mail.ts')
  expect([...document.querySelectorAll('.wk-open')].map((b) => b.getAttribute('aria-current'))).toEqual([null, null])
  expect(card(A).querySelector('.wk-new')).toBeNull()
  expect(screen.getByRole('list', { name: 'Trabajos' })).toBeTruthy()
  expect(['Nueva tarea', 'Trabajos con detalle'].map((name) => screen.getByRole('button', { name }).title)).toEqual(['Nueva tarea', 'Trabajos con detalle'])
  expect(screen.getByRole('button', { name: 'Nueva tarea' }).textContent).toBe('Nueva tarea')
  await user.click(screen.getByRole('button', { name: 'feat/mail' }))
  expect(on.open).toHaveBeenCalledExactlyOnceWith(B)
  await user.click(screen.getByRole('button', { name: 'Nueva tarea' }))
  expect(on.more).toHaveBeenCalledExactlyOnceWith()
})

it('the open one has its changes and worktrees', async () => {
  const { user, more } = await open(A, [tree('old', 90), tree('new', 1), tree('done', 5, { finished: true }), tree('parts', 9, { closed: 2, total: 4 })], [file('a.ts', 20, 1), file('b.ts', 1, 3)])
  expect(screen.getByRole('button', { name: 'El carrito' }).getAttribute('aria-current')).toBe('true')
  expect(text(A, '.wk-of')).toBe('shop-web · WEB-1')
  expect(text(A, '.wk-lines')).toBe('+21 −4')
  const rows = [...card(A).querySelectorAll('.wk-tree')].map((r) => `${r.querySelector('b')!.textContent}: ${r.querySelector('small')!.textContent}`)
  expect(rows).toEqual(['new: hace 1 min', 'done: Terminado', 'parts: 2 de 4 partes'])
  expect(text(A, '.wk-trees > p')).toBe('4 worktrees')
  expect(text(A, '.wk-trees > small')).toBe('1 más')
  await user.click(within(card(A)).getByRole('button', { name: /^done/ }))
  expect(card(A).querySelectorAll('.wk-trees')).toHaveLength(1)
  expect(window.atril.workspaces.revealTree).toHaveBeenCalledWith(A, '/t/done')
  const add = within(card(A)).getByRole('button', { name: 'Nueva tarea en shop-web' })
  expect(add.title).toBe('Nueva tarea en shop-web')
  await user.click(add)
  expect(more).toHaveBeenCalledExactlyOnceWith('shop-web')
})

it('the works fold into one line', async () => {
  const { user, kept } = await open(A, [tree('one', 1)], [file('a.ts', 2, 1)], {}, null)
  const button = (): HTMLElement => screen.getByRole('button', { name: 'Trabajos con detalle' })
  expect(card(A).querySelector('.wk-new')!.getAttribute('aria-label')).toBe('Nueva tarea en shop-web')
  expect([button().getAttribute('aria-expanded'), document.querySelector('.slim')]).toEqual(['true', null])
  await user.click(button())
  expect(button().getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('.works')!.className).toBe('works slim')
  expect([...document.querySelectorAll('.works-more [aria-label]')].map((b) => b.getAttribute('aria-label'))).toEqual(['Nueva tarea', 'Trabajos con detalle'])
  expect(kept.set).toHaveBeenLastCalledWith({ folded: { works: true } })
  expect(card(A).textContent).toBe('El carritotrabajando')
  expect([card(A).querySelector('.wk-new'), screen.getByRole('button', { name: 'Nueva tarea' }).textContent]).toEqual([null, ''])
  await user.click(button())
  expect(card(A).querySelector('.wk-trees')).toBeTruthy()
})

it('in one line the name has the room', async () => {
  await open(A, [], null, {}, true)
  expect(card(A).querySelector<HTMLElement>('.wk-open')!.title).toMatch(/ · trabajando$/)
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const rule = (sel: string): string => css.split(`\n${sel} {`)[1]?.split('}')[0] ?? ''
  expect(rule('.slim .wk .wk-foot')).toMatch(/position: absolute;\s*clip-path: inset\(50%\)/)
  // At least so wide, scrolled when they do not fit, and each state with its shape.
  expect(rule('.slim .wk,\n.slim .wk.on')).toContain('min-width: 150px')
  expect(rule('.slim .wk:is(.you, .unseen) .wk-main::before')).toContain("content: '!'")
  expect(rule('.slim .wk.unseen .wk-main::before')).toContain("content: '✓'")
  expect(rule('.slim .wk.run .wk-main::before')).toContain('background: var(--run)')
  expect(rule('.slim .wk-main::before')).toMatch(/border: 1\.5px[^}]*$/)
  expect(css).toContain('.docked:has(.wk.on) .center:not(.overview) .whead {')
})

it('the open one says how it was started', async () => {
  await open(A, [], null, { auto: true, model: 'opus', mode: 'review' })
  expect(text(A, '.wk-ways')).toBe('Revisión · Opus · Auto')
  expect(card(B).querySelector('.wk-ways')).toBeNull()
  cleanup()
  await open(A, [], null, { model: 'default', talk: true, mode: 'review' })
  expect(card(A).querySelector('.wk-ways')).toBeNull()
  cleanup()
  await open(B, [], null, { auto: true })
  expect(document.querySelector('.wk-ways')).toBeNull()
})

it('what is finished and not looked at is to be reviewed', async () => {
  await open(null, [tree('one', 1)], null, {}, false, { [A]: 'working', [B]: 'done' })
  expect([card(B).className, text(B, '.wk-foot b'), text(B, '.wk-says')]).toEqual(['wk unseen', 'Por revisar', 'Lee mail.ts'])
  expect(text(A, '.wk-trees > p')).toBe('1 worktree')
})

it('as many worktrees as are shown leave none to count, and no change says nothing', async () => {
  await open(A, [tree('one', 1), tree('two', 2), tree('three', 3)], [])
  expect([card(A).querySelectorAll('.wk-tree').length, card(A).querySelector('.wk-trees > small'), card(A).querySelector('.wk-lines')]).toEqual([3, null, null])
})

it('since when goes on counting', async () => {
  await open(null)
  await act(async () => void (await vi.advanceTimersByTimeAsync(61_000)))
  expect(text(A, 'time')).toBe('hace 5 min')
})

it('a worktree that is gone and a new work have them read again', async () => {
  const { user, ask, again, works } = await open(A, [tree('one', 1)])
  const reads = ask.mock.calls.length
  const press = () => user.click(within(card(A)).getByRole('button', { name: /^one/ }))
  const settled = () => act(async () => void (await vi.advanceTimersByTimeAsync(10)))
  await press()
  await settled()
  expect(ask).toHaveBeenCalledTimes(reads)
  vi.mocked(window.atril.workspaces.revealTree).mockResolvedValueOnce(false)
  await press()
  await settled()
  expect(ask).toHaveBeenCalledTimes(reads + 1)
  again(A, [...works, { ...workspace('aaaaaaa3', 'feat/map') }])
  await act(async () => void (await vi.advanceTimersByTimeAsync(10)))
  expect(ask).toHaveBeenCalledTimes(reads + 2)
  // As many as before, and another.
  again(A, [...works, { ...workspace('aaaaaaa4', 'feat/tax') }])
  await settled()
  expect(ask).toHaveBeenCalledTimes(reads + 3)
})

it('the open one is brought into sight', async () => {
  const seen = vi.fn()
  Element.prototype.scrollIntoView = seen
  try {
    const { again } = await open(null)
    expect(seen).not.toHaveBeenCalled()
    again(A)
    again(B)
    expect(seen.mock.calls).toEqual([[{ inline: 'nearest', block: 'nearest' }], [{ inline: 'nearest', block: 'nearest' }]])
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  }
})

it('in one line a work not looked at says it is to be reviewed', async () => {
  await open(null, [], null, {}, true, { [A]: 'working', [B]: 'done' })
  expect(card(B).querySelector('.wk-open')!.getAttribute('title')).toMatch(/· Por revisar$/)
})
