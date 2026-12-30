// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, SubagentEntry, TeamMember, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { turn } from '../../../test/wait'
import { projectsOf } from '../projects'
import { Say, SILENT, type Saying } from './Say'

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
const repos = ['shop', 'api', 'docs'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))
const sub = (id: string, description: string): SubagentEntry => ({ id, type: 'builder', description, startedAt: Math.floor(Date.now() / 1000) })
const at = (n: number) => [{ kind: 'edit' as const, text: 'x', at: n }]
const question: AgentWait = { kind: 'question', questions: [], next: 0, idle: false }
const base: Options = {
  repos,
  workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Login', 'api'), work('d', 'Guide', 'docs')],
  states: { a: 'working', b: 'working', c: 'done', d: 'needs-you' },
  waits: { d: question },
  activity: { a: at(30), b: at(20), c: at(10) },
  subagents: { a: [sub('s1', 'Dates')] }
}

async function open(o: Options = {}) {
  const api = mockApi({ ...base, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  render(<App />)
  await screen.findByRole('button', { name: 'Prices', pressed: true })
  // The states, the waits and the subagents are readings of their own, and some hang from another.
  for (let i = 0; i < 3; i++) await act(turn)
  return { api, compose: vi.mocked(window.atril.status.compose), tell: vi.mocked(window.atril.status.tell) }
}
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe a tus agentes' })
const write = (text: string): void => void fireEvent.change(box(), { target: { value: text, selectionStart: text.length } })
const enter = (more: object = {}): void => void fireEvent.keyDown(box(), { key: 'Enter', ...more })
const later = (ms: number): Promise<unknown> => act(() => vi.advanceTimersByTimeAsync(ms))
const goes = (): (string | null)[][] => within(screen.getByRole('group', { name: 'Va a' })).queryAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])
const pressed = (): string | null => goes().find(([, p]) => p === 'true')?.[0] ?? null
const project = (): string | null => document.querySelector('.bt-project')!.textContent
const bar = (): string | null => document.querySelector('.bt-pending span')?.textContent ?? null
const press = (name: string): void => void fireEvent.click(screen.getByRole('button', { name }))
const pick = (name: string): void => void fireEvent.click(within(screen.getByRole('group', { name: 'Va a' })).getByRole('button', { name }))
const go = (name: string): void => void fireEvent.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))

it('the box says whom it goes to', async () => {
  await open()
  expect(project()).toBe('@shop')
  await waitFor(() => expect(goes()).toEqual([['Prices', 'true'], ['Dates · Prices', 'false'], ['Rates', 'false']]))
  write('check the dates')
  expect(pressed()).toBe('Dates · Prices')
  write('the rates')
  expect(pressed()).toBe('Rates')
  // One pressed stays, whatever is written after.
  pick('Prices')
  write('the rates again')
  expect(pressed()).toBe('Prices')
  // Until it is sent.
  vi.useFakeTimers()
  enter()
  write('the rates')
  expect(pressed()).toBe('Rates')
})

it('a project is chosen by its name', async () => {
  await open()
  press('api')
  expect([project(), pressed(), document.activeElement]).toEqual(['@api', 'Login', box()])
  write('hello @sh')
  expect(project()).toBe('@shop')
  write('@zz')
  expect(project()).toBe('@shop')
  fireEvent.click(document.querySelector('.bt-project')!)
  const items = screen.getAllByRole('menuitemradio') as HTMLButtonElement[]
  expect(items.map((i) => [i.textContent, i.disabled])).toEqual([['shop', false], ['api', false], ['docsEspera tu respuesta', true], ['Todos los proyectos', false]])
  fireEvent.click(items[1]!)
  expect([screen.queryByRole('menu'), project()]).toEqual([null, '@api'])
  // A project chosen lets go of the session pressed before.
  press('shop')
  pick('Rates')
  press('api')
  press('shop')
  expect(pressed()).toBe('Prices')
})

