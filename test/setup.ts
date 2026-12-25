import { afterAll } from 'vitest'
import { killMine } from '../src/main/test-helpers'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Whatever a test file leaves in the temp folder goes with it: thousands of runs had filled the disk (25 dec).
// The first folder is remembered, as a worker that runs a second file would nest one in the other.
process.env['ATRIL_TEST_TMP'] ??= tmpdir()
const scratch = mkdtempSync(join(process.env['ATRIL_TEST_TMP'], 'atril-test-'))
process.env['TMPDIR'] = scratch
afterAll(() => rmSync(scratch, { recursive: true, force: true, maxRetries: 3 }))

// One Claude config per test file: parallel files writing trust into a shared file raced (review, 9 nov).
process.env['ATRIL_CLAUDE_JSON'] = join(tmpdir(), `atril-test-claude-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
// A test that never sets its own home still gets a temporary one; a test whose env is gone
// (deleted by afterEach while its work is still running) hits envPath's error instead (W42).
process.env['ATRIL_HOME'] = join(tmpdir(), `atril-test-home-${process.pid}-${Math.random().toString(36).slice(2)}`)
// W1402: Atril's hook asks `libretto guard` about git/gh/rm commands; in tests a silent one answers `guard`, never
// the person's own CLI (its push rule reads the forge). A test that wants a verdict puts its own fake first.
const guardBin = join(tmpdir(), `atril-test-libretto-${process.pid}-${Math.random().toString(36).slice(2)}`)
mkdirSync(guardBin, { recursive: true })
// Every other subcommand goes on to the next libretto on PATH, if any (the real-init test looks for one).
writeFileSync(join(guardBin, 'libretto'), `#!/bin/sh\n[ "$1" = guard ] && { cat >/dev/null; exit 0; }\nPATH=$(printf %s "$PATH" | tr : '\\n' | grep -vxF '${guardBin}' | paste -sd: -) exec libretto "$@"\n`)
chmodSync(join(guardBin, 'libretto'), 0o755)
process.env['PATH'] = `${guardBin}:${process.env['PATH'] ?? ''}`
afterAll(() => rmSync(guardBin, { recursive: true, force: true }))

// A test that forgets its fake `claude` meets this refusal instead of the real one, which spends quota (11 nov).
// Tests that need a fake put their own folder first, as before.
const refuse = join(tmpdir(), `atril-test-no-claude-${process.pid}`)
mkdirSync(refuse, { recursive: true })
writeFileSync(join(refuse, 'claude'), '#!/bin/sh\necho "the real claude is refused in tests: put a fake first on PATH" >&2\nexit 97\n')
chmodSync(join(refuse, 'claude'), 0o755)
process.env['PATH'] = `${refuse}:${process.env['PATH'] ?? ''}`

// W1327: kill this file's tmux servers when it ends, even one a timed-out test started after its afterEach.
afterAll(killMine)

// Chromium's answers with a promise and jsdom has none: an effect that returned it took the whole window down (25 dec).
if (typeof Element !== 'undefined') Element.prototype.scrollIntoView = (() => Promise.resolve()) as unknown as Element['scrollIntoView']

// A busy Mac takes more than Testing Library's 1 s to paint the whole App; a real miss still fails, 4 s later.
if (typeof document !== 'undefined') (await import('@testing-library/dom')).configure({ asyncUtilTimeout: 5000 })
