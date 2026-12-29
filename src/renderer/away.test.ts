// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AwaySummary } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'
import { turn } from '../../test/wait'

vi.mock('./components/Terminal', () => ({ Terminal: ({ id }: { id: string }) => createElement('div', { 'data-testid': 'term' }, id) }))

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const pick = async (user: ReturnType<typeof userEvent.setup>, branch: string): Promise<void> => {
  await waitFor(() => expect([...document.querySelectorAll('.ws-branch')].some((b) => b.textContent === branch)).toBe(true))
  await user.click([...document.querySelectorAll('.ws-branch')].find((b) => b.textContent === branch)!.closest('button')!)
}
const card = (): HTMLElement | null => document.querySelector('main.center .away')

const HOUR = 3_600_000
const summary = (over: Partial<AwaySummary> = {}): AwaySummary => ({
  since: Date.now() - 2 * HOUR,
  commits: [],
  boxes: [],
  asked: 0,
  answered: 0,
  ...over
})
const works = [workspace('aaaaaaa1', 'PF-1', true), workspace('aaaaaaa2', 'PF-2', true)]

describe('while you were away', () => {
  it('the card says what happened while you were away', async () => {
    const user = userEvent.setup()
    const long = 'refactor: move the holiday calendar to the holidays table and keep the HolidayCalendar API working'
    const visits: (string | null)[] = []
    mockApi({
      workspaces: works,
      states: { aaaaaaa1: 'needs-you', aaaaaaa2: 'working' },
      away: async (id) => {
        visits.push(id)
        if (id === 'aaaaaaa1')
          return summary({
            boxes: ['main: the store', 'window: the card'],
            commits: ['f', 'e', 'd', 'c', 'b', 'a', 'z'].map((sha, i) => ({ sha, subject: i === 0 ? long : `feat: step ${sha}` })),
            asked: 3,
            answered: 2
          })
        if (id === 'aaaaaaa2') return summary({ boxes: ['only'], commits: [{ sha: 'a1', subject: 'fix: one' }], asked: 1, answered: 0 })
        return null
      }
    })
    render(createElement(App))
    await pick(user, 'PF-1')
    await waitFor(() => expect(card()).not.toBeNull())
    const c = card()!
    expect(within(c).getByText('Mientras no estabas')).toBeTruthy()
    // Right under the header and its notes, before the panes.
    expect(c.parentElement!.matches('main.center .talk-side')).toBe(true)
    expect([c.previousElementSibling, document.querySelector('.wnotes ~ .room')!.contains(c)]).toEqual([null, true])
    expect(c.nextElementSibling!.classList.contains('panes')).toBe(true)
    expect(c.textContent).toContain('desde hace 2 h')
    expect(c.textContent).toContain('2 casillas cerradas')
    expect(within(c).getByText('main: the store')).toBeTruthy()
    expect(within(c).getByText('window: the card')).toBeTruthy()
    expect(c.textContent).toContain('7 commits')
    const subjects = [...c.querySelectorAll('.away-commits li')].map((l) => l.textContent)
    expect(subjects).toEqual([long, 'feat: step e', 'feat: step d', 'feat: step c', 'feat: step b', 'y 2 más'])
    expect(c.querySelector('.away-commits li')!.getAttribute('title')).toBe(long)
    expect(c.querySelector('.away-boxes li')!.getAttribute('title')).toBe('main: the store')
    expect(c.textContent).toContain('3 preguntas, 2 respondidas')
    expect(c.querySelector('.away-now')!.textContent).toContain('Ahora:')
    // The states are another reading: they can come after the card.
    await waitFor(() => expect(card()!.querySelector('.away-now .state.needs-you')).not.toBeNull())
    // One visit per switch: the start's (none selected) and PF-1's.
    expect(visits).toEqual([null, 'aaaaaaa1'])

    // Singular rows.
    await pick(user, 'PF-2')
    await waitFor(() => expect(card()?.textContent).toContain('1 casilla cerrada'))
    expect(card()!.textContent).toContain('1 commit')
    expect(card()!.textContent).not.toContain('1 commits')
    expect(card()!.textContent).toContain('1 pregunta, ninguna respondida')
    await waitFor(() => expect(card()!.querySelector('.away-now .state.working')).not.toBeNull())
  })

  it('a row shows only when its count is above 0', async () => {
    const user = userEvent.setup()
    mockApi({ workspaces: works, away: async (id) => (id === 'aaaaaaa1' ? summary({ asked: 1, answered: 1 }) : null) })
    render(createElement(App))
    await pick(user, 'PF-1')
    await waitFor(() => expect(card()).not.toBeNull())
    expect(card()!.textContent).toContain('1 pregunta, 1 respondida')
    expect(card()!.textContent).not.toContain('respondidas')
    expect(card()!.querySelector('.away-boxes')).toBeNull()
    expect(card()!.querySelector('.away-commits')).toBeNull()
    expect(card()!.textContent).not.toContain('casilla')
    expect(card()!.textContent).not.toContain('commit')
  })

  it('understood or another work hides the card', async () => {
    const user = userEvent.setup()
    let news = true
    mockApi({ workspaces: works, away: (id) => Promise.resolve(id && news ? summary({ asked: 1 }) : null) })
    render(createElement(App))
    await pick(user, 'PF-1')
    await waitFor(() => expect(card()).not.toBeNull())
    await user.click(within(card()!).getByRole('button', { name: 'Entendido' }))
    expect(card()).toBeNull()

    await pick(user, 'PF-2')
    await waitFor(() => expect(card()).not.toBeNull())
    // Another work with nothing new: the card of the one left goes with it.
    news = false
    await pick(user, 'PF-1')
    await act(turn)
    expect(card()).toBeNull()
    // Nor does the one it showed before come back with its work.
    await pick(user, 'PF-2')
    await act(turn)
    expect(card()).toBeNull()
  })

  it('a late summary for a work left meanwhile never shows', async () => {
    const user = userEvent.setup()
    let release: (s: AwaySummary | null) => void = () => undefined
    mockApi({
      workspaces: works,
      away: (id) =>
        id === 'aaaaaaa1'
          ? new Promise((r) => {
              release = r
            })
          : Promise.resolve(summary({ asked: 1 }))
    })
    render(createElement(App))
    await pick(user, 'PF-1')
    await pick(user, 'PF-2')
    await waitFor(() => expect(card()).not.toBeNull())
    const mine = card()!.textContent
    release(summary({ boxes: ['late'] }))
    await act(turn)
    // It does not take the place of the one on screen either.
    expect(card()?.textContent).toBe(mine)
  })

  it('the card scrolls inside itself', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const start = css.indexOf('.away {')
    expect(start).toBeGreaterThan(-1)
    const body = css.slice(start, css.indexOf('}', start))
    expect(body).toMatch(/max-height:\s*30vh;/)
    expect(body).toMatch(/overflow-y:\s*auto;/)
    expect(body).toMatch(/flex-shrink:\s*0;/)
    const li = css.slice(css.indexOf('.away-row li {'), css.indexOf('}', css.indexOf('.away-row li {')))
    expect(li).toMatch(/white-space:\s*nowrap;/)
    expect(li).toMatch(/text-overflow:\s*ellipsis;/)
    expect(li).toMatch(/overflow:\s*hidden;/)
    const away = [...css.matchAll(/\.away[\w-]*[^{]*\{([^}]*)\}/g)].map((m) => m[1]!).join('\n')
    expect(away).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
})
