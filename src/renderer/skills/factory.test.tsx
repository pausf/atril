// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, FlowStage, SkillItem, SkillUse, StageName } from '../../preload/api'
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

async function factory(items: SkillItem[], seed: Seed = {}, dock = true, usage: Record<string, SkillUse> = {}) {
  const api = mockApi({ repos, skills: { 'shop-web': { items, warnings: [] } }, workspaces: [workspace('w0', 'zero', true)], ...seed }, { tutorialSeen: true, theme: 'light', folded: {}, ...(dock && { look: 'dock' }) }, { skills: { usage: vi.fn(async () => ({ usage })), catalog: vi.fn(async () => ({ catalog: { installed: [], available: [] } })) } })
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
const texts = (el: Element | null, sel: string): (string | null)[] => [...(el?.querySelectorAll(sel) ?? [])].map((b) => b.textContent)
const helpers = (id: string): (string | null)[] => texts(at(id), '.fc-help button')

it('with the dock the ten steps are a path', async () => {
  // One missing, and one that cannot be read.
  // Neither one's own nor a command with its name stands for the missing one.
  const items = [item('write-spec', 'personal'), item('write-plan', 'personal'), item('write-plan', 'atril', { kind: 'command', path: '/x/command' }), ...STEPS.filter((s) => s !== 'write-plan').map((n) => item(n, 'atril', n === 'record-work' ? { broken: true } : {})), item('find-work', 'personal', { description: 'x' })]
  await factory(items)
  expect(tabs()).toEqual(expect.arrayContaining(['Fábrica*', 'Instaladas 13', 'Por instalar 0']))
  expect(document.querySelector('.fc > .lead')!.textContent).toBe('El camino de cada tarea, de la idea a la MR. Enciende o apaga una skill y lo verás aquí.')
  expect(document.querySelector('.fc ol')!.getAttribute('aria-label')).toBe('Los pasos de una tarea')
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.queryByRole('group', { name: 'Filtro' })).toBeNull()
  expect(screen.queryByRole('group', { name: 'Resumen' })).toBeNull()
  expect(document.getElementById(screen.getByRole('tab', { name: 'Fábrica' }).getAttribute('aria-controls')!)!.getAttribute('aria-label')).toBe('Fábrica')
  expect(texts(document.querySelector('.fc'), '.fc-end')).toEqual(['Tarea o idea', 'MR lista'])
  expect(path().map((li) => li.querySelector('.fc-step')!.textContent)).toEqual([
    'Encontrarfind-work',
    'Acordarwrite-spec',
    'PlanearFalta: se salta',
    'Repartirwrite-tasks',
    'Releerreview-spec',
    'Construirbuild-and-check',
    'Revisarreview-work',
    'Presentarpresent-work',
    'GuardarFalta: se salta',
    'Abrir la MRcreate-pull-request'
  ])
  expect(path().map((li) => li.querySelector<HTMLButtonElement>('.fc-step')!.disabled)).toEqual([false, false, true, false, false, false, false, false, true, false])
  expect(path().map((li) => li.className === 'gone')).toEqual([false, false, true, false, false, false, false, false, true, false])
  expect(path().map((li) => li.querySelector('.fc-yes')?.textContent)).toEqual([undefined, undefined, undefined, undefined, 'Tu sí', undefined, undefined, undefined, undefined, undefined])
  const step = at('write-spec').querySelector<HTMLButtonElement>('.fc-step')!
  fireEvent.click(step)
  expect(screen.getByRole('complementary', { name: '/libretto:write-spec' })).toBeTruthy()
  expect([...document.querySelectorAll('.fc [aria-current]')]).toEqual([step])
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
  expect(helpers('review-work')).toEqual(['most-review', 'used-review', 'a-review', 'b-review', 'y 2 más'])
  const more = within(at('review-work')).getByRole('button', { name: 'y 2 más' })
  expect(more.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(more)
  expect(helpers('review-work')).toEqual(['most-review', 'used-review', 'a-review', 'b-review', 'called-review Solo si la llamas tú', 'off-review Apagada', 'Ver menos'])
  expect(texts(at('review-work'), '.dim')).toEqual(['called-review Solo si la llamas tú', 'off-review Apagada'])
  fireEvent.click(within(at('review-work')).getByRole('button', { name: 'Ver menos' }))
  expect(helpers('review-work').length).toBe(5)
  expect(within(at('review-work')).getByRole('list', { name: 'Lo que ayuda en «Revisar»' })).toBeTruthy()
  // Libretto's own do not help in a step, though their names have its words.
  expect(at('create-pull-request').querySelector('.fc-help')).toBeNull()
  expect([document.querySelector('.fc-all h2')!.textContent, document.querySelector('.fc-all ul')!.getAttribute('aria-label')]).toEqual(['En todos los pasos', 'En todos los pasos'])
  expect(texts(document.querySelector('.fc-all'), 'button')).toEqual(['evidence', 'libretto-pr', 'short'])
  cleanup()
  await factory(STEPS.map((n) => item(n, 'atril')))
  expect(document.querySelector('.fc-all')).toBeNull()
})

it('one turned off says so in its place', async () => {
  const mine = item('a-review', 'personal')
  const rest = [...STEPS.map((n) => item(n, 'atril')), ...['b', 'c', 'd', 'e', 'f'].map((n) => item(`${n}-review`, 'personal'))]
  await factory([...rest, mine])
  window.atril.skills.set = vi.fn(async () => ({ items: [...rest, { ...mine, state: 'off' as const }], warnings: [] }))
  fireEvent.click(within(at('review-work')).getByRole('button', { name: 'a-review' }))
  const detail = screen.getByRole('complementary', { name: '/a-review' })
  fireEvent.click(within(detail).getByRole('radio', { name: 'Apagada' }))
  const yes = screen.queryByRole('dialog')
  if (yes) fireEvent.click(within(yes).getAllByRole('button').at(-1)!)
  await waitFor(() => expect(helpers('review-work')).toEqual(['b-review', 'c-review', 'd-review', 'e-review', 'a-review Apagada', 'y 1 más']))
  expect(at('review-work').querySelector('[aria-current]')!.textContent).toBe('a-review Apagada')
  // It stays there, and with the focus, when its detail closes.
  fireEvent.click(within(detail).getByRole('button', { name: 'Cerrar' }))
  expect(document.activeElement!.textContent).toBe('a-review Apagada')
  // Deleted, there is nothing to go back to: its tab.
  window.atril.skills.trash = vi.fn(async () => ({ list: { items: rest, warnings: [] } }))
  fireEvent.click(document.activeElement!)
  fireEvent.click(within(screen.getByRole('complementary', { name: '/a-review' })).getByRole('button', { name: 'Borrar' }))
  fireEvent.click(within(screen.getByText('¿Borrar /a-review?').closest<HTMLElement>('.skd-ask')!).getByRole('button', { name: 'Borrar' }))
  await waitFor(() => expect(screen.queryByRole('complementary', { name: '/a-review' })).toBeNull())
  expect(document.activeElement!.textContent).toBe('Fábrica')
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
