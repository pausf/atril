// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Bot, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = async (more: Partial<UiState> = { look: 'dock' }, states: Parameters<typeof mockApi>[0] = {}, before: () => void = () => undefined) => {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart'), workspace('aaaaaaa2', 'feat/mail'), workspace('aaaaaaa3', 'feat/map')], states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you', aaaaaaa3: 'done' }, ...states }, { tutorialSeen: true, theme: 'auto', folded: {}, ...more })
  before()
  render(<App />)
  await screen.findByRole('button', { name: 'Proyectos' }).catch(() => screen.findAllByText('feat/cart'))
  return { user, api }
}
const rail = (): HTMLElement => document.querySelector<HTMLElement>('.rail')!

it('the dock is chosen in settings', async () => {
  const { user, api } = await open({})
  expect([document.querySelector('.docked'), document.querySelector('.works'), document.querySelector('.deck')]).toEqual([null, null, null])
  await user.click(within(rail()).getByRole('button', { name: 'Ajustes' }))
  const usual = async (): Promise<HTMLElement> => screen.findByRole('group', { name: 'Cómo se ve Atril' })
  if (!screen.queryByRole('group', { name: 'Cómo se ve Atril' })) await user.click(screen.getByRole('button', { name: /^Apariencia/ }))
  const pressed = async (): Promise<string[]> => [...(await usual()).querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent!)
  expect(await pressed()).toEqual(['El de siempre'])
  expect(screen.getByText('Cómo se ve Atril')).toBeTruthy()
  await user.click(within(await usual()).getByRole('button', { name: 'Muelle' }))
  expect(await pressed()).toEqual(['Muelle'])
  expect(screen.getByText('Con el muelle, las secciones van abajo y tus trabajos arriba, sin barras a los lados.')).toBeTruthy()
  expect(api.ui.set).toHaveBeenLastCalledWith({ look: 'dock' })
  expect(document.querySelector('.docked .deck .rail')).toBeTruthy()
  await user.click(within(await usual()).getByRole('button', { name: 'El de siempre' }))
  expect(document.querySelector('.docked')).toBeNull()
})

