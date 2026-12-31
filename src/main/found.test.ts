import { chmodSync, mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { placeOf, serveFound } from './found'
import { cleanTmp, tmp } from './test-helpers'

const did = vi.hoisted(() => ({ showItemInFolder: vi.fn(), openPath: vi.fn(async () => ''), writeText: vi.fn() }))
const looked = vi.hoisted(() => [] as string[])
vi.mock('node:fs/promises', async (original) => {
  const fs = await original<typeof import('node:fs/promises')>()
  return { ...fs, realpath: (path: string) => (looked.push(path), fs.realpath(path)) }
})
vi.mock('electron', () => ({ shell: did, clipboard: did }))
const works = vi.hoisted(() => ({ path: '' }))
vi.mock('./workspaces', () => ({ flowWorkspace: async (id: string) => (id === 'w1' ? { path: works.path } : undefined) }))

afterEach(() => {
  cleanTmp()
  vi.clearAllMocks()
})

function disk(): { home: string; root: string; away: string } {
  const [home, away] = [realpathSync(tmp()), realpathSync(tmp())]
  const root = join(home, 'shop')
  mkdirSync(join(root, 'docs'), { recursive: true })
  for (const f of ['docs/plan.md', 'photo.PNG', 'run.sh', 'odd.md', 'a:7', 'Makefile', 'page.html', 'icon.svg']) writeFileSync(join(root, f), 'x')
  chmodSync(join(root, 'odd.md'), 0o755)
  writeFileSync(join(home, 'notes.md'), 'x')
  writeFileSync(join(away, 'x.md'), 'x')
  symlinkSync(join(away, 'x.md'), join(root, 'link.md'))
  symlinkSync(join(home, 'notes.md'), join(root, 'mine.md'))
  mkdirSync(join(home, 'shop-two'))
  writeFileSync(join(home, 'shop-two', 'x.md'), 'x')
  return { home, root, away }
}

it('only what is really there is found and only what is shown opens', async () => {
  const { home, root, away } = disk()
  const at = (name: string) => placeOf(root, name, home)
  const [open, shut] = [true, false].map((opens) => (path: string, base = root) => ({ path: join(base, path), opens }))
  expect(await at('docs/plan.md')).toEqual(open!('docs/plan.md'))
  expect(await at(join(root, 'docs/plan.md'))).toEqual(open!('docs/plan.md'))
  for (const line of [':12', ':12:3', ':12-20']) expect(await at(`docs/plan.md${line}`)).toEqual(open!('docs/plan.md'))
  expect(await at('photo.PNG')).toEqual(open!('photo.PNG'))
  // A name that ends like a line is that file first.
  expect(await at('a:7')).toEqual(shut!('a:7'))
  for (const no of ['run.sh', 'odd.md', 'Makefile', 'docs', 'page.html', 'icon.svg']) expect(await at(no)).toEqual(shut!(no))
  // The person's, outside the work: shown, never opened.
  for (const mine of ['~/notes.md', join(home, 'notes.md'), 'mine.md', '../notes.md']) expect(await at(mine)).toEqual(shut!('notes.md', home))
  expect(await at('../shop-two/x.md')).toEqual(shut!('shop-two/x.md', home))
  for (const none of ['gone.md', 'link.md', join(away, 'x.md'), '/etc/hosts', '../../x', join(home, '../../etc/hosts'), '/', 'docs/plan.md:x', 'docs:1/plan.md']) expect(await at(none)).toBeNull()
})

it('each way does its own and an unknown one nothing', async () => {
  const { root, home } = disk()
  vi.stubEnv('HOME', home)
  works.path = root
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>()
  serveFound({ handle: (name: string, fn: unknown) => void handlers.set(name, fn as never) } as never)
  const where = (id: unknown, names: unknown) => handlers.get('atril:chat:where')!(null, id, names)
  const file = (name: unknown, way: unknown, id = 'w1') => handlers.get('atril:chat:file')!(null, id, name, way)
  expect(await where('w1', ['docs/plan.md', 'gone', 7, '', 'a\0b', 'run.sh'])).toEqual([{ opens: true }, null, null, null, null, { opens: false }])
  expect([await where('w1', 'docs'), await where('other', ['docs/plan.md'])]).toEqual([[], [null]])
  expect(await where('w1', Array(70).fill('gone'))).toHaveLength(60)
  expect(await file('docs/plan.md', 'finder')).toBe(true)
  expect(await file('docs/plan.md', 'copy')).toBe(true)
  expect(await file('docs/plan.md', 'open')).toBe(true)
  for (const f of [did.showItemInFolder, did.writeText, did.openPath]) expect(f.mock.calls).toEqual([[join(root, 'docs/plan.md')]])
  did.openPath.mockResolvedValueOnce('no program')
  expect(await file('docs/plan.md', 'open')).toBe(false)
  for (const [name, way] of [['run.sh', 'open'], ['gone', 'finder'], ['docs/plan.md', 'toString'], ['docs/plan.md', 7], ['docs/plan.md', ['finder']]]) expect(await file(name, way)).toBe(false)
  expect(await file('docs/plan.md', 'finder', 'other')).toBe(false)
  expect(did.openPath).toHaveBeenCalledTimes(2)
  expect(await file('run.sh', 'finder')).toBe(true)
  vi.unstubAllEnvs()
})

it('a work outside the home of the person opens its files, and nothing further away is even looked at', async () => {
  const { home, away } = disk()
  expect(await placeOf(away, 'x.md', home)).toEqual({ path: join(away, 'x.md'), opens: true })
  looked.length = 0
  expect(await placeOf(away, '/Volumes/other/x.md', home)).toBeNull()
  expect(looked).toEqual([])
})
