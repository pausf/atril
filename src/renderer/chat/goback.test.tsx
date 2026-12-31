// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BackFile, BackList, BackResult, ChatMessage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(cleanup)

const T = Date.parse('2026-12-24T12:00:00Z')
const mine = (id: string, s: number, text = id, asked?: string): ChatMessage => ({ id, at: new Date(T + s * 1000).toISOString(), kind: 'person', text, ...(asked !== undefined && { asked }) })
const its = (id: string, s: number): ChatMessage => ({ id, at: new Date(T + s * 1000).toISOString(), kind: 'agent', text: id })
const file = (path: string, how: BackFile['how'] = 'changed'): BackFile => ({ path, how })
const NONE: BackList = { at: [], undo: null }

/** One work's chat; `list` is what main answers from then on. */
async function chat(messages: ChatMessage[], list: BackList) {
  const api = mockApi({ workspaces: [workspace('w', 'feat/w', true)], states: { w: 'done' }, chat: { w: { messages, more: false, cursor: '' } } })
  const back = window.atril.back
  const answers = { list, look: { files: [], seen: 'now' } as BackResult, go: { files: [], seen: 'now' } as BackResult }
  const spies = {
    list: vi.spyOn(back, 'list').mockImplementation(async () => answers.list),
    look: vi.spyOn(back, 'look').mockImplementation(async () => answers.look),
    go: vi.spyOn(back, 'go').mockImplementation(async () => answers.go),
    settle: vi.spyOn(back, 'settle').mockImplementation(async () => void (answers.list = NONE))
  }
  render(<App />)
  await waitFor(() => expect(document.querySelector('.ws-row')).not.toBeNull())
  fireEvent.click(document.querySelector('.ws-row')!)
  await screen.findByRole('region', { name: 'Conversación' })
  await act(async () => undefined)
  return { api, answers, spies, user: userEvent.setup() }
}
const buttons = (): (string | null | undefined)[] => screen.queryAllByRole('button', { name: 'Volver aquí' }).map((b) => b.closest('.ch-back')!.previousElementSibling?.textContent)
const panel = (): HTMLElement => screen.getByRole('group', { name: 'Volver aquí' })

it('the messages with a checkpoint offer to go back', async () => {
  const messages = [mine('uno', 0), its('hecho', 5), mine('sí', 6, 'sí', '¿Sigo?'), mine('dos', 60), mine('tres', 64), mine('cuatro', 200), mine('cinco', 300)]
  // At «uno»; close to the answer, which is no message; between two, closer to the second; 10 s away; and just over.
  const { api, answers, spies } = await chat(messages, { at: [T + 200, T + 7_000, T + 63_000, T + 190_000, T + 310_001], undo: null })
  await waitFor(() => expect(buttons()).toEqual(['uno', 'tres', 'cuatro']))
  expect(spies.list).toHaveBeenLastCalledWith('w')

  // Nothing while the agent works, and asked again when it stops.
  act(() => api.pushState('w', 'working'))
  expect(buttons()).toEqual([])
  const calls = spies.list.mock.calls.length
  answers.list = { at: [T + 300_000], undo: null }
  act(() => api.pushState('w', 'needs-you'))
  await waitFor(() => expect(buttons()).toEqual(['cinco']))
  expect(spies.list.mock.calls.length).toBe(calls + 1)

  // An answer that comes late, with the agent already at work, is of no use.
  let late: (l: BackList) => void = () => undefined
  spies.list.mockImplementationOnce(() => new Promise((ok) => (late = ok)))
  act(() => api.pushState('w', 'done'))
  act(() => api.pushState('w', 'working'))
  await act(async () => late({ at: [T], undo: 'undo-1' }))
  expect(buttons()).toEqual([])
  expect(screen.queryByText('Los ficheros están como en un mensaje anterior.')).toBeNull()
  // Nor later still, with the agent stopped again and asked again.
  spies.list.mockImplementationOnce(() => new Promise((ok) => (late = ok)))
  act(() => api.pushState('w', 'done'))
  act(() => api.pushState('w', 'working'))
  act(() => api.pushState('w', 'done'))
  await waitFor(() => expect(buttons()).toEqual(['cinco']))
  await act(async () => late({ at: [T], undo: null }))
  expect(buttons()).toEqual(['cinco'])
})

