// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, FlowStage, NotifyTarget, RepoView, WorkspaceView } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

it('the tasks show while the settings are still being read', async () => {
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/plain')], states: { aaaaaaa1: 'working' } })
  vi.mocked(api.ui.get).mockReturnValue(new Promise(() => undefined))
  render(createElement(App))
  expect(await screen.findByText('feat/plain', { selector: '.ws-branch' })).toBeTruthy()
  expect(document.querySelector('.ws-row .mark svg')!.getAttribute('class')).toContain('spin')
  await userEvent.click(document.querySelector('.ws-row')!)
  const label = (): string | null => document.querySelector('.whead .state svg')!.getAttribute('class')
  expect(label()).toBe('icon spin')
  act(() => api.pushState('aaaaaaa1', 'needs-you'))
  expect(label()).toBe('icon')
  expect(document.querySelector('.projects .empty')).toBeNull()
})

const titled = (id: string, branch: string, title: string) => ({ ...workspace(id, branch), title })

it('a work is named by its title everywhere', async () => {
  const user = userEvent.setup()
  mockApi({
    workspaces: [titled('aaaaaaa1', 'feat/volume', 'Discounts by volume'), workspace('aaaaaaa2', 'feat/plain'), titled('aaaaaaa3', 'feat/csv', 'Export orders')],
    states: { aaaaaaa1: 'needs-you', aaaaaaa2: 'needs-you', aaaaaaa3: 'working' },
    nextup: [
      { kind: 'agent', id: 'aaaaaaa1' },
      { kind: 'agent', id: 'aaaaaaa2' }
    ]
  })
  render(createElement(App))
  const named = (cls: string): [string | null, string | null][] => Array.from(document.querySelectorAll(cls)).map((e) => [e.textContent, e.getAttribute('title')])

  await waitFor(() => expect(named('.ws-branch')).toEqual([['Discounts by volume', 'Discounts by volume · feat/volume'], ['feat/plain', 'feat/plain'], ['Export orders', 'Export orders · feat/csv']]))
  expect(named('.nx.agent')).toEqual([['Discounts by volume te necesita', 'Discounts by volume · feat/volume te necesita'], ['feat/plain te necesita', 'feat/plain te necesita']])

  await user.click(document.querySelectorAll<HTMLElement>('.ws-row')[2]!)
  expect(named('.whead h1')).toEqual([['Export orders', 'Export orders · feat/csv']])
  await user.click(document.querySelectorAll<HTMLElement>('.ws-row')[1]!)
  expect(named('.whead h1')).toEqual([['feat/plain', 'feat/plain']])

  await user.click(screen.getByRole('button', { name: 'Modo foco' }))
  expect(named('.fpill .nx')).toEqual([['Discounts by volume te necesita', 'Discounts by volume · feat/volume']])
  await user.click(document.querySelector<HTMLElement>('.fpill .nx')!)
  expect(named('.focusbar .back')).toEqual([['Volver a feat/plain', 'feat/plain']])
  await user.click(screen.getByRole('button', { name: 'Salir del foco' }))

  await user.click(screen.getByRole('button', { name: 'Todos' }))
  expect(named('.ov-branch')).toEqual([['Discounts by volume', 'Discounts by volume · feat/volume'], ['feat/plain', 'feat/plain'], ['Export orders', 'Export orders · feat/csv']])
})

