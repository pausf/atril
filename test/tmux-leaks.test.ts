import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { killMine, killTmux, tmuxSock } from '../src/main/test-helpers'
import { sweep } from './tmux-leaks'

const start = (sock: string): void => void execFileSync('tmux', ['-L', sock, 'new-session', '-d', '-s', 'x', 'sleep', '300'])
const alive = (sock: string): boolean => {
  try {
    execFileSync('tmux', ['-L', sock, 'list-sessions'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const run = process.env['ATRIL_TEST_RUN']
const mine: string[] = []
afterEach(() => {
  if (run === undefined) delete process.env['ATRIL_TEST_RUN']
  else process.env['ATRIL_TEST_RUN'] = run
  for (const s of mine.splice(0)) killTmux(s)
})

describe('tmux leaks', () => {
  it('tmuxSock registers each name with the run', () => {
    const dir = mkdtempSync(join(tmpdir(), 'atril-test-run-'))
    process.env['ATRIL_TEST_RUN'] = dir
    const names = [tmuxSock(), tmuxSock()]
    expect(readFileSync(join(dir, 'sockets'), 'utf8').split('\n').filter(Boolean)).toEqual(names)
    rmSync(dir, { recursive: true })
  })

  it('the run fails on its own live socket and leaves others alone', () => {
    const dir = mkdtempSync(join(tmpdir(), 'atril-test-run-'))
    const [live, dead, foreign] = [tmuxSock(), tmuxSock(), tmuxSock()]
    mine.push(live!, foreign!)
    writeFileSync(join(dir, 'sockets'), `${live}\n${dead}\n`)
    start(live!)
    start(foreign!)

    let said = ''
    try {
      sweep(dir)
    } catch (e) {
      said = String(e)
    }
    expect(said).toContain(live)
    expect(said).not.toContain(dead)
    expect(said).not.toContain(foreign)
    expect(alive(live!)).toBe(false)
    expect(alive(foreign!)).toBe(true)
    expect(existsSync(dir)).toBe(false)

    const quiet = mkdtempSync(join(tmpdir(), 'atril-test-run-'))
    writeFileSync(join(quiet, 'sockets'), `${dead}\n`)
    expect(() => sweep(quiet)).not.toThrow()
    expect(alive(foreign!)).toBe(true)
  })

  it('a real run kills what a file forgot and fails on what escaped it', () => {
    const repo = join(import.meta.dirname, '..')
    const out = join(mkdtempSync(join(tmpdir(), 'atril-t-')), 'sock')
    const inner = (env: Record<string, string>): { code: number | null; said: string } => {
      const r = spawnSync('pnpm', ['-s', 'exec', 'vitest', 'run', '--config', 'test/leak-run/vitest.config.mts'], {
        cwd: repo,
        encoding: 'utf8',
        env: { ...process.env, ...env }
      })
      return { code: r.status, said: r.stdout + r.stderr }
    }

    // The file's own afterAll (test/setup.ts) kills a socket its test made and never killed: the run stays green.
    const forgot = inner({ LEAK_MODE: 'forgot', LEAK_OUT: out })
    const made = readFileSync(out, 'utf8')
    mine.push(made)
    expect(forgot.code).toBe(0)
    expect(alive(made)).toBe(false)

    // A registered server no file's sweep knows: the worker saw ATRIL_TEST_RUN, the teardown kills it and the run goes red.
    const sock = tmuxSock()
    mine.push(sock)
    const escaped = inner({ LEAK_MODE: 'escaped', LEAK_SOCK: sock })
    expect(escaped.code).not.toBe(0)
    expect(escaped.said).toContain(`still alive at the end (killed now): ${sock}`)
    expect(alive(sock)).toBe(false)
  }, 60_000)

  it('a server started after its test ended dies with the file', () => {
    const sock = tmuxSock()
    mine.push(sock)
    // The test's afterEach ran, then a pending tmux start from a timed-out test brought the server up.
    killTmux(sock)
    start(sock)
    killMine()
    expect(alive(sock)).toBe(false)
  })
})
