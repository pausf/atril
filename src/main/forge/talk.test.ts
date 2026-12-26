import type { IpcMain } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { serveTalk } from './talk'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

it('the channels of a thread take only what they expect', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const d = { read: vi.fn(async () => ({ error: 'x' })), reply: vi.fn(async () => ({ error: 'r' })), resolve: vi.fn(async () => ({ resolved: true })), suggest: vi.fn(async () => ({ text: 's' })), fixThread: vi.fn(async () => ({ sent: 'b' })), commentLine: vi.fn(), fixLines: vi.fn() }
  serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, d)
  const call = (ch: string, ...a: unknown[]) => on.get(`atril:mr:${ch}`)!({}, ...a)

  expect(await call('reply', 'u', '1', 'hola')).toEqual({ error: 'r' })
  expect(await call('resolve', 'u', '1', false)).toEqual({ resolved: true })
  expect(await call('suggest', 'u', '1', 'pista')).toEqual({ text: 's' })
  expect(await call('suggest', 'u', '1', 7)).toEqual({ text: 's' })
  expect(await call('fixThread', 'u', '1')).toEqual({ sent: 'b' })
  const right = [d.reply.mock.calls, d.resolve.mock.calls, d.suggest.mock.calls, d.fixThread.mock.calls]
  const seen = [[['u', '1', 'hola']], [['u', '1', false]], [['u', '1', 'pista'], ['u', '1', '']], [['u', '1']]]
  expect(right).toEqual(seen)

  const unknown = { error: 'Ese hilo no es de esta MR' }
  for (const a of [[1, '1', 'x'], ['u', 1, 'x'], ['u', '1', 1]]) expect(await call('reply', ...a)).toEqual({ error: 'Escribe una respuesta' })
  for (const a of [[1, '1', true], ['u', 1, true], ['u', '1', 'true']]) expect(await call('resolve', ...a)).toEqual(unknown)
  for (const a of [[1, '1', ''], ['u', 1, '']]) expect(await call('suggest', ...a)).toEqual(unknown)
  for (const a of [[1, '1'], ['u', 1]]) expect(await call('fixThread', ...a)).toEqual(unknown)
  expect(right).toEqual(seen)
})
