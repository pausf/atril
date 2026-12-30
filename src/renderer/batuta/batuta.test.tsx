// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, SubagentEntry, TeamMember, WorkspaceView } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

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
const work = (id: string, title: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), repoId: 'shop', title, ...more })
const repos = ['shop', 'api', 'quiet'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const }))
const seconds = (): number => Math.floor(Date.now() / 1000)
const sub = (id: string, more: Partial<SubagentEntry> = {}): SubagentEntry => ({ id, type: 'builder', description: `Do ${id}`, startedAt: seconds() - 65, ...more })
const member = (id: string, more: Partial<TeamMember> = {}): TeamMember => ({ id, ask: '', steps: [], said: '', tokens: 0, model: null, ...more })
const wait = (more: Partial<AgentWait>): AgentWait => ({ questions: [], next: 0, idle: false, ...more })
const mail = wait({ kind: 'question', since: 1, questions: [{ question: 'Tell by mail too?', header: '', multiSelect: false, options: [{ label: 'Yes (Recommended)', description: 'the template is there' }, { label: 'No', description: '' }] }] })

function open(o: Options = {}, view: 'batuta' | null = 'batuta') {
  const user = userEvent.setup()
  const api = mockApi({ repos, ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, ...(view && { view }) })
  render(<App />)
  return { user, api }
}
const section = (): Promise<HTMLElement> => screen.findByRole('region', { name: 'Batuta' })
const card = (name: string): Promise<HTMLElement> => screen.findByRole('article', { name })
const rail = (): (string | null)[] => [...document.querySelectorAll('.rail button')].map((b) => b.textContent)
const current = (): string | null | undefined => document.querySelector('.rail [aria-current]')?.textContent
const group = 'Cómo ves a tus agentes'

it('the design is chosen in appearance', async () => {
  const { user, api } = open({ workspaces: [work('a', 'Prices')] }, null)
  await user.click(await screen.findByRole('button', { name: 'Ajustes' }))
  await user.click(await screen.findByRole('button', { name: /^Apariencia e idioma/ }))
  const choice = await screen.findByRole('group', { name: group })
  const pressed = (): (string | null)[][] => within(choice).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])
  expect(pressed()).toEqual([['El de siempre', 'true'], ['Batuta', 'false']])
  expect(choice.parentElement!.textContent).toContain(group)
  expect(choice.parentElement!.nextElementSibling!.textContent).toBe('Batuta añade una sección con todos tus proyectos a la vez. Las demás secciones se quedan como están.')
  await user.click(within(choice).getByRole('button', { name: 'Batuta' }))
  expect(pressed()).toEqual([['El de siempre', 'false'], ['Batuta', 'true']])
  expect(rail().slice(0, 3)).toEqual(['Trabajo', 'Batuta', 'Tareas'])
  // The person stays where they were.
  expect(current()).toBe('Ajustes')
  expect(api.ui.set).toHaveBeenLastCalledWith({ view: 'batuta' })
  await user.click(within(choice).getByRole('button', { name: 'El de siempre' }))
  expect(api.ui.set).toHaveBeenLastCalledWith({ view: undefined })
  expect(rail()).not.toContain('Batuta')
})

it('the section is there only when chosen', async () => {
  const search = async (user: ReturnType<typeof open>['user'], api: ReturnType<typeof open>['api']) => {
    act(() => api.menu({ kind: 'palette' }))
    await user.type(await screen.findByRole('combobox'), 'batuta')
    return screen.queryAllByRole('option').map((o) => o.textContent)
  }
  const { user, api } = open()
  await section()
  expect(rail().slice(0, 3)).toEqual(['Trabajo', 'Batuta', 'Tareas'])
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  expect(await search(user, api)).toEqual([expect.stringContaining('Batuta')])
  await user.keyboard('{Enter}')
  expect(current()).toBe('Batuta')
  cleanup()
  const usual = open({}, null)
  await waitFor(() => expect(current()).toBe('Trabajo'))
  expect(rail()).not.toContain('Batuta')
  expect(await search(usual.user, usual.api)).toEqual([])
})

