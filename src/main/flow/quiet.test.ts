import { mkdirSync, watch, writeFileSync, type FSWatcher } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { run, type Runner } from '../run'
import { cleanTmp, git, tmp } from '../test-helpers'
import { boxRanges, forgetPlans } from './boxes'
import { clock, closeQuiet, counts, openWatchers, quietly, version } from './quiet'
import { until } from '../../../test/wait'

const realNow = clock.now
afterEach(() => {
  clock.now = realNow
  for (const p of openWatchers()) {
    closeQuiet(p)
    forgetPlans(p)
  }
  cleanTmp()
})

/** Counts every process the panel spawns. */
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

const CHANGE = 'c'
const PROPOSAL = ['# c', '', '## Checklist', '', '- [x] one', '- [ ] two', ''].join('\n')

function seed(path: string): void {
  git(path, 'init', '-q')
  writeFileSync(join(path, 'a.txt'), 'base\n')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'base')
}

/** In-place checkout: `.git` is a folder inside the work. */
function inPlace(): { path: string; base: string } {
  const path = tmp()
  seed(path)
  const base = git(path, 'rev-parse', 'HEAD').trim()
  mkdirSync(join(path, '.agents', 'changes', CHANGE), { recursive: true })
  writeFileSync(join(path, '.agents', 'changes', CHANGE, 'proposal.md'), PROPOSAL)
  return { path, base }
}

/** Linked worktree: its git dir is `<repo>/.git/worktrees/<name>`, its refs in the common dir. */
function linked(): { path: string; base: string } {
  const repo = tmp()
  seed(repo)
  const base = git(repo, 'rev-parse', 'HEAD').trim()
  const path = join(tmp(), 'wt')
  git(repo, 'worktree', 'add', '-q', '-b', 'work', path)
  mkdirSync(join(path, '.agents', 'changes', CHANGE), { recursive: true })
  writeFileSync(join(path, '.agents', 'changes', CHANGE, 'proposal.md'), PROPOSAL)
  return { path, base }
}

const commit = (path: string, msg: string): void => {
  git(path, 'add', '-A')
  git(path, 'commit', '-q', '-m', msg)
}

// Making a work leaves events still on their way, and git may rewrite its index once: quiet is when an answer costs nothing.
const quiet = async (w: { path: string; base: string }, s: ReturnType<typeof spy>): Promise<void> => {
  await until(async () => {
    s.reset()
    await boxRanges(w.path, w.base, CHANGE, s.run)
    return s.spawns() === 0
  })
}

describe('the path filter', () => {
  const work = '/w'
  const dirs = ['/w/.git']
  const wt = ['/r/.git/worktrees/x', '/r/.git']
  it('counts work files and the refs of a git dir, nothing else', () => {
    expect(counts('/w/src/a.ts', dirs)).toBe(true)
    expect(counts('/w/dist/out.js', dirs)).toBe(true)
    expect(counts('/w/node_modules/x/i.js', dirs)).toBe(false)
    expect(counts('/w/pkg/node_modules/x/i.js', dirs)).toBe(false)
    expect(counts(`${work}/.git/HEAD`, dirs)).toBe(true)
    expect(counts('/w/.git/index', dirs)).toBe(true)
    expect(counts('/w/.git/packed-refs', dirs)).toBe(true)
    expect(counts('/w/.git/refs/heads/main', dirs)).toBe(true)
    expect(counts('/w/.git/logs/HEAD', dirs)).toBe(true)
    expect(counts('/w/.git/objects/ab/cdef', dirs)).toBe(false)
    expect(counts('/w/.git/index.lock', dirs)).toBe(false)
    expect(counts('/w/.git/FETCH_HEAD', dirs)).toBe(false)
    expect(counts('/w/.git', dirs)).toBe(false)
    // A worktree's own HEAD and index, and the branch refs in the common dir.
    expect(counts('/r/.git/worktrees/x/HEAD', wt)).toBe(true)
    expect(counts('/r/.git/worktrees/x/index', wt)).toBe(true)
    expect(counts('/r/.git/worktrees/x/logs/HEAD', wt)).toBe(true)
    expect(counts('/r/.git/refs/heads/work', wt)).toBe(true)
    expect(counts('/r/.git/objects/ab/cd', wt)).toBe(false)
    // Another worktree's files are inside the common dir but are none of its refs.
    expect(counts('/r/.git/worktrees/y/HEAD', wt)).toBe(false)
  })
})

