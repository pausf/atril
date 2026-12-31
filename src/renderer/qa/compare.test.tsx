// @vitest-environment jsdom
import { useState } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaEntry, QaPair, QaReport, QaResult } from '../../preload/api'
import { mockApi, mockSystemTheme } from '../mockApi'
import type { QaPending } from './pending'
import { QaRun } from './QaRun'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const entry = (id: string, status: QaEntry['status']): QaEntry => ({ id, status, note: '', steps: [] })
const report = (at: number, ...entries: QaEntry[]): QaReport => ({ change: 'c', criteria: ['W1', 'W2', 'W3'].map((id) => ({ id, text: `Texto de ${id}` })), entries, at, target: null, targets: [], note: null, branch: 'b', head: 'h' })
let work = 0

function open(first: QaReport) {
  const { qaApi } = mockApi({})
  const id = `w${++work}`
  const seen: { pending: Record<string, QaPending>; clear: () => void } = { pending: {}, clear: () => undefined }
  function Card({ r }: { r: QaReport }) {
    const [pending, setPending] = useState<Record<string, QaPending>>({})
    seen.pending = pending
    seen.clear = () => setPending({})
    return <QaRun id={id} report={r} onWork={() => undefined} pending={pending} setPending={setPending} />
  }
  const ui = render(<Card r={first} />)
  const row = (name: string): HTMLElement => screen.getByText(`Texto de ${name}`).closest('details')!
  const button = (name: string): HTMLElement | null => within(row(name)).queryByRole('button', { hidden: true })
  return { qaApi, id, seen, row, button, now: (r: QaReport) => act(async () => ui.rerender(<Card r={r} />)) }
}
const said = (b: HTMLElement | null): unknown[] => [b?.textContent, b?.getAttribute('aria-disabled')]

it('one test is tried again by itself', async () => {
  const user = userEvent.setup()
  const s = open(report(1, entry('W1', 'fail'), entry('W2', 'pass')))
  expect([said(s.button('W1')), s.button('W2'), said(s.button('W3'))]).toEqual([['Repetir esta prueba', 'false'], null, ['Repetir esta prueba', 'false']])
  let answer: (r: QaResult) => void = () => undefined
  vi.mocked(s.qaApi.retest).mockImplementationOnce(() => new Promise((done) => (answer = done)))
  await user.click(s.button('W1')!)
  // On its way: none can be asked for.
  expect([said(s.button('W1')), said(s.button('W3'))]).toEqual([['Repetir esta prueba', 'true'], ['Repetir esta prueba', 'true']])
  await user.click(s.button('W3')!)
  await act(async () => answer({ ok: true }))
  expect([said(s.button('W1')), said(s.button('W3'))]).toEqual([['Probando…', 'true'], ['Repetir esta prueba', 'true']])
  await user.click(s.button('W3')!)
  expect(vi.mocked(s.qaApi.retest).mock.calls).toEqual([[s.id, 'W1']])
  expect(Object.keys(s.seen.pending)).toEqual([`${s.id}:W1`])
  await act(async () => s.seen.clear())
  expect(said(s.button('W3'))).toEqual(['Repetir esta prueba', 'false'])
  // What fails is said, and it waits for nothing.
  vi.mocked(s.qaApi.retest).mockResolvedValueOnce({ error: 'Falta Node' })
  await user.click(s.button('W3')!)
  expect(screen.getByRole('alert').textContent).toContain('Falta Node')
  expect(said(s.button('W3'))).toEqual(['Repetir esta prueba', 'false'])
  // It comes back passing: still unfolded, and the focus where it was.
  const w1 = s.row('W1') as HTMLDetailsElement
  await act(async () => void fireEvent(w1, new Event('toggle')))
  s.button('W1')!.focus()
  await s.now(report(2, entry('W1', 'pass'), entry('W2', 'pass')))
  expect([w1.open, document.activeElement === s.button('W1'), s.button('W2')]).toEqual([true, true, null])
  // All of them, as always.
  await user.click(screen.getByRole('button', { name: 'Volver a probar' }))
  expect(Object.keys(s.seen.pending)).toEqual(['W1', 'W2', 'W3'].map((c) => `${s.id}:${c}`))
})