it('atril opens on it', async () => {
  const { user } = open({ workspaces: [work('a', 'Prices')] })
  await section()
  expect(current()).toBe('Batuta')
  // Work is as it was.
  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  expect(screen.queryByRole('region', { name: 'Batuta' })).toBeNull()
  expect(current()).toBe('Trabajo')
  cleanup()
  // A list that cannot be read is told in Work.
  open({ wsProblem: { file: 'workspaces.json', path: '/x', detail: 'no' } } as unknown as Options)
  await waitFor(() => expect(current()).toBe('Trabajo'))
})

it('every project with work in progress has its column', async () => {
  open({ workspaces: [work('b', 'Rates', { repoId: 'api' }), work('a', 'Prices'), work('c', 'Guide'), work('d', 'Old', { merged: true })], states: { c: 'needs-you' } } as Options)
  const s = await section()
  expect(within(s).getByRole('heading', { level: 1 }).textContent).toBe('Batuta')
  await waitFor(() => expect(within(s).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['shop', 'api']))
  const names = (p: string): (string | null)[] => within(within(s).getByRole('region', { name: p })).getAllByRole('article').map((a) => a.getAttribute('aria-label'))
  expect([names('shop'), names('api')]).toEqual([['Prices', 'Guide'], ['Rates']])
  // The list of the projects is not beside it, and its button has nothing to show.
  expect(document.querySelector<HTMLElement>('.work')!.hidden).toBe(true)
  const side = document.querySelector<HTMLButtonElement>('.side-toggle')!
  expect([side.disabled, side.getAttribute('aria-expanded')]).toEqual([true, 'false'])
  // One with nobody waiting for the person gives way further.
  await waitFor(() => expect(['shop', 'api'].map((p) => within(s).getByRole('region', { name: p }).className)).toEqual(['bt-col', 'bt-col calm']))
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-cols \{[^}]*position: relative;[^}]*display: flex;[^}]*overflow-x: auto;/)
  expect(css).toMatch(/\.bt-col \{[^}]*flex: 1 1 0;[^}]*min-width: 220px;/)
  expect(css).toMatch(/\.bt-col\.calm \{\s*min-width: 150px;\s*\}/)
  // There the time of a subagent goes under its name, which keeps its room.
  expect(css).toMatch(/\n\.bt-who \{[^}]*flex-wrap: wrap;/)
  expect(css).toMatch(/\n\.bt-who b \{[^}]*flex: 1 1 auto;[^}]*max-width: calc\(100% - 19px\);/)
})

it('a work says what it is doing and opens', async () => {
  const { user } = open({
    workspaces: [work('a', 'Prices', { jiraKey: 'PF-2' }), work('b', 'Rates')],
    states: { a: 'working', b: 'working' },
    flows: { a: { stage: 'build', change: 'prices', others: [], checklist: { file: 'p', total: 5, closed: 3 } } },
    activity: { a: [{ kind: 'edit', text: 'cart.ts', at: seconds() - 120 }] }
  })
  // Before its subagents are read, a work shows none.
  window.atril.subagents.get = () => new Promise(() => undefined)
  const a = await card('Prices')
  await within(a).findByText('Construir 3/5')
  expect([a.querySelector('.bt-sub'), within(a).queryByRole('button', { name: 'Ver su conversación' })]).toEqual([null, null])
  expect([...a.querySelectorAll('.stp')].map((s) => s.className)).toEqual(['stp d', 'stp d', 'stp d', 'stp c', 'stp p', 'stp p'])
  expect(a.querySelector('.bt-meta')!.textContent).toBe('PF-2 trabajando')
  expect(a.querySelector('.bt-act')!.textContent).toBe('cart.ts hace 2 min')
  const b = await card('Rates')
  expect([b.querySelector('.bt-key'), b.querySelector('.bt-act'), b.querySelector('.seg6')]).toEqual([null, null, null])
  const name = within(a).getByRole('button', { name: 'Prices' })
  expect(name.title).toBe('Prices · b-a')
  await user.click(name)
  expect(current()).toBe('Trabajo')
  expect(await screen.findByRole('heading', { level: 1, name: /Prices/ })).toBeTruthy()
  expect(document.activeElement!.id).toBe('composer-a')
})

