// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const rowOf = (branch: string): HTMLElement => screen.getByText(branch, { selector: '.ws-branch' }).closest('.ws-item') as HTMLElement

describe('an agent going round', () => {
  it('a stuck agent says so on its row and header with pause', async () => {
    // Stopped in tmux terms, so jsdom never mounts xterm; the states say otherwise.
    const api = mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false)],
      states: { aaaaaaa1: 'working', aaaaaaa2: 'working' },
      activity: {
        aaaaaaa1: [{ at: 3, kind: 'stuck', text: 'Atascado en pnpm test' }, { at: 2, kind: 'fail', text: '✗ pnpm test falló' }],
        aaaaaaa2: [{ at: 2, kind: 'run', text: 'Ejecutando pnpm test' }]
      }
    })
    const user = userEvent.setup()
    render(createElement(App))

    await waitFor(() => expect(rowOf('PF-1').querySelector('.stuck-line')?.textContent).toContain('Atascado en pnpm test'))
    const row = rowOf('PF-1')
    // The row shows the stuck line instead of its activity subtitle; the other row has neither.
    expect(row.querySelector('.ws-act')).toBeNull()
    expect(rowOf('PF-2').querySelector('.stuck-line')).toBeNull()
    expect(rowOf('PF-2').querySelector('.ws-act')?.textContent).toContain('Ejecutando pnpm test')

    // Pressing «Pausar» pauses that work and does not open it.
    const heading = document.querySelector('.whead h1')?.textContent
    expect(heading).not.toBe('PF-1')
    await user.click(within(row).getByRole('button', { name: 'Pausar' }))
    expect(vi.mocked(api.statusApi.pause)).toHaveBeenCalledWith('aaaaaaa1')
    expect(document.querySelector('.whead h1')?.textContent).toBe(heading)

    // The header of the open work says it too; a refusal stays beside the button.
    await user.click(screen.getByText('PF-1', { selector: '.ws-branch' }))
    const head = document.querySelector('.whead') as HTMLElement
    await waitFor(() => expect(head.querySelector('.stuck-line')?.textContent).toContain('Atascado en pnpm test'))
    api.statusApi.pause = vi.fn(async () => ({ error: 'Ese agente no está trabajando.' }))
    await user.click(within(head).getByRole('button', { name: 'Pausar' }))
    await waitFor(() => expect(head.textContent).toContain('Ese agente no está trabajando.'))
    await user.click(screen.getByText('PF-2', { selector: '.ws-branch' }))
    await waitFor(() => expect(document.querySelector('.whead h1')?.textContent).toBe('PF-2'))
    expect(document.querySelector('.whead .stuck-line')).toBeNull()
  })

  it('a stopped or paused work shows no stuck line', async () => {
    const line = [{ at: 3, kind: 'stuck' as const, text: 'Atascado en pnpm test' }]
    mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false), workspace('aaaaaaa3', 'PF-3', false)],
      states: { aaaaaaa1: 'stopped', aaaaaaa2: 'paused', aaaaaaa3: 'working' },
      activity: { aaaaaaa1: line, aaaaaaa2: line, aaaaaaa3: line }
    })
    render(createElement(App))
    await waitFor(() => expect(rowOf('PF-3').querySelector('.stuck-line')).toBeTruthy())
    expect(rowOf('PF-1').querySelector('.stuck-line')).toBeNull()
    expect(rowOf('PF-2').querySelector('.stuck-line')).toBeNull()
    // Nor the header: open each, the working one last as the control.
    const user = userEvent.setup()
    for (const b of ['PF-1', 'PF-2', 'PF-3']) {
      await user.click(screen.getByText(b, { selector: '.ws-branch' }))
      await waitFor(() => expect(document.querySelector('.whead h1')?.textContent).toBe(b))
      if (b === 'PF-3') await waitFor(() => expect(document.querySelector('.whead .stuck-line')).toBeTruthy())
      else expect(document.querySelector('.whead .stuck-line'), b).toBeNull()
    }
  })

  it('a stuck line speaks English and wears the needs-you colour', async () => {
    mockApi({
      ui: { language: 'en' },
      workspaces: [workspace('aaaaaaa1', 'PF-1', false)],
      states: { aaaaaaa1: 'working' },
      activity: { aaaaaaa1: [{ at: 3, kind: 'stuck', text: 'Atascado en pnpm test' }] }
    })
    render(createElement(App))
    await waitFor(() => expect(rowOf('PF-1').querySelector('.stuck-line')?.textContent).toContain('Stuck on pnpm test'))
    expect(within(rowOf('PF-1')).getByRole('button', { name: 'Pause' })).toBeTruthy()
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/\.stuck-line\s*\{[^}]*color:\s*var\(--you-text\)/)
    // Seen in the real window: the row squeezed «Pausar» to «P…».
    expect(css).toMatch(/\.stuck-line > \.quick-reply\s*\{[^}]*flex-shrink:\s*0/)
  })
})
