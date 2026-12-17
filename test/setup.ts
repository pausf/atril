import { afterAll } from 'vitest'
import { killMine } from '../src/main/test-helpers'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// One Claude config per test file: parallel files writing trust into a shared file raced (review, 9 nov).
process.env['ATRIL_CLAUDE_JSON'] = join(tmpdir(), `atril-test-claude-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
// A test that never sets its own home still gets a temporary one; a test whose env is gone
// (deleted by afterEach while its work is still running) hits envPath's error instead (W42).
process.env['ATRIL_HOME'] = join(tmpdir(), `atril-test-home-${process.pid}-${Math.random().toString(36).slice(2)}`)

// A test that forgets its fake `claude` meets this refusal instead of the real one, which spends quota (11 nov).
// Tests that need a fake put their own folder first, as before.
const refuse = join(tmpdir(), `atril-test-no-claude-${process.pid}`)
mkdirSync(refuse, { recursive: true })
writeFileSync(join(refuse, 'claude'), '#!/bin/sh\necho "the real claude is refused in tests: put a fake first on PATH" >&2\nexit 97\n')
chmodSync(join(refuse, 'claude'), 0o755)
process.env['PATH'] = `${refuse}:${process.env['PATH'] ?? ''}`

// W1327: kill this file's tmux servers when it ends, even one a timed-out test started after its afterEach.
afterAll(killMine)