it('a question is answered without leaving', async () => {
  const { user, api } = open({ workspaces: [work('a', 'Prices')], states: { a: 'needs-you' }, waits: { a: mail }, activity: { a: [{ kind: 'asks', text: 'Tell by mail too?', at: seconds() }] } } as Options)
  const a = await card('Prices')
  await user.click(await within(a).findByRole('button', { name: 'Yes' }))
  expect(a.querySelector('.bt-act')).toBeNull()
  expect(api.statusApi.answer).toHaveBeenCalledWith('a', { option: 0, question: 0 })
  expect(current()).toBe('Batuta')
  await user.click(within(a).getByRole('button', { name: 'Ver su conversación' }))
  expect(current()).toBe('Trabajo')
})

it('each kind of wait has its own mark', async () => {
  const waits = {
    q: mail,
    p: wait({ kind: 'permission', permission: { tool: 'Bash', summary: 'pnpm test' } } as Partial<AgentWait>),
    f: wait({ kind: 'turn-end', why: 'limit', text: 'Claude ha llegado a su límite' }),
    d: wait({ kind: 'turn-end' })
  }
  open({ workspaces: Object.keys(waits).map((id) => work(id, `W ${id}`)), states: Object.fromEntries(Object.keys(waits).map((id) => [id, 'needs-you'])), waits } as Options)
  const mark = async (id: string) => {
    const ask = await within(await card(`W ${id}`)).findByRole('group', { name: 'Lo que espera el agente' })
    const first = ask.firstElementChild!
    return [ask.dataset['kind'], first.textContent, first.querySelector('svg') !== null]
  }
  expect(await Promise.all(Object.keys(waits).map(mark))).toEqual([
    ['question', 'Pregunta', true],
    ['permission', 'Permiso', true],
    ['failed', 'Se ha parado', true],
    ['done', 'Ha terminado', true]
  ])
  cleanup()
  // The other cards say it as they did.
  const { user } = open({ workspaces: [work('q', 'W q')], states: { q: 'needs-you' }, waits } as Options, null)
  await user.click(await screen.findByRole('button', { name: 'Todos' }))
  expect((await screen.findByRole('group', { name: 'Lo que espera el agente' })).querySelector('.ask-kind')).toBeNull()
})

it('a subagent shows while it runs and folds when it ends', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const { api } = open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [sub('dates'), sub('texts', { description: undefined })] } })
  const a = await card('Prices')
  const one = await within(a).findByRole('group', { name: 'Do dates' })
  expect(one.querySelector('.bt-who')!.textContent).toMatch(/^Subagente Do dates1 min [5-9] s$/)
  expect(within(a).getByRole('group', { name: 'builder' })).toBeTruthy()
  expect(a.querySelector('.bt-ended')).toBeNull()
  // One that has finished is still there for a minute, and then only counted; one that finished long before never comes.
  const ended = seconds()
  act(() => api.pushSubagents('a', [sub('dates', { endedAt: ended }), sub('old', { endedAt: ended - 60 }), sub('texts', { description: undefined })]))
  const over = within(a).getByRole('group', { name: 'Do dates' })
  expect([over.className, over.textContent]).toEqual(['bt-sub over', 'Do datesterminado'])
  expect(over.querySelector('time')!.title).toMatch(/^terminado en 1 min [5-9] s$/)
  expect(a.querySelector('.bt-ended')!.textContent).toBe('1 terminado')
  await act(() => vi.advanceTimersByTimeAsync(57_000))
  expect(within(a).queryByRole('group', { name: 'Do dates' })).toBeTruthy()
  await act(() => vi.advanceTimersByTimeAsync(4000))
  expect(within(a).queryByRole('group', { name: 'Do dates' })).toBeNull()
  expect(within(a).getByRole('group', { name: 'builder' })).toBeTruthy()
  expect(a.querySelector('.bt-ended')!.textContent).toBe('2 terminados')
})

