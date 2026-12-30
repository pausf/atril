// @vitest-environment jsdom
import { createElement, type ContextType } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuickAnswer } from '../../preload/api'
import type { Own } from '../../preload/own'
import { Composer } from './Composer'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { UiContext, useUi } from '../ui'
import { setDraft } from '../given'
import { NavigationContext } from '../settings/navigation'

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    open(): void {}
    loadAddon(): void {}
    write(): void {}
    dispose(): void {}
  }
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))

let compose: ReturnType<typeof vi.fn<(id: string, text: string) => Promise<QuickAnswer>>>
beforeEach(() => {
  compose = vi.fn(async () => ({ ok: true as const }))
  mockApi({}, undefined, { status: { compose } })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })

describe('composer', () => {
  it('a stopped agent and an answer are no message', async () => {
    const user = userEvent.setup()
    const { unmount } = render(createElement(Composer, { folder: '/w', workspaceId: 'w1', stopped: true }))
    expect([box().placeholder, box().disabled]).toEqual(['El agente está parado.', true])
    unmount()
    const answer = vi.fn(async (): Promise<QuickAnswer> => ({ ok: true }))
    mockApi({}, undefined, { status: { compose, answer } })
    const onSending = vi.fn()
    render(createElement(Composer, { folder: '/w', workspaceId: 'w1', stopped: false, asks: 0, onSending }))
    await user.type(box(), 'azul{Meta>}{Enter}{/Meta}')
    expect(answer).toHaveBeenCalledWith('w1', { question: 0, other: 'azul' })
    expect([onSending.mock.calls, compose.mock.calls]).toEqual([[], []])
  })

  it('the return alone sends only when it was chosen', async () => {
    const user = userEvent.setup()
    const at = (own: Own) => (
      <UiContext value={{ ...ui, own }}>
        <Composer folder="/w" workspaceId="w1" stopped={false} />
      </UiContext>
    )
    let ui!: ContextType<typeof UiContext>
    const Take = (): null => ((ui = useUi()), null)
    render(<Take />)
    const { rerender } = render(at({}))
    await user.type(box(), 'uno{Enter}dos')
    expect([box().value, compose.mock.calls, box().placeholder.includes('⌘↩')]).toEqual(['uno\ndos', [], true])
    rerender(at({ send: 'enter' }))
    expect(box().placeholder).toMatch(/… {2}↩ envía$/)
    await user.keyboard('{Shift>}{Enter}{/Shift}tres')
    // The one that ends an accent is not a sending.
    fireEvent.keyDown(box(), { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box(), { key: 'Enter', altKey: true })
    expect(compose).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(compose.mock.calls).toEqual([['w1', 'uno\ndos\ntres']])
  })

  it('the box says what it is waiting for', () => {
    const said = (asks: 'pick' | 'instead' | number | null): string => {
      const r = render(<Composer folder="/w" workspaceId="w1" stopped={false} asks={asks} />)
      const words = box().placeholder
      r.unmount()
      return words
    }
    expect([said(null), said(0), said('instead'), said('pick')]).toEqual(['Escribe al agente…  ⌘↩ envía', 'O escribe tu respuesta…  ⌘↩ envía', 'O dile qué hacer en su lugar…  ⌘↩ envía', 'Elige una de las opciones de arriba'])
  })

  it('a draft kept from before is not taken for one brought back', () => {
    setDraft('kept', { text: 'dos', said: ['uno', 'dos'] })
    render(<Composer folder="/w" workspaceId="kept" stopped={false} />)
    fireEvent.keyDown(box(), { key: 'ArrowUp' })
    expect(box().value).toBe('dos')
  })

  it('the composer sends to the agent', async () => {
    const user = userEvent.setup()
    render(createElement(Composer, { folder: '/w', workspaceId: 'w1', stopped: false }))
    // Empty or blank: nothing to send.
    expect((screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true)
    await user.type(box(), '   ')
    expect((screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true)
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    expect(compose).not.toHaveBeenCalled()

    // «Enviar» sends the trimmed text, line breaks kept, and clears the box.
    await user.clear(box())
    await user.type(box(), '  primera línea{Shift>}{Enter}{/Shift}segunda  ')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(compose).toHaveBeenLastCalledWith('w1', 'primera línea\nsegunda')
    await waitFor(() => expect(box().value).toBe(''))

    // ⌘↩ with the composer focused sends too.
    await user.type(box(), 'sigue con la casilla 3')
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    expect(compose).toHaveBeenLastCalledWith('w1', 'sigue con la casilla 3')
    await waitFor(() => expect(box().value).toBe(''))

    // A failure keeps the text and says what happened, with a way to retry.
    compose.mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está' })
    await user.type(box(), 'otra cosa')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    const alert = await screen.findByRole('alert')
    expect(alert.querySelector('b')?.textContent).toBe('No se pudo enviar: ese trabajo ya no está')
    expect(alert.textContent).toContain('Tu mensaje sigue en la caja.')
    expect(box().value).toBe('otra cosa')
    await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
    expect(compose).toHaveBeenLastCalledWith('w1', 'otra cosa')
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    cleanup()

    // A stopped workspace sends nothing.
    compose.mockClear()
    render(createElement(Composer, { folder: '/w', workspaceId: 'w2', stopped: true }))
    expect(box().disabled).toBe(true)
    // A text left from before it stopped is not sent either.
    fireEvent.change(box(), { target: { value: 'hola' } })
    const send = screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement
    expect([box().value, send.disabled, send.className, send.title]).toEqual(['hola', true, 'send', 'Enviar ⌘↩'])
    box().form!.requestSubmit()
    expect(compose).not.toHaveBeenCalled()
    cleanup()

    // In the app, ⌘↩ (the menu's «Siguiente») sends the composer only while it has the focus.
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')], states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you' } })
    render(createElement(App))
    await user.click((await screen.findByText('PF-1')).closest('button')!)
    await user.type(await screen.findByRole('textbox', { name: 'Escribe al agente' }), 'hola')
    act(() => api.menu({ kind: 'next' }))
    await waitFor(() => expect(api.statusApi.compose).toHaveBeenLastCalledWith('aaaaaaa1', 'hola'))
    vi.mocked(api.statusApi.compose).mockClear()
    await user.type(box(), 'otra')
    box().blur()
    act(() => api.menu({ kind: 'next' }))
    expect(api.statusApi.compose).not.toHaveBeenCalled()
    expect(box().value).toBe('otra')

    // Another textarea with the focus, in no form, is not the composer: ⌘↩ neither sends nor trips on its missing form.
    const other = document.createElement('textarea')
    document.body.append(other)
    other.focus()
    expect(() => act(() => api.menu({ kind: 'next' }))).not.toThrow()
    expect(api.statusApi.compose).not.toHaveBeenCalled()
    other.remove()
  })

  it('a gone reply offers to reopen', async () => {
    const user = userEvent.setup()
    const openWorkspace = vi.fn()
    const reopen = vi.mocked(window.atril.workspaces.reopen)
    render(createElement(NavigationContext.Provider, { value: { openSettings: () => undefined, openWorkspace } }, createElement(Composer, { folder: '/w', workspaceId: 'w1', stopped: false })))
    compose.mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' })
    await user.type(box(), 'sigue')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
    // Reopened as W141, then re-listed and selected; the text stays.
    reopen.mockResolvedValueOnce({ workspace: workspace('w1', 'feat/x') })
    await user.click(within(alert).getByRole('button', { name: 'Volver a abrir' }))
    expect(reopen).toHaveBeenLastCalledWith('w1', false)
    await waitFor(() => expect(openWorkspace).toHaveBeenCalledWith('w1'))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(box().value).toBe('sigue')
    // A W142 refusal takes the problem's place, with its own fix.
    compose.mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' })
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    reopen.mockResolvedValueOnce({ error: 'tmux no ha podido arrancar el agente.', detail: 'no server', fix: 'terminal' })
    await user.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Volver a abrir' }))
    await waitFor(() => expect(screen.getByRole('alert').querySelector('b')!.textContent).toBe('tmux no ha podido arrancar el agente.'))
    expect(screen.getByRole('alert').querySelector('code')!.textContent).toBe('no server')
    expect(screen.getByRole('alert').textContent).toContain('Su agente no sigue hasta que lo vuelvas a abrir.')
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Abrir en Terminal' }))
    expect(window.atril.workspaces.terminal).toHaveBeenLastCalledWith({ id: 'w1' })
  })
})
