// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import type { MenuItemConstructorOptions } from 'electron'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { menuTemplate } from '../main/menu'
import type { MenuAction, NotifyTarget, StateProblem } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('electron', () => ({ Menu: {} }))
beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const side = (): Element | null => document.querySelector('.col.left')
const button = (): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name: 'Barra lateral' })
const now = (): unknown[] => [side() !== null, button().getAttribute('aria-expanded'), document.querySelector('.body')!.classList.contains('no-side')]
const SHOWN = [true, 'true', false]
const HIDDEN = [false, 'false', true]

async function open(wide = true, folded: Record<string, boolean> = {}, wsProblem?: StateProblem) {
  const system = mockSystemTheme(false, wide)
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')], ...(wsProblem && { wsProblem }) }, { tutorialSeen: true, theme: 'auto', folded })
  const opened: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (f) => (opened.push(f), () => {})
  render(createElement(App))
  await screen.findByRole('button', { name: 'Trabajo' })
  await waitFor(() => expect(now()).toEqual(folded['sidebar'] && !wsProblem ? HIDDEN : SHOWN))
  return { user: userEvent.setup(), api, system, opened, saved: () => vi.mocked(api.ui.set).mock.calls.filter(([p]) => 'folded' in p && 'sidebar' in p.folded!).map(([p]) => p.folded!['sidebar']) }
}

it('the sidebar hides and stays hidden', async () => {
  const { user, api, system, saved } = await open()
  // Before the name, where nothing moves it.
  expect(button().nextElementSibling?.textContent).toBe('Atril')
  expect(button().title).toBe('Barra lateral ⌘B')
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await user.click(button())
  expect(now()).toEqual(HIDDEN)
  // On every screen: with no projects beside it, the screen takes the window.
  await user.click(screen.getByRole('button', { name: 'Ajustes' }))
  expect([side() === null, document.querySelector('.work')!.classList.contains('beside'), document.querySelector<HTMLElement>('.work')!.hidden]).toEqual([true, false, true])
  await user.click(button())
  expect([side() !== null, document.querySelector('.work')!.classList.contains('beside'), button().getAttribute('aria-expanded')]).toEqual([true, true, 'true'])

  // The shortcut does the same; the focus it leaves behind goes to the button.
  side()!.querySelector<HTMLElement>('button')!.focus()
  act(() => api.menu({ kind: 'sidebar' }))
  expect([side() === null, document.activeElement === button()]).toEqual([true, true])
  act(() => api.menu({ kind: 'sidebar' }))
  screen.getByRole('button', { name: 'Ajustes' }).focus()
  act(() => api.menu({ kind: 'sidebar' }))
  expect(document.activeElement === screen.getByRole('button', { name: 'Ajustes' })).toBe(true)
  act(() => api.menu({ kind: 'sidebar' }))
  expect(saved()).toEqual([true, false, true, false, true, false])

  // Nowhere to show it: the button is off and the shortcut does nothing.
  act(() => system.setWide(false))
  expect([button().disabled, button().getAttribute('aria-expanded')]).toEqual([true, 'false'])
  act(() => api.menu({ kind: 'sidebar' }))
  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  expect([button().disabled, ...now()]).toEqual([false, ...SHOWN])
  act(() => api.menu({ kind: 'focusMode' }))
  expect([button().disabled, ...now()]).toEqual([true, ...HIDDEN])
  act(() => api.menu({ kind: 'sidebar' }))
  expect(saved()).toHaveLength(6)

  cleanup()
  await open(true, { sidebar: true })

  const sent: MenuAction[] = []
  const work = menuTemplate({ selected: null, count: 0, nextEnabled: false, focusOn: false, focusAvailable: false, overviewAvailable: true, send: (a) => void sent.push(a) }).find((m) => m.label === 'Trabajo')
  const item = (work!.submenu as MenuItemConstructorOptions[]).find((m) => m.accelerator === 'CmdOrCtrl+B')!
  expect(item.label).toBe('Mostrar u ocultar la barra lateral')
  item.click!(null!, undefined, null!)
  expect(sent).toEqual([{ kind: 'sidebar' }])
})

it('what needs the sidebar brings it back', async () => {
  const { user, api, system, opened, saved } = await open(true, { sidebar: true })
  for (let i = 0; i < 2; i++) {
    act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
    expect(now()).toEqual(SHOWN)
    expect(side()!.contains(document.activeElement)).toBe(true)
  }
  expect(saved()).toEqual([false])

  // The question of closing a work lives in its row.
  await user.click(button())
  act(() => opened.forEach((f) => f({ kind: 'close', id: 'aaaaaaa1' })))
  expect(now()).toEqual(SHOWN)
  expect(side()!.querySelector('.ws-confirm') !== null).toBe(true)

  // Leaving focus keeps it as the person had it; closing a work leaves focus too, for its question to be seen.
  await user.click(button())
  act(() => api.menu({ kind: 'focusMode' }))
  expect(document.querySelector('.body')!.classList.contains('focus')).toBe(true)
  act(() => api.menu({ kind: 'focusMode' }))
  expect([document.querySelector('.body')!.classList.contains('focus'), ...now()]).toEqual([false, ...HIDDEN])
  act(() => api.menu({ kind: 'focusMode' }))
  act(() => opened.forEach((f) => f({ kind: 'close', id: 'aaaaaaa1' })))
  expect([document.querySelector('.body')!.classList.contains('focus'), ...now()]).toEqual([false, ...SHOWN])

  // In a narrow window the shortcut has nowhere to go on another screen, and changes nothing.
  await user.click(button())
  await user.click(screen.getByRole('button', { name: 'Ajustes' }))
  act(() => system.setWide(false))
  const asked = saved().length
  act(() => api.menu({ kind: 'focus', target: 'sidebar' }))
  expect(saved()).toHaveLength(asked)
  act(() => system.setWide(true))

  // The tutorial points at it, and leaves the choice as it was.
  const before = saved().length
  act(() => api.menu({ kind: 'tutorial' }))
  expect([...now(), button().disabled]).toEqual([...SHOWN, true])
  await user.keyboard('{Escape}')
  expect(now()).toEqual(HIDDEN)
  expect(saved()).toHaveLength(before)

  // Works that cannot be read are told there and nowhere else.
  cleanup()
  const damaged: StateProblem = { error: 'No puedo leer workspaces.json: está dañado.', detail: 'x', fix: 'reveal', file: 'workspaces' }
  const again = await open(true, { sidebar: true }, damaged)
  expect(await screen.findByText(damaged.error)).toBeTruthy()
  expect([button().disabled, again.saved()]).toEqual([true, []])
})

it('the conversation takes the room of a hidden bar', () => {
  const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
  const rule = (sel: string): string => css.split(`\n${sel} {`)[1]?.split('}')[0] ?? ''
  expect(['.body', '.body:is(.no-side, .no-panel)', '.body.no-side.no-panel'].map((s) => /--talk: (\d+)px/.exec(css.slice(css.indexOf('W1575')).split(`\n${s} {`)[1] ?? '')?.[1])).toEqual(['720', '880', '1040'])
  for (const sel of ['.talk-side > :is(.away, .review, .term-ask, .ch-aside, .composer)', '.ch-in']) expect(rule(sel)).toContain('max-width: var(--talk)')
})
