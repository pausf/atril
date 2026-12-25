// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const wide = css.slice(css.indexOf('@media (min-width: 1240px) {'))
const button = (): HTMLElement => screen.getByRole('button', { name: 'Panel de Libretto' })
const body = (): DOMTokenList => document.querySelector('.body')!.classList
const shown = (): string | null => button().getAttribute('aria-expanded')

it('the Libretto panel hides at any width and stays hidden', async () => {
  const user = userEvent.setup()
  mockSystemTheme(false, true)
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)] })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  expect([shown(), body().contains('no-panel')]).toEqual(['true', false])
  expect([button().className, button().title]).toEqual(['ibtn panel-toggle', 'Panel de Libretto ⌘J'])

  await user.click(button())
  expect([shown(), body().contains('no-panel'), body().contains('panel-open')]).toEqual(['false', true, false])
  expect(vi.mocked(api.ui.set)).toHaveBeenLastCalledWith({ folded: { panel: true } })
  await user.click(screen.getByRole('button', { name: 'Todos' }))
  expect([body().contains('body'), body().contains('all')]).toEqual([true, true])
  await user.click(screen.getByRole('button', { name: 'Uno' }))
  await user.click(screen.getByRole('button', { name: 'Modo foco' }))
  expect([body().contains('focus'), body().contains('no-panel')]).toEqual([true, true])

  // The shortcut brings it back and lands in it; pressed again it stays.
  for (let i = 0; i < 2; i++) {
    act(() => api.menu({ kind: 'focus', target: 'flow' }))
    expect([shown(), body().contains('no-panel')]).toEqual(['true', false])
    expect(document.activeElement?.closest('.col.right')).not.toBeNull()
    // On something the person can see, never on the title kept for screen readers.
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Libretto' }))
  }
  expect(vi.mocked(api.ui.set)).toHaveBeenLastCalledWith({ folded: { panel: false } })

  // Hidden means out of the layout and the tab order, its track given to the centre.
  expect(wide).toMatch(/\.body\.no-panel \{\s+grid-template-columns: 288px 1fr;/)
  expect(wide).toMatch(/\.body\.no-side\.no-panel \{\s+grid-template-columns: 1fr;/)
  expect(wide).toMatch(/\.body\.no-panel \.col\.right \{\s+display: none;/)
})

it('a narrow window keeps the drawer apart from the remembered fold', async () => {
  const user = userEvent.setup()
  mockSystemTheme(false)
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)] })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  expect(shown()).toBe('false')
  await user.click(button())
  expect([shown(), body().contains('panel-open'), body().contains('no-panel')]).toEqual(['true', true, false])
  expect(vi.mocked(api.ui.set)).not.toHaveBeenCalledWith({ folded: { panel: expect.any(Boolean) } })
})

it('the panel follows the window as it grows', async () => {
  const user = userEvent.setup()
  const system = mockSystemTheme(false)
  mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)] })
  const { unmount } = render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  expect(shown()).toBe('false')
  act(() => system.setWide(true))
  expect(shown()).toBe('true')
  unmount()

  // With nothing to ask the width, it is a wide window.
  Reflect.deleteProperty(window, 'matchMedia')
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  expect(shown()).toBe('true')
})

it('copying the report brings back a hidden panel', async () => {
  const user = userEvent.setup()
  mockSystemTheme(false, true)
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)], flows: { aaaaaaa1: { stage: 'construir', change: 'x', others: [] } } })
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await user.click(button())
  expect(body().contains('no-panel')).toBe(true)
  act(() => api.menu({ kind: 'palette' }))
  await user.type(await screen.findByRole('combobox'), 'Copiar informe{Enter}')
  expect([shown(), body().contains('no-panel')]).toEqual(['true', false])
})
