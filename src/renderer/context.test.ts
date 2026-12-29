// @vitest-environment jsdom
import { createElement } from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { QuickAnswer } from '../preload/api'
import { App } from './App'
import { ContextLine, useCompact } from './components/Compact'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

// jsdom cannot mount xterm: every row is stopped in tmux terms, and the state files say which still live.
const data = () => ({
  workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false), workspace('aaaaaaa3', 'PF-3', false), workspace('aaaaaaa4', 'PF-4', false), workspace('aaaaaaa5', 'PF-5', false)],
  states: { aaaaaaa1: 'working', aaaaaaa2: 'done', aaaaaaa3: 'working', aaaaaaa4: 'stopped', aaaaaaa5: 'done' } as const,
  contexts: {
    aaaaaaa1: { percent: 78, window: 200_000 },
    aaaaaaa2: { percent: 92, window: 200_000 },
    aaaaaaa3: { percent: 69, window: 200_000 },
    aaaaaaa4: { percent: 95, window: 200_000 }
  }
})

const row = (branch: string): HTMLElement =>
  Array.from(document.querySelectorAll<HTMLElement>('.ws-item')).find((i) => i.querySelector('.ws-branch')?.textContent === branch)!

const rule = (selector: string): string => {
  const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
  const at = css.indexOf(`\n${selector} {`)
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
}