it('the last to begin is the last to lose its detail', async () => {
  open({ workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide', { alive: false })], states: { a: 'working', b: 'working', c: 'stopped' }, subagents: { a: [sub('one', { startedAt: seconds() - 20 }), sub('two', { startedAt: seconds() - 90 })], b: [sub('three', { startedAt: seconds() - 30 }), sub('four', { startedAt: seconds() - 5, endedAt: seconds() })], c: [sub('five', { startedAt: seconds() - 1 })] } })
  await waitFor(() => expect(document.querySelectorAll('.bt-sub')).toHaveLength(5))
  expect([...document.querySelectorAll('.newest')].map((e) => e.getAttribute('aria-label'))).toEqual(['Do one'])
})

it('of two that began together the later one is the newest', async () => {
  const at = seconds() - 20
  open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [sub('one', { startedAt: at }), sub('two', { startedAt: at })] } })
  await waitFor(() => expect([...document.querySelectorAll('.newest')].map((e) => e.getAttribute('aria-label'))).toEqual(['Do two']))
})

it('who has finished leaves by itself, each at its time', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_800_000_000_000)
  const now = seconds()
  const waits = vi.spyOn(globalThis, 'setTimeout')
  // Both leave before anything else would draw the screen again.
  open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [sub('second', { endedAt: now - 57 }), sub('first', { endedAt: now - 58 }), sub('long', { endedAt: now - 600 })] } })
  const pass = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
  const here = (): (string | null)[] => [...document.querySelectorAll('.bt-sub')].map((e) => e.getAttribute('aria-label'))
  /** Waits that are no wait: already past, without end, or not a number. */
  const wild = (): unknown[] => waits.mock.calls.map((c) => c[1]).filter((ms) => ms !== undefined && !(ms >= 0 && ms <= 60_000))
  await pass(0)
  expect(here()).toEqual(['Do second', 'Do first'])
  expect([waits.mock.calls.filter((c) => c[1] === 2000).length, wild()]).toEqual([1, []])
  await pass(1999)
  expect(here()).toEqual(['Do second', 'Do first'])
  await pass(1)
  expect(here()).toEqual(['Do second'])
  // A clock set back leaves the same moment still to come, as often as it happens.
  vi.setSystemTime(Date.now() - 500)
  await pass(1000)
  vi.setSystemTime(Date.now() - 200)
  await pass(500)
  expect(here()).toEqual(['Do second'])
  await pass(200)
  expect(here()).toEqual([])
  expect(wild()).toEqual([])
})

it('the wait for one to leave is let go with the screen', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_800_000_000_000)
  const waits = vi.spyOn(globalThis, 'setTimeout')
  const letGo = vi.spyOn(globalThis, 'clearTimeout')
  open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [sub('first', { endedAt: seconds() - 30 })] } })
  await act(async () => void (await vi.advanceTimersByTimeAsync(0)))
  const its = waits.mock.results[waits.mock.calls.findIndex((c) => c[1] === 30_000)]!.value
  expect(letGo).not.toHaveBeenCalledWith(its)
  act(() => screen.getByRole('button', { name: 'Tareas' }).click())
  expect(letGo).toHaveBeenCalledWith(its)
})

