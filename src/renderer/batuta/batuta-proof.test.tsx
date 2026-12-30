// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, CodeChange, FlowDocs, FlowStage, ReviewPoint, WorkReview, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { AgentCard } from '../components/AgentCard'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Plan, useRead } from './PlanCard'
import { Proof } from './Proof'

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
const work = (id: string, title: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId: 'shop', title, ...more })
const repos = [{ id: 'shop', path: '/r/shop', mode: 'worktree' as const, reason: '', health: 'ok' as const }]
const file = (path: string, added: number, removed: number, at = 1): CodeChange => ({ path, status: 'M', added, removed, at })
const question = (text: string, stop = false): AgentWait => ({
  kind: 'question',
  since: 1,
  next: 0,
  idle: false,
  ...(stop && { stop: { question: 0, approve: 0, halt: 1 } }),
  questions: [{ question: text, header: '', multiSelect: false, options: [{ label: 'Go on', description: '' }, { label: 'Stop', description: '' }] }]
})
const docs = (will = 'A mail goes out.'): FlowDocs => ({
  change: 'mail',
  files: [{ name: 'proposal.md', mtimeMs: 1, text: `## Outcomes\n\n${will}\n\n## Scope boundaries\n\nIn: mail. Out: the phone.\n\n## Verification criteria\n- **W1** a\n- **W2** b\n## Checklist\n- [ ] one\n` }]
})
const point = (closed: boolean, proven = closed): ReviewPoint => ({ text: 'p', closed, criteria: [], ...(proven && { proof: { evidence: 'ran' } }) })
const review = (more: Partial<WorkReview> = {}): WorkReview => ({ change: 'mail', landed: false, head: 'a'.repeat(40), dirty: 0, points: [point(true), point(true, false)], loose: [], doc: '', ...more })
const found = (...states: string[]): string => `## Review findings\n${states.map((s) => `- ${s}: something\n`).join('')}`

