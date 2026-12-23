// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowBoxes, FlowStage, ProofVideo } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', async () => {
  const { createElement } = await import('react')
  return { Terminal: () => createElement('div', { className: 'xterm-host' }, createElement('textarea', { className: 'xterm-helper-textarea', 'aria-label': 'Terminal' })) }
})

const URL_ = 'https://github.com/acme/shop-web/pull/41'
const NO_VIDEO: ProofVideo = { url: URL_, forge: 'github', video: false }
const construir: FlowStage = { stage: 'construir', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'T1' } }
const BOXES: FlowBoxes = { total: 3, boxes: [{ index: 0, text: 'the main part', state: 'current', files: [] }] }
const WHAT = 'La MR no lleva vídeo de prueba'

async function boot(proofs: Record<string, ProofVideo>, flow: FlowStage = construir) {
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('bbbbbbb2', 'PF-2', false)], states: { aaaaaaa1: 'working', bbbbbbb2: 'working' }, flow, boxes: BOXES, proofs })
  const user = vi.isFakeTimers() ? userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) }) : userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  const ask = api.flowApi.proof as unknown as ReturnType<typeof vi.fn>
  return { api, user, ask }
}

const panel = (): HTMLElement => document.getElementById('flow-panel')!

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('proof video', () => {
  it('an mr without a proof video says so and checks again', async () => {
    const { api, user, ask } = await boot({ aaaaaaa1: NO_VIDEO, bbbbbbb2: { url: 'https://gitlab.com/acme/shop-web/-/merge_requests/7', forge: 'gitlab', video: false } })
    const alert = await within(panel()).findByRole('alert')
    expect(within(alert).getByText(WHAT)).toBeTruthy()
    expect(within(alert).getByText('Pídeselo al agente: graba la app haciendo el cambio y los tests en verde, y los enlaza en la descripción de la MR.')).toBeTruthy()
    expect(ask).toHaveBeenCalledWith('aaaaaaa1', false)
    // Between the tabs and the tab's content.
    const tabs = within(panel()).getByRole('tablist')
    const content = within(panel()).getByRole('tabpanel')
    expect(tabs.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(alert.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    expect(within(alert).getAllByRole('button').map((b) => b.textContent)).toEqual(['Pedírselo al agente', 'Volver a comprobar'])
    await user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
    expect(ask).toHaveBeenLastCalledWith('aaaaaaa1', true)
    expect(api.statusApi.compose).not.toHaveBeenCalled()

    // A GitLab MR too, and on the Actividad tab.
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await user.click(within(panel()).getByRole('tab', { name: 'Actividad' }))
    expect(await within(panel()).findByText(WHAT)).toBeTruthy()
  })

  it('the warning asks the agent for the video', async () => {
    const { api, user, ask } = await boot({ aaaaaaa1: NO_VIDEO })
    const compose = api.statusApi.compose as unknown as ReturnType<typeof vi.fn>
    const button = (name: string): HTMLButtonElement => within(panel()).getByRole('button', { name })
    await within(panel()).findByText(WHAT)
    let answer: (r: { ok: true }) => void = () => undefined
    compose.mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await user.click(button('Pedírselo al agente'))
    expect(compose.mock.calls).toEqual([['aaaaaaa1', '/libretto:libretto-pr']])
    expect(button('Pedírselo al agente').disabled).toBe(true)
    expect(button('Volver a comprobar').disabled).toBe(true)
    await act(async () => answer({ ok: true }))
    const alert = within(panel()).getByRole('alert')
    expect(within(alert).getByText(WHAT)).toBeTruthy()
    expect(within(alert).getByText('Enviado. Cuando el agente termine, vuelve a comprobarlo.')).toBeTruthy()
    expect(within(alert).getAllByRole('button').map((b) => b.textContent)).toEqual(['Volver a comprobar'])

    // Still none after a new check: it can be asked for again.
    await user.click(button('Volver a comprobar'))
    expect(ask).toHaveBeenLastCalledWith('aaaaaaa1', true)
    compose.mockImplementationOnce(async () => ({ error: 'Ese agente ya no está.' }))
    await user.click(await within(panel()).findByRole('button', { name: 'Pedírselo al agente' }))
    expect(await within(panel()).findByText('Ese agente ya no está.')).toBeTruthy()
    expect(within(panel()).getByText('La MR sigue sin vídeo de prueba.')).toBeTruthy()

    // A rejection says its own words; trying again sends it again.
    compose.mockImplementationOnce(async () => {
      throw new Error("Error invoking remote method 'atril:status:compose': Error: gone")
    })
    await user.click(button('Volver a intentar'))
    expect(await within(panel()).findByText('gone')).toBeTruthy()
    await user.click(button('Volver a intentar'))
    expect(await within(panel()).findByText('Enviado. Cuando el agente termine, vuelve a comprobarlo.')).toBeTruthy()
    expect(compose).toHaveBeenCalledTimes(4)

    // The agent is gone: it is reopened, never sent again; then it can be asked.
    await user.click(button('Volver a comprobar'))
    compose.mockImplementationOnce(async () => ({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' }))
    await user.click(await within(panel()).findByRole('button', { name: 'Pedírselo al agente' }))
    await within(panel()).findByText('No se pudo enviar: ese trabajo ya no está')
    expect(within(panel()).queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
    await user.click(button('Volver a abrir'))
    expect(api.ws.reopen).toHaveBeenCalledWith('aaaaaaa1', false)
    expect(await within(panel()).findByRole('button', { name: 'Pedírselo al agente' })).toBeTruthy()
    expect(compose).toHaveBeenCalledTimes(5)
  })

  it('a check still out when the agent is asked does not bring the button back', async () => {
    const { api, user, ask } = await boot({ aaaaaaa1: NO_VIDEO })
    const compose = api.statusApi.compose as unknown as ReturnType<typeof vi.fn>
    await within(panel()).findByText(WHAT)
    let late: (p: ProofVideo) => void = () => undefined
    ask.mockImplementationOnce(() => new Promise<ProofVideo>((r) => (late = r)))
    let answer: (r: { ok: true }) => void = () => undefined
    compose.mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    await user.click(within(panel()).getByRole('button', { name: 'Pedírselo al agente' }))
    await act(async () => late(NO_VIDEO))
    expect(within(panel()).getByRole<HTMLButtonElement>('button', { name: 'Pedírselo al agente' }).disabled).toBe(true)
    await act(async () => answer({ ok: true }))
    expect(within(panel()).getByText('Enviado. Cuando el agente termine, vuelve a comprobarlo.')).toBeTruthy()
    expect(compose).toHaveBeenCalledTimes(1)

    // Nor does it pass for a newer check, asked after the agent was.
    ask.mockImplementationOnce(async () => NO_VIDEO)
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    await within(panel()).findByRole('button', { name: 'Pedírselo al agente' })
    ask.mockImplementationOnce(() => new Promise<ProofVideo>((r) => (late = r)))
    ask.mockImplementationOnce(() => new Promise<ProofVideo>(() => undefined))
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    await user.click(within(panel()).getByRole('button', { name: 'Pedírselo al agente' }))
    await user.click(await within(panel()).findByRole('button', { name: 'Volver a comprobar' }))
    await act(async () => late(NO_VIDEO))
    expect(within(panel()).getByText('Enviado. Cuando el agente termine, vuelve a comprobarlo.')).toBeTruthy()
  })

  it('a video or no mr shows nothing and the tick does not ask', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { ask, user } = await boot({ aaaaaaa1: { url: URL_, forge: 'github', video: true } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(within(panel()).queryByText(WHAT)).toBeNull()
    // Three boxes ticks went by: still the one ask.
    expect(ask).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    expect(ask).toHaveBeenLastCalledWith('bbbbbbb2', false)
    expect(within(panel()).queryByText(WHAT)).toBeNull()
  })

  it('tabs do not ask again and only the newest answer shows', async () => {
    const { user, ask } = await boot({ aaaaaaa1: NO_VIDEO }, { stage: 'sin-libretto', others: [] })
    // Shown whatever the flow state, here a work without Libretto.
    await within(panel()).findByText(WHAT)
    await user.click(within(panel()).getByRole('tab', { name: 'Actividad' }))
    await user.click(within(panel()).getByRole('tab', { name: 'Libretto' }))
    expect(ask).toHaveBeenCalledTimes(1)

    // A press's late answer loses to a later press's.
    let late: (p: ProofVideo) => void = () => undefined
    ask.mockImplementationOnce(() => new Promise<ProofVideo>((r) => (late = r)))
    ask.mockImplementationOnce(async () => ({ url: URL_, forge: 'github', video: true }))
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    await act(async () => late(NO_VIDEO))
    expect(within(panel()).queryByText(WHAT)).toBeNull()

    // An answer for a work no longer selected is dropped.
    let old: (p: ProofVideo) => void = () => undefined
    ask.mockImplementationOnce(() => new Promise<ProofVideo>((r) => (old = r)))
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await user.click(screen.getByRole('button', { name: /^PF-1/ }))
    await act(async () => old({ error: 'viejo', detail: '' }))
    expect(within(panel()).queryByText('viejo')).toBeNull()
  })

  it('a failed check is a problem that checks again', async () => {
    const { user, ask } = await boot({ aaaaaaa1: { error: 'GitHub no responde', detail: 'HTTP 502' } })
    const alert = await within(panel()).findByRole('alert')
    expect(within(alert).getByText('GitHub no responde')).toBeTruthy()
    expect(within(alert).getByText('El aviso del vídeo que falta no se ve hasta que se pueda leer.')).toBeTruthy()
    expect(within(alert).getByText('HTTP 502')).toBeTruthy()
    ask.mockImplementationOnce(async () => NO_VIDEO)
    await user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
    expect(ask).toHaveBeenLastCalledWith('aaaaaaa1', true)
    expect(await within(panel()).findByText(WHAT)).toBeTruthy()
    expect(within(panel()).queryByText('GitHub no responde')).toBeNull()

    // A rejected ask: its own sentence, the message as detail.
    ask.mockImplementationOnce(async () => {
      throw new Error("Error invoking remote method 'atril:flow:proof': Error: gone")
    })
    await user.click(within(panel()).getByRole('button', { name: 'Volver a comprobar' }))
    expect(await within(panel()).findByText('No he podido comprobar si la MR lleva vídeo de prueba.')).toBeTruthy()
    expect(within(panel()).getByText('gone')).toBeTruthy()
  })
})
