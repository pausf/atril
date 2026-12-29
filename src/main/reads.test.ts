import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RadarHit } from '../preload/api'
import { checkStuck } from './automations-checks'
import { sweepMerged } from './cleanup'
import { serveCode } from './code'
import { boxDiff, boxRanges, forgetPlans } from './flow/boxes'
import { clock, closeQuiet, openWatchers, quietly } from './flow/quiet'
import { createRedGreen } from './flow/redgreen'
import { readReview } from './flow/review'
import { qaReport } from './qa-report'
import { librettoCounts, librettoState } from './libretto'
import { radar, serveRadar } from './radar'
import { reading, TooSlow, type Runner, type RunOptions, type RunResult } from './run'
import { cleanTmp, tmp } from './test-helpers'
import { codeOf, panelBoxDiff, panelBoxes, readRecords } from './workspaces'
import { serveTrees } from './worktrees'
import { turn, until } from '../../test/wait'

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

const LIMIT = 30_000
const said = (stdout = '', code = 0): RunResult => ({ code, stdout, stderr: '' })
const LATE = said('half an ans', 124)

/** A git that answers what `answer` says, and remembers how it was asked. */
function double(answer: (args: string[]) => RunResult | Promise<RunResult> = () => said()) {
  const calls: { cmd: string; args: string[]; opts?: RunOptions }[] = []
  const runner: Runner = async (cmd, args, opts) => {
    calls.push({ cmd, args, ...(opts && { opts }) })
    return cmd === 'git' ? answer(args) : said('', 1)
  }
  const git = () => calls.filter((c) => c.cmd === 'git')
  return { runner, git, limits: () => git().map((c) => c.opts?.timeoutMs) }
}
const allLimited = (d: ReturnType<typeof double>): void => {
  expect(d.limits().length).toBeGreaterThan(0)
  expect(new Set(d.limits())).toEqual(new Set([LIMIT]))
}

const work = (id: string, path = `/nowhere/${id}`, over = {}) => ({ id, repoId: 'demo', branch: `b/${id}`, mode: 'worktree', path, baseCommit: 'x', agent: 'claude', session: `atril-${id}`, paneId: '%1', ...over })
const save = (...works: object[]): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: works }))
const saveRepos = (path: string): void => writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'demo', path }] }))
const served = (serve: (ipc: Parameters<typeof serveCode>[0]) => void) => {
  const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
  serve({ handle: (name, fn) => void handlers.set(name, fn as never) })
  return (name: string, ...args: unknown[]): Promise<unknown> => handlers.get(name)!(null, ...args)
}
const at = (args: string[]): string => args[args.indexOf('-C') + 1]!

it('what is asked each time a work is looked at has a time limit', async () => {
  const repo = join(home, 'repo')
  for (const [name, text] of [['idea', 'Queued: 2026-12-01\n\n# Idea\n\nx\n'], ['doing', '# Doing\n\n## Checklist\n\n- [x] one\n']] as const) {
    mkdirSync(join(repo, '.agents', 'changes', name), { recursive: true })
    writeFileSync(join(repo, '.agents', 'changes', name, 'proposal.md'), text)
  }
  saveRepos(repo)
  save()

  const review = double(() => LATE)
  await expect(readReview(repo, 'x', review.runner)).rejects.toBeInstanceOf(TooSlow)
  allLimited(review)
  const landed = double(() => LATE)
  await expect(readReview('/nowhere', 'x', landed.runner)).rejects.toBeInstanceOf(TooSlow)
  allLimited(landed)

  const ideas = double(() => LATE)
  await expect(librettoState(repo, ideas.runner)).rejects.toBeInstanceOf(TooSlow)
  allLimited(ideas)
  // How many there are is in the files: no repo waits for another's git.
  expect(await librettoCounts('demo')).toEqual({ none: false, queued: 1, inFlight: 1 })
})

it('a read that runs out of time is no answer', async () => {
  const d = double((args) => (args[0] === 'slow' ? LATE : said('no', 1)))
  const read = reading(d.runner)
  await expect(read('git', ['slow'])).rejects.toBeInstanceOf(TooSlow)
  await expect(read('git', ['slow', '--all'])).rejects.toThrow(new TooSlow('git slow --all'))
  expect(await read('git', ['fails'], { cwd: '/x' })).toEqual(said('no', 1))
  expect(d.git().map((c) => c.opts)).toEqual([
    { timeoutMs: LIMIT, killSignal: 'SIGTERM' },
    { timeoutMs: LIMIT, killSignal: 'SIGTERM' },
    { timeoutMs: LIMIT, killSignal: 'SIGTERM', cwd: '/x' }
  ])
  // Without the wrapper nothing has a limit.
  await d.runner('git', ['clone'])
  expect(d.git().at(-1)!.opts).toBeUndefined()
})