const repo = (id: string, health: RepoView['health'] = 'ok'): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health })
const inRepo = (id: string, branch: string, repoId: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, branch), repoId, ...more })
const landed: FlowStage = { stage: 'landed', change: 'x', others: [] }
const building: FlowStage = { stage: 'build', change: 'x', others: [], checklist: { file: 'proposal.md', closed: 1, total: 4 } }
const group = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-project="${id}"]`)!
const heading = (id: string): HTMLElement => group(id).querySelector<HTMLElement>('.proj-name')!
const names = (root: ParentNode = document): (string | null)[] => Array.from(root.querySelectorAll('.col.left .ws-branch, :scope .ws-branch')).map((e) => e.textContent)
const row = (id: string): HTMLElement => document.querySelector<HTMLElement>(`.ws-item[data-work="${id}"]`)!
const mark = (root: HTMLElement): [string, string | null] | null => {
  const m = root.querySelector('.mark')
  return m && [m.className.replace('mark ', ''), m.getAttribute('title')]
}
const fact = (id: string): string | null | undefined => row(id).querySelector('.ws-fact, .ws-ask, .stuck-text')?.textContent

it('works hang from their project in one order', async () => {
  const user = userEvent.setup()
  const api = mockApi({
    repos: [repo('shop'), repo('api'), repo('web')],
    workspaces: [inRepo('aaaaaaa1', 'a1', 'api'), inRepo('aaaaaaa2', 'g1', 'gone'), inRepo('aaaaaaa3', 's1', 'shop'), inRepo('aaaaaaa4', 'a2', 'api'), inRepo('aaaaaaa5', 'm1', 'shop', { merged: true }), inRepo('aaaaaaa6', 'm2', 'old', { merged: true })]
  })
  render(createElement(App))
  await waitFor(() => expect(group('web')).toBeTruthy())
  expect(Array.from(document.querySelectorAll('[data-project]')).map((g) => g.getAttribute('data-project'))).toEqual(['shop', 'api', 'web', 'gone'])
  expect([names(group('shop')), names(group('api')), names(group('gone'))]).toEqual([['s1'], ['a1', 'a2'], ['g1']])
  expect(within(group('web')).getByText('Sin tareas')).toBeTruthy()
  expect(within(group('shop')).queryByText('Sin tareas')).toBeNull()

  for (const [i, branch] of ['s1', 'a1', 'a2', 'g1'].entries()) {
    act(() => api.menu({ kind: 'select', index: i }))
    expect(document.querySelector('.whead h1')!.textContent).toBe(branch)
  }
  await user.click(screen.getByRole('button', { name: 'Todos' }))
  expect(Array.from(document.querySelectorAll('.ov-branch')).map((e) => e.textContent)).toEqual(['s1', 'a1', 'a2', 'g1', 'm1', 'm2'])
})

it('a folded project shows its most urgent work', async () => {
  const user = userEvent.setup()
  const works = [inRepo('aaaaaaa1', 'w', 'shop'), inRepo('aaaaaaa2', 'r', 'shop'), inRepo('aaaaaaa3', 'n', 'shop'), inRepo('aaaaaaa4', 'w2', 'api'), inRepo('aaaaaaa5', 'r2', 'api'), inRepo('aaaaaaa6', 'w3', 'web'), inRepo('aaaaaaa7', 'p', 'web'), inRepo('aaaaaaa8', 'q', 'quiet')]
  const api = mockApi({
    repos: [repo('shop'), repo('api'), repo('web'), repo('quiet')],
    workspaces: works,
    states: { aaaaaaa1: 'working', aaaaaaa2: 'done', aaaaaaa3: 'needs-you', aaaaaaa4: 'working', aaaaaaa5: 'done', aaaaaaa6: 'working', aaaaaaa7: 'paused', aaaaaaa8: 'done' },
    flows: { aaaaaaa2: landed, aaaaaaa5: landed }
  })
  render(createElement(App))
  await waitFor(() => expect(group('quiet')).toBeTruthy())
  expect(heading('shop').getAttribute('aria-expanded')).toBe('true')
  expect([heading('shop').textContent, heading('api').textContent]).toEqual(['▾shshop3', '▾apapi2'])
  expect(heading('shop').querySelector('.mark')).toBeNull()

  for (const id of ['shop', 'api', 'web', 'quiet']) await user.click(heading(id))
  expect(heading('shop').getAttribute('aria-expanded')).toBe('false')
  expect(group('shop').querySelector('.proj-works')!.hasAttribute('hidden')).toBe(true)
  await waitFor(() => expect(mark(heading('api'))).toEqual(['unseen', 'Por revisar']))
  expect(mark(heading('shop'))).toEqual(['you', 'te necesita'])
  expect(mark(heading('web'))).toEqual(['run', 'trabajando'])
  expect(mark(heading('quiet'))).toBeNull()
  expect(vi.mocked(api.ui.set)).toHaveBeenCalledWith({ folded: { 'project:shop': true } })
})

it('a row has one mark with its words', async () => {
  const cases: [string, AgentState, FlowStage | undefined, string, string][] = [
    ['aaaaaaa1', 'working', building, 'run', 'trabajando'],
    ['aaaaaaa2', 'needs-you', landed, 'you', 'te necesita'],
    ['aaaaaaa3', 'done', landed, 'unseen', 'Por revisar'],
    ['aaaaaaa4', 'working', landed, 'unseen', 'Por revisar'],
    ['aaaaaaa5', 'stopped', landed, 'off', 'parado'],
    ['aaaaaaa6', 'paused', building, 'off', 'en pausa'],
    ['aaaaaaa7', 'done', building, 'done', 'terminado']
  ]
  mockApi({
    repos: [repo('web')],
    workspaces: [...cases.map(([id]) => workspace(id, id)), workspace('aaaaaaa8', 'accepted'), workspace('aaaaaaa9', 'new')],
    states: { ...Object.fromEntries(cases.map(([id, s]) => [id, s])), aaaaaaa8: 'done', aaaaaaa9: 'idle' },
    flows: { ...Object.fromEntries(cases.flatMap(([id, , f]) => (f ? [[id, f]] : []))), aaaaaaa8: landed },
    ui: { reviewed: { aaaaaaa8: 'abc' } }
  })
  render(createElement(App))
  await waitFor(() => expect(mark(row('aaaaaaa3'))).toEqual(['unseen', 'Por revisar']))
  for (const [id, , , cls, words] of cases) {
    expect([id, mark(row(id))]).toEqual([id, [cls, words]])
    expect(row(id).querySelectorAll('.mark')).toHaveLength(1)
    expect(row(id).querySelector('.mark')!.textContent).toBe(words)
    expect(row(id).querySelectorAll('.mark svg.spin')).toHaveLength(cls === 'run' ? 1 : 0)
  }
  expect(mark(row('aaaaaaa8'))![0]).toBe('done')
  expect(mark(row('aaaaaaa9'))![0]).toBe('none')
})

it('a row says one fact, the most useful first', async () => {
  const stuck = { at: 1, kind: 'stuck' as const, text: 'Atascado en pnpm test' }
  mockApi({
    repos: [repo('web')],
    workspaces: ['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3', 'aaaaaaa4', 'aaaaaaa5', 'aaaaaaa6', 'aaaaaaa7', 'aaaaaaa8', 'aaaaaaa9'].map((id) => ({ ...workspace(id, id), model: 'opus' as const, auto: true })),
    states: { aaaaaaa1: 'stopped', aaaaaaa2: 'needs-you', aaaaaaa3: 'working', aaaaaaa4: 'done', aaaaaaa5: 'done', aaaaaaa6: 'working', aaaaaaa7: 'done', aaaaaaa8: 'paused', aaaaaaa9: 'needs-you' },
    waits: { aaaaaaa2: { kind: 'permission', questions: [], next: 0, idle: false }, aaaaaaa9: { kind: 'question', questions: [], next: 0, idle: false } },
    activity: { aaaaaaa1: [stuck], aaaaaaa3: [stuck], aaaaaaa6: [{ at: 1, kind: 'read' as const, text: 'Lee a.ts' }] },
    contexts: { aaaaaaa1: { percent: 95, window: 200_000 }, aaaaaaa2: { percent: 95, window: 200_000 }, aaaaaaa3: { percent: 95, window: 200_000 }, aaaaaaa4: { percent: 95, window: 200_000 }, aaaaaaa5: { percent: 89, window: 200_000 } },
    flows: { aaaaaaa1: building, aaaaaaa2: building, aaaaaaa3: building, aaaaaaa4: landed, aaaaaaa5: landed, aaaaaaa6: { ...building, checklist: { file: 'proposal.md', closed: 2, total: 4 } }, aaaaaaa8: building }
  })
  render(createElement(App))
  await waitFor(() => expect(fact('aaaaaaa6')).toBe('trabajando · Construir · 2 de 4 partes'))
  await waitFor(() => expect(fact('aaaaaaa1')).toBe('parado'))
  await waitFor(() => expect(fact('aaaaaaa2')).toBe('Te pide permiso'))
  await waitFor(() => expect(fact('aaaaaaa3')).toBe('Atascado en pnpm test'))
  await waitFor(() => expect(fact('aaaaaaa4')).toBe('Contexto 95 %'))
  await waitFor(() => expect(fact('aaaaaaa5')).toBe('Por revisar'))
  await waitFor(() => expect(fact('aaaaaaa7')).toBe('terminado'))
  await waitFor(() => expect(fact('aaaaaaa8')).toBe('en pausa'))
  await waitFor(() => expect(fact('aaaaaaa9')).toBe('Te pregunta algo'))
  expect(row('aaaaaaa9').querySelector('.ws-ask')!.getAttribute('title')).toBe('Te pregunta algo')
  expect(['aaaaaaa4', 'aaaaaaa5', 'aaaaaaa7', 'aaaaaaa8'].map((id) => row(id).querySelector('.ws-fact')!.className)).toEqual(['ws-fact full', 'ws-fact unseen', 'ws-fact', 'ws-fact'])
  expect(['aaaaaaa1', 'aaaaaaa6'].map((id) => row(id).className)).toEqual(['ws-item live over', 'ws-item live'])
  for (const id of ['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3', 'aaaaaaa4']) expect(row(id).querySelectorAll('.ws-fact, .ws-ask, .stuck-text')).toHaveLength(1)

  const bar = (id: string): string | undefined => row(id).querySelector<HTMLElement>('.ws-bar > i')?.style.width
  expect([bar('aaaaaaa6'), bar('aaaaaaa1'), bar('aaaaaaa5'), bar('aaaaaaa7')]).toEqual(['50%', undefined, undefined, undefined])
  // Repo, model, automatic mode and the last action are told elsewhere.
  expect(row('aaaaaaa6').textContent).not.toMatch(/opus|Auto|Lee a\.ts|web/)
})

it('the header holds what left the row', async () => {
  const user = userEvent.setup()
  mockApi({ repos: [repo('web')], workspaces: [{ ...workspace('aaaaaaa1', 'one', false), model: 'opus', auto: true }, workspace('aaaaaaa2', 'two', false)] })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^one/ }))
  expect(document.querySelector('.whead .m')!.textContent).toBe('web · opus · Auto')
  await user.click(screen.getByRole('button', { name: /^two/ }))
  expect(document.querySelector('.whead .m')!.textContent).toBe('web')
})

it('a long list can be filtered', async () => {
  const user = userEvent.setup()
  const eight = Array.from({ length: 8 }, (_, i) => inRepo(`aaaaaaa${i}`, `b${i}`, i < 4 ? 'shop' : 'api', i === 5 ? { title: 'Export ORDERS' } : {}))
  const api = mockApi({ repos: [repo('shop'), repo('api'), repo('web')], workspaces: eight, ui: { folded: { 'project:api': true } } })
  render(createElement(App))
  const field = await screen.findByRole('searchbox', { name: 'Filtrar tareas' })
  const visible = (): (string | null)[] => Array.from(document.querySelectorAll('[data-project]')).flatMap((g) => (g.querySelector('.proj-works')!.hasAttribute('hidden') ? [] : names(g)))
  expect(field.getAttribute('placeholder')).toBe('Filtrar tareas')
  expect(field.className).toBe('proj-filter')
  await user.type(field, '  orders ')
  expect(visible()).toEqual(['Export ORDERS'])
  expect(document.querySelector('.projects .empty')).toBeNull()
  // The heading keeps its whole number, and pressing it does not fold behind the filter's back.
  expect(heading('api').querySelector('.n')!.textContent).toBe('4')
  vi.mocked(api.ui.set).mockClear()
  await user.click(heading('api'))
  expect(vi.mocked(api.ui.set)).not.toHaveBeenCalled()
  expect(document.querySelectorAll('[data-project]')).toHaveLength(1)
  act(() => api.menu({ kind: 'select', index: 0 }))
  expect(document.querySelector('.whead h1')!.textContent).toBe('b0')
  await user.clear(field)
  await user.type(field, 'B5')
  expect(visible()).toEqual(['Export ORDERS'])
  await user.clear(field)
  await user.type(field, 'shop')
  expect(visible()).toEqual(['b0', 'b1', 'b2', 'b3'])
  await user.type(field, 'zzz')
  expect(screen.getByText('Nada con ese nombre')).toBeTruthy()

  cleanup()
  mockApi({ repos: [repo('shop')], workspaces: eight.slice(1) })
  render(createElement(App))
  await screen.findByText('b1')
  expect(screen.queryByRole('searchbox', { name: 'Filtrar tareas' })).toBeNull()
})

it('a work is one card', () => {
  const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
  const block = (selector: string): string => {
    const at = css.indexOf(`\n${selector} {`)
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
  }
  // One box, and the open one only has a darker edge: no bar, no box inside.
  expect(block('.ws-item.live > .ws-card')).toMatch(/border: 1px solid var\(--line\);[^}]*background: var\(--card\)/)
  expect(block('.ws-item.live > .ws-card:has(> .ws-row[aria-pressed=\'true\'])').trim().split('\n').slice(1)).toEqual(['  border-color: var(--sub);'])
  expect(block('.proj-works')).not.toContain('border')
  expect(css).not.toContain('.ws-item.asks')
  // The recommended answer is seen at a glance.
  expect(block('.ask-opt.rec')).toContain('border-color: var(--sub)')
  // The chat's live screen was styled by `.live`, that a row also is: a second box around it.
  expect(css).not.toMatch(/^\.live[\s.:{,]/m)
  // A question is read over up to three lines; the name and the state take one each.
  expect(block('.ws-ask')).toMatch(/-webkit-line-clamp: 3;[^}]*overflow: hidden/)
  for (const cut of ['.ws-branch', '.ws-fact,\n.ws-says,\n.ws-ask.only']) for (const decl of ['overflow: hidden', 'text-overflow: ellipsis', 'white-space: nowrap']) expect(block(cut)).toContain(decl)
  // The state is still there for a screen reader, and what is over keeps its own look.
  expect(block('.ws-row > .mark.none,\n.ws-card:has(> .stuck-line) .mark')).toContain('clip-path')
  expect(css).not.toMatch(/\.mark[^{]*\{[^}]*display: none/)
  expect(block('.ws-row')).toContain('padding: 5px 0 6px 8px')
  // The name leaves its place to the close button whether it shows or not.
  expect(block('.ws-item.live:not(:has(.ws-wait)) .ws-branch')).toContain('margin-right: 18px')
  // It takes the place of the time, so nothing moves under the pointer.
  expect(block('.ws-item.live .ws-close')).toContain('position: absolute')
  expect(block('.ws-item.live:not(.over):not(:hover):not(:has(:focus-visible)) .ws-close')).toContain('visibility: hidden')
  expect(block('.ws-item.live:is(:hover, :has(:focus-visible)) .ws-wait')).toContain('visibility: hidden')
  expect(css).not.toMatch(/\.ws-close[^{]*\{[^}]*display: none/)
  // The row takes the line, so «Compact» goes under it instead of squeezing it.
  expect(block('.ws-item.live .ws-row')).toContain('flex-basis: 100%')
})

it('a close asked from outside opens on its own work', async () => {
  const user = userEvent.setup()
  const eight = Array.from({ length: 8 }, (_, i) => inRepo(`aaaaaaa${i}`, `b${i}`, i < 4 ? 'shop' : 'api'))
  mockApi({ repos: [repo('shop'), repo('api')], workspaces: eight, ui: { folded: { 'project:api': true } } })
  const opened = new Set<(to: NotifyTarget) => void>()
  window.atril.notify.onOpen = (f) => {
    opened.add(f)
    return () => void opened.delete(f)
  }
  const notice = (id: string): void => act(() => opened.forEach((f) => f({ kind: 'close', id })))
  const confirmed = (): (string | null | undefined)[] => Array.from(document.querySelectorAll('.ws-confirm')).map((c) => (c.closest('[hidden]') ? 'hidden' : c.closest('.ws-item')?.getAttribute('data-work')))
  render(createElement(App))
  await screen.findByText('b7')

  // Its project was folded and the filter was hiding it.
  await user.type(screen.getByRole('searchbox', { name: 'Filtrar tareas' }), 'shop')
  notice('aaaaaaa6')
  await waitFor(() => expect(confirmed()).toEqual(['aaaaaaa6']))
  expect(heading('api').getAttribute('aria-expanded')).toBe('true')
  await user.click(within(row('aaaaaaa6')).getByRole('button', { name: 'Cancelar' }))

  // With the sidebar away the request waits for the list that owns the work.
  await user.click(screen.getByRole('button', { name: 'Modo foco' }))
  notice('aaaaaaa5')
  const leave = screen.queryByRole('button', { name: 'Salir del foco' })
  if (leave) await user.click(leave)
  await waitFor(() => expect(confirmed()).toEqual(['aaaaaaa5']))

  // A finished work waits in «Finished», folded unless somebody opened it.
  cleanup()
  mockApi({ repos: [repo('shop')], workspaces: [{ ...inRepo('aaaaaaa9', 'old', 'shop'), merged: true, alive: true }] })
  window.atril.notify.onOpen = (f) => {
    opened.add(f)
    return () => void opened.delete(f)
  }
  render(createElement(App))
  expect((await screen.findByRole('button', { name: /Terminados/ })).getAttribute('aria-expanded')).toBe('false')
  notice('aaaaaaa9')
  await waitFor(() => expect(confirmed()).toEqual(['aaaaaaa9']))
})

it('a project makes its own tasks', async () => {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop'), repo('api'), repo('lost', 'missing'), repo('plain', 'not-git')], workspaces: [inRepo('aaaaaaa1', 'g1', 'gone')] })
  render(createElement(App))
  const add = await screen.findByRole('button', { name: 'Nueva tarea en api' })
  expect([add.title, add.getAttribute('aria-label'), add.className]).toEqual(['Nueva tarea en api', 'Nueva tarea en api', 'proj-new'])
  await user.click(add)
  const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' })
  await waitFor(() => expect(within(dialog).getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).value).toBe('api'))
  await user.keyboard('{Escape}')
  // The foot's button keeps no memory of it.
  await user.click(screen.getByRole('button', { name: 'Nueva tarea' }))
  await waitFor(() => expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).disabled).toBe(false))
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).value).not.toBe('api')
  await user.keyboard('{Escape}')
  // Nor does the one in Tasks.
  await user.click(screen.getByRole('button', { name: 'Nueva tarea en api' }))
  await user.keyboard('{Escape}')
  await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Tareas/ }))
  await user.click(within(document.querySelector<HTMLElement>('.tasks-screen')!).getByRole('button', { name: /Nueva tarea/ }))
  await waitFor(() => expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).disabled).toBe(false))
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Repo' }).value).not.toBe('api')
  await user.keyboard('{Escape}')

  for (const [id, problem] of [['lost', 'Carpeta no encontrada'], ['plain', 'No es un repo de git'], ['gone', 'No está en tus repos']] as const) {
    expect(within(group(id)).getByText(problem)).toBeTruthy()
    expect(within(group(id)).queryByRole('button', { name: /^Nueva tarea en/ })).toBeNull()
  }
  expect(group('shop').querySelector('.bad')).toBeNull()
})

it('a folder opens as a project from the sidebar', async () => {
  const user = userEvent.setup()
  const repos = [repo('shop')]
  mockApi({
    repos,
    ui: { folded: { 'project:fresh': true } },
    addPath: async (text) => {
      if (text === '/nope') return { error: 'bad-path', what: 'Esa carpeta no existe.', detail: 'ENOENT', fix: 'pick' }
      repos.push(repo('fresh'))
      return { repo: repo('fresh'), path: text }
    }
  })
  render(createElement(App))
  const open = await screen.findByRole('button', { name: 'Abrir proyecto' })
  await user.click(open)
  await screen.findByRole('dialog', { name: 'Abrir proyecto' })
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(open)

  await user.click(open)
  const dialog = within(await screen.findByRole('dialog', { name: 'Abrir proyecto' }))
  await user.type(dialog.getByLabelText('Ruta de un repo de git'), '/nope')
  await user.click(dialog.getByRole('button', { name: 'Añadir esta ruta' }))
  expect(await dialog.findByText('Esa carpeta no existe.')).toBeTruthy()
  expect(within(dialog.getByRole('alert')).getByRole('button', { name: 'Elegir una carpeta…' })).toBeTruthy()

  await user.clear(dialog.getByLabelText('Ruta de un repo de git'))
  await user.type(dialog.getByLabelText('Ruta de un repo de git'), '/r/fresh')
  await user.click(dialog.getByRole('button', { name: 'Añadir esta ruta' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(heading('fresh').getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(heading('fresh'))
})

it('a damaged list of repos says so when opening a project', async () => {
  const user = userEvent.setup()
  const damaged = { error: 'No puedo leer repos.json: está dañado.', detail: 'Unexpected end of JSON input', fix: 'reveal' as const, file: 'repos' as const, path: '/r/x' }
  mockApi({ repos: [], addPath: async () => damaged })
  const reveal = (window.atril.revealState = vi.fn(async () => undefined) as never) as ReturnType<typeof vi.fn>
  render(createElement(App))
  // Nothing to filter yet: only how to begin.
  expect(await screen.findByText('Abre un proyecto y sus tareas colgarán de él aquí.')).toBeTruthy()
  expect(screen.queryByText('Nada con ese nombre')).toBeNull()

  await user.click((await screen.findAllByRole('button', { name: 'Abrir proyecto' }))[0]!)
  const box = await screen.findByRole('dialog', { name: 'Abrir proyecto' })
  expect([box.tabIndex, box.className]).toEqual([-1, 'dlg open'])
  expect(within(box).getByText('La carpeta de un repo de git. Sus tareas colgarán de él en la barra.')).toBeTruthy()
  await user.type(within(box).getByLabelText('Ruta de un repo de git'), '/r/x')
  await user.click(within(box).getByRole('button', { name: 'Añadir esta ruta' }))
  const alert = await within(box).findByRole('alert')
  expect(alert.textContent).toContain(damaged.error)
  expect(alert.textContent).toContain('Atril no toca el archivo')
  await user.click(within(alert).getByRole('button', { name: 'Mostrar en Finder' }))
  expect(reveal).toHaveBeenCalledWith('repos')
  await user.click(within(box).getByRole('button', { name: 'Cancelar' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('a project that is not listed yet closes the dialog all the same', async () => {
  const user = userEvent.setup()
  mockApi({ repos: [repo('shop')], addPath: async (text) => ({ repo: repo('ghost'), path: text }) })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: 'Abrir proyecto' }))
  await user.type(await screen.findByLabelText('Ruta de un repo de git'), '/r/ghost')
  await user.click(screen.getByRole('button', { name: 'Añadir esta ruta' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(group('ghost')).toBeNull()
})

it("a row's mark wears no other part's style", () => {
  // «review» was also the class of the «Por revisar» card, and its box was drawn inside the row.
  const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bare = new Set([...css.matchAll(/(?:^|[},])\s*\.([\w-]+)\s*(?=[{,])/g)].map((m) => m[1]))
  expect(['off', 'you', 'unseen', 'run', 'none', 'full'].filter((c) => bare.has(c))).toEqual([])
  expect(bare.has('review')).toBe(true)
})

it('every colour the styles use is defined', () => {
  const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))
  // Some come from the element itself: `style={{ '--i': 2 }}`.
  for (const f of readdirSync(__dirname, { recursive: true, encoding: 'utf8' }))
    if (f.endsWith('.tsx') && !f.includes('.test.')) for (const m of readFileSync(join(__dirname, f), 'utf8').matchAll(/'(--[\w-]+)':/g)) defined.add(m[1])
  // A fallback (`var(--x, …)`) says the name may be missing.
  expect([...new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))].filter((v) => !defined.has(v))).toEqual([])
})
