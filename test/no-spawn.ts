import { createRequire, syncBuiltinESMExports } from 'node:module'

// W1322: the unit project never starts a process; one that does belongs in SLOW, where it can take its time.
const childProcess = createRequire(import.meta.url)('node:child_process') as Record<string, unknown>
for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'])
  childProcess[name] = () => {
    throw new Error(`this test file starts a process (${name}): add it to SLOW in vitest.config.ts`)
  }
syncBuiltinESMExports()
