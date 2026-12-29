import { mkdirSync, watch, writeFileSync, type FSWatcher } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FlowStage } from '../../preload/api'
import { run } from '../run'
import { cleanTmp, git, tmp, untilWatched } from '../test-helpers'
import { createFlowHub, watchFlow, type FlowWatcher } from './watch'
import { still, until } from '../../../test/wait'

let watcher: FlowWatcher | undefined
let beside: FSWatcher | undefined
afterEach(() => {
  beside?.close()
  beside = undefined
  watcher?.close()
  watcher = undefined
  cleanTmp()
})

function repo(): { path: string; base: string } {
  const path = tmp()
  git(path, 'init', '-q')
  writeFileSync(join(path, 'a.txt'), 'x')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'init')
  return { path, base: git(path, 'rev-parse', 'HEAD').trim() }
}

/** The events are real and the clock is held: an armed watcher must tell within `ms` of its own time. */
async function tellsWithin(ms: number, write: () => void, got: () => boolean): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  write()
  await until(() => {
    if (vi.getTimerCount()) vi.advanceTimersByTime(ms)
    expect(vi.getTimerCount(), `still waiting after ${ms} ms`).toBe(0)
    return got()
  })
}
afterEach(() => void vi.useRealTimers())

describe('watchFlow', () => {
  it('file change updates the stage', async () => {
    const { path, base } = repo()
    const dir = join(path, '.agents', 'changes', 'c')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [ ] a\n')
    let got: FlowStage | undefined
    let calls = 0
    watcher = await watchFlow({ path, baseCommit: base, run, onChange: (s) => ((got = s), calls++) })
    // W1324: macOS arms the watch late; a probe in the change folder moves its mtime, so the watcher answers.
    await untilWatched(dir, () => calls, undefined, 700)
    await tellsWithin(1000, () => writeFileSync(join(dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [x] a\n'), () => got?.stage === 'done')
  })

  it('agents dir appearing leaves sin libretto', async () => {
    const { path, base } = repo()
    let got: FlowStage | undefined
    watcher = await watchFlow({ path, baseCommit: base, run, onChange: (s) => (got = s) })
    // W1324: it only answers to `.agents`, so another watch of the folder, begun later, says when both are armed: macOS has one stream for all.
    let heard = 0
    beside = watch(path, () => heard++)
    await untilWatched(path, () => heard)
    const dir = join(path, '.agents', 'changes', 'c')
    const write = (): void => {
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'proposal.md'), '# c\n')
    }
    await tellsWithin(1000, write, () => got?.change === 'c')
    expect(got).toMatchObject({ stage: 'intake', change: 'c' })
  })
})

describe('a work that sits on another', () => {
  it('never tells the change it started with', async () => {
    const { path } = repo()
    const below = join(path, '.agents', 'changes', 'below')
    mkdirSync(below, { recursive: true })
    writeFileSync(join(below, 'proposal.md'), '## Checklist\n- [x] a\n')
    git(path, 'add', '.')
    git(path, 'commit', '-q', '-m', 'below')
    // With no change of its own, each reading ends by counting the commits.
    let read = 0
    const counted: typeof run = async (cmd, args, opts) => {
      const r = await run(cmd, args, opts)
      if (args.includes('rev-list')) read++
      return r
    }
    const told: FlowStage[] = []
    watcher = await watchFlow({ path, baseCommit: git(path, 'rev-parse', 'HEAD').trim(), on: {}, run: counted, onChange: (s) => told.push(s) })
    await untilWatched(below, () => read, undefined, 700)
    expect(told).toEqual([])

    const mine = join(path, '.agents', 'changes', 'mine')
    const write = (): void => {
      mkdirSync(mine, { recursive: true })
      writeFileSync(join(mine, 'proposal.md'), '# mine\n')
    }
    await tellsWithin(1000, write, () => told.length > 0)
    expect(told[0]).toEqual({ stage: 'intake', change: 'mine', others: [] })
  })
})

describe('createFlowHub', () => {
  it('every asked work keeps telling its step until it is forgotten', async () => {
    const works = Object.fromEntries(
      ['a', 'b'].map((id) => {
        const { path, base } = repo()
        const dir = join(path, '.agents', 'changes', 'c')
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [ ] a\n')
        return [id, { path, baseCommit: base, dir }]
      })
    )
    const told: Record<string, FlowStage[]> = { a: [], b: [] }
    const hub = createFlowHub({ run, find: async (id) => works[id], emit: (id, s) => told[id]!.push(s) })
    try {
      // The rows ask for every work; then the person opens one, and then none.
      for (const id of ['a', 'b', 'a', null]) await hub.select(id)
      for (const id of ['a', 'b']) await untilWatched(works[id]!.dir, () => told[id]!.length, undefined, 700)
      const done = (id: string): FlowStage | undefined => told[id]!.find((s) => s.stage === 'done')
      writeFileSync(join(works['b']!.dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [x] a\n')
      await until(() => done('b'))

      hub.forget('a')
      const before = told['a']!.length
      writeFileSync(join(works['a']!.dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [x] a\n')
      await still(1200, 'a forgotten work has no watcher left to wait for')
      expect(told['a']).toHaveLength(before)
    } finally {
      hub.forget('a')
      hub.forget('b')
    }
  })
})