it('the one pressed is not lost on the way', async () => {
  const { api, compose } = await open()
  pick('Rates')
  write('about the prices')
  // Its turn ends: until it is read whether it asks, nothing goes to another.
  let tell: (w: AgentWait | null) => void = () => undefined
  vi.spyOn(window.atril.status, 'wait').mockImplementationOnce(() => new Promise((r) => (tell = r)))
  act(() => api.pushState('b', 'needs-you'))
  expect(pressed()).toBeNull()
  enter()
  expect([box().value, bar()]).toEqual(['about the prices', null])
  await act(async () => tell({ kind: 'turn-end', idle: false } as AgentWait))
  expect(pressed()).toBe('Rates')
  // Nor by going elsewhere and coming back.
  go('Trabajo')
  go('Batuta')
  await screen.findByRole('group', { name: 'Va a' })
  await vi.waitFor(() => expect(pressed()).toBe('Rates'))
  expect(box().value).toBe('about the prices')
  press('api')
  go('Trabajo')
  go('Batuta')
  expect(project()).toBe('@api')
  // One that asks is let go of, and does not come back by itself.
  press('shop')
  await screen.findByRole('button', { name: 'Dates · Prices' })
  pick('Dates · Prices')
  go('Trabajo')
  go('Batuta')
  await vi.waitFor(() => expect(pressed()).toBe('Dates · Prices'))
  act(() => api.pushState('a', 'stopped'))
  expect(pressed()).toBe('Rates')
  act(() => api.pushState('a', 'working'))
  expect(pressed()).toBe('Prices')
  expect(compose).not.toHaveBeenCalled()
})

it('a project of that very name goes before a longer one', async () => {
  await open({ repos: [{ ...repos[0]!, id: 'shop-web' }, ...repos], workspaces: [work('w', 'Front', 'shop-web'), ...base.workspaces!] })
  write('@shop fix it')
  write('@shop')
  expect(project()).toBe('@shop')
  write('@shop-')
  expect(project()).toBe('@shop-web')
})

it('a project that cannot be written to is chosen and says why', async () => {
  const { compose, tell } = await open({ repos: [...repos, { ...repos[0]!, id: 'docs-web' }, { ...repos[0]!, id: 'idle' }], workspaces: [...base.workspaces!, work('w', 'Front', 'docs-web')] })
  press('docs')
  expect([project(), aim(), document.activeElement]).toEqual(['@docs', 'Espera tu respuesta', box()])
  write('hello')
  expect([project(), send().disabled]).toEqual(['@docs', true])
  enter()
  expect([box().value, bar()]).toEqual(['hello', null])
  // With the same likeness, one that can be written to; its very name goes before.
  write('@doc')
  expect(project()).toBe('@docs-web')
  write('@docs')
  expect([project(), aim()]).toEqual(['@docs', 'Espera tu respuesta'])
  // Of one with no column of its own too.
  write('@idle')
  expect([project(), send().disabled]).toEqual(['@idle', true])
  cleanup()
  // With no other like it, the start of its name is enough.
  await open()
  write('@do')
  expect([project(), aim()]).toEqual(['@docs', 'Espera tu respuesta'])
  expect([compose.mock.calls, tell.mock.calls]).toEqual([[], []])
})

it('a project with nobody working takes no message to another', async () => {
  const all = projectsOf([...repos, { ...repos[0]!, id: 'empty' }], base.workspaces!)
  const s = await alone({ projects: all })
  // Of one known with no work, its name chooses it and says why.
  write('@empty fix it')
  write('@empty')
  expect([project(), aim(), send().disabled]).toEqual(['@empty', 'Ahora no trabaja nadie aquí', true])
  write('@empty fix it')
  enter()
  expect([box().value, bar()]).toEqual(['@empty fix it', null])
  // The last work of the chosen one closes with the message written, its project known or not.
  write('@api')
  write('@api go on')
  expect(pressed()).toBe('Login')
  for (const left of [all, all.filter((p) => p.id !== 'api')]) {
    await s.set({ projects: left.map((p) => (p.id === 'api' ? { ...p, works: [] } : p)) })
    expect([project(), aim(), send().disabled]).toEqual(['@api', 'Ahora no trabaja nadie aquí', true])
    enter()
    expect([box().value, bar()]).toEqual(['@api go on', null])
  }
  // With nothing written there is nothing to lose: it goes to the one at work.
  write('')
  expect(project()).toBe('@shop')
  // It is off in the list, and out of what is said of all without a work.
  menu()
  expect(item(/^empty/)).toHaveProperty('disabled', true)
  menu()
  toAll()
  write('all of you')
  expect(aim()).toContain('docs')
  expect(aim()).not.toContain('empty')
  expect([s.compose.mock.calls, s.tell.mock.calls]).toEqual([[], []])
})

