// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActivityLine, AgentWait, JiraIssue, SubagentEntry } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { useNumbers } from './numbers'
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
async function open(o: Options = {}, first = 'Sales') {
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
  await (first ? screen.findByRole('article', { name: first }) : screen.findByText('Nada en marcha'))
  return api
}
const all = (what: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(what)]
const at = (place: string): HTMLElement => document.querySelector<HTMLElement>(`[data-end="${place}"]`)!
const css = readFileSync('src/renderer/styles.css', 'utf8')

it('who is told something shines as it gets there', async () => {
  const api = await open()
  await waitFor(() => expect(at('s/s1')).toBeTruthy())
  const shining = (): (string | undefined)[] => all('.bt-shine').map((e) => e.closest<HTMLElement>('[data-end]')!.dataset['end'])
  expect(shining()).toEqual([])
  act(() => api.pushActivity('p', [told('The tax goes apart.', { work: 's', sub: 's1' }, { by: 'p1' })]))
  expect(shining()).toEqual(['s/s1'])
  act(() => api.pushActivity('s', [told('Fine.', { work: 'p' })]))
  expect(shining()).toEqual(['p', 's/s1'])
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  expect(shining()).toEqual([])
  // A second one to the same card shines too, by itself.
  act(() => api.pushActivity('p', [told('One.', { work: 's' })]))
  const first = document.querySelector('.bt-shine')
  act(() => vi.advanceTimersByTime(7000))
  act(() => api.pushActivity('p', [told('Two.', { work: 's' })]))
  expect([shining(), all('.bt-shine')[0] === first]).toEqual([['s', 's'], true])
  act(() => vi.advanceTimersByTime(TALK_MS - 6900))
  expect(all('.bt-shine').length).toBe(1)
  expect(css).toMatch(/\.bt-shine \{\s*animation: none;/)
})

it('a message waits while it is looked at and opens who has it', async () => {
  const api = await open()
  const bubble = (): HTMLElement | null => document.querySelector('.bt-flights button')
  act(() => api.pushActivity('p', [told('The tax goes apart.', { work: 's' })]))
  act(() => vi.advanceTimersByTime(TALK_MS - 2000))
  expect([bubble()!.tabIndex, document.querySelector('.bt-talk')!.getAttribute('class')]).toEqual([-1, 'bt-talk'])
  expect(bubble()!.style.offsetPath).toMatch(/^path\(.M/)
  fireEvent.pointerEnter(bubble()!)
  expect([bubble()!.className, document.querySelector('.bt-talk')!.getAttribute('class'), document.querySelector('.bt-shine')!.className]).toEqual(['held', 'bt-talk held', 'bt-shine held'])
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
  expect(css).toMatch(/\.bt-flights \.held,\s*\.bt-shine\.held,\s*\.bt-talk\.held,\s*\.bt-talk\.held path \{\s*animation-play-state: paused;/)
})

it('each message is held by itself, for as long as anything looks at it', async () => {
  const api = await open()
  const tell = (...texts: string[]): void => texts.forEach((x) => act(() => api.pushActivity('p', [told(x, { work: 's' })])))
  const words = (x: string): HTMLElement | null => within(at('p')).queryByRole('button', { name: `a Sales ${x}` })
  const held = (): (string | null)[] => all('.bt-flights .held').map((e) => e.textContent)
  tell('A', 'B')
  act(() => words('A')!.focus())
  fireEvent.pointerEnter(words('B')!)
  expect(held()).toEqual(['A', 'B'])
  fireEvent.pointerLeave(words('B')!)
  // The pointer goes, and the focus is still there.
  fireEvent.pointerEnter(words('A')!)
  fireEvent.pointerLeave(words('A')!)
  expect(held()).toEqual(['A'])
  // Newer ones push out another.
  tell('C', 'D', 'E')
  expect(all('.bt-flights button').map((e) => e.textContent)).toEqual(['A', 'C', 'D', 'E'])
  act(() => words('A')!.blur())
  act(() => vi.advanceTimersByTime(TALK_MS + 100))
  expect(words('A')).toBeNull()
  // One that leaves with the focus gives it to its work.
  tell('F')
  act(() => words('F')!.focus())
  act(() => vi.advanceTimersByTime(60_100))
  expect([words('F'), document.activeElement!.className]).toEqual([null, 'bt-name'])
  // A fifth arrives as the first leaves, before anything is drawn again.
  tell('G', 'H', 'I', 'J')
  act(() => vi.advanceTimersByTime(TALK_MS - 100))
  act(() => (api.pushActivity('p', [told('K', { work: 's' })]), void vi.advanceTimersByTime(200)))
  expect(all('.bt-flights button').map((e) => e.textContent)).toEqual(['K'])
  // Within one work its line goes by the edge, held or not.
  act(() => api.pushActivity('p', [told('Mine.', { work: 'p' }, { by: 'p1' })]))
  const mine = all('.bt-flights button').at(-1)!
  fireEvent.pointerEnter(mine)
  expect(mine.className).toBe('edge held')
  // The words on the card open who has it too.
  fireEvent.click(words('K')!)
  expect(await screen.findByRole('heading', { name: /Sales/ })).toBeTruthy()
  // It takes the pointer only while it is seen.
  expect(css).toMatch(/88% \{\s*opacity: 1;\s*pointer-events: auto;/)
})

it('a pointer that leaves just as its message ends breaks nothing', async () => {
  const api = await open()
  await waitFor(() => expect(at('s/s1')).toBeTruthy())
  vi.useFakeTimers()
  const broke = vi.fn((e: ErrorEvent) => e.preventDefault())
  window.addEventListener('error', broke)
  act(() => api.pushActivity('p', [told('Late.', { work: 's' })]))
  const button = all('.bt-flights button')[0]!
  // The time ends and nothing is drawn yet: out of `act`.
  vi.advanceTimersByTime(TALK_MS)
  expect(button.isConnected).toBe(true)
  fireEvent.pointerLeave(button)
  expect(broke).not.toHaveBeenCalled()
  window.removeEventListener('error', broke)
  await act(async () => void (await vi.advanceTimersByTimeAsync(1)))
  expect(all('.bt-flights button')).toEqual([])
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
  expect(all('.bt-was').every((e) => e.getAttribute('d')?.startsWith('M'))).toBe(true)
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
  // The one pressed keeps its lines while another card is looked at; told by its id and by its name, it is one.
  fireEvent.click(name)
  act(() => api.pushActivity('p', [told('Apart, yes.', { work: 's', sub: 'Prices' }, { by: 'p1', at: now() - 300 })]))
  expect([lines(), says('p/p1')]).toEqual([2, ['a Prices Apart, yes.', 'de Sales Thanks.']])
  fireEvent.pointerOver(at('s/s2'))
  expect(lines()).toBe(2)
  // Finished, it can still be pressed, and still says it.
  act(() => name.focus())
  act(() => api.pushSubagents('p', [sub('p1', 'Refunds', { endedAt: now() })]))
  expect([says('p/p1').length, document.activeElement === name]).toEqual([2, true])
  // By its id again, that is the newest.
  act(() => api.pushActivity('p', [told('Apart, at last.', { work: 's', sub: 's1' }, { by: 'p1', at: now() - 200 })]))
  expect(says('p/p1')).toEqual(['de Sales Thanks.', 'a Prices Apart, at last.'])
  fireEvent.click(name)
  expect(says('p/p1')).toEqual([])
  // As old as news can be, it is still shown going.
  vi.setSystemTime(2_000_000_000_000)
  act(() => api.pushActivity('p', [told('Just in time.', { work: 's' }, { at: now() - 4 })]))
  expect(all('.bt-tells').length).toBe(1)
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
  // One of nobody is left to whoever wants it.
  expect(fireEvent.keyDown(document.body, { key: '3' })).toBe(true)
  // Sent to no element, it goes all the same, and nothing else gets it.
  expect(fireEvent.keyDown(document, { key: '1' })).toBe(false)
  expect([where(), document.activeElement!.closest('.ask') !== null]).toEqual(['Sales', true])
  // What only has a digit in its name is no digit.
  for (const key of ['F1', '1\uFE0F\u20E3']) {
    expect(fireEvent.keyDown(document.activeElement!, { key })).toBe(true)
    act(() => (document.activeElement as HTMLElement).blur())
    press('1')
  }
  expect(document.activeElement!.getAttribute('aria-label')).toBe('Yes')
  // Still down, or pressed again, it answers nothing; the next number goes on, and one of nobody does nothing.
  press('1', { repeat: true })
  expect(window.atril.status.answer).not.toHaveBeenCalled()
  press('1')
  press('3')
  // A modifier by itself is no other key: some keyboards need it for a digit.
  for (const key of ['Shift', 'Meta', 'Control', 'Alt', 'AltGraph', 'CapsLock', 'Fn']) press(key)
  press('1', { shiftKey: true })
  press('1', { metaKey: true })
  press('1')
  expect(window.atril.status.answer).not.toHaveBeenCalled()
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

it('the numbers are of those who wait, nine at most, for as long as Batuta is there', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
  const { result, unmount } = renderHook(() => useNumbers(ids, ['gone', 'c']))
  expect(result.current).toEqual({ c: 1, a: 2, b: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9 })
  // With no question to answer, it goes to See its conversation.
  const card = document.body.appendChild(document.createElement('div'))
  card.innerHTML = '<div class="bt-work" data-work="c"><button class="bt-see">See</button></div>'
  const see = card.querySelector('button')!
  expect(fireEvent.keyDown(document.body, { key: '1' })).toBe(false)
  expect(document.activeElement).toBe(see)
  see.blur()
  unmount()
  expect(fireEvent.keyDown(document.body, { key: '1' })).toBe(true)
  expect(document.activeElement).toBe(document.body)
  card.remove()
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
  // A permission waits as a question does.
  cleanup()
  await open({ states: { p: 'needs-you' }, subagents: {}, waits: { p: { kind: 'permission', since: 6, next: 0, idle: false, questions: [], permission: { tool: 'Bash', summary: 'ls' } } } } as unknown as Options)
  await waitFor(() => expect(says()).toEqual(['Si no contestas, se queda esperando y no hace nada más.']))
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
  expect([one.getAttribute('draggable'), all('.bt-places').length]).toEqual(['true', 0])
  // What goes with it is its title.
  const setData = vi.fn()
  fireEvent.dragStart(one, { dataTransfer: { setData, types: [] } })
  expect(setData).toHaveBeenCalledWith('text/plain', 'Do PF-1')
  // Only its project takes it.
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
  // Outside every column, one with no project is not taken.
  fireEvent.dragStart(three, hold)
  const outside = document.querySelector('.bt-cols')!
  expect([fireEvent.dragOver(outside), fireEvent.drop(outside)]).toEqual([true, true])
  expect(api.jira.place).not.toHaveBeenCalled()
  fireEvent.dragStart(one, hold)
  expect(fireEvent.drop(within(col('pay')).getByRole('article'))).toBe(false)
  await waitFor(() => expect(api.jira.start).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-1', repoId: 'pay' })))
  // It stays on Batuta.
  expect(document.querySelector('.rail [aria-current]')!.textContent).toBe('Batuta')
  // With no project, it gets the one it is left on.
  expect(within(three).queryByRole('button', { name: /Empezar/ })).toBeNull()
  fireEvent.dragStart(three, hold)
  expect(can()).toEqual(['pay', 'sales', 'empty'])
  const list = { issues: [issue('PF-3', { repoId: 'sales' })], groups: [{ id: 'todo' as const, title: '', folded: false, keys: ['PF-3'] }] }
  vi.mocked(api.jira.place).mockResolvedValueOnce({ list } as never)
  await waitFor(() => expect(within(tray).queryByText('Empezando…')).toBeNull())
  // No button was pressed, so the focus is not moved.
  expect(document.activeElement).toBe(document.body)
  fireEvent.drop(col('sales'))
  // Meanwhile no other can begin.
  expect(three.getAttribute('draggable')).toBe('false')
  await waitFor(() => expect(api.jira.start).toHaveBeenCalledTimes(2))
  expect((await within(tray).findByRole('status')).textContent).toBe('Las tareas de PF irán a sales.')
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
  // Said once, under its task, with nothing to unfold.
  expect([screen.getAllByRole('alert').length, problem.querySelector('details')]).toEqual([1, null])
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

it('with nothing going on a task has where to be left, and what fails once it runs is said', async () => {
  const proposal = { command: 'claude', repoId: 'pay', branch: 'PF-1' }
  const api = await open({ workspaces: [], states: {}, subagents: {}, issues: [issue('PF-1', { repoId: 'pay' }), issue('PF-3')], proposal } as Options, '')
  fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 2' }))
  const [one, loose] = screen.getAllByRole('listitem').filter((e) => e.closest('.bt-tray')) as [HTMLElement, HTMLElement]
  fireEvent.dragStart(loose, hold)
  expect(can()).toEqual(['pay', 'sales', 'empty'])
  fireEvent.dragEnd(loose)
  expect(screen.getByText('Nada en marcha')).toBeTruthy()
  fireEvent.dragStart(one, hold)
  expect(can()).toEqual(['pay'])
  fireEvent.dragEnd(one)
  // Its work is there and Jira was not told: its row has gone, and the words have not.
  vi.mocked(api.jira.start).mockResolvedValueOnce({ workspace: work('n', 'New', 'pay', { jiraKey: 'PF-1' }), transitionError: 'Jira did not move it.' } as never)
  vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue([work('n', 'New', 'pay', { jiraKey: 'PF-1' })])
  const button = within(one).getByRole('button', { name: 'Empezar PF-1' })
  act(() => button.focus())
  fireEvent.click(button)
  const tray = screen.getByRole('complementary', { name: 'Por empezar' })
  expect((await within(tray).findByRole('alert')).textContent).toContain('PF-1: El trabajo está en marcha, pero jira did not move it.')
  expect(within(tray).queryByText('Do PF-1')).toBeNull()
  expect(within(tray).getByRole('alert').querySelector('details')).toBeNull()
  expect(within(tray).getByText('Arrastra una a su proyecto, o pulsa Empezar.')).toBeTruthy()
  // The button went, and the focus is not lost.
  await waitFor(() => expect(document.activeElement!.className).toBe('bt-tray-top'))
})

it('a task started from Batuta leaves the open work open', async () => {
  const rail = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))
  const opened = (): string | null | undefined => document.querySelector('.one-work h1')?.textContent
  for (const note of [undefined, 'That branch exists.']) {
    const api = await open({ workspaces: [work('p', 'Payments', 'pay'), work('s', 'Sales', 'sales'), work('started1', 'Started', 'pay')], issues: [issue('PF-1', { repoId: 'pay' })], proposal: { command: 'claude', repoId: 'pay', branch: 'PF-1', ...(note && { note }) } } as Options)
    fireEvent.click(within(screen.getByRole('article', { name: 'Sales' })).getByRole('button', { name: 'Sales' }))
    expect(opened()).toBe('Sales')
    rail('Batuta')
    fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 1' }))
    const lists = vi.spyOn(window.atril.workspaces, 'list')
    fireEvent.click(screen.getByRole('button', { name: 'Empezar PF-1' }))
    if (note) {
      const go = await within(await screen.findByRole('dialog')).findByRole<HTMLButtonElement>('button', { name: /^Empezar/ })
      await waitFor(() => expect(go.disabled).toBe(false))
      fireEvent.click(go)
    }
    await waitFor(() => expect(api.jira.start).toHaveBeenCalled())
    await waitFor(() => expect(lists).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await act(async () => void (await vi.advanceTimersByTimeAsync(1)))
    expect([document.querySelector('.rail [aria-current]')!.textContent, opened()]).toEqual(['Batuta', 'Sales'])
    cleanup()
  }
})

const none = { issues: [], groups: [] }
/** Tasks reads its list again, and finds nothing left to do. */
const emptied = async (): Promise<void> => {
  vi.spyOn(window.atril.jira, 'inbox').mockResolvedValue(none as never)
  await act(async () => void (await vi.advanceTimersByTimeAsync(5 * 60_000)))
}

it('nothing is started twice, and what was said goes when another begins', async () => {
  const api = await open({ issues: [issue('PF-1', { repoId: 'pay' }), issue('PF-3')], proposal: { command: 'claude', repoId: 'pay', branch: 'PF-1' } } as Options)
  const top = await screen.findByRole('button', { name: 'Por empezar 2' })
  expect(screen.getByRole('complementary', { name: 'Por empezar' }).className).toBe('bt-tray')
  fireEvent.click(top)
  const button = screen.getByRole('button', { name: 'Empezar PF-1' })
  const loose = screen.getByText('Do PF-3').closest('li')!
  vi.mocked(api.jira.start).mockResolvedValueOnce({ error: 'The branch exists.' })
  fireEvent.click(button)
  await within(button.closest('li')!).findByRole('alert')
  const list = { issues: [issue('PF-1', { repoId: 'pay' }), issue('PF-3', { repoId: 'sales' })], groups: [{ id: 'todo' as const, title: '', folded: false, keys: ['PF-1', 'PF-3'] }] }
  vi.mocked(api.jira.place).mockResolvedValueOnce({ list } as never)
  vi.mocked(api.jira.start).mockResolvedValueOnce({ error: 'Not now.' })
  fireEvent.dragStart(loose, hold)
  fireEvent.drop(col('sales'))
  await within(loose).findByRole('alert')
  // The list is the one that came with its project.
  expect(loose.querySelector('.bt-key')!.textContent).toBe('PF-3 · sales')
  expect(screen.getByRole('status').textContent).toBe('Las tareas de PF irán a sales.')
  let go: (v: unknown) => void = () => {}
  vi.mocked(api.jira.start).mockImplementationOnce(() => new Promise((r) => (go = r as never)))
  act(() => button.focus())
  fireEvent.click(button)
  await waitFor(() => expect(button.textContent).toBe('Empezando…'))
  expect([screen.queryByRole('alert'), screen.queryByRole('status')]).toEqual([null, null])
  // One dragged meanwhile is not begun, nor given a project.
  fireEvent.dragStart(loose, hold)
  await act(async () => void fireEvent.drop(col('sales')))
  expect([button.textContent, vi.mocked(api.jira.place).mock.calls.length]).toEqual(['Empezando…', 1])
  // Who has gone to write stays there.
  const box = document.querySelector<HTMLElement>('.bt-foot textarea')!
  act(() => box.focus())
  await act(async () => go({ error: 'No.' }))
  await waitFor(() => expect(button.textContent).toBe('Empezar'))
  expect(document.activeElement).toBe(box)
})

it('with no task left there is no tray, unless something has to be said', async () => {
  const api = await open({ issues: [issue('PF-1', { repoId: 'pay' })], proposal: { command: 'claude', repoId: 'pay', branch: 'PF-1' } } as Options)
  fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 1' }))
  let fail: (e: Error) => void = () => {}
  vi.mocked(api.jira.start).mockImplementationOnce(() => new Promise((_, no) => (fail = no)))
  fireEvent.click(screen.getByRole('button', { name: 'Empezar PF-1' }))
  await emptied()
  await act(async () => fail(new Error('gone')))
  const said = await screen.findByRole('alert')
  expect(said.querySelector('code')!.textContent).toBe('gone')
  expect(screen.queryByText('Arrastra una a su proyecto, o pulsa Empezar.')).toBeNull()
  fireEvent.click(within(said).getByRole('button', { name: /Cerrar/ }))
  expect(screen.queryByRole('complementary', { name: 'Por empezar' })).toBeNull()
})

it('a task that leaves with nowhere to put the focus breaks nothing', async () => {
  const api = await open({ workspaces: [], states: {}, subagents: {}, issues: [issue('PF-1', { repoId: 'pay' })], proposal: { command: 'claude', repoId: 'pay', branch: 'PF-1' } } as Options, '')
  fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 1' }))
  let go: (v: unknown) => void = () => {}
  vi.mocked(api.jira.start).mockImplementationOnce(() => new Promise((r) => (go = r as never)))
  fireEvent.click(screen.getByRole('button', { name: 'Empezar PF-1' }))
  await emptied()
  vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue([])
  await act(async () => go({ workspace: work('n', 'New', 'pay') }))
  await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Por empezar' })).toBeNull())
  expect(screen.getByText('Nada en marcha')).toBeTruthy()
})

it('a project that is not at hand, or has no column, is counted as it is', async () => {
  await open({ workspaces: [work('g', 'Ghost', 'ghost')], states: { g: 'working' }, subagents: {}, issues: [issue('PF-2', { repoId: 'empty' }), issue('PF-3')] } as Options, 'Ghost')
  fireEvent.click(await screen.findByRole('button', { name: 'Por empezar 2' }))
  const [two, loose] = screen.getAllByRole('listitem').filter((e) => e.closest('.bt-tray')) as [HTMLElement, HTMLElement]
  // One column, and one place beside it.
  fireEvent.dragStart(two, hold)
  expect([screen.queryByText('Nada en marcha'), can()]).toEqual([null, ['empty']])
  fireEvent.dragEnd(two)
  fireEvent.dragStart(loose, hold)
  expect(can()).toEqual(['ghost', 'pay', 'sales', 'empty'])
})

it('with no Jira, or nothing to do, Batuta has no tray', async () => {
  for (const o of [{ noJira: true }, { issues: [] }]) {
    await open(o)
    await act(async () => void (await vi.advanceTimersByTimeAsync(100)))
    expect(screen.queryByRole('complementary', { name: 'Por empezar' })).toBeNull()
    cleanup()
  }
})
