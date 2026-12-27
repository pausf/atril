// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentWait, FlowStage } from '../preload/api'
import { App } from './App'
import { AgentCard } from './components/AgentCard'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  cleanup()
})

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
/** The declarations of the one block whose selector is exactly `selector`. */
const block = (selector: string): string => {
  const at = css.indexOf(`\n${selector} {`)
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at))
}
const item = (branch: string): HTMLElement =>
  Array.from(document.querySelectorAll<HTMLElement>('.ws-item')).find((i) => i.querySelector('.ws-branch')?.textContent === branch)!
const text = (branch: string, cls: string): string | undefined => item(branch).querySelector(`.ws-row ${cls}`)?.textContent ?? undefined

describe('rows read at a glance', () => {
  it('close shows on the selected row and on works that are over', async () => {
    mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), { ...workspace('aaaaaaa3', 'PF-3'), merged: true }],
      states: { aaaaaaa1: 'working', aaaaaaa2: 'stopped', aaaaaaa3: 'working' }
    })
    render(createElement(App))
    await screen.findByText('PF-2')
    const over = (branch: string): boolean => item(branch).classList.contains('over')
    await waitFor(() => expect(over('PF-2')).toBe(true))
    expect(over('PF-1')).toBe(false)
    expect(over('PF-3')).toBe(true)
  })

  it('a row says its step and how far it is', async () => {
    const flows: Record<string, FlowStage> = {
      aaaaaaa1: { stage: 'build', change: 'a', others: [], checklist: { file: 'proposal.md', closed: 1, total: 3 } },
      aaaaaaa2: { stage: 'spec', change: 'b', others: [] },
      aaaaaaa3: { stage: 'no-libretto', others: [] },
      aaaaaaa6: { stage: 'spec', change: 'f', others: [] },
      aaaaaaa4: { stage: 'done', change: 'd', others: [], checklist: { file: 'proposal.md', closed: 2, total: 2 } }
    }
    mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3'), { ...workspace('aaaaaaa4', 'PF-4'), merged: true }, workspace('aaaaaaa5', 'PF-5'), workspace('aaaaaaa6', 'PF-6')],
      states: { aaaaaaa3: 'working', aaaaaaa5: 'working', aaaaaaa6: 'idle' },
      flows
    })
    const get = vi.spyOn(window.atril.flow, 'get')
    render(createElement(App))
    await screen.findByText('PF-3')
    await waitFor(() => expect(text('PF-1', '.ws-fact')).toBe('trabajando · Construir · 1 de 3 partes'))
    await waitFor(() => expect(text('PF-6', '.ws-fact')).toBe('Spec'))
    expect(text('PF-2', '.ws-fact')).toBe('trabajando · Spec')
    // No step to tell: its state, and no bar.
    for (const branch of ['PF-3', 'PF-5']) {
      expect(text(branch, '.ws-fact')).toBe('trabajando')
      expect(item(branch).querySelector('.ws-bar')).toBeNull()
    }
    expect(text('PF-4', '.ws-fact')).toBeUndefined()
    // A merged work shows no step, so main is not asked to watch it.
    expect(get).toHaveBeenCalledWith('aaaaaaa5')
    expect(get).not.toHaveBeenCalledWith('aaaaaaa4')
  })

  it('a row that needs you says since when', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'], now: 1_800_000_000_000 })
    const at = 1_800_000_000
    const wait = (over: Partial<AgentWait>): AgentWait => ({ kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash' }, idle: false, ...over })
    const asked = { question: '¿Sigo?', header: '', multiSelect: false, options: [{ label: 'Sí', description: '' }] }
    mockApi({
      workspaces: ['1', '2', '3', '4'].map((n) => workspace(`aaaaaaa${n}`, `PF-${n}`)),
      states: { aaaaaaa1: 'needs-you', aaaaaaa2: 'needs-you', aaaaaaa3: 'needs-you', aaaaaaa4: 'working' },
      waits: {
        aaaaaaa1: wait({ since: at - 12 * 60 }),
        aaaaaaa2: wait({}),
        aaaaaaa3: wait({ kind: 'question', questions: [asked], next: 1, since: at - 60 }),
        aaaaaaa4: wait({ since: at - 60 })
      }
    })
    render(createElement(App))
    await screen.findByText('PF-4')
    await waitFor(() => expect(text('PF-1', '.ws-wait')).toBe('hace 12 min'))
    await waitFor(() => expect(text('PF-3', '.ws-ask')).toBe('Enviado'))
    expect(text('PF-2', '.ws-ask')).toBe('Te pide permiso')
    for (const branch of ['PF-2', 'PF-3', 'PF-4']) expect(text(branch, '.ws-wait')).toBeUndefined()
    act(() => void vi.advanceTimersByTime(60_000))
    expect(text('PF-1', '.ws-wait')).toBe('hace 13 min')
  })

  it('a row that ended says since when', async () => {
    const at = Math.floor(Date.now() / 1000)
    const line = { at: at - 3600, kind: 'read' as const, text: 'x' }
    mockApi({
      workspaces: ['1', '2', '3', '4', '5'].map((n) => workspace(`aaaaaaa${n}`, `PF-${n}`)),
      states: { aaaaaaa1: 'done', aaaaaaa2: 'working', aaaaaaa3: 'stopped', aaaaaaa4: 'done', aaaaaaa5: 'needs-you' },
      waits: { aaaaaaa5: { kind: 'permission', questions: [], next: 0, idle: false } },
      activity: { aaaaaaa1: [line], aaaaaaa2: [line], aaaaaaa3: [line], aaaaaaa5: [line] }
    })
    render(createElement(App))
    await screen.findByText('PF-1')
    await waitFor(() => expect(text('PF-1', '.ws-wait')).toBe('hace 1 h'))
    await waitFor(() => expect(text('PF-5', '.ws-ask')).toBe('Te pide permiso'))
    // Under way, stopped (its close button is there) or not known.
    for (const branch of ['PF-2', 'PF-3', 'PF-4', 'PF-5']) expect(text(branch, '.ws-wait')).toBeUndefined()
  })

  it('the clock of a row stops when it leaves', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    mockApi({ waits: { w1: { kind: 'permission', questions: [], next: 0, idle: false, since: 1 } } })
    const { unmount } = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1, compact: true }))
    await waitFor(() => expect(document.querySelector('.ws-wait')).not.toBeNull())
    // The row is on the page before React runs the effect that starts its clock.
    await act(async () => undefined)
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('the projects start at once and the foot stays', async () => {
    mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')] })
    render(createElement(App))
    await screen.findByText('PF-1')
    const side = document.querySelector('.col.left')!
    expect(side.querySelector('.lead, [data-section="work"]')).toBeNull()
    expect(screen.queryByText('Trabajo en marcha')).toBeNull()
    const foot = side.querySelector('.side-foot')!
    expect(Array.from(foot.querySelectorAll('button')).map((b) => b.textContent!.trim())).toEqual(['Abrir proyecto', 'Nueva tarea'])
    // Beside the part that scrolls, not in it.
    expect(foot.parentElement).toBe(side)
    expect(block('.side-scroll')).toContain('overflow: auto')
    expect(block('.col.left')).toContain('overflow: hidden')
    await userEvent.click(item('PF-1').querySelector('.ws-row')!)
    expect(item('PF-1').querySelector('.ws-row')!.getAttribute('aria-pressed')).toBe('true')
  })
})
