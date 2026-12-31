// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FlowStage, LibrettoState, RepoView, UiState } from '../../preload/api'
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
const rail = (): HTMLElement => document.querySelector<HTMLElement>('.rail')!
const section = (name: string): HTMLElement => within(rail()).getByRole('button', { name })
const names = (): (string | null)[] => [...rail().querySelectorAll('.ri')].map((b) => b.getAttribute('title'))
const half = (group: string, name: string): HTMLElement => within(screen.getByRole('group', { name: group })).getByRole('button', { name })
const checks = (): HTMLElement | null => document.querySelector('.speccheck')
const lessons = (): HTMLElement | null => document.querySelector('.lbles')
let ask: ReturnType<typeof mockApi>['menu']
const open = async (look?: UiState['look'], repos?: RepoView[]) => {
  const user = userEvent.setup()
  const repo = { id: 'shop-web', path: '/r', override: null, health: 'ok' } as unknown as RepoView
  ask = mockApi({ repos: repos ?? [repo] }, { tutorialSeen: true, theme: 'light', folded: {}, ...(look && { look }) }).menu
  vi.mocked(window.atril.libretto.state).mockResolvedValue({ queued: [{ name: 'gift-cards', date: '2026-12-01', ask: 'gift cards', started: false }], inFlight: [{ name: 'cart-total', open: 1, closed: 2 }], untracked: false } as unknown as LibrettoState)
  vi.mocked(window.atril.libretto.lessons).mockResolvedValue({ groups: [{ seam: '6→7', lessons: [{ date: '2026-12-01', change: 'cart', text: 'look at the clock', noCheck: true, resolved: false }] }] } as never)
  render(<App />)
  await waitFor(() => expect(rail()).toBeTruthy())
  return user
}

it('the ideas are in tasks and the lessons in skills', async () => {
  const user = await open('dock')
  expect(names()).not.toContain('Libretto')
  await user.click(section('Tareas'))
  expect([half('Tareas', 'Tus tareas').getAttribute('aria-pressed'), document.querySelector('.libretto')]).toEqual(['true', null])
  await user.click(half('Tareas', 'Ideas en cola'))
  expect(await screen.findByText('gift-cards')).toBeTruthy()
  // The keyboard stays on what was pressed.
  expect(document.activeElement).toBe(half('Tareas', 'Ideas en cola'))
  expect(screen.getByText('cart-total')).toBeTruthy()
  expect([half('Tareas', 'Ideas en cola').getAttribute('aria-pressed'), section('Tareas').getAttribute('aria-current'), screen.getByRole('heading', { level: 1 }).textContent, lessons(), checks()]).toEqual(['true', 'page', 'Ideas en cola', null, null])
  expect(half('Tareas', 'Tus tareas').getAttribute('aria-pressed')).toBe('false')
  expect(screen.getByText('La cola de ideas y lo que está en curso en cada repo, leído de su carpeta .agents.')).toBeTruthy()
  await user.click(section('Skills'))
  await user.click(half('Skills', 'Lecciones'))
  await waitFor(() => expect(lessons()?.textContent).toContain('look at the clock'))
  expect([screen.getByRole('heading', { level: 1 }).textContent, screen.queryByLabelText('Nueva idea'), screen.queryByText('gift-cards'), screen.queryByText('cart-total'), !!checks()]).toEqual(['Lecciones', null, null, null, true])
  expect(screen.getByText('Lo que ha aprendido cada repo de lo que salió mal, y si sus papeles siguen diciendo la verdad.')).toBeTruthy()
  // It is still where it was left on coming back.
  await user.click(section('Tareas'))
  expect(half('Tareas', 'Tus tareas').getAttribute('aria-pressed')).toBe('true')
  await user.click(section('Skills'))
  expect(half('Skills', 'Lecciones').getAttribute('aria-pressed')).toBe('true')
  await user.click(half('Skills', 'Skills'))
  expect(document.querySelector('.libretto')).toBeNull()
})

it('the lessons open a project where there is none', async () => {
  const user = await open('dock', [])
  await user.click(section('Skills'))
  await user.click(half('Skills', 'Lecciones'))
  await user.click(await waitFor(() => within(document.querySelector<HTMLElement>('.libretto')!).getByRole('button', { name: 'Abrir proyecto' })))
  expect(await screen.findByRole('dialog', { name: 'Abrir proyecto' })).toBeTruthy()
})

it('the usual look keeps its section whole', async () => {
  const user = await open()
  await user.click(section('Libretto'))
  await waitFor(() => expect(lessons()?.textContent).toContain('look at the clock'))
  expect([screen.getByRole('heading', { level: 1 }).textContent, !!screen.getByLabelText('Nueva idea'), !!checks(), !!screen.getByText('cart-total'), document.querySelector('.halves')]).toEqual(['Libretto', true, true, true, null])
  await user.click(section('Tareas'))
  await user.click(section('Skills'))
  expect(document.querySelector('.halves')).toBeNull()
})

it('what opened Libretto opens the ideas', async () => {
  const user = userEvent.setup()
  mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart')], flow: { stage: 'intake', others: ['cart-total'] } as unknown as FlowStage }, { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' })
  render(<App />)
  await waitFor(() => expect(document.querySelector('.wk-open')).toBeTruthy())
  await user.click(document.querySelector('.wk-open')!)
  await user.click(await screen.findByRole('tab', { name: 'Libretto' }))
  await user.click(await screen.findByRole('button', { name: 'Ver las ideas en cola' }))
  expect([half('Tareas', 'Ideas en cola').getAttribute('aria-pressed'), section('Tareas').getAttribute('aria-current')]).toEqual(['true', 'page'])
})

/** The names of the screens that search offers for what is written. */
const found = async (user: ReturnType<typeof userEvent.setup>, said: string): Promise<(string | null)[]> => {
  await act(async () => ask({ kind: 'palette' }))
  await user.keyboard(said)
  return [...document.querySelectorAll('#pl-list [role=option]')].map((o) => o.textContent)
}

it('search names the halves and not Libretto', async () => {
  const user = await open('dock')
  expect((await found(user, 'Libretto')).filter((x) => x?.startsWith('Libretto'))).toEqual([])
  await user.keyboard('{Escape}')
  expect((await found(user, 'Ideas en cola'))[0]).toContain('Ideas en cola')
  await user.keyboard('{Enter}')
  await waitFor(() => expect(half('Tareas', 'Ideas en cola').getAttribute('aria-pressed')).toBe('true'))
  expect((await found(user, 'Lecciones'))[0]).toContain('Lecciones')
  await user.keyboard('{Enter}')
  await waitFor(() => expect(half('Skills', 'Lecciones').getAttribute('aria-pressed')).toBe('true'))
  cleanup()
  const usual = await open()
  expect((await found(usual, 'Libretto'))[0]).toContain('Libretto')
  await usual.keyboard('{Escape}')
  expect(await found(usual, 'Lecciones')).toEqual([])
})
