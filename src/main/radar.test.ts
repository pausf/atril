import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { run, type Runner } from './run'
import { cleanTmp, git, tmp, workThatMergedMain } from './test-helpers'
import { clock, closeQuiet, openWatchers } from './flow/quiet'
import { createClashWatch, radar, serveRadar } from './radar'
import type { RadarHit } from '../preload/api'
import { LOOKS } from './mcp/tools'
import { until } from '../../test/wait'

let home: string
const realNow = clock.now
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  clock.now = realNow
  for (const p of openWatchers()) closeQuiet(p)
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

function spy(): { run: Runner; spawns: () => number; reset(): void } {
  let n = 0
  return {
    spawns: () => n,
    reset: () => void (n = 0),
    run: (cmd, args, opts) => {
      n++
      return run(cmd, args, opts)
    }
  }
}

const put = (dir: string, file: string, text: string): void => {
  mkdirSync(dirname(join(dir, file)), { recursive: true })
  writeFileSync(join(dir, file), text)
}

function repo(): { root: string; base: string } {
  const root = tmp()
  git(root, 'init', '-q')
  put(root, 'src/cart.ts', 'base\n')
  put(root, 'src/other.ts', 'base\n')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'base')
  return { root, base: git(root, 'rev-parse', 'HEAD').trim() }
}

const worktree = (root: string, branch: string): string => {
  const path = join(tmp(), 'wt')
  git(root, 'worktree', 'add', '-q', '-b', branch, path)
  return path
}

const rec = (id: string, repoId: string, branch: string, path: string, baseCommit: string, mode = 'worktree') => ({
  id,
  repoId,
  branch,
  mode,
  path,
  baseCommit,
  agent: 'claude',
  session: `atril-${id}`,
  paneId: '%1'
})

/** shop: a commits src/cart.ts, b edits it and src/other.ts uncommitted, c adds c.ts; a review edits src/cart.ts; ops edits src/cart.ts. */
function three(): void {
  const shop = repo()
  const a = worktree(shop.root, 'feat/a')
  put(a, 'src/cart.ts', 'a\n')
  git(a, 'add', '-A')
  git(a, 'commit', '-q', '-m', 'a')
  // listChanges puts Libretto's documents last; the radar sorts plainly.
  put(a, '.agents/notes.md', 'a\n')
  const b = worktree(shop.root, 'feat/b')
  put(b, 'src/cart.ts', 'b\n')
  put(b, 'src/other.ts', 'b\n')
  put(b, '.agents/notes.md', 'b\n')
  const c = worktree(shop.root, 'feat/c')
  put(c, 'c.ts', 'c\n')
  put(shop.root, 'src/cart.ts', 'review\n')
  const ops = repo()
  const o = worktree(ops.root, 'feat/o')
  put(o, 'src/cart.ts', 'o\n')
  writeFileSync(
    join(home, 'workspaces.json'),
    JSON.stringify({
      workspaces: [
        rec('aaaa0001', 'shop', 'feat/a', a, shop.base),
        rec('aaaa0002', 'shop', 'feat/b', b, shop.base),
        rec('aaaa0003', 'shop', 'feat/c', c, shop.base),
        rec('aaaar001', 'shop', 'main', shop.root, shop.base, 'review'),
        rec('oooo0001', 'ops', 'feat/o', o, ops.base)
      ]
    })
  )
}