it('it says which files would change before touching any', async () => {
  const { answers, spies, user } = await chat([mine('uno', 0)], { at: [T], undo: null })
  const open = async () => user.click(await screen.findByRole('button', { name: 'Volver aquí' }))
  answers.look = { files: [file('src/new.ts', 'gone'), file('src/a.ts'), file('src/old.ts', 'back')], seen: 'now' }
  // It never takes the focus by being there.
  expect(document.activeElement).not.toBe(await screen.findByRole('button', { name: 'Volver aquí' }))
  await open()
  expect(spies.look).toHaveBeenLastCalledWith('w', String(T))
  expect(within(panel()).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['src/new.tsse quita', 'src/a.tscambia', 'src/old.tsvuelve'])
  expect(panel().textContent).toContain('3 ficheros vuelven a como estaban aquí. Los commits se quedan.')
  expect(document.activeElement).toBe(panel())
  // Focused by the app, not a stop of the Tab key; and one button stands out.
  expect(panel().tabIndex).toBe(-1)
  expect(within(panel()).getAllByRole('button').map((b) => [b.textContent, b.className])).toEqual([['Cancelar', 'btn'], ['Volver', 'btn p']])
  await user.keyboard('a')
  expect(panel()).toBeTruthy()
  // Its Escape is its own: nothing else closes with it.
  const heard = vi.fn()
  document.body.addEventListener('keydown', heard)
  await user.keyboard('{Escape}')
  document.body.removeEventListener('keydown', heard)
  expect(heard).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Volver aquí' }))

  answers.look = { files: [file('a')], seen: 'now' }
  await open()
  expect(panel().textContent).toContain('1 fichero vuelve a como estaba aquí.')
  await user.click(within(panel()).getByRole('button', { name: 'Cancelar' }))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Volver aquí' }))

  // The first eight, and how many more.
  answers.look = { files: Array.from({ length: 8 }, (_, i) => file(`f${i}`)), seen: 'now' }
  await open()
  expect(within(panel()).getAllByRole('listitem')).toHaveLength(8)
  expect(panel().textContent).not.toContain('más')
  await user.keyboard('{Escape}')
  answers.look = { files: Array.from({ length: 10 }, (_, i) => file(`f${i}`)), seen: 'now' }
  await open()
  expect(within(panel()).getAllByRole('listitem')).toHaveLength(8)
  expect(panel().textContent).toContain('y 2 más')
  await user.keyboard('{Escape}')

  answers.look = { files: [], seen: 'now' }
  await open()
  expect(panel().textContent).toBe('Los ficheros ya están así.Cerrar')
  await user.click(within(panel()).getByRole('button', { name: 'Cerrar' }))
  expect(spies.go).not.toHaveBeenCalled()
})

it('going back says so and can be undone', async () => {
  const { answers, spies, user } = await chat([mine('uno', 0)], { at: [T], undo: null })
  const line = () => screen.queryByText('Los ficheros están como en un mensaje anterior.')
  const go = async (): Promise<void> => {
    answers.look = { files: [file('a')], seen: 'tree' }
    await user.click(await screen.findByRole('button', { name: 'Volver aquí' }))
    answers.list = { at: [T], undo: 'undo-7' }
    await user.click(within(panel()).getByRole('button', { name: 'Volver' }))
  }
  await go()
  expect(spies.go).toHaveBeenLastCalledWith('w', String(T), 'tree')
  await waitFor(() => expect(line()).not.toBeNull())
  expect(screen.queryByRole('group', { name: 'Volver aquí' })).toBeNull()

  // Undoing looks and goes with what it saw; the focus is not lost with the line.
  answers.look = { files: [file('a')], seen: 'other' }
  answers.list = { at: [T], undo: null }
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(spies.look).toHaveBeenLastCalledWith('w', 'undo-7')
  expect(spies.go).toHaveBeenLastCalledWith('w', 'undo-7', 'other')
  await waitFor(() => expect(line()).toBeNull())
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Mensajes' }))

  await go()
  await waitFor(() => expect(line()).not.toBeNull())
  const moves = spies.go.mock.calls.length
  await user.click(screen.getByRole('button', { name: 'Dejarlos así' }))
  expect(spies.settle).toHaveBeenLastCalledWith('w')
  await waitFor(() => expect(line()).toBeNull())
  expect(spies.go.mock.calls).toHaveLength(moves)
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Mensajes' }))
})

