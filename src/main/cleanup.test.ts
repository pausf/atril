import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemoveResult, WorkspaceRecord } from '../preload/api'
import { cleanTmp, git, killTmux, makeRegisteredRepo, tmp, tmuxOut, tmuxSock } from './test-helpers'
import { openWorktree, readRecords, removeWorkspace, writeRecords } from './workspaces'
import { readHistory } from './history'
import { createClosing, createSweeper, sweepMerged } from './cleanup'
import { run, type Runner } from './run'
import { turn, until } from '../../test/wait'

const SLEEP = ['sh', '-c', 'sleep 300']
let sock: string
let home: string
let repo: string

beforeEach(() => {
  sock = tmuxSock()
  home = tmp()
  process.env['ATRIL_TMUX_SOCKET'] = sock
  process.env['ATRIL_HOME'] = home
  repo = makeRegisteredRepo(home)
  git(repo, 'branch', '-M', 'main')
  writeFileSync(join(repo, '.gitignore'), 'node_modules\nout\nbocetos/\n')
  mkdirSync(join(repo, 'bocetos'))
  writeFileSync(join(repo, 'bocetos', 'same.html'), 'same')
  writeFileSync(join(repo, 'bocetos', 'diff.html'), 'mine')
  git(repo, 'add', '.gitignore')
  git(repo, 'commit', '-q', '-m', 'ignore')
  const bare = tmp()
  git(bare, 'init', '--bare', '-q', '-b', 'main')
  git(repo, 'remote', 'add', 'origin', bare)
  git(repo, 'push', '-q', 'origin', 'main')
  git(repo, 'fetch', '-q', 'origin')
})
afterEach(() => {
  killTmux(sock)
  delete process.env['ATRIL_TMUX_SOCKET']
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const close = (id: string): Promise<RemoveResult> => removeWorkspace(id)
const record = async (id: string): Promise<WorkspaceRecord | undefined> => (await readRecords()).find((r) => r.id === id)
const sessions = (): string[] => {
  try {
    return tmuxOut(sock, 'list-sessions', '-F', '#{session_name}').split('\n').filter(Boolean)
  } catch {
    return []
  }
}
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** A work on `branch` with one commit of its own; `landed` pushes it to origin/main; the record is marked merged. */
async function mergedWork(branch: string, opts: { landed?: boolean; state?: string } = {}): Promise<WorkspaceRecord> {
  const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: SLEEP })
  if (!('workspace' in r)) throw new Error(r.error)
  const ws = r.workspace
  writeFileSync(join(ws.path, `${branch.replace('/', '-')}.txt`), 'own\n')
  git(ws.path, 'add', '.')
  git(ws.path, 'commit', '-q', '-m', 'own')
  if (opts.landed !== false) git(ws.path, 'push', '-q', 'origin', 'HEAD:main')
  await writeRecords((await readRecords()).map((x) => (x.id === ws.id ? { ...x, merged: true as const } : x)))
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify({ state: opts.state ?? 'done' }))
  return ws
}

