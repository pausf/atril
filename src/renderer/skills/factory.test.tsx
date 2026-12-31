// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, FlowStage, SkillItem, SkillUse, StageName, UiState } from '../../preload/api'
import { App } from '../App'
import { composerId } from '../components/AgentCard'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(cleanup)

const STEPS = ['find-work', 'write-spec', 'write-plan', 'write-tasks', 'review-spec', 'build-and-check', 'review-work', 'present-work', 'record-work', 'create-pull-request']
const item = (name: string, origin: SkillItem['origin'], o: Partial<SkillItem> = {}): SkillItem => ({ name, kind: 'skill', origin, path: `/x/${origin}/${name}`, body: '', state: 'on', ...(origin === 'atril' && { plugin: 'libretto' }), ...o })
const used = (n: number): SkillUse => ({ days: [0, n, 1], last: '2026-12-30' }) as SkillUse
const repos = [{ id: 'shop-web', path: '/r/shop-web', mode: 'worktree' as const, reason: '', health: 'ok' as const }]
type Seed = NonNullable<Parameters<typeof mockApi>[0]>

async function factory(items: SkillItem[], seed: Seed = {}, dock = true, usage: Record<string, SkillUse> = {}, kept: Partial<UiState> = {}) {
  const api = mockApi({ repos, skills: { 'shop-web': { items, warnings: [] } }, workspaces: [workspace('w0', 'zero', true)], ...seed }, { tutorialSeen: true, theme: 'light', folded: {}, ...(dock && { look: 'dock' }), ...kept }, { skills: { usage: vi.fn(async () => ({ usage })), catalog: vi.fn(async () => ({ catalog: { installed: [], available: [] } })) } })
  render(<App />)
  if (dock) await waitFor(() => expect(document.querySelector('.docked')).not.toBeNull())
  fireEvent.click(within(await screen.findByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Skills/ }))
  await screen.findByRole('tab', { name: `Instaladas ${items.length}` })
  await act(async () => undefined)
  return api
}
const tabs = (): string[] => screen.getAllByRole('tab').filter((x) => x.getAttribute('aria-controls')?.startsWith('sk-') !== false).map((x) => `${x.textContent}${x.getAttribute('aria-selected') === 'true' ? '*' : ''}`)
const path = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.fc ol > li')]
const at = (id: string): HTMLElement => path()[STEPS.indexOf(id)]!
const texts = (el: Element | null, sel: string): string[] => [...(el?.querySelectorAll(sel) ?? [])].map((b) => b.textContent.replace(/\s+/g, ' ').trim())
const helpers = (id: string): string[] => texts(at(id), '.fc-help button > span, .fc-help .more')
const list = (): HTMLElement => screen.getByRole('region', { name: 'Lista de skills' })
/** The list: each place with its rows. */
const listed = (): Record<string, string[]> => Object.fromEntries([...list().querySelectorAll<HTMLElement>('.fc-rows > section')].map((g) => [g.getAttribute('aria-label'), texts(g, '.skr > b, .fc-plugin')]))
const sure = (): void => {
  const yes = screen.queryByRole('dialog')
  if (yes) fireEvent.click(within(yes).getAllByRole('button').at(-1)!)
}
const libretto = (): SkillItem[] => STEPS.map((n) => item(n, 'atril'))