function open(o: Options = {}, ui: Record<string, unknown> = {}) {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.isFakeTimers() && vi.advanceTimersByTime(ms) })
  const api = mockApi({ repos, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta', ...ui })
  render(<App />)
  return { user, api }
}
const card = (name: string): Promise<HTMLElement> => screen.findByRole('article', { name })
const changes = /^Ver sus cambios/
const reads = (fn: unknown, id: string): number => vi.mocked(fn as (of: string) => unknown).mock.calls.filter((c) => c[0] === id).length

it('a work says how much code it has changed', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const code: Record<string, CodeChange[]> = { a: [file('a.ts', 3, 1), file('b.ts', 4, 0)], c: [] }
  open({ workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')], code })
  const list = vi.mocked(window.atril.code.list)
  const answer = list.getMockImplementation()!
  // Before the first answer there is no button.
  list.mockImplementation((id) => (id === 'b' ? new Promise<CodeChange[]>(() => undefined) : answer(id)))
  const a = await card('Prices')
  const button = await within(a).findByRole('button', { name: 'Ver sus cambios: 2 archivos, líneas añadidas: 7, quitadas: 1' })
  expect(button.textContent).toBe('+7 −1')
  expect(within(await card('Rates')).queryByRole('button', { name: changes })).toBeNull()
  expect(within(await card('Guide')).queryByRole('button', { name: changes })).toBeNull()
  // It follows the changes.
  code['a'] = [file('a.ts', 9, 2)]
  await act(() => vi.advanceTimersByTimeAsync(3000))
  await waitFor(() => expect(within(a).getByRole('button', { name: 'Ver sus cambios: 1 archivo, líneas añadidas: 9, quitadas: 2' }).textContent).toBe('+9 −2'))
  // A refused reading leaves the last count.
  list.mockRejectedValue(new Error('no'))
  const before = list.mock.calls.length
  await act(() => vi.advanceTimersByTimeAsync(3000))
  await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(before))
  expect(within(a).getByRole('button', { name: changes }).textContent).toBe('+9 −2')
})

it('the changes open in the work', async () => {
  const { user } = open({ workspaces: [work('a', 'Prices')], code: { a: [file('old.ts', 1, 0, 1), file('new.ts', 2, 0, 9)] } })
  const a = await card('Prices')
  await user.click(await within(a).findByRole('button', { name: changes }))
  expect(screen.queryByRole('region', { name: 'Batuta' })).toBeNull()
  expect(await screen.findByRole('heading', { level: 1, name: /Prices/ })).toBeTruthy()
  await waitFor(() => expect(screen.getByRole('tab', { name: /^Código/ }).getAttribute('aria-selected')).toBe('true'))
  await waitFor(() => expect(window.atril.code.file).toHaveBeenLastCalledWith('a', 'new.ts'))
})

it('before code the card says the plan', async () => {
  open({ workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide')], states: { a: 'needs-you', b: 'needs-you', c: 'needs-you' }, waits: { a: question('Build it?', true), b: question('Which one?'), c: question('Build it?', true) } } as Options)
  vi.mocked(window.atril.flow.docs).mockImplementation(async (id) => (id === 'a' ? docs('A **mail** goes to `ops`.') : null))
  const a = await card('Prices')
  const plan = await waitFor(() => a.querySelector<HTMLElement>('.bt-plan') ?? Promise.reject(new Error('no plan')))
  expect([...plan.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['Hará A mail goes to ops.', 'No hará the phone.', '2 cosas que comprobar · 1 parte'])
  expect([...plan.querySelectorAll('p[title]')].map((p) => p.getAttribute('title'))).toEqual(['A mail goes to ops.', 'the phone.'])
  expect(plan.querySelectorAll('p.bt-two')).toHaveLength(2)
  expect(readFileSync('src/renderer/styles.css', 'utf8')).toMatch(/\.bt-two span \{[^}]*overflow: hidden;[^}]*-webkit-line-clamp: 2;/)
  // Between the step and the question.
  expect(plan.nextElementSibling!.getAttribute('role')).toBe('group')
  // Another question has no plan, and with no document there is nothing.
  await within(await card('Rates')).findByText('Which one?')
  await waitFor(() => expect(reads(window.atril.flow.docs, 'c')).toBeGreaterThan(0))
  expect([(await card('Rates')).querySelector('.bt-plan'), (await card('Guide')).querySelector('.bt-plan'), reads(window.atril.flow.docs, 'b')]).toEqual([null, null, 0])
  cleanup()
  // What the document does not have is not there.
  open({ workspaces: [work('a', 'Prices')], states: { a: 'needs-you' }, waits: { a: question('Build it?', true) }, docs: { change: 'x', files: [{ name: 'proposal.md', mtimeMs: 1, text: '## Checklist\n- [ ] a\n- [ ] b\n' }] } } as Options)
  const bare = await card('Prices')
  await waitFor(() => expect(bare.querySelector('.bt-plan')?.textContent).toBe('2 partes'))
})

it('finished comes with its proof', async () => {
  const works = ['done', 'open', 'half', 'closed', 'accepted', 'none', 'landed', 'settled', 'busy']
  const reviews: Record<string, WorkReview> = {
    done: review({ doc: found('stopped') }),
    open: review({ points: [point(true), point(false), point(false)] }),
    half: review({ points: [point(true), point(false)] }),
    closed: review({ points: [point(true)] }),
    accepted: review({ head: 'b'.repeat(40) }),
    landed: review({ landed: true, doc: found('fixed', 'stopped', 'not ours', 'accepted') }),
    settled: review({ landed: true, doc: found('fixed', 'accepted') }),
    busy: review()
  }
  const states = { ...Object.fromEntries(works.map((id) => [id, 'done'])), half: 'needs-you', closed: 'needs-you', busy: 'working' }
  const { user } = open({ workspaces: works.map((id) => work(id, `W ${id}`)), states, reviews, waits: { half: question('Mail too?'), closed: question('Ship it?') } } as Options, { reviewed: { accepted: 'b'.repeat(40) } })
  const proof = async (id: string): Promise<string[] | null> => {
    const box = (await card(`W ${id}`)).querySelector('.bt-proof')
    return box && [...box.children].map((c) => c.textContent!)
  }
  await waitFor(() => expect(works.slice(0, -1).map((id) => reads(window.atril.flow.review, id) > 0)).not.toContain(false))
  await waitFor(async () =>
      expect(await Promise.all(works.map(proof))).toEqual([
      // Findings of a change that has not landed are still being worked on.
      ['1 de 2 partes con prueba', 'Revisar'],
      ['1 de 3 partes con prueba', 'Sin terminar: 2', 'Revisar'],
      // A question halfway through the build is not finished work.
      null,
      ['1 de 1 partes con prueba', 'Revisar'],
      null,
      null,
      ['1 de 2 partes con prueba', 'El revisor encontró 4, 2 sin resolver', 'Revisar'],
      ['1 de 2 partes con prueba', 'El revisor encontró 2, todo resuelto', 'Revisar'],
      null
    ])
  )
  await user.click(within(await card('W done')).getByRole('button', { name: 'Revisar' }))
  expect(await screen.findByRole('heading', { level: 1, name: /W done/ })).toBeTruthy()
})

it('it is read when it matters and not again', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const stage = (closed: number): FlowStage => ({ stage: 'build', change: 'mail', others: [], checklist: { file: 'p', total: 3, closed } })
  const waits: Record<string, AgentWait> = { a: question('Build it?', true) }
  const { api } = open({ workspaces: [work('a', 'Prices'), work('b', 'Rates')], states: { a: 'needs-you', b: 'working' }, flows: { a: stage(0), b: stage(0) }, waits, docs: docs(), reviews: { a: review({ points: [point(false)] }) } } as Options)
  const counts = (): number[] => [reads(window.atril.flow.docs, 'a'), reads(window.atril.flow.review, 'a'), reads(window.atril.flow.docs, 'b') + reads(window.atril.flow.review, 'b')]
  const a = await card('Prices')
  await waitFor(() => expect(a.querySelector('.bt-plan')).not.toBeNull())
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  // Nothing is read for one that is at work, and each of the two once.
  expect(counts()).toEqual([1, 1, 0])
  // Its step changes.
  act(() => api.pushFlow('a', stage(1)))
  await waitFor(() => expect(counts()).toEqual([2, 2, 0]))
  // Its question changes.
  waits['a'] = question('Build it now?', true)
  act(() => api.pushActivity('a', [{ kind: 'asks', text: 'Build it now?', at: 2 }]))
  await waitFor(() => expect(counts()).toEqual([3, 3, 0]))
  // Its state changes: the plan stops applying, and an answer that comes late is not shown.
  let late!: (d: FlowDocs) => void
  vi.mocked(window.atril.flow.docs).mockImplementationOnce(() => new Promise((yes) => (late = yes)))
  act(() => api.pushFlow('a', stage(2)))
  await waitFor(() => expect(counts()[0]).toBe(4))
  act(() => api.pushState('a', 'working'))
  await waitFor(() => expect(a.querySelector('.bt-plan')).toBeNull())
  await act(async () => late(docs('Late.')))
  expect([a.querySelector('.bt-plan'), a.querySelector('.bt-proof')]).toEqual([null, null])
  // One that fails shows nothing.
  vi.mocked(window.atril.flow.docs).mockRejectedValue(new Error('no'))
  vi.mocked(window.atril.flow.review).mockRejectedValue(new Error('no'))
  const [asked, reviewed] = counts()
  act(() => api.pushState('a', 'needs-you'))
  await waitFor(() => expect(counts()).toEqual([asked! + 1, reviewed! + 1, 0]))
  await act(() => vi.advanceTimersByTimeAsync(100))
  expect([a.querySelector('.bt-plan'), a.querySelector('.bt-proof')]).toEqual([null, null])
})

it('a plan with parts missing says the ones it has', async () => {
  mockApi()
  const drawn = async (text: string): Promise<string[] | null> => {
    vi.mocked(window.atril.flow.docs).mockResolvedValue({ change: 'x', files: [{ name: 'proposal.md', mtimeMs: 1, text }] })
    const { container, unmount } = render(<Plan id="a" when="now" />)
    await act(async () => undefined)
    const box = container.querySelector('.bt-plan')
    unmount()
    return box && [...box.children].map((p) => p.textContent!)
  }
  expect(await drawn('## Outcomes\nA mail.\n')).toEqual(['Hará A mail.'])
  expect(await drawn('## Scope boundaries\nOut: the phone.\n')).toEqual(['No hará the phone.'])
  expect(await drawn('## Verification criteria\n- **W1** a\n')).toEqual(['1 cosa que comprobar'])
  expect(await drawn('# only a title\n')).toBeNull()
})

it('a reading that comes late or fails does not stay', async () => {
  const gives: { yes: (v: string) => void; no: (e: Error) => void }[] = []
  const read = (): Promise<string> => new Promise((yes, no) => gives.push({ yes, no }))
  const { result, rerender } = renderHook(({ when }: { when: string | null }) => useRead(when, read), { initialProps: { when: 'one' } as { when: string | null } })
  for (const when of ['two', 'three']) rerender({ when })
  await act(async () => gives[2]!.yes('third'))
  await act(async () => gives[0]!.yes('first'))
  await act(async () => gives[1]!.no(new Error('no')))
  expect(result.current).toBe('third')
  rerender({ when: 'four' })
  await act(async () => gives[3]!.no(new Error('no')))
  expect(result.current).toBeNull()
  rerender({ when: 'five' })
  await act(async () => gives[4]!.yes('fifth'))
  rerender({ when: null })
  expect([result.current, gives.length]).toEqual([null, 5])
})

it('nothing accepted yet and a review without findings still have their proof', async () => {
  mockApi()
  window.atril.ui.get = async () => ({}) as Awaited<ReturnType<typeof window.atril.ui.get>>
  vi.mocked(window.atril.flow.review).mockResolvedValue(review({ landed: true, points: [point(true)] }))
  const { container } = render(<Proof id="a" when="now" waiting={false} onOpen={() => undefined} />)
  await screen.findByRole('button', { name: 'Revisar' })
  expect([...container.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['1 de 1 partes con prueba'])
})

it('nothing is read before the step is known', async () => {
  const api = mockApi({ repos, workspaces: [work('a', 'Prices'), work('b', 'Rates')], states: { a: 'needs-you', b: 'done' }, waits: { a: question('Build it?', true) }, docs: docs(), reviews: { a: review({ points: [point(true)] }), b: review() } } as Options, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  window.atril.flow.get = () => new Promise(() => undefined)
  render(<App />)
  const a = await card('Prices')
  await within(a).findByText('Build it?')
  await act(async () => undefined)
  const counts = (): number[] => [reads(window.atril.flow.docs, 'a'), reads(window.atril.flow.review, 'a'), reads(window.atril.flow.review, 'b')]
  expect(counts()).toEqual([0, 0, 0])
  // A step with no checklist yet is a step.
  act(() => ['a', 'b'].forEach((id) => api.pushFlow(id, { stage: 'spec', change: 'mail', others: [] })))
  await waitFor(() => expect(counts()).toEqual([1, 1, 1]))
})

it('a question the card leaves to the terminal is told as none', async () => {
  const many = question('Which ones?', true)
  mockApi({ waits: { a: { ...many, questions: [{ ...many.questions[0]!, multiSelect: true }] } } })
  const told = vi.fn()
  render(<AgentCard workspaceId="a" activityAt={1} skipMultiSelect onQuestion={told} />)
  await waitFor(() => expect(told).toHaveBeenCalled())
  expect(told.mock.calls).toEqual([[null]])
})
