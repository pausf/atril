// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { UiState } from '../../preload/api'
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

const open = async (more: Partial<UiState> = { look: 'dock' }, states: Parameters<typeof mockApi>[0] = {}) => {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart'), workspace('aaaaaaa2', 'feat/mail'), workspace('aaaaaaa3', 'feat/map')], states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you', aaaaaaa3: 'done' }, ...states }, { tutorialSeen: true, theme: 'auto', folded: {}, ...more })
  render(<App />)
  await screen.findAllByText('feat/cart')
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
  await user.click(within(await usual()).getByRole('button', { name: 'Muelle' }))
  expect(await pressed()).toEqual(['Muelle'])
  expect(api.ui.set).toHaveBeenLastCalledWith({ look: 'dock' })
  expect(document.querySelector('.docked .deck .rail')).toBeTruthy()
  await user.click(within(await usual()).getByRole('button', { name: 'El de siempre' }))
  expect(document.querySelector('.docked')).toBeNull()
})

it('the sections are below with their names', async () => {
  const { user } = await open()
  expect([...rail().querySelectorAll('.rname')].map((n) => n.textContent)).toEqual(['Trabajo', 'Tareas', 'Tablero', 'MR', 'Libretto', 'QA', 'Automatizaciones', 'Pods', 'Bots', 'Skills', 'Ajustes'])
  expect(rail().querySelector('.rbadge')!.textContent).toBe('1')
  expect(within(rail()).getByRole('button', { name: 'Trabajo: 1 te espera' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Avisos' }))
  expect(screen.getByRole('button', { name: 'Avisos' }).getAttribute('aria-current')).toBe('page')
  await user.click(screen.getByRole('button', { name: 'Buscar' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
})

it('the title bar says who waits', async () => {
  const { user } = await open(undefined, { next: [{ kind: 'agent', id: 'aaaaaaa2' }] } as never)
  const said = document.querySelector<HTMLButtonElement>('.bar-status')!
  expect(said.textContent).toBe('1 te espera1 trabaja solo · 1 listo para ver')
  expect(document.querySelector('.bar .in-bar')).toBeTruthy()
  expect(document.querySelector('footer.foot')).toBeNull()
  if (!said.disabled) {
    await user.click(said)
    expect(document.querySelector('.wk.on')!.getAttribute('data-work')).toBe('aaaaaaa2')
  }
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
  await user.keyboard('{Escape}')
  expect(side()).toBeNull()
  await user.click(button())
  await user.click(side()!.querySelector<HTMLElement>('[data-work=aaaaaaa2] .ws-row')!)
  expect(side()).toBeNull()
  expect(document.querySelector('.wk.on')!.getAttribute('data-work')).toBe('aaaaaaa2')
})

it('the conversation has the whole width', async () => {
  const { user, api } = await open()
  const body = (): string => document.querySelector('.work > .body')!.className
  expect(body()).toContain('no-panel')
  await user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
  expect(body()).not.toContain('no-panel')
  expect(api.ui.set).toHaveBeenLastCalledWith({ folded: { 'dock-panel': false } })
  cleanup()
  await open({})
  expect(document.querySelector('.work > .body')!.className).not.toContain('no-panel')
})
