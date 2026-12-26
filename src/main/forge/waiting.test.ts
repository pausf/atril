import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { IpcMain } from 'electron'
import type { MrItem, MrLists, MrThread, MrThreads } from '../../preload/api'
import { setLang } from '../lang'
import { serveTalk } from './talk'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

const mr = (n: number, o: Partial<MrItem> = {}): MrItem => ({ forge: 'gitlab', url: `u${n}`, title: `t${n}`, project: 'p', author: 'pau', updatedAt: `2026-12-${String(n).padStart(2, '0')}`, notes: 1, ...o })
const lists = (mine: MrItem[], review: MrItem[] = []): MrLists => ({ connected: ['gitlab'], mine, review, following: [], more: { mine: [], review: [], following: [] }, errors: [] })
const th = (o: Partial<MrThread>): MrThread => ({ id: '1', forge: 'gitlab', comments: [], yourTurn: true, ...o })

it('the threads that wait are counted once per change', async () => {
  const answers: Record<string, MrThreads> = {}
  const read = vi.fn(async (url: string): Promise<MrThreads> => answers[url] ?? { threads: [th({}), th({ resolved: true }), th({ yourTurn: false }), th({ resolved: false })], more: false })
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const reply = vi.fn(async (): Promise<{ comment: never } | { error: string }> => ({ error: 'no' }))
  const resolve = vi.fn(async () => ({ resolved: true }))
  const { fill } = serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, { read, reply, resolve, suggest: vi.fn(), react: vi.fn(), fixThread: vi.fn(), commentLine: vi.fn(), fixLines: vi.fn(), applyChange: vi.fn(), approve: vi.fn(), newMr: {} as never, looks: {} as never })
  const waiting = async (mine: MrItem[], review: MrItem[] = []) => {
    const r = await fill(lists(mine, review))
    return [...r.mine, ...r.review].map((m) => m.waiting)
  }

  // Yours, and only with comments: general ones or on lines.
  expect(await waiting([mr(1), mr(2, { notes: 0 }), mr(3, { notes: 0, lineNotes: 2 })], [mr(4)])).toEqual([2, undefined, 2, undefined])
  expect(read.mock.calls.map((c) => c[0]).sort()).toEqual(['u1', 'u3'])
  // Not again while it does not move.
  read.mockClear()
  expect(await waiting([mr(1), mr(3, { updatedAt: '2026-12-09' })])).toEqual([2, 2])
  expect(read.mock.calls).toEqual([['u3']])

  // What a person does from here is read again; what failed changed nothing.
  read.mockClear()
  await on.get('atril:mr:reply')!({}, 'u1', '1', 'hola')
  await waiting([mr(1)])
  expect(read).not.toHaveBeenCalled()
  await on.get('atril:mr:resolve')!({}, 'u1', '1', true)
  await waiting([mr(1)])
  expect(read.mock.calls).toEqual([['u1']])
  reply.mockResolvedValueOnce({ comment: {} as never })
  await on.get('atril:mr:reply')!({}, 'u1', '1', 'hola')
  await waiting([mr(1)])
  expect(read).toHaveBeenCalledTimes(2)

  // Not read: nothing is said, and it is asked for again.
  read.mockClear()
  answers['u5'] = { error: 'no' }
  answers['u6'] = { threads: [th({ forge: 'github', id: 'general' }), th({ forge: 'github', file: 'a.ts' })], more: false }
  answers['u7'] = { threads: [th({ forge: 'github', id: 'general' }), th({ forge: 'github', file: 'a.ts', resolved: false })], more: false }
  const some = (): MrItem[] => [mr(5), mr(6, { forge: 'github' }), mr(7, { forge: 'github' })]
  expect(await waiting(some())).toEqual([undefined, undefined, 2])
  expect(await waiting(some())).toEqual([undefined, undefined, 2])
  expect(read.mock.calls.map((c) => c[0]).sort()).toEqual(['u5', 'u5', 'u6', 'u6', 'u7'])
  // A sign-in page instead of data breaks that count, never the listing.
  read.mockRejectedValueOnce(new SyntaxError('Unexpected token <'))
  expect(await waiting([mr(9), mr(10)])).toEqual([2, undefined])
  expect(await waiting([mr(9), mr(10)])).toEqual([2, 2])
  // Resolved while it was being read: what was read is old by then.
  let answer: (r: MrThreads) => void = () => undefined
  read.mockImplementationOnce(() => new Promise((r) => (answer = r)))
  const slow = waiting([mr(11)])
  await on.get('atril:mr:resolve')!({}, 'u11', '1', true)
  answer({ threads: [th({})], more: false })
  await slow
  expect(await waiting([mr(11)])).toEqual([2])
  // GitLab says nothing of a thread nobody can resolve: it counts.
  answers['u8'] = { threads: [th({ file: 'a.ts' })], more: false }
  expect(await waiting([mr(8)])).toEqual([1])

  // Twenty at most, the last to move first, and six at a time.
  read.mockClear()
  let now = 0
  let most = 0
  read.mockImplementation(async () => {
    most = Math.max(most, ++now)
    await Promise.resolve()
    now--
    return { threads: [], more: false }
  })
  const many = Array.from({ length: 25 }, (_, i) => mr(i + 1, { url: `m${i + 1}` }))
  expect((await waiting(many)).map((w) => w !== undefined)).toEqual(many.map((_, i) => i >= 5))
  expect([read.mock.calls.length, read.mock.calls[0], most]).toEqual([20, ['m25'], 6])
})
