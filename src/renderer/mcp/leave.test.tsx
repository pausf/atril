// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Asked } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const asked = (id: number, over: Partial<Asked> = {}): Asked => ({ id, title: 'Merge an MR', args: { mr: `https://example.com/${id}` }, at: 1, ...over })
async function boot(first: Asked[]) {
  const api = mockApi()
  vi.mocked(window.atril.leave.list).mockResolvedValue(first)
  render(<App />)
  await later(0)
  const band = (name = 'Fusionar una MR') => screen.queryByRole('region', { name })
  return { api, band, answer: vi.mocked(window.atril.leave.answer), press: (name: string) => fireEvent.click(screen.getByRole('button', { name })) }
}

it('what another AI wants is seen whole and answered', async () => {
  const long = 'word '.repeat(500).trim()
  const { api, band, answer, press } = await boot([asked(1, { args: { mr: 'u', note: { file: '<b>a.ts</b>', line: 3, old: null }, list: ['x', false] }, seen: { title: 'Cart', text: long } }), asked(2)])
  const card = band()!
  expect(within(card).getByText('Otra IA quiere').textContent).toBe('Otra IA quierey 1 más')
  expect([...card.querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['MR', 'note · Archivo', 'note · Línea', 'note · old', 'list · 0', 'list · 1', 'Título', 'Texto'])
  expect([...card.querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['u', '<b>a.ts</b>', '3', 'null', 'x', 'false', 'Cart', long])
  // Over any screen, and whoever is writing goes on.
  expect(card.contains(document.activeElement)).toBe(false)
  press('Ajustes')
  await later(700)
  expect(band()).toBe(card)
  press('Dejar que lo haga')
  expect(answer.mock.calls).toEqual([[1, true]])
  act(() => api.pushLeave([asked(2), asked(3), asked(4)]))
  expect(within(band()!).getByText(/y 2 más/)).toBeTruthy()
  await later(700)
  press('No')
  expect(answer.mock.lastCall).toEqual([2, false])
  // What it calls things is said in the person's words.
  const names = { work: 1, project: 1, bot: 1, text: 1, body: 1, title: 1, name: 1, file: 1, line: 1, path: 1, branch: 1, command: 1, since: 1, mr: 1, thread: 1, author: 1, delete: 1 }
  act(() => api.pushLeave([asked(8, { args: names })]))
  expect([...band()!.querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['Trabajo', 'Proyecto', 'Bot', 'Texto', 'Texto', 'Título', 'Nombre', 'Archivo', 'Línea', 'Carpeta', 'Rama', 'Comando', 'Lo pidió a las', 'MR', 'Hilo', 'Autor', 'Borrar'])
  expect([within(band()!).getByRole('group', { name: 'Lo que haría' }).className, within(band()!).queryByText('De qué se trata'), band()!.querySelector('.leave-why')]).toEqual(['leave-what', null, null])
  // An empty list is said too, and what Atril does not know of a permission.
  const unknown = 'Atril no sabe más de esto: mira su conversación antes de contestar.'
  act(() => api.pushLeave([asked(5, { args: { project: 'web', files: [] }, seen: { since: '9:30:00', permission: { tool: 'Bash', summary: 'ls' } } })]))
  expect([...band()!.querySelectorAll('dl > div')].map((d) => d.textContent)).toEqual(['Proyectoweb', 'files—', 'Lo pidió a las9:30:00', 'permission · toolBash', 'permission · summaryls'])
  expect(within(band()!).queryByText(unknown)).toBeNull()
  act(() => api.pushLeave([asked(6, { args: {}, seen: { permission: { tool: 'WebFetch' } } })]))
  expect([within(band()!).getByText(unknown).className, within(band()!).getByRole('heading', { level: 3 }).textContent]).toEqual(['leave-why', 'De qué se trata'])
  expect([...band()!.querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['WebFetch'])
  act(() => api.pushLeave([asked(2)]))
  // With nothing to show, no empty box.
  act(() => api.pushLeave([asked(7, { args: {} })]))
  expect(band()!.querySelector('.leave-what')).toBeNull()
  act(() => api.pushLeave([asked(2)]))
  // What failed is said until it is read.
  act(() => api.pushLeave([asked(2, { failed: 'not in the list' })]))
  expect(within(band()!).getByText('No se ha podido hacer').textContent).toBe('No se ha podido hacer')
  expect(within(band()!).getByText('not in the list')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Dejar que lo haga' })).toBeNull()
  answer.mockClear()
  press('Entendido')
  expect(answer).not.toHaveBeenCalled()
  await later(700)
  press('Entendido')
  expect(answer.mock.calls).toEqual([[2, false]])
  act(() => api.pushLeave([asked(2, { failed: 'changed' })]))
  expect(within(band()!).getByText('Ha cambiado después de que lo vieras: no se ha hecho nada.')).toBeTruthy()
  act(() => api.pushLeave([]))
  expect(band()).toBeNull()
})

it('a press meant for one does not answer the next', async () => {
  const { api, answer, press } = await boot([asked(1)])
  await later(699)
  press('Dejar que lo haga')
  expect(answer).not.toHaveBeenCalled()
  await later(1)
  act(() => api.pushLeave([asked(2)]))
  press('Dejar que lo haga')
  await later(699)
  press('Dejar que lo haga')
  expect(answer).not.toHaveBeenCalled()
  await later(1)
  press('Dejar que lo haga')
  expect(answer.mock.calls).toEqual([[2, true]])
})

it('what was asked before the window opened does not undo what came since', async () => {
  const api = mockApi()
  let old!: (l: Asked[]) => void
  vi.mocked(window.atril.leave.list).mockReturnValue(new Promise((yes) => (old = yes)))
  render(<App />)
  await later(0)
  act(() => api.pushLeave([]))
  await act(async () => old([asked(1)]))
  expect(screen.queryByRole('region', { name: 'Fusionar una MR' })).toBeNull()
})