describe('quiet panel', () => {
  for (const [kind, make] of [['in-place checkout', inPlace], ['linked worktree', linked]] as const) {
    it(`nothing changed costs no process (${kind})`, async () => {
      const w = make()
      const s = spy()
      const first = await boxRanges(w.path, w.base, CHANGE, s.run)
      const before = s.spawns()
      expect(before).toBeGreaterThan(0)
      await quiet(w, s)
      const again = await boxRanges(w.path, w.base, CHANGE, s.run)
      expect(s.spawns()).toBe(0)
      expect(again).toEqual(first)
    }, 30_000)
  }

  it('an answer older than thirty seconds is computed again', async () => {
    const w = inPlace()
    let t = 1_000_000
    clock.now = () => t
    const s = spy()
    await quiet(w, s)
    t += 29_000
    await boxRanges(w.path, w.base, CHANGE, s.run)
    expect(s.spawns()).toBe(0)
    t += 2_000
    await boxRanges(w.path, w.base, CHANGE, s.run)
    expect(s.spawns()).toBeGreaterThan(0)
  }, 30_000)

  for (const [kind, make] of [['in-place checkout', inPlace], ['linked worktree', linked]] as const) {
    it(`an edit or a commit is seen on the next read (${kind})`, async () => {
      const w = make()
      const s = spy()
      const read = (): ReturnType<typeof boxRanges> => boxRanges(w.path, w.base, CHANGE, s.run)
      await quiet(w, s)

      // FSEvents tells a little later, well before the 30 s an answer lives.
      writeFileSync(join(w.path, 'new.txt'), 'nuevo\n')
      await until(read, (r) => (r.boxes[1]!.files ?? []).some((f) => f.path === 'new.txt'))

      writeFileSync(join(w.path, '.agents', 'changes', CHANGE, 'proposal.md'), PROPOSAL.replace('- [ ] two', '- [x] two'))
      commit(w.path, 'two')
      const committed = await until(read, (r) => r.boxes[1]!.state === 'closed')
      expect(committed.boxes[1]).toMatchObject({ state: 'closed', commit: git(w.path, 'rev-parse', '--short=7', 'HEAD').trim() })
    }, 30_000)
  }

  it('watchers are bounded and close with their work', async () => {
    let now = 1_000_000
    clock.now = () => now
    const ws = Array.from({ length: 41 }, inPlace)
    // Arming is all these need of git.
    const arms: Runner = async (_cmd, args) => ({ code: 0, stdout: `${args[1]}/.git\n`, stderr: '' })
    const ask = (w: { path: string }) => quietly(w.path, 'k', arms, async () => 0)
    // The class of a recursive watcher differs between macOS and Linux: taken from one.
    const probe = watch(tmp(), { recursive: true })
    probe.close()
    const closed = vi.spyOn(Object.getPrototypeOf(probe) as FSWatcher, 'close')
    for (const w of ws.slice(0, 40)) await ask(w)
    expect(openWatchers().sort()).toEqual(ws.slice(0, 40).map((w) => w.path).sort())
    // While all forty were asked in the last 30 s, one more gets none.
    now += 29_999
    await ask(ws[40]!)
    expect(openWatchers()).not.toContain(ws[40]!.path)
    // Asking the first again makes the second the least recently asked.
    await ask(ws[0]!)
    now += 1
    await ask(ws[40]!)
    expect(openWatchers().sort()).toEqual([ws[0], ...ws.slice(2)].map((w) => w!.path).sort())
    // The one that lost its place stopped watching.
    expect(closed).toHaveBeenCalledTimes(1)
    closed.mockRestore()

    // Closing drops the watcher and its saved answer: the next read computes again.
    const w = ws[3]!
    await quiet(w, spy())
    closeQuiet(w.path)
    expect(openWatchers()).not.toContain(w.path)
    expect(version(w.path)).toBeUndefined()
    const s = spy()
    await boxRanges(w.path, w.base, CHANGE, s.run)
    expect(s.spawns()).toBeGreaterThan(0)
  }, 120_000)
})