describe('context meter', () => {
  it('the row shows the context only when it is nearly full', async () => {
    const api = mockApi(data())
    render(createElement(App))
    await screen.findByText('PF-5')
    const compact = (branch: string): HTMLElement | null => within(row(branch)).queryByRole('button', { name: `Compactar el contexto de ${branch}` })
    await waitFor(() => expect(row('PF-2').querySelector('.ws-fact.full')?.textContent).toBe('Contexto 92 %'))
    const button = compact('PF-2')!
    expect(button.textContent).toBe('Compactar')
    expect(button.title).toBe('Contexto 92 %')
    expect(button.closest('.ws-card')).not.toBeNull()
    expect(button.closest('.ws-row')).toBeNull()

    // 78 %, 69 %, a stopped work at 95 % and no reading.
    for (const branch of ['PF-1', 'PF-3', 'PF-4', 'PF-5']) {
      expect(row(branch).textContent).not.toContain('Contexto')
      expect(compact(branch)).toBeNull()
    }

    // A push moves the row, and 90 is enough.
    act(() => api.pushContext('aaaaaaa5', { percent: 90, window: 1_000_000 }))
    await waitFor(() => expect(row('PF-5').querySelector('.ws-fact')?.textContent).toBe('Contexto 90 %'))
    act(() => api.pushContext('aaaaaaa2', { percent: 89, window: 200_000 }))
    await waitFor(() => expect(compact('PF-2')).toBeNull())
    expect(rule('.ws-fact.full')).toContain('color: var(--you-text)')
  })

  it('a full context keeps its button while the row says something else', async () => {
    mockApi({
      ...data(),
      states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you' },
      waits: { aaaaaaa2: { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash' }, idle: false } }
    })
    render(createElement(App))
    await waitFor(() => expect(row('PF-2').querySelector('.ws-ask')?.textContent).toBe('Te pide permiso'))
    const button = await within(row('PF-2')).findByRole('button', { name: 'Compactar el contexto de PF-2' })
    expect(button.title).toBe('Contexto 92 %')
    await waitFor(() => expect(row('PF-2').querySelector('.ws-fact')).toBeNull())
  })

  it('compact sends once and shows a refusal', async () => {
    const user = userEvent.setup()
    let answer!: (a: QuickAnswer) => void
    const api = mockApi({ ...data(), remove: { aaaaaaa2: { error: 'Tiene cambios sin commitear.' } }, compact: () => new Promise<QuickAnswer>((r) => (answer = r)) })
    render(createElement(App))
    await screen.findByText('PF-5')
    const button = await within(row('PF-2')).findByRole('button', { name: 'Compactar el contexto de PF-2' })
    await user.click(button)
    expect(button.textContent).toBe('Compactando…')
    expect((button as HTMLButtonElement).disabled).toBe(true)
    await user.click(button)
    expect(api.statusApi.compact).toHaveBeenCalledTimes(1)
    expect(api.statusApi.compact).toHaveBeenCalledWith('aaaaaaa2')

    await act(async () => answer({ error: 'Ese agente no está esperando en su prompt: compacta cuando acabe su turno.' }))
    const problem = await within(row('PF-2')).findByRole('alert')
    expect(problem.textContent).toContain('Ese agente no está esperando en su prompt: compacta cuando acabe su turno.')
    expect(problem.textContent).toContain('Su contexto sigue como estaba.')
    // No fix button: only «Cerrar aviso».
    expect(within(problem).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cerrar aviso'])
    expect(button.textContent).toBe('Compactar')
    expect((button as HTMLButtonElement).disabled).toBe(false)

    // The close refusal (W135) shows beside it; neither replaces the other.
    await user.click(within(row('PF-2')).getByRole('button', { name: 'Cerrar trabajo PF-2' }))
    await waitFor(() => expect(within(row('PF-2')).getAllByRole('alert')).toHaveLength(2))
    const [first, second] = within(row('PF-2')).getAllByRole('alert')
    expect(first!.textContent).toContain('Su contexto sigue como estaba.')
    expect(second!.textContent).toContain('Tiene cambios sin commitear.')
    await user.click(within(second!).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(row('PF-2')).getAllByRole('alert')).toHaveLength(1)

    await user.click(within(problem).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(row('PF-2')).queryByRole('alert')).toBeNull()

    // Gone: «Volver a abrir», as the composer's.
    await user.click(button)
    await act(async () => answer({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' }))
    const gone = await within(row('PF-2')).findByRole('alert')
    expect(gone.textContent).toContain('No se pudo enviar: ese trabajo ya no está')
    expect(gone.textContent).toContain('Su contexto sigue como estaba.')
    expect(within(gone).getByRole('button', { name: 'Volver a abrir' })).toBeTruthy()

    // Pressing again clears the last refusal; sent: no Problem.
    await user.click(button)
    expect(within(row('PF-2')).queryByRole('alert')).toBeNull()
    await act(async () => answer({ ok: true }))
    expect(within(row('PF-2')).queryByRole('alert')).toBeNull()
  })

  it('a todos card shows the context and compacts', async () => {
    const user = userEvent.setup()
    let answer!: (a: QuickAnswer) => void
    const api = mockApi({ ...data(), compact: () => new Promise<QuickAnswer>((r) => (answer = r)) })
    render(createElement(App))
    await screen.findByText('PF-5')
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    const card = (branch: string): HTMLElement =>
      Array.from(document.querySelectorAll<HTMLElement>('.ov-card')).find((c) => c.querySelector('.ov-branch')?.textContent === branch)!

    // The row's rules: 70–89 % text only, from 90 % `full` and «Compactar», nothing below 70, stopped or unread.
    await waitFor(() => expect(card('PF-1').querySelector('.ws-ctx')?.textContent).toBe('Contexto 78 %'))
    expect(card('PF-1').querySelector('.ws-ctx')?.classList.contains('full')).toBe(false)
    expect(within(card('PF-1')).queryByRole('button', { name: /Compactar/ })).toBeNull()
    expect(card('PF-2').querySelector('.ws-ctx.full')?.textContent).toBe('Contexto 92 %')
    for (const b of ['PF-3', 'PF-4', 'PF-5']) expect(card(b).querySelector('.ws-ctx')).toBeNull()
    expect(within(card('PF-4')).queryByRole('button', { name: /Compactar/ })).toBeNull()

    // The button sits outside the card's main button: pressing it compacts and never opens the work.
    const button = within(card('PF-2')).getByRole('button', { name: 'Compactar el contexto de PF-2' })
    expect(button.closest('.ov-main')).toBeNull()
    await user.click(button)
    expect(screen.getByRole('region', { name: 'Todos los agentes' })).toBeTruthy()
    expect(button.textContent).toBe('Compactando…')
    expect((button as HTMLButtonElement).disabled).toBe(true)
    expect(api.statusApi.compact).toHaveBeenCalledTimes(1)
    expect(api.statusApi.compact).toHaveBeenCalledWith('aaaaaaa2')

    // A refusal under that card, closed by «Cerrar aviso»; the same work's row shows none of it.
    await act(async () => answer({ error: 'Ese agente no está esperando en su prompt: compacta cuando acabe su turno.' }))
    const problem = await within(card('PF-2')).findByRole('alert')
    expect(problem.textContent).toContain('Su contexto sigue como estaba.')
    expect(within(problem).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cerrar aviso'])
    expect(within(row('PF-2')).queryByRole('alert')).toBeNull()

    // Another card's press neither shows nor clears it.
    act(() => api.pushContext('aaaaaaa5', { percent: 96, window: 200_000 }))
    const other = await within(card('PF-5')).findByRole('button', { name: 'Compactar el contexto de PF-5' })
    await user.click(other)
    await act(async () => answer({ ok: true }))
    expect(within(card('PF-2')).getByRole('alert')).toBe(problem)
    expect(within(card('PF-5')).queryByRole('alert')).toBeNull()
    await user.click(within(problem).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(card('PF-2')).queryByRole('alert')).toBeNull()

    // Gone: «Volver a abrir».
    await user.click(within(card('PF-2')).getByRole('button', { name: 'Compactar el contexto de PF-2' }))
    await act(async () => answer({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' }))
    const gone = await within(card('PF-2')).findByRole('alert')
    expect(within(gone).getByRole('button', { name: 'Volver a abrir' })).toBeTruthy()
  })
})

describe('a refused compaction under the message box', () => {
  it('a refusal goes once the work started again or was compacted', async () => {
    const api = mockApi({ compact: async () => ({ error: 'Ahora no.', fix: 'reopen' as const }), contexts: { aaaaaaa1: { percent: 92, window: 200_000 } } })
    const ws = workspace('aaaaaaa1', 'PF-1')
    function Centre({ of, shown }: { of: typeof ws; shown: boolean }) {
      const compacts = useCompact()
      return shown ? createElement(ContextLine, { ws: of, state: 'done', compacts }) : null
    }
    const at = (of = ws, shown = true) => createElement(Centre, { of, shown })
    const { rerender } = render(at())
    const refuse = async (): Promise<void> => {
      await userEvent.click(await screen.findByRole('button', { name: /llena al \d+ %$/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Compactar' }))
      await screen.findByRole('alert')
    }
    const gone = (): Promise<void> => waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    const push = (percent: number | null): void => act(() => api.pushContext('aaaaaaa1', percent === null ? null : { percent, window: 200_000 }))

    // Stopped and started again, or reopened: another agent.
    await refuse()
    rerender(at({ ...ws, openedAt: (ws.openedAt ?? 0) + 1 }))
    await gone()
    rerender(at())
    expect(screen.queryByRole('alert')).toBeNull()

    // It grows: the refusal stays. It drops: it was compacted, by whoever it was.
    await refuse()
    push(95)
    expect(screen.getByRole('alert')).toBeTruthy()
    push(20)
    await gone()
    push(96)
    expect(screen.queryByRole('alert')).toBeNull()

    // Emptied while another work was on screen.
    await refuse()
    rerender(at(ws, false))
    window.atril.cost.context = async () => null
    rerender(at())
    await gone()
  })
})
