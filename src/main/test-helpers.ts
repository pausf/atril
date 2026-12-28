import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Runner } from './run'
import { vi } from 'vitest'
import { still, until } from '../../test/wait'

const made: string[] = []
export const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-t-')))
  made.push(d)
  return d
}
export const cleanTmp = (): void => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
}
export const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
  })

/** Real repo with one commit, registered in $ATRIL_HOME/repos.json. */
export function makeRegisteredRepo(home: string, id = 'demo'): string {
  const root = tmp()
  git(root, 'init', '-q')
  writeFileSync(join(root, 'a.txt'), 'x')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'init')
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id, path: root }] }))
  return root
}

// W1325: every name goes on this file's list (killMine) and the run's registry (test/tmux-leaks.ts sweeps it).
// W1210: the run's pid in the name lets the next run's setup reap what a killed run left.
const socks: string[] = []
export const tmuxSock = (): string => {
  const sock = `atril-test-${process.env['ATRIL_TEST_PID'] ?? process.pid}-${Math.random().toString(36).slice(2, 10)}`
  socks.push(sock)
  const run = process.env['ATRIL_TEST_RUN']
  if (run) appendFileSync(join(run, 'sockets'), `${sock}\n`)
  return sock
}
const pidAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM'
  }
}
/** W1210: kills the test servers of runs whose pid is gone, and those of `own`; old-format sockets are never touched. */
export function reapTestServers(own?: number): void {
  const dir = join(process.env['TMUX_TMPDIR'] ?? '/tmp', `tmux-${process.getuid?.() ?? 0}`)
  let names: string[]
  try {
    names = readdirSync(dir)
  } catch {
    return
  }
  for (const name of names) {
    const pid = Number(/^atril-test-(\d+)-/.exec(name)?.[1])
    if (!pid || (pid !== own && pidAlive(pid))) continue
    killTmux(name)
    // A killed server can leave its socket file behind.
    rmSync(join(dir, name), { force: true })
  }
}
export const killTmux = (sock: string): void => {
  try {
    execFileSync('tmux', ['-L', sock, 'kill-server'], { stdio: 'ignore', timeout: 5000 })
  } catch (e) {
    // No server; or one that does not answer, which would hang this run and every one after it.
    if ((e as NodeJS.ErrnoException).code === 'ETIMEDOUT') spawnSync('pkill', ['-9', '-f', `tmux -L ${sock} `])
  }
}
/** W1327: a pending tmux start of a timed-out test can bring a server up after its afterEach; the file's afterAll kills it. */
export const killMine = (): void => {
  for (const sock of socks.splice(0)) killTmux(sock)
}
export const tmuxOut = (sock: string, ...args: string[]): string =>
  execFileSync('tmux', ['-L', sock, ...args], { encoding: 'utf8' })

const SLEEP = ['sh', '-c', 'sleep 300']
/** Runner that records the agent argv tmux was given, and starts a harmless sleep instead of claude. */
export function agentSpy(run: Runner): { run: Runner; argvs: string[][] } {
  const argvs: string[][] = []
  const spy: Runner = (cmd, args, opts) => {
    // The agent starts in respawn-pane (after the session's options): capture it there, run SLEEP instead.
    if (cmd === 'tmux' && args.includes('respawn-pane')) {
      const at = args.indexOf('-c') + 2
      argvs.push(args.slice(at))
      return run(cmd, [...args.slice(0, at), ...SLEEP], opts)
    }
    return run(cmd, args, opts)
  }
  return { run: spy, argvs }
}

/**
 * W303–W305: a work on `feat/w` that started at origin/main (`base`), then origin/main gained `main.txt` (`onMain`
 * lines, `main`), and the work committed `own.txt` (`own` lines) and merged origin/main.
 */
export function workThatMergedMain(onMain: number, own: number): { root: string; path: string; base: string; main: string } {
  const root = tmp()
  git(root, 'init', '-q', '-b', 'main')
  writeFileSync(join(root, 'a.txt'), 'x\n')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'init')
  const bare = tmp()
  git(bare, 'init', '--bare', '-q', '-b', 'main')
  git(root, 'remote', 'add', 'origin', bare)
  git(root, 'push', '-q', 'origin', 'main')
  git(root, 'fetch', '-q', 'origin')
  const path = join(tmp(), 'wt')
  git(root, 'worktree', 'add', '-q', '--no-track', '-b', 'feat/w', path, 'origin/main')
  const base = git(path, 'rev-parse', 'HEAD').trim()
  const other = tmp()
  git(other, 'clone', '-q', bare, '.')
  writeFileSync(join(other, 'main.txt'), 'm\n'.repeat(onMain))
  git(other, 'add', '.')
  git(other, 'commit', '-q', '-m', 'landed elsewhere')
  git(other, 'push', '-q', 'origin', 'main')
  writeFileSync(join(path, 'own.txt'), 'o\n'.repeat(own))
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'own')
  git(path, 'fetch', '-q', 'origin')
  git(path, 'merge', '-q', '--no-edit', 'origin/main')
  return { root, path, base, main: git(root, 'rev-parse', 'origin/main').trim() }
}

/**
 * W1324: macOS arms fs.watch some time after watch() returns, and a write before that is never reported. Writes a
 * probe into `dir` until `seen` says the watcher reacted (at most 5 s), removes it, then waits until `calls` stops
 * moving for 400 ms (twice the burst's quiet wait), so the probe's own refreshes are over before the test writes.
 */
export async function untilWatched(dir: string, calls: () => number, poke?: (n: number) => void, every = 100): Promise<void> {
  mkdirSync(dir, { recursive: true })
  const probe = join(dir, '.watch-probe')
  const before = calls()
  // A debounced watcher needs `every` past its debounce, or each probe write restarts the wait.
  for (let n = 0; calls() === before && (n + 1) * every <= 5000; n++) {
    // W1328: a watcher that only reacts to a domain change gets a `poke` that makes one.
    if (poke) poke(n)
    else writeFileSync(probe, String(n))
    await still(every, 'the watch may not be armed yet')
  }
  if (!poke) rmSync(probe, { force: true })
  if (calls() === before) throw new Error(`no watcher answered in ${dir}`)
  for (let last = -1, n = 0; last !== calls(); n++) {
    if (n === 10) throw new Error(`the watcher in ${dir} never went quiet`)
    last = calls()
    await still(400, 'the end of a burst')
  }
}

/**
 * Real folder events on a held clock. A step does `write`, waits until an event of its own has started a burst's wait
 * again (W164: 200 ms or less), and only then moves the clock: a clock moved sooner would pass for a quiet folder.
 */
export function heldBursts(): { step: (write: () => void, ms: number) => Promise<void>; free: () => void } {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const timers = vi.spyOn(globalThis, 'setTimeout')
  const waits = (): number => timers.mock.calls.filter(([, ms]) => ms !== undefined && ms <= 200).length
  return {
    step: async (write, ms) => {
      const had = waits()
      write()
      await until(() => waits() > had)
      vi.advanceTimersByTime(ms)
    },
    free: () => {
      timers.mockRestore()
      vi.useRealTimers()
    }
  }
}
