// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationRun, Automations, NotifyTarget, RepoView, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const HOUR = 3_600_000
const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const auto = (id: string, more: Partial<Automation> = {}): Automation => ({ id, name: `A ${id}`, kind: 'repo', repoId: 'shop', when: { every: 'hour' }, on: true, since: 0, ...more })
const run = (id: string, state: AutomationRun['state'], more: Partial<AutomationRun> = {}): AutomationRun => ({ id, automationId: id, name: `A ${id}`, repoId: 'shop', at: Date.now() - 12 * 60_000, ms: 12_400, state, lines: [], ...more })

async function open(data: Partial<Automations> = {}, over: { wide?: boolean; ui?: Partial<UiState>; bots?: boolean } = {}) {
  mockSystemTheme(false, over.wide ?? true)
  const user = userEvent.setup()
  const api = mockApi({ repos: [repo('shop'), repo('api')], workspaces: [workspace('w1', 'shop')], ...(over.ui && { ui: over.ui }) })
  if (over.bots) vi.mocked(window.atril.bots.get).mockResolvedValue({ state: 'ok', bots: [{ id: 'ada', name: 'Ada', waits: [], turns: [] }] })
  const a = vi.mocked(window.atril.automations)
  const listeners: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (cb) => (listeners.push(cb), () => undefined)
  const notice = (id: string): Promise<void> => act(async () => listeners.forEach((cb) => cb({ kind: 'auto', id })))
  const set = (d: Partial<Automations>): void => void a.get.mockResolvedValue({ items: [], runs: [], limit: 50, week: 10, ...d })
  set(data)
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  const el = await waitFor(() => document.querySelector<HTMLElement>('.autos')!)
  const area = within(el)
  await waitFor(() => expect(area.getByText(/activas?$/)).toBeTruthy())
  const pushed = (d: Partial<Automations>): Promise<void> => {
    set(d)
    return act(async () => a.onChange.mock.calls.forEach(([cb]) => cb()))
  }
  return { user, a, set, area, el, notice, api, pushed }
}

const list = (): HTMLElement => document.querySelector<HTMLElement>('.auto-side')!
const rows = (): HTMLElement[] => [...list().querySelectorAll<HTMLElement>('.auto-rows button')]
const row = (name: RegExp): HTMLElement => within(list()).getByRole('button', { name })
const chosen = (): (string | undefined)[] => rows().filter((b) => b.getAttribute('aria-current')).map((b) => b.querySelector('b')!.textContent!)
const pane = (): HTMLElement => document.querySelector<HTMLElement>('.auto-pane')!
const heading = (): string | null => within(pane()).queryAllByRole('heading', { level: 2 })[0]?.textContent ?? null

