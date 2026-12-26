// @vitest-environment jsdom
import { act, cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FlowStage, HistoryEntry, MrItem, QaEntry, QaReport, QaStatus, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { issue, mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  cleanup()
})

type Options = NonNullable<Parameters<typeof mockApi>[0]>
const work = (id: string, title: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `b-${id}`, false), repoId: 'shop', title, ...more })
const stage = (name: FlowStage['stage'], closed?: number): FlowStage => ({ stage: name, others: [], ...(closed !== undefined && { checklist: { file: 'p', total: 3, closed } }) })
const entry = (id: string, status: QaEntry['status'], note = ''): QaEntry => ({ id, status, note, steps: status === 'fail' ? [{ text: 'Open the cart' }, { text: 'Press pay' }] : [] })
const target = { key: 'chrome:', platform: 'chrome', dir: '', why: '', source: 'auto' } as unknown as NonNullable<QaReport['target']>
const report = (entries: QaEntry[], more: Partial<QaReport> = {}): QaReport => ({ change: 'c', criteria: entries.map((e) => ({ id: e.id, text: `Promise ${e.id}` })), entries, at: 1, target, targets: [target], note: null, branch: 'b-t', head: 'abc', ...more })
const status = (live: boolean): QaStatus => ({ target, live, shots: [] })
const mine = (more: Partial<MrItem> = {}): MrItem => ({ forge: 'github', url: 'https://forge/1', title: 'Prices', project: 'acme/shop', author: 'me', updatedAt: '2026-12-25T10:00:00Z', mergeable: true, ...more })
const closed = (n: number, more: Partial<HistoryEntry> = {}): HistoryEntry => ({ branch: `old-${n}`, repoId: 'shop', mode: 'worktree', closedAt: Math.floor(Date.now() / 1000) - n * 120, cost: null, ...more })

const COLUMNS = ['Tareas', 'En progreso', 'Test', 'Completado']
const column = (name: string): HTMLElement => screen.getByRole('region', { name })
const titles = (name: string): (string | null)[] => [...column(name).querySelectorAll('.bd-name')].map((e) => e.textContent)
const card = (title: string): HTMLElement => screen.getByText(title, { selector: '.bd-name' }).closest<HTMLElement>('.bd-card')!
const press = (title: string, name: string): HTMLElement => within(card(title)).getByRole('button', { name })

async function open(o: Options = {}, setup?: () => void) {
  const user = userEvent.setup()
  const api = mockApi({ repos: ['shop', 'api'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })), ...o })
  setup?.()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Tablero' }))
  await waitFor(() => expect(COLUMNS.map(column)).toHaveLength(4))
  return { user, api }
}

const everything: Options = {
  workspaces: [
    work('go', 'Prices', { jiraKey: 'PF-2' }),
    work('ask', 'Discounts'),
    work('bad', 'Rates', { repoId: 'api' }),
    work('ok', 'Guide'),
    work('gone', 'Product page', { merged: true }),
    work('rev', 'Somebody else’s', { mode: 'review' })
  ],
  states: { go: 'working', ask: 'needs-you' },
  flows: { go: stage('build', 1) },
  issues: [issue('PF-1', 'todo'), issue('PF-2', 'doing'), issue('PF-3', 'review')],
  qaReports: { bad: report([entry('W1', 'pass'), entry('W2', 'fail', 'the rate is old')]), ok: report([entry('W1', 'pass')]) }
}

it('the board shows each thing once', async () => {
  await open(everything)
  await waitFor(() => expect(titles('Test')).toEqual(['Guide', 'Rates']))
  expect(COLUMNS.map((c) => [c, titles(c), within(column(c)).getByRole('heading').querySelector('.n')!.textContent])).toEqual([
    ['Tareas', ['Resumen de PF-1', 'Resumen de PF-3'], '2'],
    ['En progreso', ['Discounts', 'Prices'], '2'],
    ['Test', ['Guide', 'Rates'], '2'],
    ['Completado', ['Product page'], '1']
  ])
  // After Tareas in the rail.
  const rail = [...document.querySelectorAll('.rail button')].map((b) => b.textContent)
  expect(rail[rail.indexOf('Tareas') + 1]).toBe('Tablero')
})

