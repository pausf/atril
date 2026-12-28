// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CompactIcon } from './CompactIcon'

afterEach(cleanup)

it('the line opens over the icon and closes by itself', () => {
  const onCompact = vi.fn()
  const seen = (over: Partial<Parameters<typeof CompactIcon>[0]> = {}) => (
    <>
      <CompactIcon reading={{ percent: 69, window: 200_000 }} working={false} busy={false} onCompact={onCompact} {...over} />
      <input aria-label="other" />
    </>
  )
  // Come back to while it is being done, it is not in the way.
  const { rerender, unmount } = render(seen({ busy: true }))
  expect(document.querySelector('.ctx-tip')).toBeNull()
  rerender(seen())
  const icon = (): HTMLElement => document.querySelector<HTMLElement>('.ctx-icon')!
  const line = (): string | undefined => document.querySelector('.ctx-tip')?.textContent
  const compact = (): HTMLButtonElement => screen.getByRole('button', { name: /^Compacta(r|ndo…)$/ })
  expect([icon().getAttribute('aria-label'), icon().title, icon().className, icon().getAttribute('aria-expanded'), line()]).toEqual(['Compactar la conversación, llena al 69 %', 'Compactar la conversación, llena al 69 %', 'ctx-icon', 'false', undefined])

  fireEvent.click(icon())
  expect([line(), icon().getAttribute('aria-expanded'), compact().disabled]).toEqual(['Llena al 69 %Compactar', 'true', false])
  fireEvent.click(icon())
  expect(line()).toBeUndefined()

  // Escape is the line's while it is open, and nobody else's.
  const outer = vi.fn()
  document.addEventListener('keydown', outer)
  fireEvent.keyDown(icon(), { key: 'Escape' })
  expect(outer).toHaveBeenCalledTimes(1)
  fireEvent.click(icon())
  compact().focus()
  fireEvent.keyDown(compact(), { key: 'a' })
  expect([line(), outer.mock.calls.length]).toEqual(['Llena al 69 %Compactar', 2])
  expect(fireEvent.keyDown(compact(), { key: 'Escape' })).toBe(false)
  expect([line(), document.activeElement === icon(), outer.mock.calls.length]).toEqual([undefined, true, 2])
  document.removeEventListener('keydown', outer)

  // A press in it is not outside; the focus may go around in it.
  fireEvent.click(icon())
  fireEvent.pointerDown(compact())
  fireEvent.blur(icon(), { relatedTarget: compact() })
  fireEvent.blur(icon())
  expect(line()).toBeDefined()
  fireEvent.pointerDown(document.body)
  expect(line()).toBeUndefined()
  fireEvent.click(icon())
  fireEvent.blur(icon(), { relatedTarget: screen.getByLabelText('other') })
  expect(line()).toBeUndefined()

  // While it is done the line says so, still hears Escape, and goes when it is over.
  fireEvent.click(icon())
  compact().focus()
  fireEvent.click(compact())
  expect([onCompact.mock.calls.length, document.activeElement === icon()]).toEqual([1, true])
  rerender(seen({ busy: true }))
  expect([line(), compact().disabled]).toEqual(['Llena al 69 %Compactando…', true])
  rerender(seen())
  expect(line()).toBeUndefined()

  rerender(seen({ working: true, reading: { percent: 70, window: 200_000 } }))
  expect(icon().className).toBe('ctx-icon near')
  fireEvent.click(icon())
  expect([line(), compact().disabled]).toEqual(['Llena al 70 %Compactarcuando acabe su turno', true])
  rerender(seen({ reading: null }))
  expect([icon().getAttribute('aria-label'), icon().className, line()]).toEqual(['Compactar la conversación', 'ctx-icon', 'Compactar'])

  // Gone, it hears nothing more.
  const broken = vi.fn((e: ErrorEvent) => e.preventDefault())
  window.addEventListener('error', broken)
  unmount()
  fireEvent.pointerDown(document.body)
  window.removeEventListener('error', broken)
  expect(broken).not.toHaveBeenCalled()
})