it("the sidebar is the person's automations", async () => {
  const items = [auto('a'), auto('b', { when: { every: 'weekdays', at: 8 } }), auto('c'), auto('d'), auto('e'), auto('f'), auto('g', { on: false }), auto('h'), auto('i'), auto('j', { on: false })]
  const runs = [
    run('a', 'found', { lines: ['Red', 'Clash'] }),
    run('b', 'failed'),
    run('c', 'skipped'),
    run('d', 'running'),
    run('e', 'fine'),
    run('f', 'started'),
    run('g', 'found', { lines: ['Red'] }),
    // Only the last one counts.
    run('i', 'fine'),
    run('old', 'failed', { automationId: 'i' }),
    run('j', 'fine')
  ]
  const { user, area, el, api } = await open({ items, runs }, { bots: true })
  expect(area.getByRole('heading', { level: 1, name: 'Automatizaciones' })).toBeTruthy()
  const ul = area.getByRole('list', { name: 'Tus automatizaciones' })
  const read = [...ul.querySelectorAll('button')].map((b) => [b.querySelector('.auto-mark')!.textContent, b.querySelector('b')!.textContent, ...[...b.querySelectorAll('small')].map((s) => s.textContent)])
  expect(read).toEqual([
    ['!', 'A a', 'Cada hora', '2 cosas que mirar'],
    ['!', 'A b', 'De lunes a viernes a las 8:00', 'no ha podido acabar'],
    ['·', 'A c', 'Cada hora', 'no ha empezado'],
    ['·', 'A d', 'Cada hora', 'Ejecutándose…'],
    ['✓', 'A e', 'Cada hora', 'todo bien'],
    ['·', 'A f', 'Cada hora', 'su trabajo está abierto'],
    ['·', 'A g', 'Cada hora', 'Apagada'],
    ['·', 'A h', 'Cada hora', 'Sin estrenar'],
    ['✓', 'A i', 'Cada hora', 'todo bien'],
    ['·', 'A j', 'Cada hora', 'Apagada']
  ])
  // Never colour alone: the mark is drawn beside the words, and hidden from whoever hears them.
  expect([...ul.querySelectorAll('.auto-mark')].map((m) => [m.classList.contains('wrong'), m.getAttribute('aria-hidden')])).toEqual(items.map((a) => [a.id === 'a' || a.id === 'b', 'true']))
  expect([...ul.querySelectorAll('small.wrong')].map((s) => s.textContent)).toEqual(['2 cosas que mirar', 'no ha podido acabar'])
  expect([chosen(), ul.querySelector('b')!.title, within(pane()).getByRole('heading', { level: 2 }).title]).toEqual([['A a'], 'A a', 'A a'])
  await user.click(row(/^A e/))
  expect([chosen(), row(/^A e/).getAttribute('aria-current'), heading()]).toEqual([['A e'], 'true', 'A e'])

  // In place of the projects, the tasks and the foot; the bots are the last thing there.
  expect(document.querySelector<HTMLElement>('.work')!.hidden).toBe(true)
  expect(el.querySelector('aside')).toBe(list())
  expect(list().className).toBe('col left auto-side')
  expect(el.querySelector('.side-foot')).toBeNull()
  expect(within(list()).queryByRole('button', { name: /Abrir proyecto|Nueva tarea/ })).toBeNull()
  const bots = await within(list()).findByRole('region', { name: 'Tus bots' })
  expect([list().lastElementChild, within(bots).getByRole('button', { name: /^Ada/ }) !== null]).toEqual([bots, true])

  // ⌘L goes to this list and not to the hidden one of the works.
  act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
  expect(document.activeElement).toBe(rows()[0])
  // ⌘B hides it, and ⌘L brings it back.
  const side = screen.getByRole('button', { name: 'Barra lateral' })
  expect([side.getAttribute('aria-expanded'), (side as HTMLButtonElement).disabled]).toEqual(['true', false])
  act(() => api.menu({ kind: 'sidebar' }))
  expect([list().className, side.getAttribute('aria-expanded'), document.activeElement]).toEqual(['auto-side', 'false', side])
  act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
  expect([list().className, document.activeElement]).toEqual(['col left auto-side', rows()[0]])
}, 30_000)

