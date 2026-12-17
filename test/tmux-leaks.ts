import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const answers = (sock: string): boolean => {
  try {
    execFileSync('tmux', ['-L', sock, 'list-sessions'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** W1326: kills every server this run registered that still answers, then fails naming them; no other socket is touched. */
export function sweep(dir: string): void {
  const file = join(dir, 'sockets')
  const names = existsSync(file) ? [...new Set(readFileSync(file, 'utf8').split('\n').filter(Boolean))] : []
  const leaked = names.filter(answers)
  for (const sock of leaked) {
    try {
      execFileSync('tmux', ['-L', sock, 'kill-server'], { stdio: 'ignore' })
    } catch {
      /* it ended between the check and the kill */
    }
  }
  rmSync(dir, { recursive: true, force: true })
  if (leaked.length) throw new Error(`tmux servers this run started were still alive at the end (killed now): ${leaked.join(', ')}`)
}

export default function setup(): () => void {
  const dir = mkdtempSync(join(tmpdir(), 'atril-test-run-'))
  process.env['ATRIL_TEST_RUN'] = dir
  return () => sweep(dir)
}