it('every read asked over and over has a time limit', async () => {
  const rec = work('aaaa0001')
  save(rec)

  const code = double()
  await served((ipc) => serveCode(ipc, async () => ({ path: rec.path, base: 'x' }), code.runner))('atril:code:list', rec.id)
  allLimited(code)

  const boxes = double()
  await panelBoxes(rec, undefined, boxes.runner)
  expect(await panelBoxDiff(rec, undefined, 0, 'a.ts', boxes.runner)).toBe('')
  allLimited(boxes)

  const radar = double()
  await served((ipc) => serveRadar(ipc, radar.runner, () => undefined))('atril:radar:get')
  allLimited(radar)

  const tests = double()
  await createRedGreen().tests(rec.id, tests.runner)
  allLimited(tests)

  const report = double(() => said('abc1234\n'))
  expect((await qaReport(rec.id, report.runner))!.head).toBe('abc1234')
  expect(report.git().map((c) => c.args)).toEqual([['-C', rec.path, 'rev-parse', '--short', 'HEAD']])
  allLimited(report)
  await expect(qaReport(rec.id, double(() => LATE).runner)).rejects.toBeInstanceOf(TooSlow)

  const based = double(() => LATE)
  save({ ...rec, baseRef: 'origin/main' })
  await expect(codeOf(rec.id, based.runner)).rejects.toBeInstanceOf(TooSlow)
  allLimited(based)
})

it('a watch whose git hangs is not kept', async () => {
  const d = double(() => LATE)
  const ask = () => quietly('/nowhere/w', 'k', reading(d.runner), async () => 'computed')
  expect(await ask()).toBe('computed')
  expect(await ask()).toBe('computed')
  expect(d.git()).toHaveLength(2)

  // Nor is one that git refuses: nothing is saved without it.
  const path = tmp()
  const refused = double(() => said('', 128))
  let computed = 0
  for (let i = 0; i < 2; i++) await quietly(path, 'k', refused.runner, async () => ++computed)
  expect([refused.git().length, computed]).toEqual([2, 2])
})

const changed = (args: string[]): RunResult => said(args.includes('--numstat') ? '1\t0\ta.ts\0' : args.includes('--name-status') ? 'M\0a.ts\0' : '', args.includes('rev-parse') || args.includes('grep') ? 1 : 0)

it('a work whose radar read takes too long keeps what was known', async () => {
  save(work('aaaa0001'), work('aaaa0002'))
  let slow = false
  const d = double((args) => (slow && at(args).endsWith('0001') && args.includes('--numstat') ? LATE : changed(args)))
  const told = vi.fn()
  const ask = served((ipc) => serveRadar(ipc, d.runner, told))
  const first = (await ask('atril:radar:get')) as Record<string, RadarHit[]>
  expect(first['aaaa0002']).toMatchObject([{ id: 'aaaa0001', files: ['a.ts'] }])
  slow = true
  expect(await ask('atril:radar:get')).toEqual(first)
  // Asked again in the next round, and what was never read counts as nothing.
  const before = d.git().length
  slow = false
  expect(await ask('atril:radar:get')).toEqual(first)
  expect(d.git().length).toBeGreaterThan(before)
  expect(told).not.toHaveBeenCalled()
  const never = served((ipc) => serveRadar(ipc, double((args) => (at(args).endsWith('0001') ? LATE : changed(args))).runner, told))
  expect(await never('atril:radar:get')).toEqual({ aaaa0001: [], aaaa0002: [] })
  // Only running out of time is put up with.
  const broken = double((args) => {
    if (args.includes('--numstat')) throw new Error('boom')
    return changed(args)
  })
  await expect(radar(broken.runner)).rejects.toThrow('boom')
})

it('the radar reads four works at a time and one round at a time', async () => {
  save(...Array.from({ length: 10 }, (_, i) => work(`aaaa000${i}`)))
  const waiting: { path: string; answer: () => void }[] = []
  let most = 0
  const d = double(
    (args) =>
      new Promise((done) => {
        const mine = { path: at(args), answer: () => (waiting.splice(waiting.indexOf(mine), 1), done(changed(args))) }
        waiting.push(mine)
        most = Math.max(most, new Set(waiting.map((w) => w.path)).size)
      })
  )
  const ask = served((ipc) => serveRadar(ipc, d.runner, () => undefined))
  let over = false
  const rounds = Promise.all([ask('atril:radar:get'), ask('atril:radar:get')]).finally(() => (over = true))
  while (!over) {
    await turn()
    waiting[0]?.answer()
  }
  const [one, two] = await rounds
  expect(two).toBe(one)
  expect(most).toBe(4)
  expect(d.git().filter((c) => c.args.includes('--numstat'))).toHaveLength(10)
})