it('nothing leaves until it can no longer be undone', async () => {
  const { api, compose, tell } = await open()
  vi.useFakeTimers()
  write('  check the dates  ')
  enter({ shiftKey: true })
  expect(bar()).toBeNull()
  press('Enviar')
  expect([box().value, bar()]).toEqual(['', 'A Dates · Prices'])
  write('and more')
  await later(4499)
  expect(tell).not.toHaveBeenCalled()
  press('Deshacer')
  expect([box().value, bar()]).toEqual(['  check the dates  \nand more', null])
  await later(10_000)
  expect([compose.mock.calls, tell.mock.calls]).toEqual([[], []])
  write('check the dates')
  enter()
  // Whom is fixed when it is sent.
  act(() => api.pushActivity('b', at(99)))
  await later(4500)
  expect(tell.mock.calls).toEqual([['a', 's1', 'check the dates']])
  expect(bar()).toBeNull()
  write('@sh the rates')
  enter({ metaKey: true })
  await later(4500)
  expect(compose.mock.calls).toEqual([['b', 'the rates']])
  for (const text of ['/compact', '  !rm x']) {
    write(text)
    enter()
    expect([box().value, bar(), screen.getByRole('alert').textContent]).toEqual([text, null, 'Eso se escribe en su conversación.'])
  }
  write('   ')
  enter()
  expect(bar()).toBeNull()
})

it('a second message lets the first go', async () => {
  const { compose } = await open()
  vi.useFakeTimers()
  write('the prices')
  enter()
  write('the rates')
  enter()
  await later(0)
  expect([compose.mock.calls, bar()]).toEqual([[['a', 'the prices']], 'A Rates'])
  press('Deshacer')
  await later(10_000)
  expect([compose.mock.calls.length, box().value]).toEqual([1, 'the rates'])
})

it('leaving sends it', async () => {
  const { compose } = await open()
  vi.useFakeTimers()
  write('the prices')
  enter()
  go('Trabajo')
  await later(0)
  expect(compose.mock.calls).toEqual([['a', 'the prices']])
  await later(10_000)
  expect(compose).toHaveBeenCalledTimes(1)
  go('Batuta')
  write('the rates')
  enter()
  // A window that closes waits for nothing.
  fireEvent(window, new Event('pagehide'))
  expect(compose.mock.calls[1]).toEqual(['b', 'the rates'])
})

