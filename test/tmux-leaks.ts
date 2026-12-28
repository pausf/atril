import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { killTmux, reapTestServers } from '../src/main/test-helpers'

const answers = (sock: string): boolean => {
  try {
    execFileSync('tmux', ['-L', sock, 'list-sessions'], { stdio: 'ignore', timeout: 5000 })
    return true
  } catch (e) {
    // One that is there and says nothing is alive too.
    return (e as NodeJS.ErrnoException).code === 'ETIMEDOUT'
  }
}

/** W1326: kills every server this run registered that still answers, then fails naming them; no other socket is touched. */
export function sweep(dir: string): void {
  const file = join(dir, 'sockets')
  const names = existsSync(file) ? [...new Set(readFileSync(file, 'utf8').split('\n').filter(Boolean))] : []
  const leaked = names.filter(answers)
  leaked.forEach(killTmux)
  rmSync(dir, { recursive: true, force: true })
  if (leaked.length) throw new Error(`tmux servers this run started were still alive at the end (killed now): ${leaked.join(', ')}`)
}

export default function setup(): () => void {
  // W1210: workers name their sockets after this run's pid; a run killed before its teardown is reaped here, by the next.
  process.env['ATRIL_TEST_PID'] = String(process.pid)
  reapTestServers()
  const dir = mkdtempSync(join(tmpdir(), 'atril-test-run-'))
  process.env['ATRIL_TEST_RUN'] = dir
  return () => sweep(dir)
}