it('with the dock the ten steps are a path', async () => {
  // One missing, and one that cannot be read.
  // Neither one's own nor a command with its name stands for the missing one.
  const items = [item('write-spec', 'personal'), item('write-plan', 'personal'), item('write-plan', 'atril', { kind: 'command', path: '/x/command' }), ...STEPS.filter((s) => s !== 'write-plan').map((n) => item(n, 'atril', n === 'record-work' ? { broken: true } : {})), item('find-work', 'personal', { description: 'x' })]
  await factory(items)
  expect(tabs()).toEqual(expect.arrayContaining(['Fábrica*', 'Instaladas 13', 'Por instalar 0']))
  expect(document.querySelector('.fc > .lead')!.textContent).toBe('El camino de cada tarea, de la idea a la MR. Enciende o apaga una skill y lo verás aquí.')
  expect(document.querySelector('.fc ol')!.getAttribute('aria-label')).toBe('Los pasos de una tarea')
  expect(screen.queryByRole('group', { name: 'Filtro' })).toBeNull()
  expect(screen.queryByRole('group', { name: 'Resumen' })).toBeNull()
  expect(document.getElementById(screen.getByRole('tab', { name: 'Fábrica' }).getAttribute('aria-controls')!)!.getAttribute('aria-label')).toBe('Fábrica')
  expect(path().map((li) => li.querySelector('.fc-step')!.textContent)).toEqual(['Encontrar', 'Acordar', 'PlanearFalta: se salta', 'Repartir', 'Releer', 'Construir', 'Revisar', 'Presentar', 'GuardarFalta: se salta', 'Abrir la MR'])
  expect(path().map((li) => li.className === 'gone')).toEqual([false, false, true, false, false, false, false, false, true, false])
  expect(path().map((li) => li.querySelector('.fc-yes')?.textContent)).toEqual([undefined, undefined, undefined, undefined, 'Tu sí', undefined, undefined, undefined, undefined, undefined])
  // «/» goes to its own search.
  fireEvent.keyDown(document.body, { key: '/' })
  expect(document.activeElement).toBe(within(list()).getByRole('searchbox'))
  // The arrows go round the three.
  const press = (key: string): void => void fireEvent.keyDown(document.activeElement!, { key })
  screen.getByRole('tab', { name: 'Fábrica' }).focus()
  press('ArrowRight')
  expect(document.activeElement!.textContent).toBe('Instaladas 13')
  expect(screen.getByRole('searchbox')).toBeTruthy()
  expect(document.querySelector('.fc')).toBeNull()
  press('ArrowRight')
  expect(document.activeElement!.textContent).toBe('Por instalar 0')
  press('ArrowRight')
  expect(document.activeElement!.textContent).toBe('Fábrica')
  press('ArrowLeft')
  expect(document.activeElement!.textContent).toBe('Por instalar 0')
})

it('the usual design opens on the list', async () => {
  await factory(STEPS.map((n) => item(n, 'atril')), {}, false)
  expect(tabs()).toEqual(['Instaladas 10*', 'Por instalar 0'])
  expect(document.querySelector('.fc')).toBeNull()
})

it('each step has what helps in it', async () => {
  await factory(
    [
      ...STEPS.map((n) => item(n, 'atril')),
      item('evidence', 'atril'),
      item('libretto-pr', 'atril', { kind: 'command' }),
      item('off-review', 'personal', { state: 'off' }),
      item('called-review', 'personal', { state: 'user-invocable-only' }),
      item('b-review', 'personal'),
      item('a-review', 'project'),
      item('used-review', 'personal'),
      item('most-review', 'personal', { kind: 'command' }),
      item('broken-review', 'personal', { broken: true }),
      item('hidden-review', 'project', { shadowedBy: 'personal' }),
      item('their-review', 'plugin', { plugin: 'x@acme' }),
      item('short', 'personal', { state: 'name-only' })
    ],
    {},
    true,
    { 'used-review': used(1), 'most-review': used(5), 'off-review': used(9) }
  )
  await waitFor(() => expect(helpers('review-work')[0]).toBe('most-review'))
  expect(helpers('review-work')).toEqual(['most-review', 'used-review', 'a-review', 'b-review', 'y 3 más'])
  // How many more leaves only its step in the list.
  fireEvent.click(within(at('review-work')).getByRole('button', { name: 'y 3 más' }))
  expect(listed()).toEqual({ Revisar: ['/libretto:review-work', '/most-review', '/used-review', '/a-review', '/b-review', '/x:their-review', '/called-review', '/off-review'] })
  expect(within(at('review-work')).getByRole('list', { name: 'Lo que ayuda en «Revisar»' })).toBeTruthy()
  // Libretto's own do not help in a step, though their names have its words.
  expect(at('create-pull-request').querySelector('.fc-help')).toBeNull()
  expect([document.querySelector('.fc-all b')!.textContent, document.querySelector('.fc-all ul')!.getAttribute('aria-label')]).toEqual(['En todos los pasos', 'En todos los pasos'])
  expect(texts(document.querySelector('.fc-all'), '.fc-help button > span')).toEqual(['evidence', 'libretto-pr', 'short Solo el nombre'])
  cleanup()
  await factory([...libretto(), ...['a', 'b', 'c', 'd'].map((n) => item(`${n}-review`, 'personal'))])
  expect(document.querySelector('.fc-all')).toBeNull()
  // Four are all there is room for, and none is left.
  expect(helpers('review-work')).toEqual(['a-review', 'b-review', 'c-review', 'd-review'])
})

