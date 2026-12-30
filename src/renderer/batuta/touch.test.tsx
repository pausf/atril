// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityLine, AgentWait, JiraIssue, SubagentEntry } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { TALK_MS } from './talks'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const now = (): number => Math.floor(Date.now() / 1000)
const sub = (id: string, description: string, more: Partial<SubagentEntry> = {}): SubagentEntry => ({ id, type: 'general-purpose', description, startedAt: now() - 60, ...more })
const work = (id: string, title: string, repoId: string, more: object = {}) => ({ ...workspace(id, `b-${id}`, true), repoId, title, ...more })
const told = (text: string, to: ActivityLine['to'], more: Partial<ActivityLine> = {}): ActivityLine => ({ at: now(), kind: 'tells', text: `Le dice a otro agente: ${text}`, to, ...more })
const asks = (question: string, since: number): AgentWait => ({ kind: 'question', since, next: 0, idle: false, questions: [{ question, header: '', multiSelect: false, options: [{ label: 'Yes', description: '' }, { label: 'No', description: '' }] }] })
async function open(o: Options = {}) {
  // jsdom has no layout: every card is somewhere on a screen that holds it.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const place = this.closest('[data-end]')?.getAttribute('data-end')
    const n = place && this.hasAttribute('data-end') ? 1 + ['p', 'p/p1', 's', 's/s1'].indexOf(place) : 0
    return (n ? new DOMRect(n * 100, n * 100, 60, 40) : new DOMRect(0, 0, 1000, 800)) as DOMRect
  })
  const api = mockApi(
    {
      repos: ['pay', 'sales', 'empty'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })),
      workspaces: [work('p', 'Payments', 'pay'), work('s', 'Sales', 'sales')],
      states: { p: 'working', s: 'working' },
      subagents: { p: [sub('p1', 'Refunds')], s: [sub('s1', 'Prices')] },
      ...o
    },
    { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' }
  )
  render(<App />)
  await screen.findByRole('article', { name: 'Sales' })
  return api
}
const all = (what: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(what)]
const at = (place: string): HTMLElement => document.querySelector<HTMLElement>(`[data-end="${place}"]`)!
const css = readFileSync('src/renderer/styles.css', 'utf8')