/** `n` works with a folder and a git dir the watcher can watch; asks the radar until a round costs what `costs` says. */
async function quietRounds(n: number, costs: (paths: string[]) => string[]) {
  const paths = Array.from({ length: n }, () => tmp())
  for (const p of paths) mkdirSync(join(p, '.git'))
  save(...paths.map((p, i) => work(`bbbb00${String(i).padStart(2, '0')}`, p)))
  const d = double((args) => (args.includes('--git-common-dir') ? said(`${at(args)}/.git\n${at(args)}/.git\n`) : said()))
  // No answer grows old: only the watchers decide.
  clock.now = () => 1_000_000
  await radar(d.runner)
  const wanted = costs(paths).sort()
  await until(async () => {
    const before = d.git().length
    await radar(d.runner)
    return [...new Set(d.git().slice(before).map((c) => at(c.args)))].sort()
  }, (seen) => JSON.stringify(seen) === JSON.stringify(wanted))
  return { d, paths }
}

it('thirteen quiet works cost nothing on the second round', async () => {
  await quietRounds(13, () => [])
  expect(openWatchers()).toHaveLength(13)
})

it('a quiet work whose base moved is computed again', async () => {
  const { d, paths } = await quietRounds(1, () => [])
  save(work('bbbb0000', paths[0], { baseCommit: 'moved' }))
  await radar(d.runner)
  expect(d.git().filter((c) => c.args.includes('moved'))).not.toHaveLength(0)
})

it('past forty works only those without a watcher are computed again', async () => {
  await quietRounds(42, (paths) => paths.slice(40))
  expect(openWatchers()).toHaveLength(40)
})

it('what was known of a work that went is dropped', async () => {
  const [one, two] = [work('aaaa0001'), work('aaaa0002')]
  save(one, two)
  let slow = false
  const d = double((args) => (slow && at(args).endsWith('0001') ? LATE : changed(args)))
  const ask = served((ipc) => serveRadar(ipc, d.runner, () => undefined))
  await ask('atril:radar:get')
  save(two)
  await ask('atril:radar:get')
  save(one, two)
  slow = true
  expect(await ask('atril:radar:get')).toEqual({ aaaa0001: [], aaaa0002: [] })
})

it('what was known of a project or work that went is dropped from the worktrees', async () => {
  const { all, answer } = trees(2)
  let slow = false
  const d = double((args) => (slow && args.includes('list') ? LATE : answer(args)))
  const ask = served((ipc) => serveTrees(ipc, d.runner, () => undefined))
  const works = all.map((r) => r.work)
  expect(Object.keys((await ask('atril:ws:trees')) as object).sort()).toEqual(['aaaa0000', 'aaaa0001'])
  // The second project goes and comes back: it was never read since.
  save(works[0]!)
  await ask('atril:ws:trees')
  save(...works)
  slow = true
  expect(Object.keys((await ask('atril:ws:trees')) as object)).toEqual(['aaaa0000'])
  // A work closed while its project cannot be read is not told either.
  save(works[1]!)
  expect(await ask('atril:ws:trees')).toEqual({})
  // Nor is what a project had before it was taken off the list.
  slow = false
  save(...works)
  await ask('atril:ws:trees')
  const listed = all.map((r) => ({ id: r.id, path: r.repo }))
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: listed.slice(0, 1) }))
  await ask('atril:ws:trees')
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: listed }))
  slow = true
  expect(Object.keys((await ask('atril:ws:trees')) as object)).toEqual(['aaaa0000'])
})