it('one shows what it found, now and before', async () => {
  const items = [auto('a', { repoId: undefined, kind: 'ask', text: 'Mira' }), auto('b'), auto('n', { when: { every: 'weekdays', at: 9 } }), auto('o', { on: false })]
  const at = (hours: number): number => Date.now() - hours * HOUR
  const runs = [
    run('r1', 'found', { automationId: 'a', at: at(1), lines: ['Red'], repoId: undefined }),
    run('r2', 'fine', { automationId: 'a', at: at(2) }),
    run('x', 'fine', { automationId: 'b' }),
    run('r3', 'failed', { automationId: 'a', at: at(3), lines: ['Sin red'], workspaceId: 'w1' })
  ]
  const { user, area, pushed } = await open({ items, runs })
  const main = within(pane())
  expect(heading()).toBe('A a')
  expect(main.getByRole('switch', { name: 'A a' }).getAttribute('aria-checked')).toBe('true')
  expect([...pane().querySelectorAll('.auto-about > span')].map((s) => s.textContent)).toEqual(['Usa tu plan', 'Cada hora', 'Todos los proyectos'])
  const entries = (): HTMLElement[] => [...pane().querySelectorAll<HTMLElement>('.auto-list > li')]
  const read = (): (string | null)[][] => entries().map((li) => [...li.querySelectorAll('.auto-fold, .auto-what > b, .auto-meta > span, .auto-what li, .btn')].map((e) => e.textContent))
  expect(read()).toEqual([
    ['A r1', '1 cosa que mirar', 'Todos los proyectos', 'hace 1 h', '12 s', 'Red', 'Crear tarea'],
    ['hace 2 h · todo bien'],
    ['hace 3 h · no ha podido acabar']
  ])
  expect(main.getByRole('heading', { level: 3, name: 'Antes' })).toBeTruthy()
  expect([...pane().querySelectorAll('.auto-list.runs')].map((l) => l.getAttribute('aria-label'))).toEqual(['Ejecuciones', 'Antes'])
  const fold = (name: RegExp): HTMLElement => main.getByRole('button', { name })
  expect([fold(/todo bien/).getAttribute('aria-expanded'), fold(/acabar/).querySelector('.wrong')!.textContent, fold(/todo bien/).querySelector('.wrong')]).toEqual(['false', 'no ha podido acabar', null])
  // Each on its own.
  await user.click(fold(/todo bien/))
  await user.click(fold(/acabar/))
  expect(read().slice(1)).toEqual([
    ['hace 2 h · todo bien', 'shop', '12 s'],
    ['hace 3 h · no ha podido acabar', 'shop', '12 s', 'Sin red', 'Abrir']
  ])
  expect(fold(/todo bien/).getAttribute('aria-expanded')).toBe('true')
  await user.click(fold(/todo bien/))
  expect(read().slice(1).map((r) => r.length)).toEqual([1, 5])

  // With one run there is nothing before.
  await user.click(row(/^A b/))
  expect([entries().length, within(pane()).queryByRole('heading', { name: 'Antes' })]).toEqual([1, null])
  expect([...pane().querySelectorAll('.auto-about > span')].map((s) => s.textContent)).toEqual(['Gratis', 'Cada hora', 'shop'])
  // The limit is said only on one that uses the plan.
  expect(area.queryByRole('combobox')).toBeNull()

  await user.click(row(/^A n/))
  expect([entries().length, within(pane()).getByText(/^Aún no se ha ejecutado/).textContent]).toEqual([0, 'Aún no se ha ejecutado. Programada: De lunes a viernes a las 9:00.'])
  await user.click(row(/^A o/))
  expect(within(pane()).getByText(/^Aún no se ha ejecutado/).textContent).toBe('Aún no se ha ejecutado y está apagada.')
  expect(within(pane()).getByRole('switch', { name: 'A o' }).getAttribute('aria-checked')).toBe('false')
  // A newer run takes the place of the newest, which goes with the rest.
  await user.click(row(/^A b/))
  await pushed({ items, runs: [run('y', 'found', { automationId: 'b', lines: ['Clash'] }), ...runs] })
  expect(read().map((r) => r[0])).toEqual(['A y', expect.stringMatching(/todo bien$/)])
}, 30_000)