it('a subagent says its own branch', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const team = { a: [member('dates')] }
  open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [sub('dates')] }, team })
  const one = await screen.findByRole('group', { name: 'Do dates' })
  expect([one.querySelector('.tm-branch'), one.querySelector('.bt-act')]).toEqual([null, null])
  team.a = [member('dates', { branch: 'feat/dates', steps: [{ name: 'Edit', arg: 'cart.ts', failed: false }] })]
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(one.querySelector('.tm-branch')!.textContent).toBe('feat/dates')
  expect(one.querySelector('.bt-act')!.textContent).toBe('Edit cart.ts')
  team.a = [member('dates', { steps: [{ name: 'Think', arg: '', failed: false }] })]
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(one.querySelector('.bt-act')!.textContent).toBe('Think')
  const read = vi.mocked(window.atril.subagents.team)
  const n = read.mock.calls.length
  await act(() => vi.advanceTimersByTimeAsync(9000))
  expect(read.mock.calls.length).toBe(n)
  // Not with the window hidden, and at once on coming back.
  const look = (hidden: boolean): Promise<void> => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    return act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  }
  await look(true)
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  expect(read.mock.calls.length).toBe(n)
  await look(false)
  expect(read.mock.calls.length).toBe(n + 1)
})

it('the clocks tick, the second one only while a subagent runs', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const started = vi.spyOn(window, 'setInterval')
  const cleared = vi.spyOn(window, 'clearInterval')
  const clocks = (): unknown[] => started.mock.calls.flatMap((c, i) => (c[1] === 1000 ? [started.mock.results[i]!.value] : []))
  const done = sub('dates', { endedAt: seconds() - 60 })
  const { api } = open({ workspaces: [work('a', 'Prices')], states: { a: 'working' }, subagents: { a: [done] }, activity: { a: [{ kind: 'edit', text: 'cart.ts', at: seconds() - 120 }] } })
  const a = await card('Prices')
  await within(a).findByText('1 terminado')
  await waitFor(() => expect(a.querySelector('.bt-act')!.textContent).toBe('cart.ts hace 2 min'))
  await act(() => vi.advanceTimersByTimeAsync(60_000))
  expect(a.querySelector('.bt-act')!.textContent).toBe('cart.ts hace 3 min')
  expect(clocks()).toEqual([])
  expect(window.atril.subagents.team).not.toHaveBeenCalled()
  // One that starts later is timed from the present, not from when the card appeared.
  act(() => api.pushSubagents('a', [done, sub('texts', { startedAt: seconds() - 5 })]))
  const time = (): string => within(a).getByRole('group', { name: 'Do texts' }).querySelector('time')!.textContent!
  expect(time()).toMatch(/^[4-9] s$/)
  await act(() => vi.advanceTimersByTimeAsync(10_000))
  expect(time()).toMatch(/^1[4-9] s$/)
  act(() => api.pushSubagents('a', [done]))
  expect(clocks()).not.toEqual([])
  for (const id of clocks()) expect(cleared).toHaveBeenCalledWith(id)
})

