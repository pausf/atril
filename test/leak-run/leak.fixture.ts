import { execFileSync } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { it } from 'vitest'
import { tmuxSock } from '../../src/main/test-helpers'

const start = (sock: string): void => void execFileSync('tmux', ['-L', sock, 'new-session', '-d', '-s', 'x', 'sleep', '300'])

// LEAK_MODE=forgot: a test made a socket and never killed it. LEAK_MODE=escaped: a server the file's sweep cannot see.
it('leaves a tmux server behind', () => {
  if (process.env['LEAK_MODE'] === 'forgot') {
    const sock = tmuxSock()
    writeFileSync(process.env['LEAK_OUT']!, sock)
    start(sock)
  } else {
    const sock = process.env['LEAK_SOCK']!
    appendFileSync(join(process.env['ATRIL_TEST_RUN']!, 'sockets'), `${sock}\n`)
    start(sock)
  }
})
