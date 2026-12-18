// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentState, FlowDocs, FlowStage, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { assumedOf, correction } from './assumed'

const LOG = [
  '## Decision log',
  '- Q: Where does it sit? → A: under the change line (assumed).',
  '- Q: Which colour? → A: the secondary token.',
  '- Q: How long is a row? → A: one line (assumed); if wrong, two.',
  ''
].join('\n')
const docs = (text = LOG, change = 'add-x'): FlowDocs => ({ change, files: [{ name: 'proposal.md', text, mtimeMs: 1 }] })
const plan: FlowStage = { stage: 'plan', change: 'add-x', others: [] }

async function boot(o: { docs?: FlowDocs; stored?: UiState; state?: AgentState } = {}) {
  const api = mockApi(
    {
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false)],
      states: { aaaaaaa1: o.state ?? 'needs-you', aaaaaaa2: 'needs-you' },
      flow: plan,
      docs: o.docs ?? docs()
    },
    o.stored ?? { tutorialSeen: true, theme: 'auto', folded: {} }
  )
  render(createElement(App))
  await userEvent.setup().click(await screen.findByRole('button', { name: /^PF-1/ }))
  return api
}
const section = (): Promise<HTMLElement> => screen.findByText(/decisi(ón|ones) asumidas?$/).then((h) => h.closest<HTMLElement>('.fassumed')!)

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('assumed decisions', () => {
  it('the decision log is parsed for assumed answers', () => {
    // W850: one case per clause.
    const text = [
      '- Q: Kept? → A: yes (assumed).',
      '```',
      '- Q: In a fence? → A: no (assumed).',
      '```',
      '~~~md',
      '- Q: In a tilde fence? → A: no (assumed).',
      '```',
      '- Q: Still in the tilde fence? → A: no (assumed).',
      '~~~',
      '- Q: No arrow (assumed)',
      '- Q: Only in the question (assumed)? → A: plain.',
      '- Q: Ascii arrow? -> A: fine   (assumed)  then  more',
      '   - Q: Indented? → no A prefix (assumed)',
      '- Q: Kept? → A: newer (assumed).',
      '* Q: Not a dash → A: x (assumed)',
      // Only a leading «A:» goes, however many spaces before it; «(assumed)» goes even glued to the word.
      '- Q: Plan? → use plan A: fast (assumed)',
      '- Q: Glued? →A: here(assumed)',
      '- Q: Wide? →   A: wide (assumed)'
    ].join('\n')
    expect(assumedOf(text)).toEqual([
      { question: 'Kept?', answer: 'newer.' },
      { question: 'Ascii arrow?', answer: 'fine then more' },
      { question: 'Indented?', answer: 'no A prefix' },
      { question: 'Plan?', answer: 'use plan A: fast' },
      { question: 'Glued?', answer: 'here' },
      { question: 'Wide?', answer: 'wide' }
    ])
  })

  it('builds the correction message', () => {
    // W853: the trimmed answer; no «.» added after one that ends in . ! ? or …
    expect(correction('Which colour?', ' blue ')).toBe('Sobre «Which colour?»: blue. Actualiza el Decision log y lo que dependa de ello.')
    for (const end of ['.', '!', '?', '…']) expect(correction('Q', `x${end}`)).toBe(`Sobre «Q»: x${end} Actualiza el Decision log y lo que dependa de ello.`)
    // Only the last character counts: a dot inside still gets one at the end.
    expect(correction('Q', 'v1.2 here')).toBe('Sobre «Q»: v1.2 here. Actualiza el Decision log y lo que dependa de ello.')
  })

  it('the panel counts and lists the unreviewed assumed decisions', async () => {
    // W851: title, one row per unreviewed decision, unwrapping, absent with none.
    await boot()
    const sec = await section()
    const title = within(sec).getByText('2 decisiones asumidas')
    expect(title.closest('button')).toBeNull()
    const row = within(sec).getByRole('button', { name: 'Where does it sit? → under the change line.' })
    within(sec).getByRole('button', { name: 'How long is a row? → one line; if wrong, two.' })
    expect(within(sec).queryByText(/Which colour/)).toBeNull()
    expect(row.getAttribute('aria-expanded')).toBe('false')
    await userEvent.setup().click(row)
    expect(row.getAttribute('aria-expanded')).toBe('true')
    await userEvent.setup().click(row)
    expect(row.getAttribute('aria-expanded')).toBe('false')
    // Under the change line, and the only things in the panel that expand are these rows.
    const panel = document.querySelector<HTMLElement>('aside.right')!
    expect(panel.querySelector('.crow')!.compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    for (const el of panel.querySelectorAll('[aria-expanded]')) expect(el.closest('.fassumed') && el.classList.contains('fa-line')).toBe(true)
    cleanup()

    await boot({ docs: docs('- Q: One? → A: yes (assumed).') })
    await screen.findByText('1 decisión asumida')
    cleanup()

    await boot({ docs: docs('- Q: Colour? → A: blue.') })
    await screen.findByText('add-x')
    expect(document.querySelector('.fassumed')).toBeNull()
  })

  it('Vale marks a decision reviewed outside the repo', async () => {
    // W852: stored as change + question in ui.json; the row leaves and the count drops.
    const api = await boot()
    const sec = await section()
    const user = userEvent.setup()
    await user.click(within(sec).getAllByRole('button', { name: 'Vale' })[0]!)
    expect(api.ui.set).toHaveBeenLastCalledWith({ assumedOk: { 'add-x\nWhere does it sit?': true } })
    expect(within(sec).queryByText(/Where does it sit/)).toBeNull()
    within(sec).getByText('1 decisión asumida')
    expect(api.flowApi.save).not.toHaveBeenCalled()
    cleanup()

    // Read again: the marked one stays hidden; the same question under another change still shows.
    await boot({ stored: { tutorialSeen: true, theme: 'auto', folded: {}, assumedOk: { 'add-x\nWhere does it sit?': true } } })
    expect(within(await section()).queryByText(/Where does it sit/)).toBeNull()
    cleanup()
    await boot({ docs: docs(LOG, 'add-y'), stored: { tutorialSeen: true, theme: 'auto', folded: {}, assumedOk: { 'add-x\nWhere does it sit?': true } } })
    within(await section()).getByText('2 decisiones asumidas')
  })

  it('Corregir sends the answer to the agent', async () => {
    // W853: one case per clause.
    const api = await boot()
    const sec = await section()
    const user = userEvent.setup()
    const [first] = within(sec).getAllByRole('button', { name: 'Corregir' })
    await user.click(first!)
    const field = within(sec).getByRole('textbox', { name: 'Tu respuesta' })
    const send = within(sec).getByRole('button', { name: 'Enviar' }) as HTMLButtonElement
    expect(send.disabled).toBe(true)
    await user.type(field, '   ')
    expect(send.disabled).toBe(true)

    // Cancelar and Escape close the field sending nothing.
    await user.click(within(sec).getByRole('button', { name: 'Cancelar' }))
    expect(within(sec).queryByRole('textbox')).toBeNull()
    await user.click(within(sec).getAllByRole('button', { name: 'Corregir' })[0]!)
    await user.type(within(sec).getByRole('textbox', { name: 'Tu respuesta' }), 'x{Escape}')
    expect(within(sec).queryByRole('textbox')).toBeNull()
    expect(api.statusApi.compose).not.toHaveBeenCalled()

    // «Enviar» is disabled while a send is in flight.
    let land: (r: { ok: true }) => void = () => {}
    vi.mocked(api.statusApi.compose).mockImplementationOnce(() => new Promise((r) => (land = r)))
    await user.click(within(sec).getAllByRole('button', { name: 'Corregir' })[0]!)
    await user.type(within(sec).getByRole('textbox', { name: 'Tu respuesta' }), 'a{Enter}')
    expect((within(sec).getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true)
    await act(async () => land({ ok: true }))
    await within(sec).findByText('Enviado al agente')
    expect(within(sec).queryByText(/Where does it sit/)).toBeNull()
    // «Vale» clears the note (the last row gone, the section with it).
    await user.click(within(sec).getAllByRole('button', { name: 'Vale' })[0]!)
    expect(screen.queryByText('Enviado al agente')).toBeNull()
    expect(document.querySelector('.fassumed')).toBeNull()
  })

  it('a failed correction keeps its text and the note leaves with the work', async () => {
    const api = await boot()
    let sec = await section()
    const user = userEvent.setup()

    // A failure keeps the text and says so.
    vi.mocked(api.statusApi.compose).mockResolvedValueOnce({ error: 'El agente ya no está.' })
    await user.click(within(sec).getAllByRole('button', { name: 'Corregir' })[0]!)
    await user.type(within(sec).getByRole('textbox', { name: 'Tu respuesta' }), ' in the header {Enter}')
    expect(api.statusApi.compose).toHaveBeenLastCalledWith('aaaaaaa1', 'Sobre «Where does it sit?»: in the header. Actualiza el Decision log y lo que dependa de ello.')
    const alert = await within(sec).findByRole('alert')
    within(alert).getByText('El agente ya no está.')
    within(alert).getByText('Claude no ha recibido tu corrección.')
    expect((within(sec).getByRole('textbox', { name: 'Tu respuesta' }) as HTMLInputElement).value).toBe(' in the header ')
    expect(api.ui.set).not.toHaveBeenCalledWith({ assumedOk: expect.anything() })

    // «Reintentar» sends again; success marks it reviewed and the row leaves.
    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }))
    expect(api.statusApi.compose).toHaveBeenCalledTimes(2)
    await within(sec).findByText('Enviado al agente')
    expect(api.ui.set).toHaveBeenLastCalledWith({ assumedOk: { 'add-x\nWhere does it sit?': true } })
    expect(within(sec).queryByText(/Where does it sit/)).toBeNull()

    // The last one corrected: the note stays, with no title; a press clears it only while a row remains.
    await user.click(within(sec).getByRole('button', { name: 'Corregir' }))
    expect(within(sec).queryByText('Enviado al agente')).toBeNull()
    await user.type(within(sec).getByRole('textbox', { name: 'Tu respuesta' }), 'done!{Enter}')
    expect(api.statusApi.compose).toHaveBeenLastCalledWith('aaaaaaa1', 'Sobre «How long is a row?»: done! Actualiza el Decision log y lo que dependa de ello.')
    sec = document.querySelector<HTMLElement>('.fassumed')!
    await within(sec).findByText('Enviado al agente')
    expect(within(sec).queryByText(/asumidas?$/)).toBeNull()

    // A re-read keeps the note; another work selected drops it.
    act(() => api.pushFlow('aaaaaaa1', { ...plan }))
    await screen.findByText('Enviado al agente')
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await vi.waitFor(() => expect(screen.queryByText('Enviado al agente')).toBeNull())
  })

  it('Corregir is disabled on a stopped work', async () => {
    await boot({ state: 'stopped' })
    const sec = await section()
    for (const b of within(sec).getAllByRole('button', { name: 'Corregir' })) expect((b as HTMLButtonElement).disabled).toBe(true)
    for (const b of within(sec).getAllByRole('button', { name: 'Vale' })) expect((b as HTMLButtonElement).disabled).toBe(false)
  })
})
