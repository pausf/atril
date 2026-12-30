// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'
import type { RemoveResult } from '../preload/api'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const row = (branch: string): HTMLElement => screen.getByRole('button', { name: `Cerrar trabajo ${branch}` }).closest('.ws-item') as HTMLElement

describe('closing a work', () => {
  it('a refused close shows its fix and can be dismissed', async () => {
    const user = userEvent.setup()
    const api = mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false)],
      remove: {
        aaaaaaa1: { error: 'La carpeta de PF-1 ya no existe.', fix: 'forget' },
        aaaaaaa2: { error: 'PF-2 tiene 1 cambio sin commitear: no lo cierro para no perderlos.', detail: '?? wip.txt', fix: 'terminal' }
      }
    })
    render(createElement(App))
    await screen.findByText('PF-2')

    // A stopped work closes on the first click; git's output stays folded.
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-2' }))
    const dirty = await within(row('PF-2')).findByRole('alert')
    expect(dirty.querySelector('b')!.textContent).toBe('PF-2 tiene 1 cambio sin commitear: no lo cierro para no perderlos.')
    expect(dirty.textContent).toContain('PF-2 sigue en la lista.')
    const folded = dirty.querySelector('details')!
    expect(folded.open).toBe(false)
    expect(folded.querySelector('code')!.textContent).toBe('?? wip.txt')
    expect(dirty.textContent!.replace(folded.textContent!, '')).not.toContain('wip.txt')
    await user.click(within(dirty).getByRole('button', { name: 'Abrir en Terminal' }))
    expect(api.ws.terminal).toHaveBeenCalledWith({ id: 'aaaaaaa2' })
    await user.click(within(dirty).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(row('PF-2')).queryByRole('alert')).toBeNull()

    // A folder that is gone is forgotten on request, and the row goes.
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    const missing = await within(row('PF-1')).findByRole('alert')
    expect(missing.querySelector('b')!.textContent).toBe('La carpeta de PF-1 ya no existe.')
    expect(missing.textContent).toContain('PF-1 sigue en la lista.')
    expect(within(missing).queryByRole('button', { name: 'Abrir en Terminal' })).toBeNull()
    await user.click(within(missing).getByRole('button', { name: 'Quitar de la lista igualmente' }))
    expect(api.ws.forget).toHaveBeenCalledWith('aaaaaaa1')
    expect(api.ws.terminal).toHaveBeenCalledTimes(1)
    await screen.findByRole('button', { name: 'Cerrar trabajo PF-2' })
    expect(screen.queryByRole('button', { name: 'Cerrar trabajo PF-1' })).toBeNull()
  })

  it('closing a live agent asks first', async () => {
    const user = userEvent.setup()
    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', true)] })
    render(createElement(App))
    await screen.findByText('PF-1')
    const question = '¿Cerrar PF-1? Su agente se para y el trabajo pasa a Terminados.'

    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    expect(within(row('PF-1')).getByText(question)).toBeTruthy()
    expect(api.ws.remove).not.toHaveBeenCalled()
    await user.click(within(row('PF-1')).getByRole('button', { name: 'Cancelar' }))
    expect(within(row('PF-1')).queryByText(question)).toBeNull()
    expect(api.ws.remove).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    await user.click(within(row('PF-1')).getByRole('button', { name: 'Cerrar' }))
    expect(api.ws.remove).toHaveBeenCalledWith('aaaaaaa1')
    expect(api.ws.remove).toHaveBeenCalledTimes(1)
  })

  it('closing a work leaves the one opened meanwhile', async () => {
    const user = userEvent.setup()
    const api = mockApi({ workspaces: ['1', '2'].map((n) => workspace(`aaaaaaa${n}`, `PF-${n}`, false)) })
    render(createElement(App))
    await screen.findByText('PF-2')
    const open = (): (string | null)[] => screen.queryAllByRole('heading', { level: 1 }).map((h) => h.textContent)
    const choose = (branch: string): Promise<void> => user.click(row(branch).querySelector('.ws-row')!)
    let done: (r: RemoveResult) => void = () => undefined
    const slow = (): Promise<RemoveResult> => new Promise((r) => (done = r))
    // Opened while the other closes.
    await choose('PF-1')
    vi.mocked(api.ws.remove).mockImplementationOnce(slow)
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    await choose('PF-2')
    await act(async () => done({ ok: true }))
    expect(open()).toEqual(['PF-2'])
    // And the other way round: the one that closes is opened meanwhile.
    vi.mocked(api.ws.remove).mockImplementationOnce(slow)
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-1' }))
    await choose('PF-1')
    expect(open()).toEqual(['PF-1'])
    await act(async () => done({ ok: true }))
    expect(open()).not.toContain('PF-1')
    // Refused, nothing changes; forgotten is as closed.
    await choose('PF-2')
    vi.mocked(api.ws.remove).mockImplementationOnce(async () => ({ error: 'No folder.', fix: 'forget' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-2' }))
    expect(open()).toEqual(['PF-2'])
    vi.mocked(api.ws.forget).mockImplementationOnce(slow)
    await user.click(await screen.findByRole('button', { name: 'Quitar de la lista igualmente' }))
    await choose('PF-1')
    await act(async () => done({ ok: true }))
    expect(open()).toEqual(['PF-1'])
  })

  it('the close confirmation scrolls into view', async () => {
    // W1158: on the last rows the confirmation opens under the footer; it is brought into view when it opens.
    const seen: Array<{ el: Element; arg: unknown }> = []
    const had = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element, arg?: unknown) {
      seen.push({ el: this, arg })
    }
    try {
      const user = userEvent.setup()
      mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', true), workspace('aaaaaaa2', 'PF-2', true)] })
      render(createElement(App))
      await screen.findByText('PF-2')
      expect(seen.filter((c) => c.el.classList.contains('ws-confirm'))).toEqual([])
      await user.click(screen.getByRole('button', { name: 'Cerrar trabajo PF-2' }))
      const confirm = row('PF-2').querySelector('.ws-confirm')!
      expect(seen.filter((c) => c.el === confirm)).toEqual([{ el: confirm, arg: { block: 'nearest' } }])
    } finally {
      Element.prototype.scrollIntoView = had
    }
  })

  it('the close action sits inside the card', async () => {
    mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', true), workspace('aaaaaaa2', 'PF-2', false), { ...workspace('aaaaaaa3', 'PF-3'), merged: true }, { ...workspace('aaaaaaa4', 'PF-4', false), merged: true }] })
    render(createElement(App))
    await screen.findByText('PF-2')
    await userEvent.click(screen.getByRole('button', { name: /^Terminados/ }))
    for (const [branch, label] of [['PF-1', ''], ['PF-2', ''], ['PF-3', 'Cerrar trabajo…'], ['PF-4', 'Cerrar trabajo']] as const) {
      const button = screen.getByRole('button', { name: `Cerrar trabajo ${branch}` })
      expect(button.tagName).toBe('BUTTON')
      expect(button.textContent).toBe(label)
      expect(button.querySelector('svg') === null).toBe(label !== '')
      // One bordered card holds the row's button and, after it, the close.
      const cardEl = button.closest('.ws-card')!
      const rowButton = cardEl.querySelector('.ws-row')!
      expect(rowButton.textContent).toContain(branch)
      expect(rowButton.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(row(branch)).queryByRole('button', { name: 'Quitar' })).toBeNull()
      expect(within(row(branch)).queryByRole('button', { name: `Quitar ${branch}` })).toBeNull()
    }
  })
})
