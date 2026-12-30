// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RadarHit } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'
import { turn } from '../../test/wait'

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  cleanup()
})

const row = (branch: string): HTMLElement => screen.getByText(branch, { selector: '.ws-branch' }).closest('.ws-item') as HTMLElement
const header = (branch: string): HTMLElement => {
  fireEvent.click(row(branch).querySelector('.ws-row')!)
  expect(document.querySelector('.whead h1')!.textContent).toBe(branch)
  return document.querySelector<HTMLElement>('.wnotes')!
}
const line = (branch: string): HTMLElement | null => header(branch).querySelector('.ws-radar')

describe('the collision radar', () => {
  it('a colliding work says with whom and where', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const radar: Record<string, RadarHit[]> = {}
    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3')], radar })
    render(createElement(App))
    await screen.findByText('PF-3')
    await waitFor(() => expect(api.radarApi.get).toHaveBeenCalledTimes(1))
    expect(line('PF-1')).toBeNull()

    // The window asks again every 10 s.
    radar['aaaaaaa1'] = [
      { id: 'aaaaaaa2', branch: 'PF-2', files: ['src/cart.ts', 'src/pay.ts'] },
      { id: 'aaaaaaa3', branch: 'PF-3', files: ['src/cart.ts'] }
    ]
    radar['aaaaaaa2'] = [{ id: 'aaaaaaa1', branch: 'PF-1', files: ['src/cart.ts', 'src/pay.ts'] }]
    radar['aaaaaaa3'] = [{ id: 'aaaaaaa1', branch: 'feat/PF-1', files: ['src/cart.ts'] }]
    act(() => vi.advanceTimersByTime(10_000))
    await waitFor(() => expect(line('PF-1')).not.toBeNull())
    expect(api.radarApi.get).toHaveBeenCalledTimes(2)

    const one = line('PF-1')!
    expect(one.textContent).toBe('Choca en cart.ts +2 · PF-2')
    expect(one.title).toBe('PF-2: src/cart.ts\nPF-2: src/pay.ts\nPF-3: src/cart.ts')
    expect(document.querySelector('.col.left .ws-radar')).toBeNull()
    expect(line('PF-2')!.textContent).toBe('Choca en cart.ts +1 · PF-1')
    expect(line('PF-3')!.textContent).toBe('Choca en cart.ts · PF-1')
    expect(line('PF-3')!.title).toBe('feat/PF-1: src/cart.ts')
  })

  it('hidden, it asks once a minute and at once on coming back', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')] })
    const asked = vi.mocked(api.radarApi.get)
    /** How many times it is asked in that long. */
    const calls = (ms: number): number => {
      asked.mockClear()
      act(() => void vi.advanceTimersByTime(ms))
      return asked.mock.calls.length
    }
    const look = (hidden: boolean): number => {
      asked.mockClear()
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
      act(() => void document.dispatchEvent(new Event('visibilitychange')))
      return asked.mock.calls.length
    }
    render(createElement(App))
    await screen.findByText('PF-1')
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(1))
    expect([calls(9999), calls(1), calls(20_000)]).toEqual([0, 1, 2])
    expect([look(true), calls(59_999), calls(1), calls(120_000)]).toEqual([0, 0, 1, 2])
    // Back in sight: at once, and then as before.
    expect([look(false), calls(9999), calls(1), calls(20_000)]).toEqual([1, 0, 1, 2])
    expect([look(true), look(false), calls(10_000)]).toEqual([0, 1, 1])
    // With nobody there, nothing is left asking.
    cleanup()
    expect([calls(120_000), look(true), look(false), calls(120_000)]).toEqual([0, 0, 0, 0])
  })

  it('a merged work reads Merged with no agent card', async () => {
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const wait = { kind: 'permission' as const, questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false }
    mockApi({
      workspaces: [{ ...workspace('aaaaaaa1', 'PF-1'), merged: true }, workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3')],
      states: { aaaaaaa1: 'needs-you', aaaaaaa2: 'needs-you', aaaaaaa3: 'working' },
      waits: { aaaaaaa1: wait, aaaaaaa2: wait },
      activity: { aaaaaaa1: [{ at: 1, kind: 'asks', text: 'Claude te necesita' }], aaaaaaa3: [{ at: 1, kind: 'asks', text: 'Claude te necesita' }] }
    })
    render(createElement(App))
    // The unmerged one shows its card: the merged one must not, though its agent waits the same way.
    await waitFor(() => expect(row('PF-2').querySelector('.ws-ask')).not.toBeNull())
    expect(row('PF-1').querySelector('.ws-ask, .ask')).toBeNull()
    expect(row('PF-1').querySelector('.state')?.textContent?.trim()).toBe('Fusionada')
    expect(row('PF-1').textContent).not.toContain('te necesita')
    expect(row('PF-1').querySelector('.ws-close')?.textContent).toBe('Cerrar trabajo…')
  })

  it('a work with shared criterion ids says which and with whom', async () => {
    mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3')],
      radar: {
        aaaaaaa1: [
          { id: 'aaaaaaa2', branch: 'PF-2', files: [], ids: ['W217', 'W218', 'W219'] },
          { id: 'aaaaaaa3', branch: 'PF-3', files: ['src/cart.ts'], ids: ['W217'] },
          { id: 'aaaaaaa4', branch: 'PF-4', files: [] }
        ],
        aaaaaaa2: [{ id: 'aaaaaaa1', branch: 'PF-1', files: [], ids: ['W217'] }],
        aaaaaaa3: [{ id: 'aaaaaaa1', branch: 'PF-1', files: ['src/cart.ts'], ids: [] }]
      }
    })
    render(createElement(App))
    await screen.findByText('PF-3')
    const ids = (branch: string): HTMLElement | null => header(branch).querySelector('.ws-radar.ids')
    await waitFor(() => expect(ids('PF-1')).not.toBeNull())
    expect(ids('PF-1')!.textContent).toBe('Ids de criterio W217 y 2 más también en PF-2')
    expect(ids('PF-1')!.title).toBe('PF-2: W217\nPF-2: W218\nPF-2: W219\nPF-3: W217')
    // The file line comes from the first hit with files, above the ids line.
    const files = header('PF-1').querySelector('.ws-radar:not(.ids)')!
    expect(files.textContent).toBe('Choca en cart.ts · PF-3')
    expect(files.compareDocumentPosition(ids('PF-1')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(ids('PF-2')!.textContent).toBe('Id de criterio W217 también en PF-1')
    expect(header('PF-2').querySelector('.ws-radar:not(.ids)')).toBeNull()
    expect(ids('PF-3')).toBeNull()
  })

  it('a work without collisions shows nothing new', async () => {
    mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')], radar: { aaaaaaa1: [], aaaaaaa2: [] } })
    render(createElement(App))
    await screen.findByText('PF-2')
    await act(turn)
    expect(line('PF-1')).toBeNull()
    expect(line('PF-2')).toBeNull()
    expect(row('PF-1').textContent).not.toContain('Choca')
  })

  it('clashes are told in the work header', async () => {
    mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')],
      radar: { aaaaaaa1: [{ id: 'aaaaaaa2', branch: 'PF-2', files: ['src/cart.ts'], ids: ['W217'] }] }
    })
    render(createElement(App))
    await screen.findByText('PF-2')
    await waitFor(() => expect(header('PF-1').querySelectorAll('.ws-radar')).toHaveLength(2))
    expect(header('PF-1').querySelector('.ws-radar')!.textContent).toBe('Choca en cart.ts · PF-2')
    expect(document.querySelector('.col.left .ws-radar')).toBeNull()
    expect(header('PF-2').querySelector('.ws-radar')).toBeNull()
  })
})