describe('merged cleanup', () => {
  it('works opened before the lock are locked at start', async () => {
    const done = await mergedWork('feat/done')
    const old = await openWorktree({ repoId: 'demo', branch: 'feat/old', agent: 'claude', argv: SLEEP })
    if (!('workspace' in old)) throw new Error(old.error)
    // Both as a work opened before W1416 left them.
    for (const p of [done.path, old.workspace.path]) git(repo, 'worktree', 'unlock', p)
    const calls: string[][] = []
    const spy: Runner = (cmd, args, o) => {
      if (cmd === 'git' && args.includes('worktree')) calls.push(args)
      return run(cmd, args, o)
    }
    const every = vi.spyOn(globalThis, 'setInterval').mockReturnValue(0 as never)
    try {
      // Its history line is written after the record goes: told once both are done, or it lands in the next test.
      const changed = vi.fn()
      createClosing({ before: async () => undefined, after: () => undefined, changed }, spy)
      await vi.waitFor(() => expect(changed).toHaveBeenCalled(), { timeout: 20_000 })
      expect(await record(done.id)).toBeUndefined()
    } finally {
      every.mockRestore()
    }
    expect(existsSync(done.path)).toBe(false)
    expect(git(repo, 'worktree', 'list', '--porcelain')).toContain('locked atril')
    // The sweep's close unlocked only once every lock had run.
    const firstUnlock = calls.findIndex((c) => c.includes('unlock'))
    const lastLock = calls.findLastIndex((c) => c.includes('lock'))
    expect(calls.slice(0, 2).every((c) => c.includes('lock'))).toBe(true)
    expect(lastLock).toBeLessThan(firstUnlock)
  }, 40_000)

  it('a merged clean work is removed, its session closed and its branch kept', async () => {
    const ws = await mergedWork('feat/done')
    const other = await openWorktree({ repoId: 'demo', branch: 'feat/live', agent: 'claude', argv: SLEEP })
    if (!('workspace' in other)) throw new Error(other.error)
    // Dependencies, build output and an ignored file the checkout has the same never keep a work.
    mkdirSync(join(ws.path, 'node_modules'))
    writeFileSync(join(ws.path, 'node_modules', 'x.js'), 'x')
    mkdirSync(join(ws.path, 'out'))
    writeFileSync(join(ws.path, 'out', 'y.js'), 'y')
    mkdirSync(join(ws.path, 'bocetos'))
    writeFileSync(join(ws.path, 'bocetos', 'same.html'), 'same')
    const pid = Number(tmuxOut(sock, 'display', '-p', '-t', ws.paneId, '#{pane_pid}').trim())
    const calls: string[][] = []
    const spy: Runner = (cmd, args, o) => {
      calls.push([cmd, ...args])
      return run(cmd, args, o)
    }

    await sweepMerged((id) => removeWorkspace(id, spy), undefined, spy)

    expect(existsSync(ws.path)).toBe(false)
    expect(git(repo, 'worktree', 'list')).not.toContain(ws.path)
    expect(git(repo, 'rev-parse', '--verify', 'refs/heads/feat/done').trim()).toMatch(/^[0-9a-f]{40}$/)
    expect(calls.some((c) => c.includes('worktree') && c.includes('remove') && !c.includes('--force'))).toBe(true)
    expect(calls.some((c) => c.includes('--force') || c.includes('-D') || (c.includes('branch') && c.includes('-d')))).toBe(false)
    expect(sessions()).toEqual([other.workspace.session])
    // SIGHUP from kill-session reaches the pane at once; its exit may take a moment.
    await until(() => !alive(pid))
    expect(await record(ws.id)).toBeUndefined()
    expect((await readHistory()).map((h) => h.branch)).toEqual(['feat/done'])
  })

  it('commits not in main keep the work with the reason', async () => {
    const ws = await mergedWork('feat/ahead', { landed: false })
    await sweepMerged(close)
    const kept = (await record(ws.id))?.kept
    expect(kept?.why).toBe('ahead')
    expect(kept?.detail).toContain('origin/main')
    expect(kept?.detail).toContain('own')
    expect(existsSync(ws.path)).toBe(true)
    expect(sessions()).toContain(ws.session)
  })

  it('uncommitted changes keep the work with the reason', async () => {
    const ws = await mergedWork('feat/dirty')
    writeFileSync(join(ws.path, 'a.txt'), 'changed')
    await sweepMerged(close)
    expect((await record(ws.id))?.kept).toEqual({ why: 'dirty', detail: ' M a.txt' })
    expect(existsSync(ws.path)).toBe(true)
    expect(sessions()).toContain(ws.session)
  })

  it('own ignored files keep the work with the reason', async () => {
    const ws = await mergedWork('feat/sketch')
    mkdirSync(join(ws.path, 'bocetos'))
    writeFileSync(join(ws.path, 'bocetos', 'same.html'), 'same')
    writeFileSync(join(ws.path, 'bocetos', 'diff.html'), 'ours')
    writeFileSync(join(ws.path, 'bocetos', 'new.html'), 'new')
    mkdirSync(join(ws.path, 'node_modules'))
    writeFileSync(join(ws.path, 'node_modules', 'x.js'), 'x')
    await sweepMerged(close)
    expect((await record(ws.id))?.kept).toEqual({ why: 'ignored', detail: 'bocetos/diff.html\nbocetos/new.html' })
    expect(existsSync(join(ws.path, 'bocetos', 'new.html'))).toBe(true)
  })

  it('a detached head keeps the work with the reason', async () => {
    const ws = await mergedWork('feat/detached')
    git(ws.path, 'checkout', '-q', '--detach')
    const sha = git(ws.path, 'rev-parse', 'HEAD').trim()
    await sweepMerged(close)
    expect((await record(ws.id))?.kept).toEqual({ why: 'detached', detail: `HEAD ${sha}` })
    expect(existsSync(ws.path)).toBe(true)
  })

  it('an active session keeps the work with the reason', async () => {
    const working = await mergedWork('feat/working', { state: 'working' })
    const asking = await mergedWork('feat/asking', { state: 'needs-you' })
    await sweepMerged(close)
    expect((await record(working.id))?.kept).toEqual({ why: 'session', detail: 'working' })
    expect((await record(asking.id))?.kept).toEqual({ why: 'session', detail: 'needs-you' })
    expect(sessions().sort()).toEqual([asking.session, working.session].sort())
    expect(existsSync(working.path)).toBe(true)

    // A paused agent is the person's own mark and keeps the work; a work with no session goes.
    const paused = await mergedWork('feat/paused')
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', paused.session), '')
    const gone = await mergedWork('feat/nosession', { state: 'working' })
    tmuxOut(sock, 'kill-session', '-t', `=${gone.session}`)
    await sweepMerged(close)
    expect((await record(paused.id))?.kept).toEqual({ why: 'session', detail: 'paused' })
    expect(await record(gone.id)).toBeUndefined()
  }, 60_000)

  it("a refused removal keeps the work with git's words", async () => {
    const ws = await mergedWork('feat/locked')
    // The first failing check wins: dirty and detached at once read as dirty.
    const both = await mergedWork('feat/both')
    git(both.path, 'checkout', '-q', '--detach')
    writeFileSync(join(both.path, 'a.txt'), 'changed')
    await sweepMerged(async (id) => (id === ws.id ? { error: 'git could not close it', detail: 'fatal: locked', fix: 'terminal' } : close(id)))
    expect((await record(ws.id))?.kept).toEqual({ why: 'failed', detail: 'git could not close it\nfatal: locked' })
    expect((await record(both.id))?.kept?.why).toBe('dirty')
  })

  it('the sweep leaves unmerged, in-place and missing works alone', async () => {
    const live = await openWorktree({ repoId: 'demo', branch: 'feat/open', agent: 'claude', argv: SLEEP })
    if (!('workspace' in live)) throw new Error(live.error)
    const base = live.workspace
    const { alive: _a, ...rec } = base
    void _a
    await writeRecords([
      ...(await readRecords()),
      { ...rec, id: 'inplace1', branch: 'feat/in', mode: 'in-place', path: repo, merged: true, session: 'atril-inplace1', kept: { why: 'dirty', detail: 'y' } },
      { ...rec, id: 'missing1', branch: 'feat/gone', path: join(home, 'wt', 'demo', 'gone'), merged: true, session: 'atril-missing1', kept: { why: 'dirty', detail: 'x' } }
    ])
    // A kept work whose folder went says so no more: W133's way out shows instead.
    const before = (await readRecords()).map((r) => (r.id === 'missing1' ? { ...r, kept: undefined } : r))
    expect(before.find((r) => r.id === 'inplace1')?.kept).toEqual({ why: 'dirty', detail: 'y' })
    const calls: string[][] = []
    const spy: Runner = (cmd, args, o) => {
      calls.push([cmd, ...args])
      return run(cmd, args, o)
    }
    const closed: string[] = []
    await sweepMerged(async (id) => (closed.push(id), { ok: true }), undefined, spy)
    expect(calls.filter((c) => c[0] === 'git')).toEqual([])
    expect(closed).toEqual([])
    expect(JSON.parse(JSON.stringify(await readRecords()))).toEqual(JSON.parse(JSON.stringify(before)))

    // With nothing gone, the file is not written again.
    const written = statSync(join(home, 'workspaces.json')).ino
    await sweepMerged(async () => ({ ok: true }), undefined, spy)
    expect(statSync(join(home, 'workspaces.json')).ino).toBe(written)

    // `only` narrows the sweep to one work.
    const a = await mergedWork('feat/one')
    const b = await mergedWork('feat/two')
    await sweepMerged(close, b.id)
    expect(await record(a.id)).toBeDefined()
    expect(await record(b.id)).toBeUndefined()
    expect(execFileSync('git', ['-C', repo, 'branch', '--list', 'feat/two'], { encoding: 'utf8' })).toContain('feat/two')
  })

  it('sweeps queue one after another', async () => {
    // W1211: the launch, a notice, the timer and a button may ask at once; two sweeps never overlap.
    const a = await mergedWork('feat/qa')
    const b = await mergedWork('feat/qb')
    const log: string[] = []
    // What it asks git about the second work: a sweep that does not wait for the first asks before the first is done.
    const spy: Runner = (cmd, args, o) => {
      if (args.includes(b.path)) log.push('asks for b')
      return run(cmd, args, o)
    }
    let afters = 0
    const sweep = createSweeper(async (id) => {
      log.push(`start ${id}`)
      await turn()
      log.push(`end ${id}`)
      return { ok: true }
    }, () => afters++, spy)
    await Promise.all([sweep(a.id), sweep(b.id)])
    expect(log.filter((l, i) => l !== log[i - 1])).toEqual([`start ${a.id}`, `end ${a.id}`, 'asks for b', `start ${b.id}`, `end ${b.id}`])
    expect(afters).toBe(2)
    // A sweep that throws still lets the next one run and still calls `after`.
    const failing = createSweeper(async () => {
      throw new Error('boom')
    }, () => afters++)
    await failing(a.id)
    expect(afters).toBe(3)
  })

  it('a record written while a work is removed survives', async () => {
    // The removal takes seconds on a real worktree; a work opened meanwhile must not lose its record.
    const ws = await mergedWork('feat/slow')
    const extra = { ...(await record(ws.id))!, id: 'written1', branch: 'feat/meanwhile', merged: undefined }
    const spy: Runner = async (cmd, args, o) => {
      if (cmd === 'git' && args.includes('worktree') && args.includes('remove')) await writeRecords([...(await readRecords()), extra])
      return run(cmd, args, o)
    }
    await sweepMerged((id) => removeWorkspace(id, spy), undefined, spy)
    expect(await record(ws.id)).toBeUndefined()
    expect((await record('written1'))?.branch).toBe('feat/meanwhile')
  })

  it('one work that cannot be read does not stop the sweep', async () => {
    const stuck = await mergedWork('feat/unreadable')
    mkdirSync(join(stuck.path, 'bocetos', 'locked'), { recursive: true })
    chmodSync(join(stuck.path, 'bocetos', 'locked'), 0o000)
    const clean = await mergedWork('feat/after')
    try {
      await sweepMerged(close)
      expect((await record(stuck.id))?.kept?.why).toBe('ignored')
      expect((await record(stuck.id))?.kept?.detail).toMatch(/EACCES/)
      expect(await record(clean.id)).toBeUndefined()
    } finally {
      chmodSync(join(stuck.path, 'bocetos', 'locked'), 0o755)
    }
  })
})
