// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

let resized: (() => void)[] = []
let wide = 250
beforeEach(() => {
  resized = []
  wide = 250
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { constructor(private cb: () => void) {} observe(el: Element): void { if (el.hasAttribute('data-col')) resized.push(this.cb) } disconnect(): void {} })
  Element.prototype.setPointerCapture = vi.fn()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ left: 0, top: 0, right: wide, bottom: 0, width: wide, height: 0 }) as DOMRect)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function open(batutaWidths?: Record<string, number>) {
  mockApi(
    {
      repos: ['shop', 'api'].map((id) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })),
      workspaces: ['shop', 'api'].map((id) => ({ ...workspace(id, `b-${id}`, true), repoId: id, title: id }))
    },
    { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta', ...(batutaWidths && { batutaWidths }) }
  )
  const set = vi.spyOn(window.atril.ui, 'set')
  render(<App />)
  const grip = await screen.findByRole('separator', { name: 'Ancho de shop' })
  const flex = (id = 'shop'): string => document.querySelector<HTMLElement>(`[data-col="${id}"]`)!.style.flex
  return { grip, flex, set }
}

it('a project is made wider by dragging and stays so', async () => {
  const { grip, flex, set } = await open({ api: 300 })
  expect([flex(), flex('api')]).toEqual(['', '0 0 300px'])
  // Going over it is not dragging, nor is another button.
  fireEvent.pointerMove(grip, { clientX: 400 })
  fireEvent.pointerDown(grip, { button: 2, clientX: 250 })
  fireEvent.pointerMove(grip, { clientX: 400 })
  fireEvent.pointerUp(grip)
  fireEvent.pointerDown(grip, { button: 0, clientX: 250, pointerId: 3 })
  fireEvent.pointerUp(grip)
  expect(flex()).toBe('')
  expect(set).not.toHaveBeenCalled()
  expect(Element.prototype.setPointerCapture).toHaveBeenCalledWith(3)
  fireEvent.pointerDown(grip, { button: 0, clientX: 250 })
  fireEvent.pointerMove(grip, { clientX: 420.4 })
  expect([flex(), grip.className, grip.getAttribute('aria-valuenow')]).toEqual(['0 0 420px', 'bt-grip on', '420'])
  // Kept once, when it is let go.
  expect(set).not.toHaveBeenCalled()
  fireEvent.pointerUp(grip)
  fireEvent.lostPointerCapture(grip)
  expect(set.mock.calls).toEqual([[{ batutaWidths: { api: 300, shop: 420 } }]])
  expect([flex(), flex('api'), grip.className]).toEqual(['0 0 420px', '0 0 300px', 'bt-grip'])
  fireEvent.pointerMove(grip, { clientX: 800 })
  expect(flex()).toBe('0 0 420px')
  // Within its limits, and back to sharing the room with a double click.
  for (const [x, w] of [[5000, 900], [-5000, 150]] as const) {
    fireEvent.pointerDown(grip, { button: 0, clientX: 250 })
    fireEvent.pointerMove(grip, { clientX: x })
    fireEvent.pointerUp(grip)
    expect(flex()).toBe(`0 0 ${w}px`)
  }
  // Let go still moving, with nothing drawn between the last move and that.
  act(() => {
    grip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 250 }))
    grip.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 300 }))
    grip.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 370 }))
    grip.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
  })
  expect(flex()).toBe('0 0 370px')
  fireEvent.doubleClick(grip)
  expect(set).toHaveBeenLastCalledWith({ batutaWidths: { api: 300 } })
  expect(flex()).toBe('')
})

it('and with the keyboard', async () => {
  const { grip, flex } = await open()
  expect(grip.tabIndex).toBe(0)
  expect(['aria-orientation', 'aria-valuemin', 'aria-valuemax'].map((a) => grip.getAttribute(a))).toEqual(['vertical', '150', '900'])
  wide = 263.6
  act(() => resized.forEach((cb) => cb()))
  await waitFor(() => expect(grip.getAttribute('aria-valuenow')).toBe('264'))
  expect(fireEvent.keyDown(grip, { key: 'ArrowRight' })).toBe(false)
  expect(flex()).toBe('0 0 304px')
  fireEvent.keyDown(grip, { key: 'ArrowRight' })
  expect(flex()).toBe('0 0 344px')
  fireEvent.keyDown(grip, { key: 'ArrowLeft' })
  expect(flex()).toBe('0 0 304px')
  expect(fireEvent.keyDown(grip, { key: 'a' })).toBe(true)
  expect(flex()).toBe('0 0 304px')
  fireEvent.keyDown(grip, { key: 'Home' })
  expect(flex()).toBe('')
})