it('the sections are below with their names', async () => {
  const { user } = await open()
  expect([...rail().querySelectorAll('.rname')].map((n) => n.textContent)).toEqual(['Trabajo', 'Tareas', 'Tablero', 'MR', 'QA', 'Automatizaciones', 'Pods', 'Bots', 'Skills', 'Ajustes'])
  expect(rail().querySelector('.rbadge')!.textContent).toBe('1')
  expect(within(rail()).getByRole('button', { name: 'Trabajo: 1 te espera' })).toBeTruthy()
  expect(document.querySelector('.bell i')).toBeNull()
  expect(screen.getByRole('button', { name: 'Buscar' }).title).toBe('Buscar ⌘K')
  await user.click(screen.getByRole('button', { name: 'Avisos' }))
  expect(screen.getByRole('button', { name: 'Avisos' }).getAttribute('aria-current')).toBe('page')
  await user.click(screen.getByRole('button', { name: 'Buscar' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

it('the title bar says who waits', async () => {
  // As its card says it: landed and not accepted is to be reviewed; a finished turn is not.
  const { user } = await open(undefined, { nextup: [{ kind: 'agent', id: 'aaaaaaa2' }, { kind: 'agent', id: 'aaaaaaa1' }, { kind: 'task', key: 'WEB-1' }], flows: { aaaaaaa3: { stage: 'landed' } } } as never)
  await waitFor(() => expect(document.querySelector('.bar-status span')!.textContent).toContain('listo'))
  const said = document.querySelector<HTMLButtonElement>('.bar-status')!
  expect(said.textContent).toBe('1 te espera1 trabaja solo · 1 listo para ver')
  expect(document.querySelector('.bar .in-bar')).toBeTruthy()
  expect(document.querySelector('footer.foot')).toBeNull()
  expect(within(rail()).getByRole('button', { name: 'Tareas: 1 por empezar' })).toBeTruthy()
  await user.click(said)
  expect(document.querySelector('.wk.on')!.getAttribute('data-work')).toBe('aaaaaaa2')
})

it('the works are above only in work', async () => {
  const { user } = await open()
  const works = (): string[] => [...document.querySelectorAll('.works .wk')].map((w) => w.getAttribute('data-work')!)
  expect(works()).toEqual(['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3'])
  await user.click(document.querySelector<HTMLElement>('[data-work=aaaaaaa3] .wk-open')!)
  expect(document.querySelector('.wk.on')!.getAttribute('data-work')).toBe('aaaaaaa3')
  await user.click(within(rail()).getByRole('button', { name: /^Tareas/ }))
  expect(works()).toEqual([])
  expect(document.querySelector('.work')!.hasAttribute('hidden')).toBe(true)
})

it('the projects open over the window', async () => {
  const { user } = await open()
  const side = (): Element | null => document.querySelector('.col.left')
  const button = (): HTMLElement => screen.getByRole('button', { name: 'Proyectos' })
  expect(side()).toBeNull()
  await user.click(button())
  expect(side()).toBeTruthy()
  expect(button().getAttribute('aria-expanded')).toBe('true')
  await user.keyboard('a')
  expect(side()).toBeTruthy()
  // An Escape that something else took is not for it.
  const taken = (e: KeyboardEvent): void => e.preventDefault()
  document.addEventListener('keydown', taken, true)
  await user.keyboard('{Escape}')
  document.removeEventListener('keydown', taken, true)
  expect(side()).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(side()).toBeNull()
  expect(document.activeElement).toBe(button())
  await user.click(button())
  await user.click(side()!.querySelector<HTMLElement>('[data-work=aaaaaaa2] .ws-row')!)
  expect(side()).toBeNull()
  expect(document.querySelector('.wk.on')!.getAttribute('data-work')).toBe('aaaaaaa2')
  // Closed, Escape is no longer its own.
  const at = document.activeElement
  await user.keyboard('{Escape}')
  expect([at === button(), document.activeElement === button()]).toEqual([false, false])
})

it('the conversation has the whole width', async () => {
  const { user, api } = await open()
  const body = (): string => document.querySelector('.work > .body')!.className
  expect(body()).toContain('no-panel')
  expect(body()).toContain('no-side')
  await user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
  expect(body()).not.toContain('no-panel')
  expect(api.ui.set).toHaveBeenLastCalledWith({ folded: { 'dock-panel': false } })
  cleanup()
  await open({})
  expect(document.querySelector('.work > .body')!.className).toBe('body')
  expect(document.querySelector('footer.foot')).toBeTruthy()
})

it('a close asked from outside opens the projects', async () => {
  type To = Parameters<Parameters<typeof window.atril.notify.onOpen>[0]>[0]
  let ask: (to: To) => void = () => undefined
  const { user } = await open(undefined, {}, () => {
    window.atril.notify.onOpen = (cb) => ((ask = cb), () => undefined)
  })
  await user.click(within(rail()).getByRole('button', { name: /^Tareas/ }))
  act(() => ask({ kind: 'close', id: 'aaaaaaa2' }))
  expect(document.querySelector('.col.left [data-work=aaaaaaa2]')).toBeTruthy()
  expect(await screen.findByRole('button', { name: 'Cancelar' })).toBeTruthy()
})

it('choosing a work anywhere closes the projects', async () => {
  const { user } = await open()
  await user.click(screen.getByRole('button', { name: 'Proyectos' }))
  await user.click(document.querySelector<HTMLElement>('.works [data-work=aaaaaaa3] .wk-open')!)
  expect(document.querySelector('.col.left')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Proyectos' }))
  await user.click(within(rail()).getByRole('button', { name: /^Tareas/ }))
  await user.click(within(rail()).getByRole('button', { name: /^Trabajo/ }))
  expect(document.querySelector('.col.left')).toBeNull()
})

it('without works the projects are still there', async () => {
  await open(undefined, { workspaces: [{ ...workspace('aaaaaaa1', 'feat/cart'), merged: true }] })
  expect(document.querySelectorAll('.wk')).toHaveLength(0)
  expect(screen.queryByRole('button', { name: 'Trabajos con detalle' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Proyectos' }))
  expect(document.querySelector('.col.left')).toBeTruthy()
})

it('a press outside closes the projects', async () => {
  const { user } = await open()
  const side = (): HTMLElement | null => document.querySelector<HTMLElement>('.col.left')
  const button = (): HTMLElement => screen.getByRole('button', { name: 'Proyectos' })
  await user.click(button())
  await user.click(side()!)
  expect(side()).toBeTruthy()
  // What they opened is theirs.
  const menu = document.body.appendChild(document.createElement('div'))
  menu.setAttribute('role', 'menu')
  await user.click(menu)
  menu.remove()
  const back = document.body.appendChild(document.createElement('div'))
  back.className = 'modal'
  await user.click(back)
  back.remove()
  expect(side()).toBeTruthy()
  await user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
  expect([side(), document.querySelector('.work > .body')!.className.includes('no-panel')]).toEqual([null, false])
  // Its own button closes them once: a press does not close and open again.
  await user.click(button())
  await user.click(button())
  expect(side()).toBeNull()
})

it('the automations keep their list at the left', async () => {
  const { user } = await open({ look: 'dock', folded: { sidebar: true } })
  await user.click(within(rail()).getByRole('button', { name: 'Automatizaciones' }))
  expect(await waitFor(() => document.querySelector('.autos')!.className)).toBe('autos')
  expect(document.querySelector('.col.left.auto-side')).toBeTruthy()
  // Coming back, the projects are not left open.
  await user.click(within(rail()).getByRole('button', { name: /^Trabajo/ }))
  expect(document.querySelector('.work .col.left')).toBeNull()
})

it('the bell and the bots are beside the bar', async () => {
  const bots = (n: number): Bot[] => [...Array(n).keys()].map((i) => ({ id: `b${i}`, name: `Bot ${i}`, waits: i < 2 ? [{ id: `w${i}`, kind: 'allow', what: 'Crear una tarea' }] : [], turns: [] }))
  const show = (n: number) => open(undefined, { notices: [{ id: 'n1', kind: 'done', at: 1, read: false, title: 'x' }] }, () => void vi.mocked(window.atril.bots.get).mockResolvedValue({ state: 'ok', bots: bots(n) }))
  const { user } = await show(5)
  expect(await screen.findByRole('button', { name: 'Avisos: 1 sin leer' })).toBeTruthy()
  expect(document.querySelector('.bell i')).toBeTruthy()
  // Only the ones that wait are counted.
  await waitFor(() => expect(within(rail()).getByRole('button', { name: 'Bots: 2 te necesitan' })).toBeTruthy())
  await user.click(screen.getByRole('button', { name: 'Proyectos' }))
  expect(document.querySelector('.col.left')!.textContent).not.toContain('Bot 0')
  await user.click(screen.getByRole('button', { name: 'Ver todos los bots' }))
  expect(within(rail()).getByRole('button', { name: /^Bots/ }).getAttribute('aria-current')).toBe('page')
  cleanup()
  const few = await show(1)
  await few.user.click(await screen.findByRole('button', { name: 'Nuevo bot' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

const current = (): string | null | undefined => rail().querySelector('[aria-current]')?.querySelector('.rname')?.textContent
const at = (name: string): HTMLElement => within(rail()).getByRole('button', { name: new RegExp(`^${name}`) })

it('batuta is opened from its section, and never when it is off', async () => {
  const on = await open({ look: 'dock', view: 'batuta' })
  await on.user.click(at('Tareas'))
  await on.user.click(at('Batuta'))
  expect(current()).toBe('Batuta')
  cleanup()
  await open({ look: 'dock', own: { opens: 'batuta' } })
  await screen.findAllByText('feat/cart')
  expect(current()).toBe('Trabajo')
})

it('from qa a work with no criteria is one press from its conversation', async () => {
  const report = { change: null, criteria: [], entries: [], at: 0, target: null, targets: [], note: null, branch: 'b', head: 'h' }
  const { user } = await open({ look: 'dock' }, { qaReports: { aaaaaaa1: report, aaaaaaa2: report, aaaaaaa3: report } })
  await user.click(at('QA'))
  await user.click(await screen.findByRole('button', { name: 'Abrir el chat' }))
  expect(current()).toBe('Trabajo')
  expect(await screen.findByRole('region', { name: 'Conversación' })).toBeTruthy()
})

it('qa with no works offers a new one, and says nothing while the works cannot be read', async () => {
  const none = await open({ look: 'dock' }, { workspaces: [] })
  await none.user.click(at('QA'))
  await none.user.click(within(document.querySelector<HTMLElement>('.qa-desk')!).getByRole('button', { name: 'Nueva tarea' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  cleanup()
  const broken = await open({ look: 'dock' }, { wsProblem: { error: 'No puedo leer workspaces.json', detail: '', fix: 'reveal', file: 'workspaces' } })
  await broken.user.click(at('QA'))
  await waitFor(() => expect(document.querySelector('.qa-desk')).toBeTruthy())
  expect(document.querySelector('.qa-desk .blank')).toBeNull()
})

it('the ideas and the lessons with no project offer to open one', async () => {
  const { user } = await open({ look: 'dock' }, { repos: [] })
  for (const [section, part] of [['Tareas', 'Ideas en cola'], ['Skills', 'Lecciones']]) {
    await user.click(at(section!))
    await user.click(screen.getByRole('button', { name: part! }))
    await user.click(await within(document.querySelector<HTMLElement>('.libretto')!).findByRole('button', { name: 'Abrir proyecto' }))
    await screen.findByRole('dialog', { name: 'Abrir proyecto' })
    await user.keyboard('{Escape}')
  }
})

it('automations keeps its own list at the side, with the dock or with the bar open', async () => {
  const side = async (more: Partial<UiState>, wide: boolean): Promise<boolean> => {
    mockSystemTheme(false, wide)
    const { user } = await open(more)
    await user.click(at('Automatizaciones'))
    await waitFor(() => expect(document.querySelector('.autos')).toBeTruthy())
    const there = document.querySelector('.autos')!.className === 'autos'
    cleanup()
    return there
  }
  expect([await side({ look: 'dock' }, true), await side({ look: 'dock' }, false), await side({}, true)]).toEqual([true, false, true])
})

it('the sections bar stays in sight however long a section is', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const sheet = css.split('\n.docked .shell > :not(.work, .deck, .works, .qa-desk:not(.tasks-screen)) {')[1]!.split('}')[0]!
  expect(sheet).toContain('  min-height: 0;')
})