describe('the radar', () => {
  it('two works on one file collide and nothing else does', async () => {
    three()
    const hits = await radar(run)
    expect(hits).toEqual({
      aaaa0001: [{ id: 'aaaa0002', branch: 'feat/b', files: ['.agents/notes.md', 'src/cart.ts'], ids: [] }],
      aaaa0002: [{ id: 'aaaa0001', branch: 'feat/a', files: ['.agents/notes.md', 'src/cart.ts'], ids: [] }],
      aaaa0003: [],
      oooo0001: []
    })
  }, 90_000)

  it('a file two works newly share is told once, with both', async () => {
    three()
    const told: unknown[][] = []
    let ask: () => Promise<unknown> = async () => undefined
    serveRadar({ handle: (name, fn) => void (name === 'atril:radar:get' && (ask = fn as never)) }, run, (a, b, c) => void told.push([a.id, b.id, c.file]))
    const { workspaces } = JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')) as { workspaces: { path: string }[] }
    expect(await ask()).toMatchObject({ aaaa0003: [] })
    expect(told).toEqual([])
    put(workspaces[2]!.path, 'src/other.ts', 'c\n')
    expect(await until(ask, (r) => JSON.stringify(r).includes('src/other.ts'))).toMatchObject({ aaaa0003: [{ id: 'aaaa0002' }] })
    expect(told).toEqual([['aaaa0002', 'aaaa0003', 'src/other.ts']])
    await ask()
    expect(told).toHaveLength(1)
  }, 90_000)

  it('a file shared with a work closed in the meantime is told to nobody', async () => {
    three()
    const told: unknown[][] = []
    const file = join(home, 'workspaces.json')
    const all = readFileSync(file, 'utf8')
    const { workspaces } = JSON.parse(all) as { workspaces: { path: string }[] }
    // The work goes once git has already told what it changed.
    const closing: Runner = async (cmd, args, opts) => {
      const r = await run(cmd, args, opts)
      if (r.stdout.includes('src/other.ts') && args.includes(workspaces[2]!.path)) writeFileSync(file, JSON.stringify({ workspaces: workspaces.slice(0, 2) }))
      return r
    }
    let ask: () => Promise<unknown> = async () => undefined
    serveRadar({ handle: (name, fn) => void (name === 'atril:radar:get' && (ask = fn as never)) }, closing, (...of) => void told.push(of))
    await ask()
    put(workspaces[2]!.path, 'src/other.ts', 'c\n')
    expect(await until(ask, (r) => JSON.stringify(r).includes('src/other.ts'))).toMatchObject({ aaaa0003: [{ id: 'aaaa0002' }] })
    expect(told).toEqual([])
  }, 90_000)

  it("a work that merged origin's default branch clashes only on its own files", async () => {
    const w = workThatMergedMain(3, 2)
    // b starts from the newer main and edits main.txt, which w only has through the merge, and own.txt, which w wrote.
    const b = join(tmp(), 'wt')
    git(w.root, 'worktree', 'add', '-q', '--no-track', '-b', 'feat/b', b, 'origin/main')
    put(b, 'main.txt', 'changed\n')
    put(b, 'own.txt', 'b\n')
    writeFileSync(
      join(home, 'workspaces.json'),
      JSON.stringify({ workspaces: [{ ...rec('w1', 'shop', 'feat/w', w.path, w.base), baseRef: 'origin/main' }, { ...rec('b1', 'shop', 'feat/b', b, w.main), baseRef: 'origin/main' }] })
    )
    const hits = await radar(run)
    expect(hits['w1']?.map((h) => [h.id, h.files])).toEqual([['b1', ['own.txt']]])
    expect(hits['b1']?.map((h) => [h.id, h.files])).toEqual([['w1', ['own.txt']]])
  }, 30_000)

  it('a merged work is out of the clash check', async () => {
    three()
    const file = join(home, 'workspaces.json')
    const all = JSON.parse(readFileSync(file, 'utf8')) as { workspaces: Array<Record<string, unknown>> }
    // a and b share src/cart.ts; once a is merged neither side sees it.
    all.workspaces[0]!['merged'] = true
    writeFileSync(file, JSON.stringify(all))
    const hits = await radar(run)
    expect(hits['aaaa0001']).toBeUndefined()
    expect(hits['aaaa0002']?.map((h) => h.id)).toEqual([])
  })

  it('two works defining the same new criterion ids clash on those ids', async () => {
    const shop = repo()
    // W5 is already defined on the base: nobody owns it.
    put(shop.root, '.agents/specs/x/spec.md', '- **W5** old\n')
    git(shop.root, 'add', '.')
    git(shop.root, 'commit', '-q', '-m', 'spec')
    const base = git(shop.root, 'rev-parse', 'HEAD').trim()
    const doc = (ids: string[]): string => ids.map((i) => `- **${i}** shall\n  Proof: x\n`).join('')
    const a = worktree(shop.root, 'feat/a')
    put(a, '.agents/changes/a/proposal.md', doc(['W5', 'W10', 'W9', 'F18', 'W99']) + '- **W7** (amended) shall\n')
    const b = worktree(shop.root, 'feat/b')
    put(b, '.agents/changes/b/proposal.md', doc(['W5', 'W9', 'W10', 'F18']) + '- **W7** (amended) shall\n')
    // A huge document is skipped, and what is not one; a link is not followed.
    put(b, '.agents/changes/b/huge.md', doc(['W99']) + 'x'.repeat(1024 * 1024))
    put(b, '.agents/changes/b/notes.txt', doc(['W99']))
    const c = worktree(shop.root, 'feat/c')
    mkdirSync(join(c, '.agents/changes/c'), { recursive: true })
    symlinkSync(join(a, '.agents/changes/a/proposal.md'), join(c, '.agents/changes/c/proposal.md'))
    writeFileSync(
      join(home, 'workspaces.json'),
      JSON.stringify({ workspaces: [rec('aaaa0001', 'shop', 'feat/a', a, base), rec('aaaa0002', 'shop', 'feat/b', b, base), rec('aaaa0003', 'shop', 'feat/c', c, base)] })
    )
    const hits = await radar(run)
    // Only Libretto's documents differ, so no file is shared outside .agents; ids are numeric-sorted.
    expect(hits['aaaa0001']?.map((h) => [h.id, h.ids])).toEqual([['aaaa0002', ['F18', 'W9', 'W10']]])
    expect(hits['aaaa0002']?.map((h) => [h.id, h.ids])).toEqual([['aaaa0001', ['F18', 'W9', 'W10']]])
    expect(hits['aaaa0003']).toEqual([])
  })

  it('the ids of a base are asked once', async () => {
    const shop = repo()
    put(shop.root, '.agents/specs/x/spec.md', '- **W5** old\n')
    git(shop.root, 'add', '.')
    git(shop.root, 'commit', '-q', '-m', 'spec')
    const base = git(shop.root, 'rev-parse', 'HEAD').trim()
    const works = ['a', 'b', 'c'].map((n) => {
      const path = worktree(shop.root, `feat/${n}`)
      put(path, `.agents/changes/${n}/proposal.md`, '- **W5** shall\n- **W9** shall\n')
      return rec(`aaaa000${n}`, 'shop', `feat/${n}`, path, base)
    })
    const save = (...all: object[]): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: all }))
    const greps: string[] = []
    let answer: () => { code: number } | undefined = () => undefined
    const runner: Runner = async (cmd, args, opts) => {
      if (!args.includes('grep')) return run(cmd, args, opts)
      greps.push(args.find((a) => a === '--' || a === base || a === shop.base || a === 'HEAD')!)
      const r = answer()
      return r ? { stdout: '', stderr: '', ...r } : run(cmd, args, opts)
    }
    let t = 1_000_000
    clock.now = () => t
    let ask: () => Promise<Record<string, RadarHit[]>> = async () => ({})
    serveRadar({ handle: (name, fn) => void (name === 'atril:radar:get' && (ask = fn as never)) }, runner, () => undefined)
    /** What each work shares, and what git was asked for it, with every footprint worked out again. */
    const round = async (): Promise<[string[][], string[]]> => {
      t += 31_000
      greps.length = 0
      const hits = await ask()
      return [Object.values(hits).map((h) => [...new Set(h.flatMap((x) => x.ids ?? []))]), [...greps]]
    }
    const W9 = [['W9'], ['W9'], ['W9']]

    // An answer that failed, or ran out of time, is not kept.
    save(works[0]!)
    for (const code of [128, 124]) {
      answer = () => ({ code })
      expect((await round())[1]).toEqual([base])
      expect((await round())[1]).toEqual([base])
    }
    // Nor is it the others': they ask for themselves.
    save(...works)
    answer = () => (greps.length === 1 ? { code: 128 } : undefined)
    expect((await round())[0]).toEqual(W9)
    answer = () => undefined

    // Kept from one round to the next, for all of them.
    expect(await round()).toEqual([W9, []])
    // Another base, that defines none, is asked once too; the one that nobody has any more is dropped.
    save(...works.map((w) => ({ ...w, baseCommit: shop.base })))
    expect(await round()).toEqual([[['W5', 'W9'], ['W5', 'W9'], ['W5', 'W9']], [shop.base]])
    expect((await round())[1]).toEqual([])
    save(...works)
    expect(await round()).toEqual([W9, [base]])
    // While one work has it, it stays.
    save(works[0]!)
    expect((await round())[1]).toEqual([])
    save(...works)
    expect(await round()).toEqual([W9, []])
    // Another project asks for itself.
    save(...works, { ...works[2]!, id: 'oooo0001', repoId: 'other' })
    expect((await round())[1]).toEqual([base])
    // Two bases at once are both kept.
    save(works[0]!, { ...works[1]!, baseCommit: shop.base })
    await round()
    expect((await round())[1]).toEqual([])
    // A name moves, and so does what it defines: it is asked each time, for each.
    save(...works.map((w) => ({ ...w, baseCommit: 'HEAD' })))
    expect((await round())[1]).toEqual(['HEAD', 'HEAD', 'HEAD'])
    expect((await round())[1]).toEqual(['HEAD', 'HEAD', 'HEAD'])
    // However much it looks like a commit.
    for (const name of [`r${base}`, `${base}r`]) {
      git(shop.root, 'tag', name)
      save({ ...works[0]!, baseCommit: name })
      expect((await round())[1]).toHaveLength(1)
      expect((await round())[1]).toHaveLength(1)
    }
  }, 90_000)

  it('the radar costs nothing while nothing changes', async () => {
    three()
    let t = 1_000_000
    clock.now = () => t
    const s = spy()
    const first = await radar(s.run)
    expect(s.spawns()).toBeGreaterThan(0)
    // Making the works leaves events still on their way: quiet is when an answer costs nothing.
    await until(async () => {
      s.reset()
      await radar(s.run)
      return s.spawns() === 0
    })
    t += 29_000
    expect(await radar(s.run)).toEqual(first)
    expect(s.spawns()).toBe(0)
    t += 2_000
    await radar(s.run)
    expect(s.spawns()).toBeGreaterThan(0)
  }, 90_000)

  it('what a plan does not name is told', async () => {
    const shop = repo()
    // A plan that comes from the base and that the work leaves as it is is not its plan.
    put(shop.root, '.agents/changes/inherited/proposal.md', 'Touches: **\n')
    put(shop.root, '.agents/changes/gone/proposal.md', 'Touches: **\n')
    git(shop.root, 'add', '.')
    git(shop.root, 'commit', '-q', '-m', 'plans')
    const base = git(shop.root, 'rev-parse', 'HEAD').trim()
    const plan = (...lines: string[]): string => `${lines.join('\n')}\n`

    const a = worktree(shop.root, 'feat/a')
    put(a, '.agents/changes/one/proposal.md', plan('Touches: `src/named.ts`, src/slash/ src/bare, *.json `src/[id]/a.ts` !src/slash/out.ts', '  Touches: indented.ts', '```', 'Touches: fenced.ts', '```'))
    git(a, 'add', '-A')
    git(a, 'commit', '-q', '-m', 'one')
    put(a, '.agents/changes/two/proposal.md', 'Touches: `globbed/**`,\r\n')
    // Only the proposal holds a plan, and a folder that went has none left.
    put(a, '.agents/changes/two/spec-x.md', 'Touches: **\n')
    rmSync(join(a, '.agents/changes/gone'), { recursive: true })
    const covered = ['src/named.ts', 'src/slash/in.ts', 'src/bare/in.ts', '.eslintrc.json', 'src/[id]/a.ts', 'globbed/.hidden/.env.ts']
    const never = ['.agents/notes.md', 'test/a.ts', 'tests/a.ts', 'src/__tests__/a.ts', 'e2e/a.ts', 'src/a.test.ts', 'src/a.spec.tsx', 'pkg/a_test.go']
    const locks = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb', 'composer.lock', 'Cargo.lock', 'go.sum', 'Gemfile.lock', 'poetry.lock', 'uv.lock', 'sub/Podfile.lock']
    const left = ['fenced.ts', 'indented.ts', 'latest/testing.ts', 'src/.dot/b.ts', 'src/slash/out.ts']
    for (const file of [...covered, ...never, ...locks, ...[...left].reverse()]) put(a, file, 'x\n')

    // No line, only entries that leave out, and documents that are not read: no plan.
    const b = worktree(shop.root, 'feat/b')
    put(b, '.agents/changes/b/proposal.md', 'Nothing about files.\n')
    put(b, 'b.ts', 'x\n')
    const c = worktree(shop.root, 'feat/c')
    put(c, '.agents/changes/c/proposal.md', 'Touches: !src/named.ts `,` !\n')
    put(c, 'c.ts', 'x\n')
    const d = worktree(shop.root, 'feat/d')
    put(d, '.agents/changes/huge/proposal.md', 'Touches: huge.ts\n' + 'x'.repeat(1024 * 1024))
    mkdirSync(join(d, '.agents/changes/linked'), { recursive: true })
    symlinkSync(join(a, '.agents/changes/one/proposal.md'), join(d, '.agents/changes/linked/proposal.md'))
    // Nor a link where a folder was, nor a folder with no proposal.
    rmSync(join(d, '.agents/changes/gone'), { recursive: true })
    symlinkSync(join(a, '.agents/changes/one'), join(d, '.agents/changes/gone'))
    put(d, '.agents/changes/none/notes.md', 'Touches: **\n')
    put(d, 'd.ts', 'x\n')

    writeFileSync(
      join(home, 'workspaces.json'),
      JSON.stringify({
        workspaces: [
          rec('aaaa0001', 'shop', 'feat/a', a, base),
          rec('aaaa0002', 'shop', 'feat/b', b, base),
          rec('aaaa0003', 'shop', 'feat/c', c, base),
          rec('aaaa0004', 'shop', 'feat/d', d, base),
          rec('aaaar001', 'shop', 'main', shop.root, base, 'review')
        ]
      })
    )
    let t = 1_000_000
    clock.now = () => t
    let slow = false
    let reads = 0
    const runner: Runner = async (cmd, args, opts) => {
      if (args.includes('--numstat')) reads++
      return slow && args.includes(a) && args.includes('--numstat') ? { code: 124, stdout: '', stderr: '' } : run(cmd, args, opts)
    }
    const handlers = new Map<string, () => Promise<unknown>>()
    serveRadar({ handle: (name, fn) => void handlers.set(name, fn as never) }, runner, () => undefined)
    const ask = (): Promise<unknown> => handlers.get('atril:radar:outside')!()

    // Two questions at once share one round: one read per work.
    const [first] = await Promise.all([ask(), handlers.get('atril:radar:get')!()])
    expect(reads).toBe(4)
    expect(first).toEqual({ aaaa0001: left, aaaa0002: [], aaaa0003: [], aaaa0004: [] })

    slow = true
    t += 31_000
    expect(await ask()).toEqual(first)

    // The plan is what its document says now.
    slow = false
    put(a, '.agents/changes/two/proposal.md', 'Touches: globbed/** fenced.ts indented.ts latest src/.dot src/slash/out.ts\n')
    t += 31_000
    expect(await ask()).toMatchObject({ aaaa0001: ['src/slash/out.ts'] })

    expect(LOOKS.find((x) => x.name === 'list_off_plan')).toMatchObject({ channel: 'atril:radar:outside', args: [] })
    expect(LOOKS.find((x) => x.name === 'list_off_plan')!.leave).toBeUndefined()
  }, 90_000)

  it('an entry of a plan is read as it is written', async () => {
    const shop = repo()
    const base = git(shop.root, 'rev-parse', 'HEAD').trim()
    const a = worktree(shop.root, 'feat/a')
    const stars = 'x' + '*a'.repeat(40)
    put(
      a,
      '.agents/changes/one/proposal.md',
      ['./dot.ts /root.ts ./under/ !./under/out.ts !other.ts', '"quoted.ts"; ended.ts. "``twice.ts``";; .//deep//', 'kind/[x].ts', 'app/[id]/** app/(shop)/*.tsx pair/{a,b}.ts', `${stars} a{1..3000000} {a,b}{a,b}{a,b} ${'y'.repeat(70_000)} ../up.ts x${'*bb'.repeat(10)}`]
        .map((l) => `Touches: ${l}`)
        .concat('  ```', 'Touches: inside.ts', '  ```', 'Not a fence: ```', 'Touches: after.ts')
        .join('\n')
    )
    const covered = ['dot.ts', 'root.ts', 'under/in.ts', 'quoted.ts', 'ended.ts', 'app/[id]/page.tsx', 'app/[id]/deep/page.tsx', 'app/(shop)/page.tsx', 'pair/a.ts', 'pair/b.ts', 'twice.ts', 'deep/in.ts', 'after.ts']
    // A wild entry is left aside; it neither holds the others up nor covers anything.
    const left = ['a1', 'app/i/page.tsx', 'aaa', 'inside.ts', 'kind/(x).ts', `x${'bb'.repeat(10)}`, `x${'a'.repeat(60)}`, 'under/out.ts']
    for (const file of [...covered, ...left]) put(a, file, 'x\n')
    // A repository inside the work is no file of it.
    mkdirSync(join(a, 'inner'))
    git(join(a, 'inner'), 'init', '-q')
    put(a, 'inner/file.ts', 'x\n')
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec('aaaa0001', 'shop', 'feat/a', a, base)] }))
    const handlers = new Map<string, () => Promise<unknown>>()
    serveRadar({ handle: (name, fn) => void handlers.set(name, fn as never) }, run, () => undefined)
    const from = Date.now()
    expect(await handlers.get('atril:radar:outside')!()).toEqual({ aaaa0001: left.sort((x, y) => x.localeCompare(y)) })
    expect(Date.now() - from).toBeLessThan(15_000)
  }, 90_000)

  it('a new shared file is one notice per pair', () => {
    const watch = createClashWatch()
    const hit = (id: string, branch: string, files: string[]): RadarHit => ({ id, branch, files })
    // The first answer only sets the baseline.
    expect(watch({ a: [hit('b', 'feat/b', ['x.ts'])], b: [hit('a', 'feat/a', ['x.ts'])], c: [] })).toEqual([])
    // A new file between a and b; a new pair a–c with two files.
    expect(
      watch({
        a: [hit('b', 'feat/b', ['x.ts', 'y.ts']), hit('c', 'feat/c', ['m.ts', 'k.ts'])],
        b: [hit('a', 'feat/a', ['x.ts', 'y.ts'])],
        c: [hit('a', 'feat/a', ['k.ts', 'm.ts'])]
      })
    ).toEqual([
      { a: 'a', b: 'b', file: 'y.ts', more: 0 },
      { a: 'a', b: 'c', file: 'k.ts', more: 1 }
    ])
    // Still shared: never again; gone and back: new again.
    expect(watch({ a: [hit('b', 'feat/b', ['x.ts', 'y.ts'])], b: [hit('a', 'feat/a', ['x.ts', 'y.ts'])], c: [] })).toEqual([])
    expect(watch({ a: [hit('c', 'feat/c', ['k.ts'])], c: [hit('a', 'feat/a', ['k.ts'])], b: [] })).toEqual([{ a: 'a', b: 'c', file: 'k.ts', more: 0 }])
  })
})