it('one turned off comes unplugged in its place', async () => {
  const mine = item('a-review', 'personal')
  const rest = [...libretto(), ...['b', 'c', 'd', 'e', 'f'].map((n) => item(`${n}-review`, 'personal')), item('g-review', 'personal', { state: 'user-invocable-only' })]
  await factory([...rest, mine])
  let state: SkillItem['state'] = 'on'
  const set = vi.fn(async (r: { state?: SkillItem['state'] }) => ({ items: [...rest, { ...mine, state: (state = r.state!) }], warnings: [] }))
  window.atril.skills.set = set as never
  const plug = (): HTMLElement => within(at('review-work')).getByRole('button', { name: /^a-review/ })
  expect([plug().getAttribute('aria-pressed'), plug().className, plug().querySelector('i')!.textContent]).toEqual(['true', '', 'A'])
  fireEvent.click(plug())
  sure()
  // It stays where it was pressed, with four more behind it.
  await waitFor(() => expect(helpers('review-work')).toEqual(['a-review Apagada', 'b-review', 'c-review', 'd-review', 'y 3 más']))
  expect([plug().getAttribute('aria-pressed'), plug().className, state]).toEqual(['false', 'out', 'off'])
  expect(screen.queryByRole('complementary', { name: '/a-review' })).toBeNull()
  fireEvent.click(plug())
  sure()
  await waitFor(() => expect(plug().getAttribute('aria-pressed')).toBe('true'))
  // Deleted from its detail, the focus goes to the search.
  fireEvent.click(within(list()).getByRole('button', { name: '/a-review' }))
  window.atril.skills.trash = vi.fn(async () => ({ list: { items: rest, warnings: [] } }))
  fireEvent.click(within(screen.getByRole('complementary', { name: '/a-review' })).getByRole('button', { name: 'Borrar' }))
  fireEvent.click(within(screen.getByText('¿Borrar /a-review?').closest<HTMLElement>('.skd-ask')!).getByRole('button', { name: 'Borrar' }))
  await waitFor(() => expect(screen.queryByRole('complementary', { name: '/a-review' })).toBeNull())
  expect(document.activeElement).toBe(within(list()).getByRole('searchbox'))
})

it('a press on one with no switch opens its detail', async () => {
  await factory([...libretto(), item('evidence', 'atril'), item('their-review', 'plugin', { plugin: 'x@acme' }), item('fixed-review', 'project', { lockedBy: '/r/settings.json', state: 'user-invocable-only' })])
  const press = (el: HTMLElement, name: string, detail: string): void => {
    const b = within(el).getByRole('button', { name })
    expect(b.getAttribute('aria-pressed')).toBeNull()
    fireEvent.click(b)
    expect(screen.getByRole('complementary', { name: detail })).toBeTruthy()
    expect(b.getAttribute('aria-current')).toBe('true')
  }
  press(at('review-work'), 'their-review', '/x:their-review')
  press(at('review-work'), 'fixed-review Solo si la llamas tú', '/fixed-review')
  press(document.querySelector<HTMLElement>('.fc-all')!, 'evidence', '/libretto:evidence')
  expect(document.querySelectorAll('.fc-help [aria-current]')).toHaveLength(1)
  expect(window.atril.skills.set).not.toHaveBeenCalled()
})