it('to all is one of each project', async () => {
  const { compose, tell } = await open()
  fireEvent.click(document.querySelector('.bt-project')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Todos los proyectos' }))
  write('dates and login')
  expect(document.querySelector('.bt-aim')!.textContent).toBe('Va a Dates · Prices, Login. Se quedan fuera: docs')
  vi.useFakeTimers()
  enter()
  expect(bar()).toBe('A Dates · Prices, Login. Se quedan fuera: docs')
  await later(4500)
  expect([tell.mock.calls, compose.mock.calls]).toEqual([[['a', 's1', 'dates and login']], [['c', 'dates and login']]])
})

it('what does not arrive is told', async () => {
  const { api, compose, tell } = await open()
  const missed = (): string | null => screen.queryByRole('group', { name: 'No ha llegado' })?.querySelector('ul')!.textContent ?? null
  vi.useFakeTimers()
  write('the rates')
  enter()
  // By the time it leaves, its work asks.
  const wait = vi.spyOn(window.atril.status, 'wait').mockResolvedValue(question)
  await later(4500)
  expect([compose.mock.calls.length, missed()]).toEqual([0, 'Rates: Espera tu respuesta'])
  expect(screen.getByRole('group', { name: 'No ha llegado' }).querySelector('blockquote')!.textContent).toBe('the rates')
  press('Descartar')
  expect(missed()).toBeNull()
  wait.mockResolvedValue(null)
  write('the rates')
  enter()
  act(() => api.pushState('b', 'stopped'))
  await later(4500)
  expect([compose.mock.calls.length, missed()]).toEqual([0, 'Rates: Ahora no trabaja nadie aquí'])
  press('Descartar')
  tell.mockResolvedValueOnce({ error: 'Ese subagente ya ha terminado.', ended: true })
  write('the dates')
  enter()
  await later(4500)
  expect(missed()).toBe('Dates · Prices: Ese subagente ya ha terminado.Dáselo a Prices')
  press('Dáselo a Prices')
  expect([missed(), bar()]).toEqual([null, 'A Prices'])
  await later(4500)
  expect(compose.mock.calls).toEqual([['a', 'the dates']])
})

it('trying again leaves out who got it', async () => {
  const { compose, tell } = await open()
  fireEvent.click(document.querySelector('.bt-project')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Todos los proyectos' }))
  compose.mockRejectedValueOnce(new Error('gone'))
  vi.useFakeTimers()
  write('dates and login')
  enter()
  await later(4500)
  const failed = screen.getByRole('group', { name: 'No ha llegado' })
  expect(failed.querySelector('ul')!.textContent).toBe('Login: Atril no ha podido hacerlo. Prueba otra vez.')
  press('Volver a intentar')
  await later(4500)
  expect([tell.mock.calls.length, compose.mock.calls]).toEqual([1, [['c', 'dates and login'], ['c', 'dates and login']]])
  expect(screen.queryByRole('group', { name: 'No ha llegado' })).toBeNull()
})

it('what failed after leaving is there on coming back', async () => {
  const { compose } = await open()
  compose.mockResolvedValueOnce({ error: 'no llegó' })
  vi.useFakeTimers()
  write('the prices')
  enter()
  go('Trabajo')
  await later(0)
  go('Batuta')
  expect(screen.getByRole('group', { name: 'No ha llegado' }).querySelector('ul')!.textContent).toBe('Prices: no llegó')
  go('Trabajo')
  go('Batuta')
  expect(screen.getByRole('group', { name: 'No ha llegado' })).toBeTruthy()
})

const nothing = (): void => undefined
/** The box alone, with whatever the test says there is. */
type Given = Partial<Omit<ComponentProps<typeof Say>, 'said' | 'onSaid'>> & { works?: WorkspaceView[] }
async function alone(given: Given = {}, o: Options = {}, start: Partial<Saying> = {}) {
  const api = mockApi({ ...o, waits: { d: question, ...o.waits } })
  const onAim = vi.fn()
  const onSent = vi.fn()
  let saying: Saying = { ...SILENT, ...start }
  const Host = (p: Given) => {
    const [said, onSaid] = useState(saying)
    saying = said
    return <Say projects={projectsOf([], p.works ?? base.workspaces!)} states={base.states!} subs={{ a: [sub('s1', 'Dates')], b: [], c: [], d: [] }} latest={{ a: at(30)[0]!, b: at(20)[0]!, c: at(10)[0]! }} pressed={null} onAim={onAim} onSent={onSent} onWritable={nothing} {...p} said={said} onSaid={onSaid} />
  }
  const view = render(<Host {...given} />)
  await act(turn)
  let now = given
  const set = async (more: Given): Promise<void> => {
    now = { ...now, ...more }
    view.rerender(<Host {...now} />)
    await act(turn)
  }
  const { compose, tell } = window.atril.status
  return { api, view, set, onAim, onSent, compose: vi.mocked(compose), tell: vi.mocked(tell), said: () => saying }
}
const menu = (): void => void fireEvent.click(document.querySelector('.bt-project')!)
const item = (name: string | RegExp): HTMLElement => screen.getByRole('menuitemradio', { name })
const toAll = (): void => {
  menu()
  fireEvent.click(item('Todos los proyectos'))
}
const aim = (): string | null => document.querySelector('.bt-aim')?.textContent ?? null
const send = (): HTMLButtonElement => screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement
const failed = (): (string | null)[] => screen.queryAllByRole('group', { name: 'No ha llegado' }).map((g) => g.querySelector('ul')!.textContent)
/** Readings held until the test lets each go. */
function held<T>() {
  const calls: { id: string; give: (v: T) => Promise<void> }[] = []
  const read = vi.fn((id: string) => new Promise<T>((r) => calls.push({ id, give: (v) => act(async () => r(v)) })))
  return { calls, read }
}
const turnEnd = { kind: 'turn-end', idle: false } as AgentWait

it('the button and the box say what they are', async () => {
  await alone()
  expect(box().placeholder).toBe('Escribe a tus agentes')
  expect(send().title).toBe('Enviar ↩')
  expect(screen.queryByRole('alert')).toBeNull()
  // Nothing to say, or only blanks.
  for (const [text, off] of [['', true], ['   ', true], ['hi', false]] as const) {
    write(text)
    expect(send().disabled).toBe(off)
  }
  // Neither Enter nor the form does what the browser would.
  expect(fireEvent.keyDown(box(), { key: 'Enter' })).toBe(false)
  expect(fireEvent.submit(document.querySelector('form')!)).toBe(false)
})

it('a project with nobody to write to says why, and nothing is aimed', async () => {
  const stopped = { ...base.states, a: 'stopped', b: 'stopped' } as const
  const { onAim, set } = await alone({ states: stopped, works: [work('a', 'Prices'), work('b', 'Rates')] })
  write('hi')
  expect([aim(), screen.queryByRole('group', { name: 'Va a' }), send().disabled, onAim.mock.calls]).toEqual(['Ahora no trabaja nadie aquí', null, true, [[[]]]])
  // One stopped and one asking: somebody is there.
  await set({ states: { ...stopped, b: 'needs-you' } })
  await set({ works: [work('a', 'Prices'), work('d', 'Rates')], states: { ...stopped, d: 'needs-you' } })
  expect(aim()).toBe('Espera tu respuesta')
  toAll()
  expect([aim(), send().disabled]).toEqual(['', true])
})

it('what others do does not change whom a draw goes to', async () => {
  const s = await alone()
  const busy = (a: number, b: number, c = 10): Promise<void> => s.set({ latest: { a: at(a)[0]!, b: at(b)[0]!, c: at(c)[0]! } })
  // With nothing written, it is the latest.
  await busy(30, 40)
  expect(pressed()).toBe('Rates')
  await busy(50, 40)
  write('h')
  await busy(50, 60)
  expect(pressed()).toBe('Prices')
  write('hello')
  expect(pressed()).toBe('Prices')
  // Its words still move it, and stay said once they are gone.
  write('hello rates')
  expect(pressed()).toBe('Rates')
  await busy(70, 60)
  write('hello')
  expect(pressed()).toBe('Rates')
  // While it cannot be written to, another; and it again.
  await s.set({ states: { ...base.states, b: 'stopped' } })
  expect(pressed()).toBe('Prices')
  await s.set({ states: base.states })
  expect(pressed()).toBe('Rates')
  // Sent, the next one starts anew.
  enter()
  expect([bar(), s.said().aimed]).toEqual(['A Rates', undefined])
  write('hello')
  expect(pressed()).toBe('Prices')
  // Emptied, too.
  await busy(70, 80)
  write('')
  expect([pressed(), s.said().aimed]).toEqual(['Rates', undefined])
  // One pressed is what the box said, though another project was looked at.
  pick('Prices')
  write('bye')
  expect(s.said().aimed).toEqual({ shop: 'a', api: 'c' })
  await busy(70, 90)
  menu()
  fireEvent.click(item('api'))
  menu()
  fireEvent.click(item('shop'))
  expect([pressed(), s.said().forced]).toEqual(['Prices', null])
  // To all of them, the one of each.
  write('')
  toAll()
  write('hello')
  await busy(100, 90)
  expect(aim()).toBe('Va a Rates, Login. Se quedan fuera: docs')
  await act(turn)
})

it('undoing brings back whom it was for', async () => {
  const s = await alone()
  vi.useFakeTimers()
  const choose = (name: string): void => {
    menu()
    fireEvent.click(item(name))
  }
  // Its project.
  choose('api')
  write('hello')
  enter()
  choose('shop')
  press('Deshacer')
  expect([project(), box().value]).toEqual(['@api', 'hello'])
  // All of them.
  toAll()
  enter()
  choose('api')
  press('Deshacer')
  expect([project(), box().value]).toEqual(['Todos los proyectos', 'hello'])
  // The one the box said, though another has moved since; words written later still move it.
  write('')
  choose('shop')
  write('hello')
  enter()
  await s.set({ latest: { a: at(30)[0]!, b: at(99)[0]! } })
  write('bye')
  expect(pressed()).toBe('Rates')
  press('Deshacer')
  expect([box().value, pressed()]).toEqual(['hello\nbye', 'Prices'])
  write('hello rates')
  expect(pressed()).toBe('Rates')
  // The one pressed comes back pressed.
  pick('Dates · Prices')
  enter()
  press('Deshacer')
  write('the rates')
  expect([pressed(), s.said().forced]).toEqual(['Dates · Prices', 'a/s1'])
  await later(10_000)
  expect([s.compose.mock.calls, s.tell.mock.calls]).toEqual([[], []])
})

it('undoing another try brings its card back', async () => {
  const s = await alone()
  s.tell.mockResolvedValue({ error: 'ended', ended: true })
  s.compose.mockResolvedValue({ error: 'no' })
  vi.useFakeTimers()
  toAll()
  for (const text of ['dates', 'dates again']) {
    write(text)
    enter()
    await later(4500)
  }
  const cards = (): (string | null | undefined)[][] => screen.queryAllByRole('group', { name: 'No ha llegado' }).map((g) => [g.querySelector('ul')!.textContent, g.querySelector('blockquote')!.textContent])
  const both = [['Dates · Prices: endedDáselo a PricesLogin: no', 'dates'], ['Dates · Prices: endedDáselo a PricesLogin: no', 'dates again']]
  expect(cards()).toEqual(both)
  const sent = [s.compose.mock.calls.length, s.tell.mock.calls.length]
  menu()
  fireEvent.click(item('api'))
  write('mine')
  for (const [name, left] of [['Volver a intentar', [both[1]]], ['Dáselo a Prices', [['Login: no', 'dates'], both[1]]]] as const) {
    fireEvent.click(screen.getAllByRole('button', { name })[0]!)
    expect([cards(), bar() !== null]).toEqual([left, true])
    press('Deshacer')
    expect([cards(), bar(), box().value, project()]).toEqual([both, null, 'mine', '@api'])
  }
  await later(10_000)
  expect([s.compose.mock.calls.length, s.tell.mock.calls.length]).toEqual(sent)
})

it('the threads are told whom it goes to', async () => {
  const { onAim } = await alone()
  expect(onAim.mock.lastCall).toEqual([['shop']])
  toAll()
  expect(onAim.mock.lastCall).toEqual([['shop', 'api']])
  menu()
  expect([item('shop').getAttribute('aria-checked'), item('Todos los proyectos').getAttribute('aria-checked')]).toEqual(['false', 'true'])
})

it('the list marks the one chosen and closes on leaving it', async () => {
  await alone()
  const toggle = document.querySelector<HTMLElement>('.bt-project')!
  menu()
  expect([item('shop').getAttribute('aria-checked'), item('api').getAttribute('aria-checked')]).toEqual(['true', 'false'])
  fireEvent.focusOut(toggle, { relatedTarget: item('api') })
  fireEvent.keyDown(toggle, { key: 'a' })
  expect(screen.getByRole('menu')).toBeTruthy()
  fireEvent.keyDown(toggle, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
  menu()
  fireEvent.focusOut(toggle, { relatedTarget: box() })
  expect(screen.queryByRole('menu')).toBeNull()
})

it('with no project left there is still a box', async () => {
  await alone({ works: [] })
  expect([project(), aim()]).toEqual(['Todos los proyectos', ''])
  write('@shop hi')
  expect([box().value, send().disabled]).toEqual(['@shop hi', true])
  enter()
  expect(bar()).toBeNull()
})

it('only a name at the caret chooses, and only a leading one is taken off', async () => {
  const { compose, view } = await alone()
  fireEvent.change(box(), { target: { value: '@api hi', selectionStart: 4 } })
  expect(project()).toBe('@api')
  menu()
  fireEvent.click(item('shop'))
  write('@api hi there')
  expect(project()).toBe('@shop')
  // Each leaves at once, as the next one is sent.
  for (const text of ['  @sh fix', 'ask @shop', 'x@shop', 'see a/b!', 'last']) {
    write(text)
    menu()
    fireEvent.click(item('shop'))
    enter()
  }
  await act(turn)
  expect(compose.mock.calls.map((c) => c[1])).toEqual(['fix', 'ask @shop', 'x@shop', 'see a/b!'])
  view.unmount()
})

it('a refusal goes away with the next letter', async () => {
  await alone()
  write('/x')
  enter()
  expect(screen.getByRole('alert')).toBeTruthy()
  write('x')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('a press on what can no longer be written to is forgotten', async () => {
  const s = await alone({}, { waits: { b: question } })
  const both = { a: [sub('s1', 'Dates')], b: [], c: [], d: [] }
  // Its subagent ended.
  pick('Dates · Prices')
  await s.set({ subs: { ...both, a: [{ ...sub('s1', 'Dates'), endedAt: 2 }] } })
  await s.set({ subs: both })
  expect([s.said().forced, pressed()]).toEqual([null, 'Prices'])
  // Its work asks.
  pick('Rates')
  await s.set({ states: { ...base.states, b: 'needs-you' } })
  await s.set({ states: base.states })
  expect(s.said().forced).toBeNull()
})

it('one that asks is forgotten even with its subagents unread', async () => {
  const { said } = await alone({ subs: {}, states: { ...base.states, b: 'needs-you' } }, { waits: { b: question } }, { picked: 'shop', forced: 'b' })
  expect(said().forced).toBeNull()
})

it('undone for one that is gone, the press is not kept', async () => {
  const s = await alone()
  pick('Rates')
  write('hi')
  enter()
  await s.set({ states: { ...base.states, b: 'stopped' } })
  press('Deshacer')
  await act(turn)
  expect([box().value, s.said().forced]).toEqual(['hi', null])
})

it('each undo and each send has its own time', async () => {
  const { compose } = await alone()
  vi.useFakeTimers()
  write('one')
  enter()
  await later(2000)
  press('Deshacer')
  write('two')
  enter()
  await later(2500)
  expect(compose).not.toHaveBeenCalled()
  // Undo pressed after it left, before the bar is gone, does nothing.
  const undo = screen.getByRole('button', { name: 'Deshacer' })
  act(() => {
    vi.advanceTimersByTime(2000)
    undo.click()
  })
  await later(0)
  expect([compose.mock.calls, box().value]).toEqual([[['a', 'two']], ''])
})

it('a turn that ended does not hold a message, and a delivered one is told', async () => {
  const s = await alone({}, { waits: { b: turnEnd } })
  const answered = vi.fn((e: Event) => (e as CustomEvent<string>).detail)
  window.addEventListener('atril-answered', answered)
  s.compose.mockResolvedValueOnce({ error: 'no' })
  vi.useFakeTimers()
  toAll()
  write('rates')
  enter()
  await later(4500)
  window.removeEventListener('atril-answered', answered)
  expect([s.compose.mock.calls.map((c) => c[0]), s.onSent.mock.calls, answered.mock.results.map((r) => r.value)]).toEqual([['b', 'c'], [[['api']]], ['c']])
})

it('closing the window types nothing over a question', async () => {
  const s = await alone({}, { waits: { b: question } })
  write('rates')
  enter()
  await s.set({ states: { ...base.states, b: 'needs-you' } })
  await s.set({})
  fireEvent(window, new Event('pagehide'))
  await act(turn)
  expect([s.compose.mock.calls, failed()]).toEqual([[], ['Rates: Espera tu respuesta']])
})

it('gone, it no longer listens for the window closing', async () => {
  const add = vi.spyOn(window, 'addEventListener')
  const remove = vi.spyOn(window, 'removeEventListener')
  const { view } = await alone()
  const bye = add.mock.calls.find(([name]) => name === 'pagehide')![1]
  view.unmount()
  expect(remove.mock.calls).toContainEqual(['pagehide', bye])
})

it('of two that missed, each is handled on its own', async () => {
  const s = await alone()
  s.tell.mockResolvedValue({ error: 'ended', ended: true })
  s.compose.mockResolvedValue({ error: 'no' })
  vi.useFakeTimers()
  toAll()
  write('dates')
  expect(aim()).toBe('Va a Dates · Prices, Login. Se quedan fuera: docs')
  enter()
  await later(4500)
  write('dates again')
  enter()
  await later(4500)
  expect(failed()).toEqual(['Dates · Prices: endedDáselo a PricesLogin: no', 'Dates · Prices: endedDáselo a PricesLogin: no'])
  fireEvent.click(screen.getAllByRole('button', { name: 'Dáselo a Prices' })[0]!)
  expect(failed()).toEqual(['Login: no', 'Dates · Prices: endedDáselo a PricesLogin: no'])
  fireEvent.click(screen.getAllByRole('button', { name: 'Descartar' })[0]!)
  expect(failed()).toEqual(['Dates · Prices: endedDáselo a PricesLogin: no'])
  press('Descartar')
  expect(failed()).toEqual([])
})

it('two left out are both named', async () => {
  await alone({ states: { ...base.states, c: 'stopped' } })
  toAll()
  expect(aim()).toBe('Va a Prices. Se quedan fuera: api, docs')
})

it('a wait is asked again with each new line, and a late answer is dropped', async () => {
  const { calls, read } = held<AgentWait | null>()
  const s = await alone({ states: { ...base.states, b: 'needs-you', d: 'working' }, latest: {} })
  // Nobody waits: nothing is asked.
  await s.set({ states: base.states, works: [work('a', 'Prices'), work('b', 'Rates')] })
  window.atril.status.wait = read
  await s.set({ states: { ...base.states, b: 'needs-you' } })
  await s.set({ latest: { b: at(1)[0]! } })
  expect(calls.map((c) => c.id)).toEqual(['b', 'b'])
  await calls[1]!.give(question)
  await calls[0]!.give(turnEnd)
  expect(goes().map(([name]) => name)).toEqual(['Prices', 'Dates · Prices'])
})

it('what one waited for before is not kept, and another is not dropped meanwhile', async () => {
  const s = await alone({ states: { ...base.states, a: 'needs-you', b: 'needs-you' } }, { waits: { a: turnEnd, b: turnEnd } })
  const names = (): (string | null | undefined)[] => goes().map(([name]) => name)
  expect(names()).toEqual(['Prices', 'Dates · Prices', 'Rates'])
  window.atril.status.wait = held<AgentWait | null>().read
  // A new line of one asks again; what both waited for stays meanwhile.
  await s.set({ latest: { b: at(99)[0]! } })
  expect(names()).toEqual(['Prices', 'Dates · Prices', 'Rates'])
  await s.set({ states: base.states })
  await s.set({ states: { ...base.states, b: 'needs-you' } })
  expect(names()).toEqual(['Prices', 'Dates · Prices'])
})

it('nothing is asked while nobody waits', async () => {
  mockApi()
  const asked = vi.fn(async () => null)
  window.atril.status.wait = asked
  render(<Say projects={[]} states={{}} subs={{}} latest={{}} said={SILENT} onSaid={() => undefined} pressed={null} onAim={() => undefined} onSent={() => undefined} onWritable={nothing} />)
  await act(turn)
  expect(asked).not.toHaveBeenCalled()
})

it('the branch of a running subagent is read once something is written', async () => {
  const s = await alone({ subs: {} })
  const member = (id: string, branch?: string) => ({ id, branch, steps: [] }) as unknown as TeamMember
  const { calls, read } = held<TeamMember[]>()
  window.atril.subagents.team = read
  const running = { a: [sub('s1', 'Dates'), sub('s2', 'Other')], b: [sub('s3', 'More')], c: [{ ...sub('s4', 'Done'), endedAt: 2 }] }
  await s.set({ subs: running })
  expect(calls).toEqual([])
  write('z')
  expect(calls.map((c) => c.id)).toEqual(['a', 'b'])
  await calls[0]!.give([member('s1', 'feat/zebra'), member('s2')])
  await calls[1]!.give([member('s3', 'feat/yeti')])
  write('zebra')
  expect(pressed()).toBe('Dates · Prices')
  write('yeti')
  expect(pressed()).toBe('More · Rates')
  // A reading overtaken by another is dropped.
  await s.set({ subs: { ...running, b: [] } })
  await s.set({ subs: { a: [sub('s1', 'Dates')] } })
  await calls.at(-1)!.give([member('s1', 'feat/walrus')])
  await calls.at(-2)!.give([member('s1', 'feat/zebra')])
  write('walrus')
  expect(pressed()).toBe('Dates · Prices')
})