it('it opens on the one with something to look at', async () => {
  const items = [auto('a'), auto('b', { on: false }), auto('c'), auto('d')]
  const fine = run('a', 'fine')
  const runs = [fine, run('old', 'found', { automationId: 'a', lines: ['x'] }), run('b', 'found', { lines: ['x'] }), run('c', 'failed'), run('d', 'found', { lines: ['x'] })]
  const { user, a, set, pushed, notice } = await open({ items, runs })
  expect(chosen()).toEqual(['A c'])
  // Read again, what is chosen stays, whatever was found meanwhile.
  await pushed({ items, runs: [run('a', 'found', { lines: ['x'] }), ...runs] })
  expect([chosen(), heading()]).toEqual([['A c'], 'A c'])
  // Deleted: it chooses anew.
  await pushed({ items: items.filter((x) => x.id !== 'c'), runs })
  await waitFor(() => expect(chosen()).toEqual(['A d']))

  // One just saved is the one chosen, though main tells of it before the dialog has its answer.
  await user.click(row(/Nueva automatización$/))
  await user.click(within(pane()).getByRole('button', { name: 'Escribir la mía' }))
  await user.click(screen.getByRole('button', { name: 'Mejor pedírselo a un agente' }))
  const form = within(screen.getByRole('dialog', { name: 'Nueva automatización' }))
  await user.type(form.getByLabelText('Nombre'), 'Mía')
  await user.type(form.getByLabelText('Qué tiene que hacer'), 'Mira')
  // Another AI made one of its own meanwhile.
  const more = [...items.filter((x) => x.id !== 'c'), auto('m'), auto('n', { kind: 'ask', text: 'Mira' })]
  a.save.mockResolvedValueOnce({ ok: true, id: 'n' })
  await pushed({ items: more, runs })
  await user.click(form.getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(chosen()).toEqual(['A n']))
  // Only once: what is chosen afterwards stays.
  const before = pane()
  await user.click(row(/^A a/))
  // Another one is read from its top.
  expect(pane()).not.toBe(before)
  await pushed({ items: more, runs })
  expect(chosen()).toEqual(['A a'])
  await user.click(row(/^A n/))

  // Edited too, also when something else was chosen with the form open.
  await user.click(within(pane()).getByRole('button', { name: 'Editar «A n»' }))
  await notice('d')
  await waitFor(() => expect(chosen()).toEqual(['A d']))
  set({ items: more, runs })
  await user.click(within(screen.getByRole('dialog', { name: 'Editar automatización' })).getByRole('button', { name: 'Guardar' }))
  await waitFor(() => expect(chosen()).toEqual(['A n']))
  expect(a.save).toHaveBeenCalledTimes(2)

  // With nothing to look at, the first; with none, the templates, which stay.
  cleanup()
  await open({ items, runs: [fine] })
  expect(chosen()).toEqual(['A a'])
  cleanup()
  const none = await open()
  expect([chosen(), heading()]).toEqual([['Nueva automatización'], 'Nueva automatización'])
  expect(within(pane()).getByRole('heading', { name: 'Empezar desde una plantilla' })).toBeTruthy()
  await none.pushed({ items })
  expect([chosen(), heading()]).toEqual([['Nueva automatización'], 'Nueva automatización'])
}, 30_000)