it('the screen before and after are compared with a slider', async () => {
  const s = open(report(1, entry('W1', 'fail'), entry('W2', 'pass')))
  const toggle = (name: string, on: boolean) =>
    act(async () => {
      ;(s.row(name) as HTMLDetailsElement).open = on
      fireEvent(s.row(name), new Event('toggle'))
    })
  const pictures = (name: string) => [...s.row(name).querySelectorAll<HTMLImageElement>('.qcmp img')].map((i) => [i.getAttribute('src'), i.style.clipPath])
  const one: QaPair = { before: 'data:a', now: 'data:b' }
  vi.mocked(s.qaApi.before).mockResolvedValue(one)
  vi.mocked(s.qaApi.before).mockClear()
  await toggle('W2', true)
  expect(vi.mocked(s.qaApi.before).mock.calls.filter((c) => c[1] === 'W2')).toEqual([[s.id, 'W2']])
  expect(pictures('W2')).toEqual([['data:b', ''], ['data:a', 'inset(0px 50% 0px 0px)']])
  const range = within(s.row('W2')).getByRole('slider', { name: 'Comparar antes y después' })
  fireEvent.change(range, { target: { value: '80' } })
  expect(pictures('W2')[1]).toEqual(['data:a', 'inset(0px 20% 0px 0px)'])
  expect(s.row('W2').querySelector<HTMLElement>('.qcmp i')!.style.left).toBe('80%')
  expect([...s.row('W2').querySelectorAll('.qcmp span')].map((x) => x.textContent)).toEqual(['Antes', 'Después'])

  // Another report, another pair; one that comes late is of nobody.
  const late: ((p: QaPair | null) => void)[] = []
  vi.mocked(s.qaApi.before).mockImplementation(() => new Promise((done) => late.push(done)))
  await s.now(report(2, entry('W2', 'pass')))
  vi.mocked(s.qaApi.before).mockResolvedValue({ before: 'data:b', now: 'data:c' })
  await s.now(report(3, entry('W2', 'pass')))
  expect(late).not.toEqual([])
  await act(async () => late.forEach((done) => done(one)))
  expect(pictures('W2').map((x) => x[0])).toEqual(['data:c', 'data:b'])

  // Folded, none; one that cannot be drawn, none; nor when there is nothing to compare, or it could not be asked.
  await toggle('W2', false)
  expect(pictures('W2')).toEqual([])
  for (const n of [0, 1]) {
    await toggle('W2', true)
    fireEvent.error(s.row('W2').querySelectorAll('.qcmp img')[n]!)
    expect(pictures('W2')).toEqual([])
    await toggle('W2', false)
  }
  vi.mocked(s.qaApi.before).mockResolvedValue(null)
  await toggle('W2', true)
  expect(pictures('W2')).toEqual([])
  vi.mocked(s.qaApi.before).mockRejectedValue(new Error('x'))
  await s.now(report(4))
  expect(pictures('W2')).toEqual([])
})

it('tests never run have no date', () => {
  const when = (at: number): string => {
    open(report(at))
    const said = document.querySelector('.qrun-h')!.textContent!
    cleanup()
    return said
  }
  expect(when(0)).toBe('0 de 3 pasan')
  expect(when(Date.now())).toBe('0 de 3 pasanahora')
})

it('how long ago it was tested is said', () => {
  open(report(Date.now() - 240_000, entry('W1', 'pass')))
  expect(document.querySelector('.qrun-h span')!.textContent).toBe('hace 4 min')
})

it('a problem nobody else listens to is said under the tests', async () => {
  const s = open(report(1, entry('W1', 'fail')))
  vi.mocked(s.qaApi.retest).mockResolvedValueOnce({ error: 'Falta Xcode', problem: { what: 'Falta Xcode', cant: 'No puedes probar en iOS', fix: 'open-xcode', detail: 'd' } })
  await userEvent.setup().click(s.button('W1')!)
  expect(screen.getByRole('alert').textContent).toContain('Falta Xcode')
})

it('the pictures are asked for only once a test that has some is opened', async () => {
  const shot: QaEntry = { id: 'W2', status: 'pass', note: '', steps: [{ text: 'Abre', ms: 1, shot: 'a.png', shotAt: 1 }] }
  const s = open(report(1, entry('W1', 'pass'), shot))
  const unfold = (name: string) =>
    act(async () => {
      const d = s.row(name) as HTMLDetailsElement
      d.open = true
      fireEvent(d, new Event('toggle'))
    })
  await unfold('W1')
  expect(s.qaApi.status).not.toHaveBeenCalled()
  await unfold('W2')
  expect(s.qaApi.status).toHaveBeenCalledWith(s.id)
})