it('who is told something shines as it gets there', async () => {
  const api = await open()
  await waitFor(() => expect(at('s/s1')).toBeTruthy())
  const shining = (): (string | undefined)[] => all('.told').map((e) => e.dataset['end'])
  expect(shining()).toEqual([])
  act(() => api.pushActivity('p', [told('The tax goes apart.', { work: 's', sub: 's1' }, { by: 'p1' })]))
  expect(shining()).toEqual(['s/s1'])
  act(() => api.pushActivity('s', [told('Fine.', { work: 'p' })]))
  expect(shining()).toEqual(['p', 's/s1'])
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  expect(shining()).toEqual([])
  expect(css).toMatch(/\.bt-sub\.told,\s*\.bt-head\.told \{\s*animation: none;/)
})

it('a message waits while it is looked at and opens who has it', async () => {
  const api = await open()
  const bubble = (): HTMLElement | null => document.querySelector('.bt-flights button')
  act(() => api.pushActivity('p', [told('The tax goes apart.', { work: 's' })]))
  act(() => vi.advanceTimersByTime(TALK_MS - 2000))
  fireEvent.pointerEnter(bubble()!)
  expect([bubble()!.className, document.querySelector('.bt-talk')!.getAttribute('class'), at('s').className]).toEqual(['held', 'bt-talk held', 'bt-head told held'])
  act(() => vi.advanceTimersByTime(TALK_MS))
  expect(bubble()).toBeTruthy()
  // Let go, it has what it had left.
  fireEvent.pointerLeave(bubble()!)
  expect(bubble()!.className).toBe('')
  act(() => vi.advanceTimersByTime(1800))
  expect(bubble()).toBeTruthy()
  act(() => vi.advanceTimersByTime(400))
  expect(bubble()).toBeNull()
  // The card's own, by the keyboard too; it never stays for ever.
  act(() => api.pushActivity('p', [told('Look at refund.ts.', { work: 's' })]))
  const words = within(at('p')).getByRole('button', { name: 'a Sales Look at refund.ts.' })
  act(() => words.focus())
  expect(bubble()!.className).toBe('held')
  act(() => words.blur())
  expect(bubble()!.className).toBe('')
  fireEvent.pointerEnter(words)
  act(() => vi.advanceTimersByTime(59_000))
  expect(bubble()).toBeTruthy()
  act(() => vi.advanceTimersByTime(1500))
  expect(bubble()).toBeNull()
  // The next one is not held by the last.
  act(() => api.pushActivity('p', [told('Done.', { work: 's' })]))
  expect(bubble()!.className).toBe('')
  fireEvent.click(bubble()!)
  expect(document.querySelector('.rail [aria-current]')!.textContent).toBe('Trabajo')
  expect(await screen.findByRole('heading', { name: /Sales/ })).toBeTruthy()
  expect(css).toMatch(/\.bt-flights \.held,\s*\.bt-work \.told\.held,\s*\.bt-talk\.held,\s*\.bt-talk\.held path \{\s*animation-play-state: paused;/)
})

it('a card says whom it has talked with', async () => {
  const api = await open()
  await waitFor(() => expect(at('p/p1')).toBeTruthy())
  const lines = (): number => all('.bt-was').length
  const says = (place: string): (string | null)[] => [...at(place).querySelectorAll('.bt-with')].map((e) => e.textContent)
  // Old news is no news, but it was said; of two to the same one, the last.
  act(() => api.pushActivity('p', [told('Now apart.', { work: 's', sub: 's1' }, { by: 'p1', at: now() - 500 }), told('Not yet.', { work: 's', sub: 's1' }, { by: 'p1', at: now() - 900 })]))
  act(() => api.pushActivity('s', [told('Thanks.', { work: 'p', sub: 'Refunds' }, { at: now() - 400 })]))
  expect([all('.bt-tells').length, lines()]).toEqual([0, 0])
  const name = within(at('p/p1')).getByRole('button', { name: /Refunds/ })
  expect(name.title).toBe('Refunds: ver con quién ha hablado')
  // Looked at, only its lines; and gone with the pointer, or the focus.
  fireEvent.pointerOver(name)
  expect([lines(), says('p/p1')]).toEqual([2, []])
  fireEvent.pointerOver(at('s/s1'))
  expect(lines()).toBe(1)
  fireEvent.pointerOver(document.querySelector('.bt-cols')!)
  expect(lines()).toBe(0)
  fireEvent.pointerOver(name)
  fireEvent.pointerLeave(document.querySelector('.bt-cols')!)
  expect(lines()).toBe(0)
  act(() => name.focus())
  expect(lines()).toBe(2)
  act(() => name.blur())
  expect(lines()).toBe(0)
  // Pressed, it stays and says it; pressed again, no more.
  fireEvent.click(name)
  expect([lines(), says('p/p1'), name.getAttribute('aria-pressed')]).toEqual([2, ['a Prices Now apart.', 'de Sales Thanks.'], 'true'])
  fireEvent.click(name)
  expect([lines(), says('p/p1'), name.getAttribute('aria-pressed')]).toEqual([0, [], 'false'])
  act(() => api.pushSubagents('s', [sub('s1', 'Prices'), sub('s2', 'Quiet')]))
  fireEvent.click(await within(document.querySelector<HTMLElement>('[data-col="sales"]')!).findByRole('button', { name: 'Quiet' }))
  expect([lines(), says('s/s2')]).toEqual([0, ['Todavía no ha hablado con nadie']])
})

it('a number goes to what each one asks', async () => {
  const waits: Record<string, AgentWait> = { p: asks('Which tax?', 9), s: asks('Which price?', 5) }
  await open({ states: { p: 'needs-you', s: 'needs-you' }, nextup: [{ kind: 'agent', id: 's' }, { kind: 'agent', id: 'p' }] as Options['nextup'], waits } as Options)
  await screen.findAllByText('Which price?')
  await screen.findAllByText('Which tax?')
  const numbers = (): (string | null | undefined)[] => ['Payments', 'Sales'].map((n) => screen.getByRole('article', { name: n }).querySelector('.bt-nth')?.textContent)
  // The one that has waited longest is the first, wherever its column is.
  await waitFor(() => expect(numbers()).toEqual(['2', '1']))
  expect(all('.bt-nth')[0]!.title).toBe('Pulsa 2 para ir a ella')
  const where = (): string | null | undefined => document.activeElement!.closest('article')?.getAttribute('aria-label')
  const press = (key: string, more: object = {}): void => void fireEvent.keyDown(document.activeElement!, { key, ...more })
  press('3')
  press('1', { metaKey: true })
  press('1', { ctrlKey: true })
  press('1', { altKey: true })
  expect(where()).toBeUndefined()
  press('1')
  expect([where(), document.activeElement!.closest('.ask') !== null]).toEqual(['Sales', true])
  expect(document.activeElement!.getAttribute('aria-label')).toBe('Yes')
  // Still down, or pressed again, it answers nothing; the next number goes on, and one of nobody does nothing.
  press('1', { repeat: true })
  expect(window.atril.status.answer).not.toHaveBeenCalled()
  press('1')
  press('3')
  expect(where()).toBe('Sales')
  press('2')
  expect(where()).toBe('Payments')
  expect(window.atril.status.answer).not.toHaveBeenCalled()
  // Once another key moves in it, a digit is an answer, as it always was.
  press('Tab')
  press('2')
  expect(window.atril.status.answer).toHaveBeenCalledWith('p', { option: 1, question: 0 })
  // In the box it is a word.
  const box = document.querySelector<HTMLElement>('.bt-foot textarea')!
  act(() => box.focus())
  press('1')
  expect(document.activeElement).toBe(box)
})

it('a question says what happens without an answer', async () => {
  const waits: Record<string, AgentWait> = { p: asks('Which tax?', 9), s: { kind: 'done', since: 5, next: 0, idle: false, questions: [] } as unknown as AgentWait }
  const api = await open({ states: { p: 'needs-you', s: 'needs-you' }, waits } as Options)
  await screen.findAllByText('Which tax?')
  const says = (): (string | null)[] => all('.bt-else').map((e) => e.textContent)
  // One that has finished waits for nothing.
  await waitFor(() => expect(says()).toEqual(['Si no contestas, se queda esperando; su subagente sigue.']))
  act(() => api.pushSubagents('p', [sub('p1', 'Refunds'), sub('p2', 'Taxes'), sub('p3', 'Old', { endedAt: now() - 90 })]))
  expect(says()).toEqual(['Si no contestas, se queda esperando; sus 2 subagentes siguen.'])
  act(() => api.pushSubagents('p', []))
  expect(says()).toEqual(['Si no contestas, se queda esperando y no hace nada más.'])
})

const issue = (key: string, more: Partial<JiraIssue> = {}): JiraIssue => ({ key, summary: `Do ${key}`, type: 'Task', status: 'To do', statusId: '1', project: key.split('-')[0]!, components: [], group: 'todo', ...more })
const hold = { dataTransfer: { setData: () => {}, types: [] } }
const col = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-col="${id}"]`)!
const can = (): (string | undefined)[] => all('.bt-col.can').map((e) => e.dataset['col'])

it('a task is started by leaving it on its project', async () => {
  const proposal = { command: 'claude', repoId: 'pay', branch: 'PF-1' }
  const api = await open({ issues: [issue('PF-1', { repoId: 'pay' }), issue('PF-2', { repoId: 'empty' }), issue('PF-3'), issue('PF-4', { workspaceId: 'x' }), issue('PF-5', { repoId: 'pay' })], workspaces: [work('p', 'Payments', 'pay'), work('s', 'Sales', 'sales'), work('m', 'Done', 'sales', { jiraKey: 'PF-5', merged: true })], proposal } as Options)
  const top = await screen.findByRole('button', { name: 'Por empezar 3' })
  const tray = screen.getByRole('complementary', { name: 'Por empezar' })
  expect([top.getAttribute('aria-expanded'), within(tray).queryAllByRole('listitem').length]).toEqual(['false', 0])
  fireEvent.click(top)
  const [one, two, three] = within(tray).getAllByRole('listitem') as [HTMLElement, HTMLElement, HTMLElement]
  expect([one, two, three].map((e) => e.querySelector('.bt-key')!.textContent)).toEqual(['PF-1 · pay', 'PF-2 · empty', 'PF-3'])
  expect(can()).toEqual([])
  // Only its project takes it.
  fireEvent.dragStart(one, hold)
  expect(can()).toEqual(['pay'])
  expect([fireEvent.dragOver(col('sales')), fireEvent.dragOver(col('pay')), fireEvent.dragOver(document.querySelector('.bt-cols')!)]).toEqual([true, false, true])
  fireEvent.drop(col('sales'))
  expect(can()).toEqual([])
  expect(api.jira.proposeStart).not.toHaveBeenCalled()
  // One with nothing going on has a place meanwhile.
  fireEvent.dragStart(two, hold)
  expect([can(), col('empty').textContent]).toEqual([['empty'], 'Suéltala aquí para empezarla en empty'])
  fireEvent.dragEnd(two)
  expect(can()).toEqual([])
  fireEvent.dragStart(one, hold)
  fireEvent.drop(within(col('pay')).getByRole('article'))
  await waitFor(() => expect(api.jira.start).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-1', repoId: 'pay' })))
  // It stays on Batuta.
  expect(document.querySelector('.rail [aria-current]')!.textContent).toBe('Batuta')
  // With no project, it gets the one it is left on.
  expect(within(three).queryByRole('button', { name: /Empezar/ })).toBeNull()
  fireEvent.dragStart(three, hold)
  expect(can()).toEqual(['pay', 'sales'])
  const list = { issues: [issue('PF-3', { repoId: 'sales' })], groups: [{ id: 'todo' as const, title: '', folded: false, keys: ['PF-3'] }] }
  vi.mocked(api.jira.place).mockResolvedValueOnce({ list } as never)
  await waitFor(() => expect(within(tray).queryByText('Empezando…')).toBeNull())
  fireEvent.drop(col('sales'))
  await waitFor(() => expect(api.jira.start).toHaveBeenCalledTimes(2))
  expect(api.jira.place).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-3' }), 'sales')
})

it('a task is started with its button, and says what went wrong', async () => {
  const api = await open({ issues: [issue('PF-1', { repoId: 'pay' }), issue('PF-3')], proposal: { command: 'claude', repoId: 'pay', branch: 'PF-1' } } as Options)
  fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 2' }))
  const button = screen.getByRole('button', { name: 'Empezar PF-1' })
  let go: (v: unknown) => void = () => {}
  vi.mocked(api.jira.start).mockImplementationOnce(() => new Promise((r) => (go = r as never)))
  fireEvent.click(button)
  await waitFor(() => expect(button.textContent).toBe('Empezando…'))
  expect([(button as HTMLButtonElement).disabled, button.closest('li')!.getAttribute('draggable')]).toEqual([true, 'false'])
  await act(async () => go({ error: 'The branch exists.' }))
  const problem = await within(button.closest('li')!).findByRole('alert')
  expect(problem.textContent).toContain('The branch exists.')
  expect(button.textContent).toBe('Empezar')
  vi.mocked(api.jira.start).mockRejectedValueOnce(new Error('gone'))
  fireEvent.click(button)
  await waitFor(() => expect(within(button.closest('li')!).getByRole('alert').textContent).toContain('gone'))
  // One that cannot be given its project says so, and starts nothing.
  const loose = screen.getByText('Do PF-3').closest('li')!
  for (const no of [() => vi.mocked(api.jira.place).mockResolvedValueOnce({ error: 'not kept' }), () => vi.mocked(api.jira.place).mockRejectedValueOnce(new Error('not kept'))]) {
    no()
    fireEvent.dragStart(loose, hold)
    expect(within(loose).queryByRole('alert')).toBeNull()
    fireEvent.drop(col('sales'))
    const said = await within(loose).findByRole('alert')
    expect(said.textContent).toContain('No he podido darle ese proyecto.')
    expect(said.textContent).toContain('not kept')
  }
  expect(api.jira.start).toHaveBeenCalledTimes(2)
  fireEvent.click(within(within(loose).getByRole('alert')).getByRole('button', { name: /Cerrar/ }))
  expect(within(loose).queryByRole('alert')).toBeNull()
  fireEvent.click(within(loose).getByRole('button', { name: 'Elegir proyecto' }))
  expect(document.querySelector('.rail [aria-current]')!.textContent).toBe('Tareas')
})