it('templates, runs and the line are in the list', async () => {
  const { user, el, area } = await open({ items: [auto('a'), auto('b', { on: false })], runs: [run('a', 'fine')] })
  const more = (): (string | null)[] => rows().slice(-3).map((b) => b.querySelector('b')!.textContent)
  expect(more()).toEqual(['Nueva automatización', 'Todas las ejecuciones', 'En fila'])
  expect(rows().slice(-3).map((b) => [b.querySelector('.auto-mark')!.textContent, b.querySelector('.auto-mark')!.getAttribute('aria-hidden')])).toEqual([['+', 'true'], ['≡', 'true'], ['⋯', 'true']])
  expect(area.getByText('1 activa')).toBeTruthy()
  // The heading and how many are on, over the list; no other way to a new one.
  const head = area.getByRole('heading', { level: 1, name: 'Automatizaciones' }).closest('header')!
  expect([list().contains(head), head.textContent, head.compareDocumentPosition(rows()[0]!) & Node.DOCUMENT_POSITION_FOLLOWING]).toEqual([true, 'Automatizaciones1 activa', Node.DOCUMENT_POSITION_FOLLOWING])
  expect(within(el).getAllByRole('button', { name: /Nueva automatización/ })).toHaveLength(1)
  expect(within(pane()).queryByText('Empezar desde una plantilla')).toBeNull()

  await user.click(row(/Nueva automatización$/))
  expect([row(/Nueva automatización$/).getAttribute('aria-current'), heading(), chosen().length]).toEqual(['true', 'Nueva automatización', 1])
  expect(within(pane()).getByText('Lo que Atril hace solo mientras está abierto. Nunca fusiona, sube ni publica.')).toBeTruthy()
  expect(pane().querySelectorAll('.auto-tpls button')).toHaveLength(15)
  await user.click(within(pane()).getByRole('button', { name: 'Escribir la mía' }))
  await user.click(screen.getByRole('button', { name: 'Mejor pedírselo a un agente' }))
  expect((within(screen.getByRole('dialog', { name: 'Nueva automatización' })).getByLabelText('Nombre') as HTMLInputElement).value).toBe('')
  await user.keyboard('{Escape}')

  await user.click(row(/Todas las ejecuciones$/))
  expect([row(/Todas las ejecuciones$/).getAttribute('aria-current'), row(/Nueva automatización$/).getAttribute('aria-current'), heading()]).toEqual(['true', null, 'Todas las ejecuciones'])
  expect(within(within(pane()).getByRole('list', { name: 'Ejecuciones' })).getByText('todo bien')).toBeTruthy()

  await user.click(row(/En fila$/))
  expect([row(/En fila$/).getAttribute('aria-current'), heading()]).toEqual(['true', 'En fila'])
  expect(await within(pane()).findByText(/^No espera ninguna/)).toBeTruthy()
  expect(within(pane()).queryByRole('list', { name: 'Ejecuciones' })).toBeNull()

  // Before they are read there is no count, and nothing to begin from that could not know what there is.
  cleanup()
  mockApi({ repos: [repo('shop')] })
  vi.mocked(window.atril.automations.get).mockRejectedValue(new Error('EISDIR'))
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Automatizaciones' }))
  await screen.findByText('No he podido leer tus automatizaciones.')
  await user.click(row(/Nueva automatización$/))
  expect([heading(), within(pane()).queryByRole('button', { name: 'Escribir la mía' }), list().querySelector('.where')]).toEqual(['Nueva automatización', null, null])
}, 30_000)

it('without a sidebar the list is over it', async () => {
  const items = [auto('a'), auto('b')]
  const names = (): (string | null)[] => rows().map((b) => b.querySelector('b')!.textContent)
  const whole = ['A a', 'A b', 'Nueva automatización', 'Todas las ejecuciones', 'En fila']
  const narrow = await open({ items }, { wide: false, bots: true })
  expect([list().className, narrow.el.className, names()]).toEqual(['auto-side', 'autos flat', whole])
  expect([narrow.el.firstElementChild, narrow.el.lastElementChild]).toEqual([list(), pane()])
  expect(within(list()).queryByRole('region', { name: 'Tus bots' })).toBeNull()
  act(() => narrow.api.menu({ kind: 'focus', target: 'sidebar' }))
  expect(document.activeElement).toBe(rows()[0])
  // What is pressed under a long list comes in sight; beside it, nothing moves.
  const seen: unknown[] = []
  Element.prototype.scrollIntoView = function (this: Element, how) {
    seen.push([this.className, how])
  }
  await narrow.user.click(row(/^A b/))
  expect(seen).toEqual([['tasks-screen auto-pane', { block: 'nearest' }]])
  await narrow.pushed({ items })
  expect(seen).toHaveLength(1)
  cleanup()

  const folded = await open({ items }, { ui: { folded: { sidebar: true } }, bots: true })
  await waitFor(() => expect(list().className).toBe('auto-side'))
  expect([folded.el.className, names(), within(list()).queryByRole('region', { name: 'Tus bots' })]).toEqual(['autos flat', whole, null])
  cleanup()

  const wide = await open({ items }, { bots: true })
  expect([list().className, wide.el.className]).toEqual(['col left auto-side', 'autos'])
  await wide.user.click(row(/^A b/))
  expect([chosen(), seen.length]).toEqual([['A b'], 1])
  expect(await within(list()).findByRole('region', { name: 'Tus bots' })).toBeTruthy()

  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/\n\.autos\.flat \{[^}]*display: block;/)
  expect(css).toMatch(/\n\.autos > \.col\.left \{\s*width: 288px;/)
}, 30_000)