it('the tests are read only while they are looked at', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const { api, user } = await open({ workspaces: [work('live', 'Live'), work('still', 'Still'), work('gone', 'Gone', { merged: true })], qa: { live: status(true) } })
  const asked = (id: string): number => vi.mocked(window.atril.qa.status).mock.calls.filter(([x]) => x === id).length
  await waitFor(() => expect(titles('Test')).toEqual(['Live']))
  expect(['live', 'still', 'gone'].map(asked)).toEqual([1, 1, 0])
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(['live', 'still'].map(asked)).toEqual([2, 1])
  // The other one is read again when its agent moves.
  await act(async () => api.pushState('still', 'working'))
  expect(['live', 'still'].map(asked)).toEqual([2, 2])
  // The test ends: nothing else is asked.
  api.setQa('live', status(false))
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(titles('En progreso')).toEqual(['Live', 'Still'])
  await act(() => vi.advanceTimersByTimeAsync(20_000))
  expect(asked('live')).toBe(3)
  api.setQa('live', status(true))
  await act(async () => api.pushState('live', 'done'))
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await act(() => vi.advanceTimersByTimeAsync(20_000))
  expect(asked('live')).toBe(4)
})

it('what was closed stays in sight', async () => {
  await open({ workspaces: [work('gone', 'Product page', { merged: true })], history: [closed(0, { mode: 'review', branch: 'theirs' }), ...Array.from({ length: 12 }, (_, i) => closed(i + 1))] })
  await waitFor(() => expect(titles('Completado')).toEqual(['Product page', ...Array.from({ length: 10 }, (_, i) => `old-${i + 1}`)]))
  const old = card('old-1')
  expect([within(old).queryAllByRole('button'), old.querySelector('.bd-top')!.textContent, old.querySelector('.bd-line')!.textContent]).toEqual([[], 'shop', 'Cerrado hace 2 min'])
})

