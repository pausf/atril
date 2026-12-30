// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileChange, FlowStage, WorkspaceView, WorkTree } from '../../preload/api'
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

async function open(selected: string | null, trees: WorkTree[] = [], files: FileChange[] | null = null, more: Partial<WorkspaceView> = {}, slim: boolean | undefined = false) {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  mockApi({ flows: { [A]: flow } } as never, { tutorialSeen: true, theme: 'auto', folded: { works: slim } })
  window.atril.workspaces.trees = async () => ({ [A]: trees })
  window.atril.workspaces.revealTree = vi.fn(async () => true)
  window.atril.activity.latest = async () => ({ [A]: { at: T0 / 1000 - 240, text: 'Edita cart.ts' } }) as never
  window.atril.flow.get = async (id) => (id === A ? flow : null)
  const calls = { open: vi.fn(), more: vi.fn() }
  const works = [{ ...workspace(A, 'feat/cart'), title: 'El carrito', repoId: 'shop-web', jiraKey: 'WEB-1', ...more }, { ...workspace(B, 'feat/mail'), repoId: 'orders-api' }]
  render(
    <UiProvider>
      <Works works={works} states={{ [A]: 'working', [B]: 'needs-you' }} selected={selected} files={files} onOpen={calls.open} onNew={calls.more} projects={<button type="button">P</button>} />
    </UiProvider>
  )
  await act(async () => void (await vi.advanceTimersByTimeAsync(10)))
  return { user, ...calls }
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
  expect([card(B).className.includes('you'), text(B, '.wk-foot b'), card(B).querySelector('.wk-trees')]).toEqual([true, 'te necesita', null])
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
  await user.click(within(card(A)).getByRole('button', { name: 'Nueva tarea en shop-web' }))
  expect(more).toHaveBeenCalledExactlyOnceWith('shop-web')
})

it('the works fold into one line', async () => {
  const { user } = await open(A, [tree('one', 1)], [file('a.ts', 2, 1)], {}, undefined)
  const button = (): HTMLElement => screen.getByRole('button', { name: 'Trabajos con detalle' })
  expect([button().getAttribute('aria-expanded'), document.querySelector('.slim')]).toEqual(['true', null])
  await user.click(button())
  expect(button().getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('.works')!.className).toBe('works slim')
  expect(card(A).textContent).toBe('El carritotrabajando')
  await user.click(button())
  expect(card(A).querySelector('.wk-trees')).toBeTruthy()
})

it('in one line the name has the room', async () => {
  await open(A, [], null, {}, true)
  expect(card(A).querySelector<HTMLElement>('.wk-open')!.title).toMatch(/ · trabajando$/)
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const rule = (sel: string): string => css.split(`\n${sel} {`)[1]?.split('}')[0] ?? ''
  expect(rule('.slim .wk .wk-foot')).toMatch(/position: absolute;\s*clip-path: inset\(50%\)/)
  expect(css).toContain('.docked:has(.wk.on) .center:not(.overview) .whead {')
})

it('the open one says how it was started', async () => {
  await open(A, [], null, { auto: true, model: 'opus', mode: 'review' })
  expect(text(A, '.wk-ways')).toBe('Revisión · opus · Auto')
  expect(card(B).querySelector('.wk-ways')).toBeNull()
  cleanup()
  await open(A, [], null, { model: 'default', talk: true, mode: 'review' })
  expect(card(A).querySelector('.wk-ways')).toBeNull()
  cleanup()
  await open(B, [], null, { auto: true })
  expect(document.querySelector('.wk-ways')).toBeNull()
})
