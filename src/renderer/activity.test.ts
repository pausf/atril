// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuickAnswer } from '../preload/api'
import { App } from './App'
import { ActivityFeed } from './flow/ActivityFeed'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const now = Math.floor(Date.now() / 1000)

describe('activity', () => {
  it('what is not asked is seen and taken back', async () => {
    const user = userEvent.setup()
    let kept: Record<string, string[]> = { w1: ['pnpm test', 'git diff'], w2: [] }
    const allowed = vi.fn(async (id: string) => kept[id]!)
    const askAgain = vi.fn(async (id: string, kind: string): Promise<QuickAnswer> => {
      kept = { ...kept, [id]: kept[id]!.filter((k) => k !== kind) }
      return { ok: true }
    })
    const api = mockApi({ activity: { w1: [{ at: now, kind: 'read', text: 'Leyendo a.ts' }] } }, undefined, { status: { allowed, askAgain } })
    const { rerender } = render(createElement(ActivityFeed, { workspaceId: 'w1' }))
    // Not until it is known.
    expect(screen.queryByRole('group')).toBeNull()
    const box = await screen.findByRole('group', { name: 'No pregunta por' })
    const kinds = () => within(box).getAllByRole('listitem').map((li) => li.querySelector('code')!.textContent)
    expect(kinds()).toEqual(['pnpm test', 'git diff'])
    expect([box.tabIndex, box.querySelector('p')!.textContent, within(box).queryByRole('alert')]).toEqual([-1, 'No pregunta por', null])
    expect(within(box).getAllByRole('button').map((b) => b.textContent)).toEqual(['Volver a preguntar', 'Volver a preguntar'])
    // Over the list.
    expect(box.compareDocumentPosition(await screen.findByRole('list', { name: /Actividad del agente/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // It could not be: it says so and stays.
    askAgain.mockResolvedValueOnce({ error: 'No he podido quitarlo' })
    await user.click(within(box).getByRole('button', { name: 'Volver a preguntar por pnpm test' }))
    expect((await within(box).findByRole('alert')).textContent).toBe('No he podido quitarlo')
    expect(kinds()).toEqual(['pnpm test', 'git diff'])
    await user.click(within(box).getByRole('button', { name: 'Volver a preguntar por pnpm test' }))
    expect(askAgain).toHaveBeenLastCalledWith('w1', 'pnpm test')
    // The button goes away with its line: the focus stays in the list.
    expect(document.activeElement).toBe(box)
    await waitFor(() => expect(kinds()).toEqual(['git diff']))
    expect(within(box).queryByRole('alert')).toBeNull()
    await user.click(within(box).getByRole('button', { name: 'Volver a preguntar por git diff' }))
    await waitFor(() => expect(screen.queryByText('No pregunta por')).toBeNull())

    // One kept meanwhile shows as the agent goes on; with nothing done yet it shows too.
    kept = { w1: ['pnpm lint'], w2: ['git log'], w3: [] }
    act(() => api.pushActivity('w1', []))
    expect((await screen.findByText('pnpm lint')).tagName).toBe('CODE')
    expect(screen.getByText('Aún no hay actividad: aparece cuando el agente haga algo.')).toBeTruthy()
    rerender(createElement(ActivityFeed, { workspaceId: 'w2' }))
    expect(await screen.findByText('git log')).toBeTruthy()
    expect(screen.queryByText('pnpm lint')).toBeNull()
    rerender(createElement(ActivityFeed, { workspaceId: 'w3' }))
    await waitFor(() => expect(allowed).toHaveBeenLastCalledWith('w3'))
    await waitFor(() => expect(screen.queryByText('No pregunta por')).toBeNull())
    // An answer that comes after a newer one is late.
    let late: (kinds: string[]) => void = () => undefined
    allowed.mockImplementationOnce(() => new Promise((done) => (late = done)))
    act(() => api.pushActivity('w3', []))
    kept = { ...kept, w3: ['git log'] }
    act(() => api.pushActivity('w3', []))
    expect(await screen.findByText('git log')).toBeTruthy()
    await act(async () => late(['old']))
    expect(screen.queryByText('old')).toBeNull()
    allowed.mockClear()
    rerender(createElement(ActivityFeed, { workspaceId: null }))
    expect(allowed).not.toHaveBeenCalled()
  })

  it('the feed shows the latest activity and the row does not', async () => {
    const user = userEvent.setup()
    const api = mockApi({
      // Stopped workspaces: a live one would mount xterm, which jsdom cannot run.
      workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('aaaaaaa2', 'PF-2', false)],
      // Their state files say they work: a stopped one reads «Lo último: …» (W700).
      states: { aaaaaaa1: 'working', aaaaaaa2: 'working' },
      activity: {
        aaaaaaa1: [
          { at: now - 5, kind: 'fail', text: '✗ vendor/bin/phpunit falló' },
          { at: now - 120, kind: 'edit', text: 'Editando ListOrders.php' },
          { at: now - 4000, kind: 'read', text: 'Leyendo Repository.php' }
        ],
        aaaaaaa2: [{ at: now - 30, kind: 'says', text: 'Claude dice: listo' }]
      }
    })
    const errors = vi.spyOn(console, 'error')
    render(createElement(App))
    await screen.findByText('PF-2')

    const rows = Array.from(document.querySelectorAll('.ws-row'))
    for (const r of rows) expect(r.textContent).not.toMatch(/phpunit|listo/)

    await user.click(rows[0] as HTMLElement)
    const first = screen.getByRole('tab', { name: 'Libretto' })
    const second = screen.getByRole('tab', { name: 'Actividad' })
    expect(first.getAttribute('aria-selected')).toBe('true')
    first.focus()
    await user.keyboard('{ArrowRight}')
    expect(second.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(second)

    const feed = within(await screen.findByRole('list', { name: /Actividad del agente/ }))
    const items = feed.getAllByRole('listitem')
    expect(items.map((li) => li.querySelector('.act-text')?.textContent)).toEqual([
      '✗ vendor/bin/phpunit falló',
      'Editando ListOrders.php',
      'Leyendo Repository.php'
    ])
    expect(items.map((li) => li.querySelector('.act-at')?.textContent)).toEqual(['ahora', 'hace 2 min', 'hace 1 h'])
    expect(items.map((li) => li.className)).toEqual(['act fail', 'act edit', 'act read'])
    expect(items.map((li) => Date.parse(li.querySelector('time')!.dateTime) / 1000)).toEqual([now - 5, now - 120, now - 4000])
    expect(errors.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([])

    await user.keyboard('{ArrowLeft}')
    expect(first.getAttribute('aria-selected')).toBe('true')

    // Live: a new line from main reaches the open feed without a reload.
    await user.keyboard('{ArrowRight}')
    act(() =>
      api.pushActivity('aaaaaaa1', [
        { at: now, kind: 'says', text: 'Claude dice: tests en verde' },
        { at: now - 5, kind: 'fail', text: '✗ vendor/bin/phpunit falló' }
      ])
    )
    const live = within(await screen.findByRole('list', { name: /Actividad del agente/ }))
    expect(live.getAllByRole('listitem')[0]?.querySelector('.act-text')?.textContent).toBe('Claude dice: tests en verde')
  })
})