it('the ten pieces have their icon and their works', async () => {
  await factory(libretto(), { workspaces: [workspace('w1', 'feat/a-long-name', true)], flows: { w1: { stage: 'build', others: [] } } })
  await waitFor(() => expect(at('build-and-check').className).toBe('busy'))
  expect(path().filter((li) => li.className !== '')).toHaveLength(1)
  expect(new Set(path().map((li) => li.querySelector('.fc-i svg')!.innerHTML)).size).toBe(10)
  expect(path().every((li) => li.querySelector('.fc-i svg')!.innerHTML !== '')).toBe(true)
  expect(path().map((li) => li.querySelector('.fc-n')!.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
  expect(within(at('build-and-check')).getByRole('button', { name: 'feat/a-long-name' }).title).toBe('feat/a-long-name')
})

const some = (): SkillItem[] => [...libretto(), item('evidence', 'atril'), item('a-review', 'personal', { description: 'Reads it' }), item('b-review', 'project', { state: 'off' }), item('slides', 'plugin', { plugin: 'office@acme' }), item('gone-tests', 'plugin', { plugin: 'old@acme', enabled: false, writesTo: '/s.json' })]

it('the list has every one with its switch', async () => {
  await factory(some())
  expect(listed()).toEqual({
    Encontrar: ['/libretto:find-work'],
    Acordar: ['/libretto:write-spec'],
    Planear: ['/libretto:write-plan'],
    Repartir: ['/libretto:write-tasks'],
    Releer: ['/libretto:review-spec'],
    Construir: ['/libretto:build-and-check'],
    Revisar: ['/libretto:review-work', '/a-review', '/b-review'],
    Presentar: ['/libretto:present-work', '/office:slides'],
    Guardar: ['/libretto:record-work'],
    'Abrir la MR': ['/libretto:create-pull-request'],
    'En todos los pasos': ['/libretto:evidence'],
    Plugins: ['office', 'old']
  })
  expect(within(list()).getByRole('heading', { level: 2 }).textContent).toBe('Todas tus skills')
  expect(within(list()).getByRole('status').textContent).toBe('13 de 14 encendidas')
  expect(texts(list(), 'h3').at(-1)).toBe('Plugins 2')
  expect(texts(list(), 'h3 span')).toEqual(['1', '1', '1', '1', '1', '1', '3', '2', '1', '1', '1', '2'])
  expect(within(list()).getAllByRole('switch').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-checked')])).toEqual([['/a-review activa', 'true'], ['/b-review activa', 'false'], ['office@acme activa', 'true'], ['old@acme activa', 'false']])
  fireEvent.click(within(list()).getByRole('button', { name: '/libretto:write-spec' }))
  expect(screen.getByRole('complementary', { name: '/libretto:write-spec' })).toBeTruthy()
  cleanup()
  await factory([])
  expect(within(list()).getByText('No tienes ninguna.')).toBeTruthy()
  const search = within(list()).getByRole<HTMLInputElement>('searchbox')
  fireEvent.change(search, { target: { value: '  ' } })
  expect(within(list()).getByText('No tienes ninguna.')).toBeTruthy()
  expect([search.placeholder, search.getAttribute('aria-label')]).toEqual(['Buscar por nombre o por lo que hace', 'Buscar por nombre o por lo que hace'])
})

it('a switch in the list unplugs it in its piece', async () => {
  const items = some()
  await factory(items)
  const set = vi.fn(async () => ({ items: items.map((i) => (i.name === 'a-review' ? { ...i, state: 'off' as const } : i)), warnings: [] }))
  window.atril.skills.set = set
  const turn = within(list()).getByRole('switch', { name: '/a-review activa' })
  turn.focus()
  fireEvent.click(turn)
  sure()
  await waitFor(() => expect(helpers('review-work')).toEqual(['a-review Apagada', 'b-review Apagada']))
  expect(set).toHaveBeenCalledWith(expect.objectContaining({ name: 'a-review', state: 'off' }))
  expect(within(list()).getByRole('switch', { name: '/a-review activa' })).toBe(turn)
  expect(document.activeElement).toBe(turn)
  // Asked and not done, too; and from its piece.
  const plug = within(at('review-work')).getByRole('button', { name: /^a-review/ })
  plug.focus()
  fireEvent.click(plug)
  expect(document.activeElement!.textContent).toBe('Cambiar')
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(document.activeElement).toBe(plug)
  expect(within(list()).getByRole('status').textContent).toBe('12 de 14 encendidas')
})

it('a plugin is turned whole', async () => {
  const items = some()
  await factory([...items, item('kept', 'plugin', { plugin: 'fixed@acme', lockedBy: '/r/s.json' })])
  let done: (l: { items: SkillItem[]; warnings: [] }) => void = () => undefined
  const set = vi.fn(() => new Promise<{ items: SkillItem[]; warnings: [] }>((r) => (done = r)))
  window.atril.skills.set = set
  const turn = (name: string): HTMLButtonElement => within(list()).getByRole('switch', { name: `${name}@acme activa` })
  expect([turn('fixed').disabled, turn('fixed').title, turn('old').disabled, turn('old').title]).toEqual([true, 'Lo fija /r/s.json', false, ''])
  expect([turn('old'), turn('office')].map((b) => b.closest('li')!.className)).toEqual(['off', ''])
  expect(turn('old').closest('li')!.querySelector('span')!.title).toBe('old@acme')
  fireEvent.click(turn('old'))
  sure()
  await waitFor(() => expect(turn('old').getAttribute('aria-disabled')).toBe('true'))
  // One at a time, here and in the pieces.
  const plug = within(at('review-work')).getByRole('button', { name: 'a-review' })
  expect([plug.getAttribute('aria-disabled'), within(at('present-work')).getByRole('button', { name: 'slides' }).getAttribute('aria-disabled')]).toEqual(['true', null])
  fireEvent.click(turn('office'))
  fireEvent.click(plug)
  expect(set.mock.calls).toEqual([[{ plugin: 'old@acme', enabled: true, repoId: 'shop-web' }]])
  await act(async () => done({ items: items.map((i) => (i.plugin === 'old@acme' ? { ...i, enabled: true } : i)), warnings: [] }))
  expect(helpers('build-and-check')).toEqual(['gone-tests Nueva'])
  expect([turn('old').getAttribute('aria-checked'), turn('old').getAttribute('aria-disabled')]).toEqual(['true', null])
  fireEvent.click(turn('office'))
  sure()
  expect(set).toHaveBeenLastCalledWith({ plugin: 'office@acme', enabled: false, repoId: 'shop-web' })
})

it('a piece leaves only its own in the list', async () => {
  await factory(some())
  const step = at('review-work').querySelector<HTMLButtonElement>('.fc-step')!
  const every = document.querySelector<HTMLButtonElement>('.fc-all .fc-step')!
  const pressed = (): Element[] => [...document.querySelectorAll('.fc-step[aria-pressed="true"]')]
  expect(within(list()).queryByRole('button', { name: 'Ver todas' })).toBeNull()
  fireEvent.click(step)
  expect(listed()).toEqual({ Revisar: ['/libretto:review-work', '/a-review', '/b-review'] })
  expect([within(list()).getByRole('heading').textContent, within(list()).getByRole('status').textContent, pressed()]).toEqual(['Revisar', '2 de 3 encendidas', [step]])
  fireEvent.click(step)
  expect(Object.keys(listed())).toHaveLength(12)
  fireEvent.click(every)
  expect([listed(), pressed()]).toEqual([{ 'En todos los pasos': ['/libretto:evidence'] }, [every]])
  // What is written stays, and looks only in what is left.
  const search = within(list()).getByRole<HTMLInputElement>('searchbox')
  fireEvent.change(search, { target: { value: 'review' } })
  expect(within(list()).getByText('Nada se llama «review».')).toBeTruthy()
  fireEvent.click(within(list()).getByRole('button', { name: 'Ver todas' }))
  expect([search.value, document.activeElement, Object.keys(listed()), pressed()]).toEqual(['review', search, ['Releer', 'Revisar'], []])
  cleanup()
  // How many more, in every step too; and it does not bring the rest back.
  await factory([...libretto(), ...['a', 'b', 'c', 'd', 'e'].map((n) => item(n, 'personal'))])
  const more = within(document.querySelector<HTMLElement>('.fc-all')!).getByRole('button', { name: 'y 1 más' })
  fireEvent.click(more)
  fireEvent.click(more)
  expect(listed()).toEqual({ 'En todos los pasos': ['/a', '/b', '/c', '/d', '/e'] })
})

it('the search of the list', async () => {
  await factory(some())
  const look = (value: string): Record<string, string[]> => (fireEvent.change(within(list()).getByRole('searchbox'), { target: { value } }), listed())
  expect(look(' READS ')).toEqual({ Revisar: ['/a-review'] })
  expect(look(' Office ')).toEqual({ Presentar: ['/office:slides'], Plugins: ['office'] })
  const none = (): Element | null => list().querySelector('.empty')
  expect(none()).toBeNull()
  // Only a row, or only a plugin, is something.
  expect([look('reads'), none(), look('old'), none()]).toEqual([{ Revisar: ['/a-review'] }, null, { Plugins: ['old'] }, null])
  expect(look(' zzz ')).toEqual({})
  expect(within(list()).getByText('Nada se llama «zzz».')).toBeTruthy()
  expect(Object.keys(look('  '))).toHaveLength(12)
  expect(list().querySelector('.empty')).toBeNull()
  // The arrows go into the rows and walk them, whatever the step; what a row is, is said with it.
  const press = (key: string): string | null => (fireEvent.keyDown(document.activeElement!, { key }), document.activeElement!.getAttribute('aria-label'))
  within(list()).getByRole('searchbox').focus()
  expect([press('ArrowDown'), press('ArrowDown'), press('ArrowUp')]).toEqual(['/libretto:find-work', '/libretto:write-spec', '/libretto:find-work'])
  const ids = [...list().querySelectorAll('.skr')].map((b) => b.getAttribute('aria-describedby')!)
  expect([new Set(ids).size, ids.filter((id) => /\s/.test(id) || !document.getElementById(id))]).toEqual([14, []])
})

/** The names marked as new, in the pieces and in the list. */
const news = (): string[][] => [texts(document.querySelector('.fc'), '.fc-help .new i + span'), [...list().querySelectorAll('.skr:has(.tag.new) > b')].map((b) => b.textContent)]
const line = (): string | undefined => document.querySelector('.fc-new')?.firstChild?.textContent ?? undefined
const seenOf = (api: { ui: { set: unknown } }): unknown[] => (api.ui.set as ReturnType<typeof vi.fn>).mock.calls.flatMap(([p]) => ((p as UiState).skillsSeen ? [(p as UiState).skillsSeen] : []))

it('one that was not there is new', async () => {
  const old = ['a', 'b', 'c', 'd', 'e'].map((n) => item(`${n}-review`, 'personal'))
  const was = { skillsSeen: { '*': [...old.map((i) => `/${i.name}`), '/libretto:evidence'], 'shop-web': ['/p-review'] } }
  const items = [...libretto(), item('evidence', 'atril'), ...old, item('p-review', 'project'), item('z-review', 'project', { state: 'off' }), item('x-review', 'personal', { broken: true })]
  const api = await factory(items, {}, true, {}, was)
  // First of its place, though it is off.
  await waitFor(() => expect(helpers('review-work')[0]).toBe('z-review Apagada Nueva'))
  expect(news()).toEqual([['z-review Apagada Nueva'], ['/z-review']])
  expect(line()).toBe('/z-review')
  expect(texts(list(), '.tag.new')).toEqual(['Nueva'])
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Paso de /z-review' }).value).toBe('review-work')
  expect(seenOf(api)).toEqual([{ 'shop-web': ['/p-review', '/z-review'] }])
  // One that comes while it is in sight, too.
  window.atril.skills.set = vi.fn(async () => ({ items: [...items, item('slides', 'plugin', { plugin: 'office@acme' })], warnings: [] }))
  fireEvent.click(within(list()).getByRole('switch', { name: '/z-review activa' }))
  sure()
  await waitFor(() => expect(news()).toEqual([['z-review', 'slides'].map((n) => expect.stringContaining(n)), ['/z-review', '/office:slides']]))
  expect(document.querySelector('.fc-new')!.textContent).toBe('2 skills nuevas, cada una en su paso.')
  expect(seenOf(api).at(-1)).toEqual({ '*': [...was.skillsSeen['*'], '/office:slides'] })
  // Another tab, and they have been seen.
  fireEvent.click(screen.getByRole('tab', { name: /^Instaladas/ }))
  fireEvent.click(screen.getByRole('tab', { name: 'Fábrica' }))
  await act(async () => undefined)
  expect([news(), line()]).toEqual([[[], []], undefined])
})

it('the first time none is new', async () => {
  const two = [...repos, { ...repos[0]!, id: 'api', path: '/r/api' }]
  let answer: (l: { items: SkillItem[]; warnings: [] }) => void = () => undefined
  const mine = [...libretto(), item('a-review', 'personal')]
  const list1 = { items: [...mine, item('p-review', 'project')], warnings: [] as [] }
  const api = await factory(list1.items, { repos: two, skills: (id) => (id === 'api' ? new Promise((r) => (answer = r)) : Promise.resolve(list1)) })
  await waitFor(() => expect(seenOf(api)).toEqual([{ '*': ['/a-review'], 'shop-web': ['/p-review'] }]))
  expect([news(), line()]).toEqual([[[], []], undefined])
  // While another repo is on its way, what is in sight is not its own.
  fireEvent.change(screen.getByRole('combobox', { name: 'Repo del proyecto' }), { target: { value: 'api' } })
  await act(async () => undefined)
  fireEvent.change(within(list()).getByRole('searchbox'), { target: { value: 'a-review' } })
  fireEvent.click(within(list()).getByRole('button', { name: '/a-review' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Paso' }), { target: { value: 'all' } })
  expect(seenOf(api)).toHaveLength(1)
  await act(async () => answer({ items: [...mine, item('theirs', 'plugin', { plugin: 'x@acme' })], warnings: [] }))
  await waitFor(() => expect(seenOf(api).at(-1)).toEqual({ '*': ['/a-review', '/x:theirs'], api: [] }))
  expect(news()).toEqual([[], []])
  cleanup()
  // With no repo there is none to keep.
  const none = await factory(mine, { repos: [], skills: { '': { items: mine, warnings: [] } } })
  await waitFor(() => expect(seenOf(none)).toEqual([{ '*': ['/a-review'] }]))
})

it('one installed outside comes on going back to the window', async () => {
  const items = [...libretto(), item('a-review', 'personal')]
  await factory(items, {}, true, {}, { skillsSeen: { '*': ['/a-review'], 'shop-web': [] } })
  const list1 = vi.fn(async () => ({ items: [...items, item('b-review', 'personal')], warnings: [] }))
  window.atril.skills.list = list1
  // Not under a change on its way.
  let done: () => void = () => undefined
  window.atril.skills.set = vi.fn(() => new Promise<{ items: SkillItem[]; warnings: [] }>((r) => (done = () => r({ items, warnings: [] }))))
  fireEvent.click(within(list()).getByRole('switch', { name: '/a-review activa' }))
  sure()
  fireEvent.focus(window)
  expect(list1).not.toHaveBeenCalled()
  await act(async () => done())
  fireEvent.focus(window)
  await waitFor(() => expect(helpers('review-work')).toEqual(['b-review Nueva', 'a-review']))
  expect(list1).toHaveBeenCalledExactlyOnceWith('shop-web')
  // The other tabs are read as they were.
  fireEvent.click(screen.getByRole('tab', { name: /^Instaladas/ }))
  fireEvent.focus(window)
  expect(list1).toHaveBeenCalledTimes(1)
})

it('until what was seen is read none is new nor has its step', async () => {
  const api = await factory([...libretto(), item('a-review', 'personal')])
  const rail = within(screen.getByRole('navigation', { name: 'Pantallas' }))
  fireEvent.click(rail.getByRole('button', { name: /Ajustes/ }))
  let answer: (u: UiState) => void = () => undefined
  window.atril.ui.get = () => new Promise((r) => (answer = r))
  fireEvent.click(rail.getByRole('button', { name: /Skills/ }))
  await waitFor(() => expect(helpers('review-work')).toEqual(['a-review']))
  const asked = seenOf(api).length
  fireEvent.click(within(list()).getByRole('button', { name: '/a-review' }))
  expect(screen.queryByRole('combobox', { name: 'Paso' })).toBeNull()
  await act(async () => answer({ skillsSeen: { '*': [] } } as unknown as UiState))
  expect(helpers('review-work')).toEqual(['a-review Nueva'])
  expect(screen.getByRole('combobox', { name: 'Paso' })).toBeTruthy()
  expect(seenOf(api).slice(asked)).toEqual([{ '*': ['/a-review'], 'shop-web': [] }])
})

it('its step is chosen by hand', async () => {
  const api = await factory([...libretto(), item('evidence', 'atril'), item('a-review', 'personal'), item('b-review', 'personal'), item('bad', 'personal', { broken: true })], {}, true, {}, { skillsSeen: { '*': ['/libretto:evidence', '/b-review'] }, skillSteps: { '/b-review': 'write-plan' } })
  await waitFor(() => expect(line()).toBe('/a-review'))
  expect([helpers('review-work'), helpers('write-plan')]).toEqual([['a-review Nueva'], ['b-review']])
  const pick = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Paso de /a-review' })
  expect([...pick.options].map((o) => o.text)).toEqual(['Encontrar', 'Acordar', 'Planear', 'Repartir', 'Releer', 'Construir', 'Revisar', 'Presentar', 'Guardar', 'Abrir la MR', 'En todos los pasos'])
  fireEvent.change(pick, { target: { value: 'write-plan' } })
  expect([helpers('review-work'), helpers('write-plan')]).toEqual([[], ['a-review Nueva', 'b-review']])
  expect(api.ui.set).toHaveBeenLastCalledWith({ skillSteps: { '/a-review': 'write-plan' } })
  expect(pick.value).toBe('write-plan')
  // From its detail, and back to Atril's.
  fireEvent.click(within(list()).getByRole('button', { name: '/b-review' }))
  const step = within(screen.getByRole('complementary', { name: '/b-review' })).getByRole<HTMLSelectElement>('combobox', { name: 'Paso' })
  expect(step.closest('p')!.firstChild!.textContent).toBe('Paso')
  expect([step.value, step.options[11]!.text]).toEqual(['write-plan', 'El que eligió Atril'])
  fireEvent.change(step, { target: { value: '' } })
  expect(api.ui.set).toHaveBeenLastCalledWith({ skillSteps: { '/b-review': null } })
  expect([helpers('review-work'), step.value, step.options.length]).toEqual([['b-review'], 'review-work', 11])
  // Its row is another one now: closed, the focus goes to it, or to the search when it is not in sight.
  const shut = (): void => void fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Cerrar' }))
  shut()
  expect(document.activeElement).toBe(within(list()).getByRole('button', { name: '/b-review' }))
  fireEvent.click(at('review-work').querySelector('.fc-step')!)
  fireEvent.click(within(list()).getByRole('button', { name: '/b-review' }))
  fireEvent.change(screen.getByRole('combobox', { name: 'Paso' }), { target: { value: 'all' } })
  shut()
  expect(document.activeElement).toBe(within(list()).getByRole('searchbox'))
  fireEvent.click(at('review-work').querySelector('.fc-step')!)
  // Not for the ones of Libretto, nor the broken ones.
  fireEvent.click(within(list()).getByRole('button', { name: '/libretto:evidence' }))
  expect(within(screen.getByRole('complementary', { name: '/libretto:evidence' })).queryByRole('combobox')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: /^Instaladas/ }))
  fireEvent.click(screen.getByRole('button', { name: '/bad' }))
  expect(within(screen.getByRole('complementary', { name: '/bad' })).queryByRole('combobox')).toBeNull()
  cleanup()
  // Nor for one of a plugin that is off, nor in the usual design, that has no factory.
  const detail = (name: string): HTMLElement => (fireEvent.click(screen.getByRole('button', { name })), screen.getByRole('complementary', { name }))
  await factory(some())
  fireEvent.click(screen.getByRole('tab', { name: /^Instaladas/ }))
  fireEvent.click(screen.getByRole('button', { name: /^old/ }))
  const off = detail('/old:gone-tests')
  expect([within(off).queryByRole('combobox'), off.querySelector('.skd-step')]).toEqual([null, null])
  expect(within(detail('/a-review')).getByRole('combobox')).toBeTruthy()
  cleanup()
  await factory(some(), {}, false)
  expect(within(detail('/a-review')).queryByRole('combobox')).toBeNull()
})

it('the works are in the step they are at', async () => {
  const stages: [string, StageName | null][] = [['w1', 'intake'], ['w2', 'spec'], ['w3', 'plan'], ['w4', 'build'], ['w5', 'done'], ['w6', 'landed'], ['w7', 'build'], ['w8', 'build'], ['w9', 'no-libretto'], ['wa', null], ['wb', 'build'], ['wc', 'build'], ['wd', 'plan']]
  const works = stages.map(([id]) => ({ ...workspace(id, `feat/${id}`, true), ...(id === 'wb' && { merged: true as const }) }))
  const states: Record<string, AgentState> = Object.fromEntries(stages.map(([id]) => [id, id === 'wc' ? 'stopped' : 'working']))
  const flows: Record<string, FlowStage> = Object.fromEntries(stages.flatMap(([id, stage]) => (stage ? [[id, { stage, others: [] }]] : [])))
  await factory(STEPS.map((n) => item(n, 'atril')), { workspaces: works, states, flows })
  await waitFor(() => expect(texts(at('find-work'), '.fc-works li')).toEqual(['feat/w1']))
  expect(path().map((li) => texts(li, '.fc-works li'))).toEqual([['feat/w1'], ['feat/w2'], ['feat/w3', 'feat/wd'], [], [], ['feat/w4', 'feat/w7', 'y 1 más'], ['feat/w5'], [], [], ['feat/w6']])
  expect(path().map((li) => li.querySelector('.fc-works')?.getAttribute('aria-label') ?? null)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ([3, 4, 7, 8].includes(n) ? null : 'Trabajos en este paso')))
  fireEvent.click(within(at('review-work')).getByRole('button', { name: 'feat/w5' }))
  await waitFor(() => expect(document.querySelector('.works [aria-current="true"]')!.closest<HTMLElement>('[data-work]')!.dataset['work']).toBe('w5'))
  expect(document.activeElement!.id).toBe(composerId('w5'))
})
