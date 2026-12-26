import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { namesOf, serveNames } from './named'
import { cleanTmp, git, tmp } from './test-helpers'

const { path } = vi.hoisted(() => ({ path: { now: '' } }))
vi.mock('./workspaces', () => ({ flowWorkspace: vi.fn(async (id: string) => (id === 'w1' ? { path: path.now } : undefined)) }))
afterEach(() => cleanTmp())

it('the files of a work are what git knows', async () => {
  const repo = (path.now = tmp())
  const put = (f: string): void => writeFileSync(join(repo, f), f)
  git(repo, 'init', '-q', '-b', 'main')
  mkdirSync(join(repo, 'src/año'), { recursive: true })
  for (const f of ['.gitignore', 'src/a.ts', 'src/gone.ts', 'src/año/ñu 1.ts']) put(f)
  writeFileSync(join(repo, '.gitignore'), 'out\n')
  git(repo, 'add', '.')
  git(repo, 'commit', '-q', '-m', 'x')
  // Two sides that wrote the same file: git follows it three times.
  git(repo, 'checkout', '-q', '-b', 'other')
  put('src/a.ts')
  writeFileSync(join(repo, 'src/a.ts'), 'other')
  git(repo, 'commit', '-qam', 'other')
  git(repo, 'checkout', '-q', 'main')
  writeFileSync(join(repo, 'src/a.ts'), 'main')
  git(repo, 'commit', '-qam', 'main')
  expect(() => git(repo, 'merge', '-q', 'other')).toThrow()
  rmSync(join(repo, 'src/gone.ts'))
  for (const f of ['new.ts', 'out', 'ti`ck.ts', 'li\nne.ts', 'del\x7f.ts']) put(f)
  mkdirSync(join(repo, 'inside'))
  git(join(repo, 'inside'), 'init', '-q')
  expect((await namesOf('w1')).sort()).toEqual(['.gitignore', 'new.ts', 'src/a.ts', 'src/año/ñu 1.ts'])

  const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
  serveNames({ handle: (name: string, fn: unknown) => void handlers.set(name, fn as never) } as never)
  expect(await handlers.get('atril:chat:names')!(null, 'w1')).toHaveLength(4)
  expect(await handlers.get('atril:chat:names')!(null, undefined)).toEqual([])

  // Either of the two failing is none; many are cut.
  const answers = (all: number, gone: number) => vi.fn(async (_c: string, a: string[]) => ({ code: a.includes('--deleted') ? gone : all, stdout: a.includes('--deleted') ? '' : Array.from({ length: 20_001 }, (_, i) => `f${i}`).join('\0'), stderr: '' }))
  expect([await namesOf('w1', answers(128, 0)), await namesOf('w1', answers(0, 128)), (await namesOf('w1', answers(0, 0))).length]).toEqual([[], [], 20_000])
})
