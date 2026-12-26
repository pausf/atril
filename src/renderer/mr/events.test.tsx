// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MrEvent, MrItem, MrThread } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const GH = 'https://github.com/acme/web/pull/1'
const NOW = Date.now()
const at = (h: number): string => new Date(NOW - h * 3_600_000).toISOString()
const MR: MrItem = { forge: 'github', url: GH, title: 'Envío con IVA', project: 'acme/web', author: 'ana', updatedAt: at(1), target: 'main', branch: 'feat/iva' }
let ids = 0
const ev = (kind: MrEvent['kind'], who: string, h: number, o: { n?: number; people?: string[]; body?: string } = {}) => ({ id: String(++ids), kind, who, at: at(h), ...o }) as MrEvent
const th = (id: string, h: number, o: Partial<MrThread> = {}): MrThread => ({ id, forge: 'github', file: 'src/a.ts', line: 4, comments: [{ id, author: 'eva', at: at(h), body: `hilo ${id}` }], yourTurn: false, ...o })

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

async function open(events: MrEvent[] | undefined, threads: MrThread[] = [], o: { eventsCut?: true } = {}) {
  const api = mockApi({
    mrs: { connected: ['github'], mine: [], review: [MR], following: [], more: { mine: [], review: [], following: [] }, errors: [] },
    pages: { [GH]: { files: [], reviewers: [] } },
    threads: { [GH]: { threads, more: false, ...(events && { events }), ...o } }
  })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  const view = await screen.findByRole('region', { name: 'Envío con IVA' })
  await waitFor(() => expect(api.mrApi.threads).toHaveBeenCalled())
  await within(view).findByRole('region', { name: 'Escribe un comentario' })
  const lines = () => [...view.querySelectorAll('.mr-event > p')].map((p) => p.textContent)
  return { user, view, lines }
}

describe('what happened in an mr, in its conversation', () => {
  it('the conversation says what has happened', async () => {
    const s = await open(
      [
        ev('commits', 'ana', 30, { n: 1 }),
        ev('asked', 'ana', 29, { people: ['leo'] }),
        ev('asked', 'ana', 28, { people: ['eva', 'leo'] }),
        ev('commits', 'ana', 27.900, { n: 4 }),
        ev('forced', 'ana', 27.800),
        ev('draft', 'ana', 27.700),
        ev('asked', 'max', 27.500, { people: ['Pagos'] }),
        ev('asked', 'leo', 27, { people: ['ana', 'eva', 'max'] }),
        ev('changes', 'leo', 20, { body: 'Falta **una prueba**' }),
        ev('commits', 'ana', 12, { n: 2 }),
        ev('commits', 'ana', 11, { n: 1 }),
        ev('commits', 'max', 10, { n: 1 }),
        ev('forced', 'ana', 9),
        ev('forced', 'ana', 8),
        ev('commits', 'ana', 7, { n: 1 }),
        ev('commits', 'ana', 5, { n: 1 }),
        ev('draft', 'ana', 4.500),
        ev('ready', 'ana', 4),
        ev('approved', 'leo', 3),
        ev('approved', 'leo', 2.500),
        ev('unapproved', 'leo', 2),
        ev('reviewed', 'eva', 1, { body: 'Lo miro' })
      ],
      [th('a', 25, { resolved: false }), th('b', 6)],
      { eventsCut: true }
    )
    await waitFor(() => expect(s.lines()).toHaveLength(19))
    expect(s.lines()).toEqual([
      'ana subió 1 commithace 1 d',
      'ana pidió revisión a leo y evahace 1 d',
      'ana subió 4 commitshace 1 d',
      'ana reescribió la ramahace 1 d',
      'ana la marcó como borradorhace 1 d',
      'max pidió revisión a Pagoshace 1 d',
      'leo pidió revisión a ana, eva y maxhace 1 d',
      'leo pidió cambioshace 20 h',
      'ana subió 3 commitshace 11 h',
      'max subió 1 commithace 10 h',
      'ana reescribió la ramahace 8 h',
      'ana subió 1 commithace 7 h',
      'ana subió 1 commithace 5 h',
      'ana la marcó como borradorhace 4 h',
      'ana la marcó como listahace 4 h',
      'leo la aprobóhace 3 h',
      'leo la aprobóhace 2 h',
      'leo quitó su aprobaciónhace 2 h',
      'eva la revisóhace 1 h'
    ])
    // Among the comments by its date, with the reviewer's words under it and their format.
    const text = within(s.view).getByRole('tabpanel').textContent!
    const order = ['pidió revisión a', 'hilo a', 'pidió cambios', 'Falta una prueba', 'subió 3 commits', 'hilo b', 'la marcó como lista', 'Lo miro'].map((x) => text.indexOf(x))
    expect(order.every((i) => i >= 0), JSON.stringify(order)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(within(s.view).getByText('una prueba').tagName).toBe('STRONG')
    for (const line of s.view.querySelectorAll('.mr-event')) expect(line.querySelectorAll('p:first-child > svg[aria-hidden]')).toHaveLength(1)
    expect(within(s.view).getAllByRole('article')).toHaveLength(2)

    expect(within(s.view).getByText(/han pasado más cosas/)).toBeTruthy()
    await s.user.click(within(s.view).getByRole('button', { name: 'Sin resolver 1' }))
    expect(s.lines()).toEqual([])
    expect(within(s.view).queryByText(/han pasado más cosas/)).toBeNull()
    cleanup()

    // Nobody has commented: it still says so. And one that was cut says it, only then.
    const cut = await open([ev('commits', 'ana', 2, { n: 1 })], [], { eventsCut: true })
    await waitFor(() => expect(cut.lines()).toHaveLength(1))
    expect(within(cut.view).getByText('Sin comentarios.')).toBeTruthy()
    const all = within(cut.view).getByRole('tabpanel').textContent!
    expect(all.indexOf('En GitHub han pasado más cosas que no caben aquí')).toBeGreaterThan(all.indexOf('subió 1 commit'))
    cleanup()
    const none = await open(undefined)
    expect(await within(none.view).findByText('Sin comentarios.')).toBeTruthy()
    expect(none.lines()).toEqual([])
    expect([...none.view.querySelectorAll('.mr-pane > .f-note')].map((p) => p.textContent)).toEqual(['Sin comentarios.'])
  })
})