it('a refusal is said where it was asked', async () => {
  const { answers, spies, user } = await chat([mine('uno', 0)], { at: [T], undo: 'undo-7' })
  // Before looking.
  answers.look = { error: 'Git tiene algo a medias.' }
  await user.click(await screen.findByRole('button', { name: 'Volver aquí' }))
  expect(within(panel()).getByRole('alert').textContent).toBe('Git tiene algo a medias.')
  expect(within(panel()).queryByRole('button', { name: 'Volver' })).toBeNull()
  answers.look = { files: [file('a')], seen: 'now' }
  await user.click(within(panel()).getByRole('button', { name: 'Volver a intentar' }))
  // And on going: the window looks again, never goes twice by itself.
  answers.go = { error: 'Algún fichero ha cambiado.' }
  await user.click(within(panel()).getByRole('button', { name: 'Volver' }))
  expect(within(panel()).getByRole('alert').textContent).toBe('Algún fichero ha cambiado.')
  expect(panel().querySelector('details')).toBeNull()
  expect(spies.go).toHaveBeenCalledTimes(1)
  // Main gone silent is a refusal as well, and a second press while it answers is not a second move.
  let fail: () => void = () => undefined
  spies.look.mockImplementationOnce(() => new Promise((_ok, no) => (fail = () => no(new Error('gone')))))
  const looks = spies.look.mock.calls.length
  const again = within(panel()).getByRole('button', { name: 'Volver a intentar' })
  await user.click(again)
  await user.click(again)
  await user.keyboard('{Escape}')
  expect(panel()).toBeTruthy()
  expect(spies.look).toHaveBeenCalledTimes(looks + 1)
  await act(async () => fail())
  expect(within(panel()).getByRole('alert').textContent).toBe('Git no ha podido mover los ficheros y ninguno ha cambiado.')
  expect([panel().querySelector('details')!.open, panel().querySelector('details code')!.textContent]).toEqual([false, 'Error: gone'])
  await user.click(within(panel()).getByRole('button', { name: 'Cancelar' }))

  // Undoing, refused: said in its line, which stays.
  answers.look = { error: 'El agente está trabajando.', detail: 'fatal: x' }
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Deshacer' }).closest('.ch-moved')!.textContent).toContain('El agente está trabajando.Ver detallefatal: x'))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Deshacer' }))
  // Main gone silent here too, and a second press while it answers is no second move.
  spies.look.mockImplementationOnce(() => new Promise((_ok, no) => (fail = () => no(new Error('gone')))))
  const before = spies.look.mock.calls.length
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(screen.getByRole('button', { name: 'Deshacer' }).getAttribute('aria-disabled')).toBe('true')
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(spies.look).toHaveBeenCalledTimes(before + 1)
  await act(async () => fail())
  expect(screen.getByRole('button', { name: 'Deshacer' }).closest('.ch-moved')!.textContent).toContain('Git no ha podido mover los ficheros y ninguno ha cambiado.Ver detalleError: gone')
  answers.look = { files: [file('a')], seen: 'now' }
  await user.click(screen.getByRole('button', { name: 'Deshacer' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Deshacer' }).closest('.ch-moved')!.textContent).toContain('Algún fichero ha cambiado.'))
})