it('the tasks column is what is left to start', async () => {
  const { user } = await open({ workspaces: [work('w', 'Carried', { jiraKey: 'PF-1' })], issues: [issue('PF-3', 'review'), issue('PF-1', 'todo'), issue('PF-2', 'doing'), { ...issue('PF-4', 'todo'), workspaceId: 'x' }] })
  await waitFor(() => expect(titles('Tareas')).toEqual(['Resumen de PF-2', 'Resumen de PF-3']))
  expect(within(column('Tareas')).queryByRole('button', { name: 'Conecta Jira' })).toBeNull()
  await user.click(within(column('Tareas')).getByRole('button', { name: 'Nueva tarea' }))
  expect(await screen.findByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
})

it('without Jira the board says how to connect it', async () => {
  const { user } = await open({ noJira: true })
  expect(within(column('Tareas')).getByRole('button', { name: 'Nueva tarea' })).toBeTruthy()
  await user.click(await within(column('Tareas')).findByRole('button', { name: 'Conecta Jira' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes', level: 1 })).toBeTruthy()
})

it('a card says where it is', async () => {
  await open({
    ...everything,
    workspaces: [...everything.workspaces!, work('live', 'Trying'), work('new', 'Fresh'), work('plain', 'Plain')],
    flows: { ...everything.flows, new: stage('no-libretto'), bad: stage('done') },
    qa: { live: status(true) }
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Guide', 'Trying', 'Rates']))
  const line = (title: string): string => card(title).querySelector('.bd-line')!.textContent!.trim()
  expect(['Product page', 'Trying', 'Rates', 'Guide', 'Prices', 'Fresh', 'Plain'].map((x) => [x, line(x)])).toEqual([
    ['Product page', 'Fusionado'],
    ['Trying', 'Probando en vivo'],
    ['Rates', '1 pasan · 1 fallan: the rate is old'],
    ['Guide', '1 pasan · 0 fallan'],
    ['Prices', 'Construir 1/3'],
    ['Fresh', 'parado'],
    ['Plain', 'parado']
  ])
  expect([card('Prices').querySelector('.bd-top')!.textContent, card('Plain').querySelector('.bd-top')!.textContent, card('Resumen de PF-1').querySelector('.bd-top')!.textContent]).toEqual(['shopPF-2', 'shop', 'webPF-1'])
  // The one that asks comes first though the sidebar has it second.
  expect(titles('En progreso')[0]).toBe('Discounts')
})

it('a question is answered on the board', async () => {
  const question = (multiSelect: boolean) => ({ kind: 'question' as const, next: 0, questions: [{ question: 'Which one?', header: 'x', multiSelect, options: [{ label: 'Base' }, { label: 'Both' }] }] })
  const { user } = await open({ workspaces: [work('one', 'One'), work('many', 'Many')], states: { one: 'needs-you', many: 'needs-you' }, waits: { one: question(false), many: question(true) } as unknown as Options['waits'] })
  await user.click(await within(card('One')).findByRole('button', { name: /Base/ }))
  expect(window.atril.status.answer).toHaveBeenCalledWith('one', expect.anything())
  expect(column('Tareas')).toBeTruthy()
  expect(within(card('One')).queryByRole('button', { name: 'Contestar en Trabajo' })).toBeNull()
  expect(within(card('Many')).queryByRole('button', { name: /Base/ })).toBeNull()
  await user.click(press('Many', 'Contestar en Trabajo'))
  expect(screen.queryByRole('region', { name: 'Completado' })).toBeNull()
  expect(await screen.findByRole('heading', { name: 'Many', level: 1 })).toBeTruthy()
})

const buttons = (title: string): (string | null)[] => within(card(title)).getAllByRole('button').map((b) => b.textContent).slice(1)

it('each step does what it says', async () => {
  const { user, api } = await open({
    workspaces: [work('doing', 'Doing'), work('bad', 'Bad'), work('live', 'Live')],
    qa: { doing: status(false), live: status(true) },
    qaReports: { doing: report([]), bad: report([entry('W1', 'pass'), entry('W2', 'fail', 'the rate is old'), entry('W3', 'fail', 'no total')]), live: report([]) },
    qaBug: { ok: true },
    qaMrs: { bad: { url: 'https://forge/1' } },
    issues: [issue('PF-1', 'todo')],
    proposal: { command: 'claude', repoId: 'shop', branch: 'PF-1' }
  }, () => {
    window.atril.mr.list = async () => ({ mine: [mine()], review: [], following: [], errors: [] }) as never
    window.atril.mr.merge = vi.fn(async () => ({ merged: true as const }))
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Bad', 'Live']))
  expect(['Resumen de PF-1', 'Doing', 'Bad', 'Live'].map(buttons)).toEqual([['Empezar'], ['Probar'], ['Devolver al agente', 'Probar', 'Fusionar…'], ['Fusionar…']])

  await user.click(press('Doing', 'Probar'))
  expect(window.atril.qa.launch).toHaveBeenCalledWith('doing', 'chrome:')
  // Read at once: it moves by itself.
  await waitFor(() => expect(titles('Test')).toEqual(['Doing', 'Bad', 'Live']))

  await user.click(press('Bad', 'Devolver al agente'))
  expect(vi.mocked(window.atril.qa.bug).mock.calls).toEqual([['bad', { to: 'agent', title: 'QA b-t: 2 criterios fallan', body: 'W2: Promise W2\nthe rate is old\n1. Open the cart\n2. Press pay\n\nW3: Promise W3\nno total\n1. Open the cart\n2. Press pay' }]])
  await act(async () => api.pushState('bad', 'working'))
  expect(titles('En progreso')).toEqual(['Bad'])
  await act(async () => api.pushState('bad', 'done'))

  await user.click(press('Bad', 'Fusionar…'))
  const ask = await within(card('Bad')).findByRole('group', { name: '¿Fusionar «Prices»?' })
  expect(document.activeElement?.textContent).toBe('Cancelar')
  await user.click(within(ask).getByRole('button', { name: 'Cancelar' }))
  expect([within(card('Bad')).queryByRole('group'), vi.mocked(window.atril.mr.merge).mock.calls]).toEqual([null, []])
  await user.click(press('Bad', 'Fusionar…'))
  await user.click(await within(card('Bad')).findByRole('button', { name: 'Fusionar' }))
  expect(vi.mocked(window.atril.mr.merge).mock.calls).toEqual([['https://forge/1', true]])
  await waitFor(() => expect(titles('Completado')).toEqual(['Bad']))
  // It is remembered away from the board too.
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await user.click(screen.getByRole('button', { name: 'Tablero' }))
  await waitFor(() => expect(titles('Completado')).toEqual(['Bad']))

  await user.click(press('Resumen de PF-1', 'Empezar'))
  await waitFor(() => expect(window.atril.jira.start).toHaveBeenCalled())
  expect(column('Tareas')).toBeTruthy()
})

it('a step that cannot be done says why', async () => {
  const { user } = await open({
    workspaces: [work('none', 'None'), work('refused', 'Refused'), work('mute', 'Mute'), work('alone', 'Alone'), work('held', 'Held')],
    qaReports: { none: report([], { target: null }), refused: report([]), mute: report([entry('W2', 'fail')]), alone: report([entry('W1', 'pass')]), held: report([entry('W1', 'pass')]) },
    qaLaunch: { error: 'There is no Node.' },
    qaBug: { error: 'The agent is not there.' },
    qaMrs: { held: { url: 'https://forge/1' } },
    issues: [{ ...issue('PF-1', 'todo'), repoId: undefined }]
  }, () => {
    window.atril.mr.list = async () => ({ mine: [mine({ mergeable: undefined })], review: [], following: [], errors: [] }) as never
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Mute', 'Alone', 'Held']))
  const why = async (title: string, step: string): Promise<(string | null)[]> => {
    await user.click(press(title, step))
    const box = await within(card(title)).findByRole('alert')
    return [box.querySelector('b')!.textContent, ...within(box).getAllByRole('button').map((b) => b.textContent)]
  }
  expect(await why('None', 'Probar')).toEqual(['No sé con qué probar este trabajo.', 'Abrir QA', 'Cerrar aviso'])
  expect(await why('Refused', 'Probar')).toEqual(['There is no Node.', 'Abrir QA', 'Cerrar aviso'])
  expect(await why('Mute', 'Devolver al agente')).toEqual(['The agent is not there.', 'Abrir el trabajo', 'Cerrar aviso'])
  expect(await why('Alone', 'Fusionar…')).toEqual(['No encuentro una petición tuya abierta con la rama de este trabajo.', 'Abrir el trabajo', 'Cerrar aviso'])
  expect(await why('Held', 'Fusionar…')).toEqual(['«Prices» todavía no se puede fusionar.', 'Abrir la petición', 'Cerrar aviso'])
  expect(await why('Resumen de PF-1', 'Empezar')).toEqual(['Esta tarea aún no tiene proyecto.', 'Elegir proyecto', 'Cerrar aviso'])
  expect([titles('Tareas'), titles('En progreso'), titles('Test')]).toEqual([['Resumen de PF-1'], ['None', 'Refused'], ['Mute', 'Alone', 'Held']])
  await user.click(within(card('Held')).getByRole('button', { name: 'Cerrar aviso' }))
  expect(within(card('Held')).queryByRole('alert')).toBeNull()
  await user.click(within(card('None')).getByRole('button', { name: 'Abrir QA' }))
  expect(screen.queryByRole('region', { name: 'Completado' })).toBeNull()
})

it('a merge the forge refuses, or a call that breaks, says so', async () => {
  const { user } = await open({ workspaces: [work('a', 'Alone')], qaReports: { a: report([entry('W1', 'pass')]) }, qaMrs: { a: { url: 'https://forge/1' } } }, () => {
    window.atril.mr.list = async () => ({ mine: [mine()], review: [], following: [], errors: [] }) as never
    window.atril.mr.merge = vi.fn(async () => ({ error: 'A check is missing.', detail: '405', fix: 'retry' as const }))
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Alone']))
  await user.click(press('Alone', 'Fusionar…'))
  await user.click(await within(card('Alone')).findByRole('button', { name: 'Fusionar' }))
  const box = await within(card('Alone')).findByRole('alert')
  expect([box.querySelector('b')!.textContent, box.querySelector('code')!.textContent, within(box).getByRole('button', { name: 'Abrir la petición' }) !== null]).toEqual(['A check is missing.', '405', true])
  window.atril.qa.launch = vi.fn(async () => Promise.reject(new Error('ipc')))
  await user.click(press('Alone', 'Probar'))
  await waitFor(() => expect(within(card('Alone')).getByRole('alert').querySelector('b')!.textContent).toBe('No he podido hacerlo.'))
  expect((press('Alone', 'Probar') as HTMLButtonElement).disabled).toBe(false)
})

const drag = (title: string, to: string): void => {
  fireEvent.dragStart(card(title), { dataTransfer: { setData: vi.fn() } })
  const over = createEvent.dragOver(column(to))
  fireEvent(column(to), over)
  expect(over.defaultPrevented).toBe(true)
  fireEvent.drop(column(to))
}

it('a drop does what the button does', async () => {
  const { user } = await open({
    workspaces: [work('doing', 'Doing'), work('bad', 'Bad'), work('fine', 'Fine')],
    qa: { doing: status(false) },
    qaReports: { doing: report([]), bad: report([entry('W2', 'fail')]), fine: report([entry('W1', 'pass')]) },
    qaBug: { ok: true },
    qaMrs: { bad: { url: 'https://forge/1' } },
    issues: [issue('PF-1', 'todo')],
    proposal: { command: 'claude', repoId: 'shop', branch: 'PF-1' }
  }, () => {
    window.atril.mr.list = async () => ({ mine: [mine()], review: [], following: [], errors: [] }) as never
    window.atril.mr.merge = vi.fn()
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Bad', 'Fine']))
  // With nothing held a column takes nothing.
  const idle = createEvent.dragOver(column('Test'))
  fireEvent(column('Test'), idle)
  expect(idle.defaultPrevented).toBe(false)
  // While it is held, where it can go.
  const marked = (): string[] => COLUMNS.filter((c) => column(c).classList.contains('can'))
  fireEvent.dragStart(card('Bad'), { dataTransfer: { setData: vi.fn() } })
  expect(marked()).toEqual(['En progreso', 'Completado'])
  fireEvent.dragEnd(card('Bad'))
  expect(marked()).toEqual([])

  const said = (): string | null => screen.getByRole('status', { name: 'Tablero' }).textContent
  for (const [title, to] of [['Fine', 'En progreso'], ['Doing', 'Completado'], ['Doing', 'Tareas'], ['Bad', 'Test']] as const) {
    drag(title, to)
    expect([title, to, said()]).toEqual([title, to, `«${title}» no puede ir a ${to}: no ha cambiado nada.`])
  }
  expect([window.atril.qa.bug, window.atril.qa.launch, window.atril.mr.merge].map((f) => vi.mocked(f).mock.calls.length)).toEqual([0, 0, 0])

  drag('Doing', 'Test')
  await waitFor(() => expect(window.atril.qa.launch).toHaveBeenCalledWith('doing', 'chrome:'))
  expect(said()).toBe('')
  drag('Bad', 'En progreso')
  await waitFor(() => expect(window.atril.qa.bug).toHaveBeenCalledTimes(1))
  drag('Bad', 'Completado')
  expect(await within(card('Bad')).findByRole('group', { name: '¿Fusionar «Prices»?' })).toBeTruthy()
  expect(window.atril.mr.merge).not.toHaveBeenCalled()
  drag('Resumen de PF-1', 'En progreso')
  await waitFor(() => expect(window.atril.jira.start).toHaveBeenCalled())
  expect(user).toBeTruthy()
})

it('one project at a time', async () => {
  const { user } = await open({ ...everything, history: [closed(1, { repoId: 'api' })] })
  await waitFor(() => expect(titles('Test')).toEqual(['Guide', 'Rates']))
  const chips = within(screen.getByRole('group', { name: 'Filtrar por proyecto' }))
  expect(chips.getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['Todos', 'true'], ['api', 'false'], ['shop', 'false'], ['web', 'false']])
  await user.click(chips.getByRole('button', { name: 'api' }))
  const seen = (): unknown[] => COLUMNS.map((c) => [titles(c), column(c).querySelector('.n')!.textContent])
  const only = [[[], '0'], [[], '0'], [['Rates'], '1'], [['old-1'], '1']]
  expect(seen()).toEqual(only)
  await user.click(screen.getByRole('button', { name: 'Automatizaciones' }))
  await user.click(screen.getByRole('button', { name: 'Tablero' }))
  await waitFor(() => expect(seen()).toEqual(only))
  await user.click(screen.getByRole('button', { name: 'Todos' }))
  expect(titles('En progreso')).toEqual(['Discounts', 'Prices'])
})

it('a card opens its work', async () => {
  const { user } = await open(everything)
  await waitFor(() => expect(titles('Tareas')).toHaveLength(2))
  await user.click(press('Prices', 'Prices'))
  expect(await screen.findByRole('heading', { name: 'Prices', level: 1 })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Tablero' }))
  await waitFor(() => expect(titles('Tareas')).toHaveLength(2))
  await user.click(press('Resumen de PF-3', 'Resumen de PF-3'))
  await waitFor(() => expect(document.activeElement?.closest('.task')?.querySelector('.k')?.textContent).toBe('PF-3'))
  expect(document.activeElement!.closest('[hidden]')).toBeNull()
})

it('the columns scroll and the page does not', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const rule = (selector: string): string => css.slice(css.indexOf(`\n${selector} {`)).split('}')[0]!
  expect([/overflow: hidden/.test(rule('.board-screen')), /overflow-x: auto/.test(rule('.bd-cols')), /grid-template-columns: repeat\(4, minmax\(240px, 1fr\)\)/.test(rule('.bd-cols'))]).toEqual([true, true, true])
  // The question in a card is closed on its four sides.
  expect(rule('.bd-card .ask')).toMatch(/border-top: 1px solid/)
})

it('a start that asks first stays on the board too', async () => {
  const { user } = await open({ issues: [issue('PF-1', 'todo')], proposal: { command: 'claude', repoId: 'shop', branch: 'PF-1', note: 'That branch exists.' } })
  await waitFor(() => expect(titles('Tareas')).toHaveLength(1))
  await user.click(press('Resumen de PF-1', 'Empezar'))
  const dialog = await screen.findByRole('dialog')
  await user.click(await within(dialog).findByRole('button', { name: /^Empezar/ }))
  await waitFor(() => expect(window.atril.jira.start).toHaveBeenCalled())
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(column('Tareas')).toBeTruthy()
})

it('one step at a time', async () => {
  let done: (r: { ok: true }) => void = () => undefined
  const { user } = await open({ workspaces: [work('bad', 'Bad')], qaReports: { bad: report([entry('W2', 'fail')]) } }, () => {
    window.atril.qa.bug = vi.fn(() => new Promise<{ ok: true }>((r) => (done = r)))
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Bad']))
  drag('Bad', 'En progreso')
  await waitFor(() => expect(window.atril.qa.bug).toHaveBeenCalledTimes(1))
  drag('Bad', 'En progreso')
  expect(window.atril.qa.bug).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('status', { name: 'Tablero' }).textContent).toBe('Espera a que acabe el paso anterior.')
  await act(async () => done({ ok: true }))
  await user.click(press('Bad', 'Devolver al agente'))
  expect(window.atril.qa.bug).toHaveBeenCalledTimes(2)
})

it('a merge asks the forge again and keeps the project chosen meanwhile', async () => {
  let merged: (r: { merged: true }) => void = () => undefined
  let mrs: MrItem[] = []
  const { user } = await open({ workspaces: [work('a', 'Alone'), work('b', 'Other', { repoId: 'api' })], qaReports: { a: report([entry('W1', 'pass')]) }, qaMrs: { a: { url: 'https://forge/1' } } }, () => {
    window.atril.mr.list = vi.fn(async () => ({ mine: mrs, review: [], following: [], errors: [] })) as never
    window.atril.mr.merge = vi.fn(() => new Promise<{ merged: true }>((r) => (merged = r)))
  })
  await waitFor(() => expect(titles('Test')).toEqual(['Alone']))
  // Opened by the agent a moment ago: the list of five minutes ago does not have it.
  mrs = [mine()]
  await user.click(press('Alone', 'Fusionar…'))
  await user.click(await within(card('Alone')).findByRole('button', { name: 'Fusionar' }))
  await user.click(screen.getByRole('button', { name: 'shop' }))
  await act(async () => merged({ merged: true }))
  await waitFor(() => expect(titles('Completado')).toEqual(['Alone']))
  expect(screen.getByRole('button', { name: 'shop' }).getAttribute('aria-pressed')).toBe('true')
})

it('a work is read once though its agent is known late', async () => {
  await open({ workspaces: [work('a', 'Alone', { alive: true })], states: { a: 'done' } })
  await act(async () => undefined)
  expect(window.atril.qa.status).toHaveBeenCalledTimes(1)
})

it('a start that breaks can be tried again from its card', async () => {
  const { user } = await open({ issues: [issue('PF-1', 'todo')], proposal: { command: 'claude', repoId: 'shop', branch: 'PF-1' } }, () => {
    window.atril.jira.start = vi.fn(async () => Promise.reject(new Error('ipc')))
  })
  await waitFor(() => expect(titles('Tareas')).toHaveLength(1))
  await user.click(press('Resumen de PF-1', 'Empezar'))
  await user.click(await within(card('Resumen de PF-1')).findByRole('button', { name: 'Volver a intentar' }))
  await waitFor(() => expect(window.atril.jira.start).toHaveBeenCalledTimes(2))
  expect(column('Tareas')).toBeTruthy()
})

it('a card that moves while it is held is let go', async () => {
  const { api } = await open({ workspaces: [work('bad', 'Bad')], qaReports: { bad: report([entry('W2', 'fail')]) }, qaBug: { ok: true } })
  await waitFor(() => expect(titles('Test')).toEqual(['Bad']))
  fireEvent.dragStart(card('Bad'), { dataTransfer: { setData: vi.fn() } })
  await act(async () => api.pushState('bad', 'working'))
  expect(COLUMNS.filter((c) => column(c).classList.contains('can'))).toEqual([])
  fireEvent.drop(column('Test'))
  expect(window.atril.qa.launch).not.toHaveBeenCalled()
})
