import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FlowStage } from '../../preload/api'
import { run } from '../run'
import { cleanTmp, git, tmp, untilWatched } from '../test-helpers'
import { createFlowHub, watchFlow, type FlowWatcher } from './watch'
import { still, until } from '../../../test/wait'

let watcher: FlowWatcher | undefined
afterEach(() => {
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
    await tellsWithin(1000, () => writeFileSync(join(dir, 'proposal.md'), '## Approach\n\n## Checklist\n- [x] a\n'), () => got?.stage === 'terminado')
  })

  it('agents dir appearing leaves sin libretto', async () => {
    const { path, base } = repo()
    let got: FlowStage | undefined
    watcher = await watchFlow({ path, baseCommit: base, run, onChange: (s) => (got = s) })
    const dir = join(path, '.agents', 'changes', 'c')
    const write = (): void => {
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'proposal.md'), '# c\n')
    }
    await tellsWithin(1000, write, () => got?.change === 'c')
    expect(got).toMatchObject({ stage: 'entrada', change: 'c' })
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
      const done = (id: string): FlowStage | undefined => told[id]!.find((s) => s.stage === 'terminado')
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