/** A repo with one work and one worktree of it that has a change of its own; git is `answer`. */
function trees(repos = 1) {
  const all = Array.from({ length: repos }, (_, i) => {
    const repo = tmp()
    const tree = join(repo, '.trees', 'mine')
    mkdirSync(join(tree, '.agents', 'changes', 'idea'), { recursive: true })
    writeFileSync(join(tree, '.git'), 'gitdir: /nowhere\n')
    writeFileSync(join(tree, '.agents', 'changes', 'idea', 'tasks.md'), '- [x] one\n- [ ] two\n')
    return { id: `r${i}`, repo, tree, work: work(`aaaa000${i}`, join(repo, 'w'), { repoId: `r${i}` }) }
  })
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: all.map((r) => ({ id: r.id, path: r.repo })) }))
  save(...all.map((r) => r.work))
  mkdirSync(join(home, 'worktrees'), { recursive: true })
  for (const r of all) writeFileSync(join(home, 'worktrees', r.work.session), '10 mine\n')
  const answer = (args: string[]): RunResult => {
    const repo = all.find((r) => at(args).startsWith(r.repo))!
    if (args.includes('list')) return said(`worktree ${repo.tree}\nHEAD abc\nbranch refs/heads/mine\n`)
    return said(args.includes('ls-files') ? '.agents/changes/idea/tasks.md\0' : '')
  }
  return { all, answer }
}

it('a project whose git takes too long keeps its worktrees', async () => {
  const { all, answer } = trees()
  let slow = ''
  const d = double((args) => (args.includes(slow) ? LATE : answer(args)))
  const ask = served((ipc) => serveTrees(ipc, d.runner, () => undefined))
  const known = await ask('atril:ws:trees')
  expect(known).toMatchObject({ aaaa0000: [{ path: all[0]!.tree, name: 'idea', closed: 1, total: 2 }] })
  // The list, the dates and what one of them changed.
  for (slow of ['list', 'log', 'diff']) expect(await ask('atril:ws:trees')).toEqual(known)
  allLimited(d)
  slow = 'list'
  expect(await served((ipc) => serveTrees(ipc, d.runner, () => undefined))('atril:ws:trees')).toEqual({})
  // A change that cannot be read for another reason costs its name, not the worktree.
  const broken = double((args) => {
    if (args.includes('diff')) throw new Error('boom')
    return answer(args)
  })
  expect(await served((ipc) => serveTrees(ipc, broken.runner, () => undefined))('atril:ws:trees')).toMatchObject({ aaaa0000: [{ name: 'mine' }] })
})

it('the worktrees of four projects are read at a time and one round at a time', async () => {
  const { answer } = trees(6)
  const waiting: (() => void)[] = []
  let lists = 0
  const d = double(
    (args) =>
      new Promise((done) => {
        if (!args.includes('list')) return done(answer(args))
        lists++
        waiting.push(() => done(answer(args)))
      })
  )
  const ask = served((ipc) => serveTrees(ipc, d.runner, () => undefined))
  let over = false
  const rounds = Promise.all([ask('atril:ws:trees'), ask('atril:ws:trees')]).finally(() => (over = true))
  while (lists < 4) await turn()
  for (let i = 0; i < 20; i++) await turn()
  expect(lists).toBe(4)
  while (!over) {
    waiting.shift()?.()
    await turn()
  }
  const [one, two] = await rounds
  expect(two).toBe(one)
  expect(lists).toBe(6)
  // Once it has ended, the next one asks again.
  const next = ask('atril:ws:trees')
  while (lists < 10) await turn()
  over = false
  void next.finally(() => (over = true))
  while (!over) {
    waiting.shift()?.()
    await turn()
  }
})

it('a merged work whose git hangs is left as it was and the rest are swept', async () => {
  const [hung, fine] = [tmp(), tmp()]
  saveRepos(tmp())
  save(work('aaaa0001', hung, { merged: true }), work('aaaa0002', fine, { merged: true }))
  const d = double((args) => {
    if (at(args) === hung && args.includes('status')) return LATE
    return said(args.includes('rev-parse') ? 'abc\n' : '')
  })
  const close = vi.fn(async () => ({ ok: true as const }))
  await sweepMerged(close, undefined, d.runner)
  expect(close.mock.calls).toEqual([['aaaa0002']])
  // Their repo's default branch is fetched once for both.
  expect(d.git().filter((c) => c.args.includes('fetch'))).toHaveLength(1)
  expect((await readRecords())[0]).not.toHaveProperty('kept')
  const reads = d.git().filter((c) => at(c.args) === hung)
  expect(new Set(reads.map((c) => c.opts?.timeoutMs))).toEqual(new Set([LIMIT]))
})

it('commits that take too long to read are said as unread', async () => {
  const d = double(() => LATE)
  const out = await checkStuck([work('aaaa0001') as never], { run: d.runner, stateOf: async () => null })
  expect(out.unread).toHaveLength(1)
  allLimited(d)
  // git is left to clean up after itself.
  expect(d.git()[0]!.opts).toMatchObject({ killSignal: 'SIGTERM' })
})