it('each one that works stands on its own', async () => {
  open({ workspaces: [work('a', 'Prices'), work('b', 'Rates'), work('c', 'Guide', { alive: false }), work('d', 'Mail')], states: { a: 'needs-you', b: 'working', c: 'stopped', d: 'working' }, subagents: { a: [sub('one'), sub('old', { endedAt: seconds() - 60 }), sub('older', { endedAt: seconds() - 90 })], b: [sub('dates'), sub('texts'), sub('done', { endedAt: seconds() - 60 })], d: [sub('last')] } })
  const [a, b] = [await card('Prices'), await card('Rates')]
  await waitFor(() => expect(b.querySelectorAll('.bt-sub')).toHaveLength(2))
  // To one side and to the other all along the column, whatever work each is of; one that ended has no place.
  expect([...document.querySelectorAll('.bt-sub')].map((e) => e.className.replace(' newest', ''))).toEqual(['bt-sub', 'bt-sub right', 'bt-sub', 'bt-sub only right', 'bt-sub'])
  // What each asks says whose it is, for the heads of all go before.
  expect([a, b].map((w) => w.querySelector('.bt-note > .bt-of')!.textContent)).toEqual(['Prices', 'Rates'])
  expect([...b.children].map((e) => e.className)).toEqual(['bt-head', 'bt-note', 'bt-crew'])
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\.bt-work \{\s*display: contents;/)
  expect(css).toMatch(/\.bt-head \{\s*order: 1;/)
  expect(css).toMatch(/\.bt-note \{\s*order: 2;/)
  expect(css).toMatch(/\.bt-crew \{\s*order: 3;/)
  expect(css).toMatch(/\.bt-sub\.right \{\s*align-self: flex-end;/)
  cleanup()
  open({ workspaces: [work('a', 'Prices')], states: { a: 'needs-you' } })
  expect((await card('Prices')).querySelector('.bt-of')).toBeNull()
})

it('a work with nobody in it is told apart', async () => {
  open({ workspaces: [work('a', 'Prices', { alive: false })], states: { a: 'stopped' }, subagents: { a: [sub('dates'), sub('texts', { endedAt: seconds() })] }, activity: { a: [{ kind: 'edit', text: 'cart.ts', at: seconds() }] } })
  const a = await card('Prices')
  expect(a.className).toBe('bt-work stopped')
  expect(a.querySelector('.tm-branch')!.textContent).toBe('b-a')
  expect([...a.querySelectorAll('.bt-act')].map((e) => e.textContent)).toEqual(['Ahora no trabaja nadie aquí'])
  expect([...a.querySelectorAll('.bt-sub')].map((e) => e.className)).toEqual(['bt-sub only'])
  expect(readFileSync('src/renderer/styles.css', 'utf8')).toMatch(/\.bt-sub\.only \{\s*border-style: dashed;/)
})

it('with nothing in progress it says how to begin', async () => {
  const { user } = open({ workspaces: [work('d', 'Old', { merged: true })] })
  const s = await section()
  expect(s.querySelector('p')!.textContent).toBe('Nada en marcha')
  // Nobody to write to, so no box and no threads.
  expect([within(s).queryByRole('textbox'), s.querySelector('.bt-threads')]).toEqual([null, null])
  await user.click(within(s).getByRole('button', { name: 'Nueva tarea' }))
  expect(await screen.findByRole('dialog', { name: /Nueva tarea/ })).toBeTruthy()
  await user.keyboard('{Escape}')
  await user.click(within(s).getByRole('button', { name: 'Abrir proyecto' }))
  expect(await screen.findByRole('dialog', { name: /proyecto/ })).toBeTruthy()
})

it('a project opened from batuta is seen in work', async () => {
  const { user } = open()
  const s = await section()
  const fresh = { ...repos[0]!, id: 'fresh', path: '/r/fresh' }
  vi.mocked(window.atril.open.places).mockResolvedValue({ near: [{ name: 'fresh', path: '/r/fresh' }], folder: '/r' })
  await user.click(await within(s).findByRole('button', { name: 'Abrir proyecto' }))
  Object.assign(window.atril.repos, { addPath: async () => ({ repo: fresh, path: fresh.path }), list: async () => [...repos, fresh] })
  await user.click(await screen.findByRole('button', { name: /^fresh/ }))
  await waitFor(() => expect(document.activeElement!.id).toBe('project-fresh'))
  expect(current()).toBe('Trabajo')
})

it('nothing is said until the works are read', async () => {
  const read: (() => void)[] = []
  mockApi({ repos }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta' })
  const list = window.atril.workspaces.list
  window.atril.workspaces.list = async () => (await new Promise<void>((yes) => read.push(yes)), list())
  render(<App />)
  const s = await section()
  expect([s.querySelector('p'), within(s).queryAllByRole('button')]).toEqual([null, []])
  await act(async () => read.forEach((go) => go()))
  expect(s.querySelector('p')!.textContent).toBe('Nada en marcha')
})

it('the shortcuts work from it', async () => {
  const { user, api } = open({ workspaces: [work('a', 'Prices'), work('b', 'Rates')], states: { a: 'working', b: 'needs-you' }, waits: { b: mail }, nextup: [{ kind: 'agent', id: 'b' }] } as Options)
  await card('Rates')
  // ⌘B has nothing to hide here.
  act(() => api.menu({ kind: 'sidebar' }))
  // A digit with no work behind it does nothing.
  act(() => api.menu({ kind: 'select', index: 5 }))
  expect(current()).toBe('Batuta')
  act(() => api.menu({ kind: 'select', index: 1 }))
  expect(document.querySelector('.col.left')).not.toBeNull()
  expect([current(), (await screen.findByRole('heading', { level: 1, name: /Rates/ })).tagName]).toEqual(['Trabajo', 'H1'])
  await user.click(screen.getByRole('button', { name: 'Batuta' }))
  await card('Rates')
  expect(window.atril.menu.setNext).toHaveBeenLastCalledWith(true)
  act(() => api.menu({ kind: 'next' }))
  expect(current()).toBe('Trabajo')
  // From any other section a digit only chooses the work.
  await user.click(screen.getByRole('button', { name: 'Tareas' }))
  act(() => api.menu({ kind: 'select', index: 0 }))
  expect(current()).toBe('Tareas')
})

it("the send shortcut is the box's while it has the focus", async () => {
  const { user, api } = open({ workspaces: [work('a', 'Prices'), work('b', 'Rates')], states: { a: 'working', b: 'needs-you' }, waits: { b: mail }, nextup: [{ kind: 'agent', id: 'b' }] } as Options)
  await screen.findByRole('button', { name: 'Prices', pressed: true })
  await user.type(screen.getByRole('textbox', { name: 'Escribe a tus agentes' }), 'go on')
  act(() => api.menu({ kind: 'next' }))
  expect(current()).toBe('Batuta')
  expect(document.querySelector('.bt-pending span')!.textContent).toBe('A Prices')
  act(() => (document.activeElement as HTMLElement).blur())
  act(() => api.menu({ kind: 'next' }))
  expect(current()).toBe('Trabajo')
})

it('each message that leaves runs its own dot, and one not delivered stays when nothing is left', async () => {
  open({ workspaces: [work('a', 'Prices')], states: { a: 'working' } })
  await screen.findByRole('button', { name: 'Prices', pressed: true })
  const compose = vi.mocked(window.atril.status.compose)
  const box = screen.getByRole('textbox', { name: 'Escribe a tus agentes' })
  const dots = (): NodeListOf<Element> => document.querySelectorAll('.bt-pulse')
  vi.useFakeTimers()
  const send = async (text: string): Promise<void> => {
    fireEvent.change(box, { target: { value: text } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await act(() => vi.advanceTimersByTimeAsync(4500))
  }
  await send('one')
  await send('two')
  await vi.waitFor(() => expect(dots()).toHaveLength(2))
  fireEvent(dots()[0]!, new Event('webkitAnimationEnd', { bubbles: true }))
  expect(dots()).toHaveLength(1)
  compose.mockResolvedValueOnce({ error: 'no llegó' })
  await send('three')
  await vi.waitFor(() => screen.getByRole('group', { name: 'No ha llegado' }))
  window.atril.workspaces.list = async () => [work('a', 'Prices', { merged: true })]
  await act(async () => vi.mocked(window.atril.automations.onChange).mock.calls.forEach(([changed]) => (changed as () => void)()))
  await vi.waitFor(() => expect(screen.queryByRole('article')).toBeNull())
  expect(screen.getByRole('group', { name: 'No ha llegado' }).querySelector('blockquote')!.textContent).toBe('three')
  expect(screen.getByRole('textbox', { name: 'Escribe a tus agentes' })).toBeTruthy()
})
