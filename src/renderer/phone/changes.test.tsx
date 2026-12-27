// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileChange } from '../../preload/api'
import type { PhoneFile, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
const ended: PhoneWork = { id: 'w', project: 'shop-web', title: 'Holidays', alive: true, state: 'done', at: 1 }
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-27T10:00:00').getTime() })
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  mac = { now: { ok: { works: [ended], bots: [], lang: 'es' } }, page: { ok: { messages: [], more: false, cursor: '' } } }
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const press = async (name: string | RegExp): Promise<void> => {
  await later(500)
  fireEvent.click(screen.getByRole('button', { name }))
  await later(100)
}
const change = (path: string, over: Partial<FileChange> = {}): FileChange => ({ path, status: 'M', added: 1, removed: 2, ...over })
const lines: PhoneFile = {
  lines: [
    { kind: 'context', old: 1, new: 1, text: 'one' },
    { kind: 'removed', old: 2, text: 'two' },
    { kind: 'added', new: 2, text: 'TWO' },
    { kind: 'context', old: 9, new: 9, text: 'nine' }
  ]
}
async function boot(): Promise<void> {
  render(<Phone />)
  await later(500)
}
const title = (): string => screen.getByRole('heading', { level: 1 }).textContent!
const files = (): string[] => screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent!)
const code = (): string[][] => [...document.querySelectorAll('.ph-code span')].map((s) => [s.className, s.textContent!])

it('what a work has changed is read on the phone', async () => {
  let answer: (s: Said<unknown>) => void = () => undefined
  mac['changes'] = () => new Promise((done) => (answer = done))
  mac['file'] = { ok: lines }
  await boot()
  await press('Ver cambios')
  expect([title(), calls('changes')]).toEqual(['Cambios', [['w']]])
  expect(screen.getByText('Holidays').tagName).toBe('P')
  expect(screen.getByText('Leyendo…')).toBeTruthy()
  expect(screen.queryByRole('navigation')).toBeNull()
  await act(async () => answer({ ok: [change('src/date.ts'), change('new.ts', { status: 'A', added: 3, removed: 0 }), change('src/old/gone.ts', { status: 'D', added: 0 })] }))
  expect(screen.queryByText('Leyendo…')).toBeNull()
  expect(files()).toEqual(['date.tssrc/+1 −2', 'new.tsnuevo · +3 −0', 'gone.tssrc/old/borrado · +0 −2'])
  expect(screen.queryByText('Todavía no hay cambios')).toBeNull()
  expect([...document.querySelectorAll('.ph-file h3 button')].map((b) => b.querySelectorAll('small').length)).toEqual([1, 0, 1])

  // Pressed, its lines; pressed again, folded.
  await press(/^date/)
  expect(calls('file')).toEqual([['w', 'src/date.ts']])
  expect(screen.getByRole('button', { name: /^date/ }).getAttribute('aria-expanded')).toBe('true')
  expect(code()).toEqual([['context', ' one'], ['removed', '−two'], ['added', '+TWO'], ['context gap', ' nine']])
  await press(/^date/)
  expect([code(), screen.getByRole('button', { name: /^date/ }).getAttribute('aria-expanded')]).toEqual([[], 'false'])

  // Looked at again when asked to, and the open file with it; meanwhile what there was stays.
  await press(/^date/)
  await press('Volver a comprobar')
  mac['file'] = { ok: { lines: [{ kind: 'added', new: 1, text: 'newer' }] } }
  const asked = calls('file').length
  await act(async () => answer({ ok: [change('src/date.ts'), change('new.ts'), change('gone.ts')] }))
  expect([calls('file').length, code()]).toEqual([asked + 1, [['added', '+newer']]])
  // A press just after that moved is not for what is there now.
  fireEvent.click(screen.getByRole('button', { name: /^date/ }))
  expect(code()).toHaveLength(1)
  await press('Volver a comprobar')
  expect(files()).toHaveLength(3)
  expect(screen.queryByText('Leyendo…')).toBeNull()
  await act(async () => answer({ ok: [] }))
  expect(screen.getByText('Todavía no hay cambios')).toBeTruthy()
  expect(screen.queryAllByRole('article')).toEqual([])

  // Back to where it was opened from.
  await press('Volver')
  expect(title()).toBe('Todo al día')
  await press('Holidays')
  await press('Ver cambios')
  expect(title()).toBe('Cambios')
  await press('Volver')
  expect(title()).toBe('Holidays')
  await press('Volver')
  expect(title()).toBe('Todo al día')
})

it('a file that cannot be read says why', async () => {
  mac['changes'] = { silent: true }
  await boot()
  await press('Ver cambios')
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.Volver a intentar')
  expect(screen.queryByText('Leyendo…')).toBeNull()
  mac['changes'] = { ok: [change('a.ts')] }
  await press('Volver a intentar')
  expect(screen.queryByRole('alert')).toBeNull()

  let answer: (s: Said<unknown>) => void = () => undefined
  mac['file'] = () => new Promise((done) => (answer = done))
  await press(/^a\.ts/)
  expect(screen.getByText('Leyendo…')).toBeTruthy()
  await act(async () => answer({ error: 'Git is not there.' }))
  expect(screen.getByRole('alert').textContent).toBe('Git is not there.Volver a intentar')
  await press('Volver a intentar')
  await act(async () => answer({ silent: true }))
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.Volver a intentar')
  await press('Volver a intentar')
  await act(async () => answer({ ok: lines }))
  expect([screen.queryByRole('alert'), code().length]).toEqual([null, 4])

  // What there is no way to read is only said.
  for (const [got, says] of [
    [{ gone: true }, 'No es un archivo que se pueda leer aquí, o ya no está.'],
    [{ lines: [], binary: true }, 'No es texto: no hay nada que leer.'],
    [{ lines: [], cut: true }, 'Pasa de 1 MB: míralo en tu Mac.'],
    [{ lines: [] }, 'No ha cambiado ninguna línea.']
  ] as [PhoneFile, string][]) {
    mac['file'] = { ok: got }
    await press(/^a\.ts/)
    await press(/^a\.ts/)
    expect(screen.getByText(says).tagName).toBe('P')
    expect([screen.queryByRole('alert'), document.querySelector('.ph-code')]).toEqual([null, null])
  }

  // The list that cannot be read again leaves the one there was.
  mac['changes'] = { silent: true }
  await press('Volver a comprobar')
  expect([screen.getByRole('alert').textContent, files()]).toEqual([expect.stringContaining('no ha respondido'), ['a.ts+1 −2']])
})