/** A work whose only box was closed by a commit: the panel lists that range once and keeps it. */
function closedBox() {
  const path = tmp()
  const dir = join(path, '.agents', 'changes', 'c')
  mkdirSync(dir, { recursive: true })
  const proposal = '## Checklist\n\n- [x] one\n'
  writeFileSync(join(dir, 'proposal.md'), proposal)
  const sha = 'a'.repeat(40)
  let slow = true
  const runner = reading(
    double((args) => {
      const committed = args.includes(sha) && args.includes('--numstat')
      if (committed && slow) return LATE
      if (args.includes('--numstat')) return said('1\t0\ta.ts\0')
      if (args.includes('--name-status')) return said('M\0a.ts\0')
      if (args.includes('log')) return said(`${sha}\n`)
      if (args.includes('show')) return said(args.at(-1)!.startsWith(`${sha}:`) ? proposal : '')
      if (args.includes('diff')) return said('the diff')
      return said(args.includes('HEAD') ? 'head\n' : '', args.includes('--git-common-dir') ? 1 : 0)
    }).runner
  )
  return { path, runner, heal: () => void (slow = false) }
}

it('a listing of a closed box that took too long is asked again', async () => {
  const w = closedBox()
  forgetPlans(w.path)
  await expect(boxRanges(w.path, 'base', 'c', w.runner)).rejects.toBeInstanceOf(TooSlow)
  await expect(boxDiff(w.path, 'base', 'c', 0, 'a.ts', w.runner)).rejects.toBeInstanceOf(TooSlow)
  w.heal()
  expect(await boxDiff(w.path, 'base', 'c', 0, 'a.ts', w.runner)).toBe('the diff')
  expect((await boxRanges(w.path, 'base', 'c', w.runner)).boxes[0]!.files).toMatchObject([{ path: 'a.ts' }])
})

it('a listing of a box diff that took too long is asked again', async () => {
  const w = closedBox()
  await expect(boxDiff(w.path, 'base', 'c', 0, 'a.ts', w.runner)).rejects.toBeInstanceOf(TooSlow)
  w.heal()
  expect(await boxDiff(w.path, 'base', 'c', 0, 'a.ts', w.runner)).toBe('the diff')
})

it('a watch is armed under the limit whoever opens it', async () => {
  const d = double()
  await quietly('/nowhere/w', 'k', d.runner, async () => 'computed')
  allLimited(d)
})

/** One merged work; git is `answer`. */
async function sweep(answer: (args: string[]) => RunResult) {
  const path = tmp()
  saveRepos(tmp())
  save(work('aaaa0001', path, { merged: true }))
  const d = double(answer)
  const close = vi.fn(async () => ({ ok: true as const }))
  await sweepMerged(close, undefined, d.runner)
  return { d, close, record: (await readRecords())[0]! }
}

it('a slow list of ignored files is not said as ignored files', async () => {
  const { close, record } = await sweep((args) => (args.includes('ls-files') ? LATE : said(args.includes('rev-parse') ? 'abc\n' : '')))
  expect(close).not.toHaveBeenCalled()
  expect(record).not.toHaveProperty('kept')
})

it('a default branch that takes too long to read ends the sweep for that work', async () => {
  const { d, close, record } = await sweep((args) => (args.includes('symbolic-ref') ? LATE : said(args.includes('rev-parse') ? 'abc\n' : '')))
  expect(close).not.toHaveBeenCalled()
  expect(record).not.toHaveProperty('kept')
  const limits = d.git().map((c) => c.opts?.timeoutMs)
  expect(limits).toEqual([LIMIT, 15_000, LIMIT])
})

it('a fetch out of time leaves the default branch as last fetched', async () => {
  const { close } = await sweep((args) => (args.includes('fetch') ? LATE : said(args.includes('rev-parse') ? 'abc\n' : '')))
  expect(close.mock.calls).toEqual([['aaaa0001']])
})

it('a repo with no default branch keeps the work and says so', async () => {
  const { close, record } = await sweep((args) => said('', args.includes('rev-parse') ? 1 : 0))
  expect(close).not.toHaveBeenCalled()
  expect(record).toMatchObject({ kept: { why: 'ahead' } })
})

it('a sweep that fails for another reason than time says so', async () => {
  const failing = sweep((args) => {
    if (args.includes('status')) throw new Error('boom')
    return said(args.includes('rev-parse') ? 'abc\n' : '')
  })
  await expect(failing).rejects.toThrow('boom')
})
