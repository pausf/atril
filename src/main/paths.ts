import { homedir } from 'node:os'
import { join } from 'node:path'

/** The env override, else the person's real file — except under vitest, where a test that lost its
 * env (a timed-out test's late write) must fail instead of writing into the person's home. */
export function envPath(name: string, fallback: () => string): string {
  const value = process.env[name]
  if (value) return value
  if (process.env['VITEST']) throw new Error(`${name} no está fijado en este test`) // i18n-ignore
  return fallback()
}

/** The person's home, for the checks that must never let it leave (W243). */
// HOME first: os.homedir() reads the process-wide env, so a worker thread's own HOME (tests under Stryker) never reached it.
export const userHome = (): string => process.env['HOME'] || homedir()
/** AU29: whose disk a clean looks at; a test that forgets to say never reaches the person's. */
export function diskHome(): string {
  return envPath('ATRIL_DISK_HOME', userHome)
}
export const atrilHome = (): string => envPath('ATRIL_HOME', () => join(homedir(), '.atril'))
/** Where OpenBot writes its address; the variable is the one its own tools read. */
/** W1606: the pictures the person gives their agents, a folder for each work. */
export const givenDir = (): string => join(atrilHome(), 'given')

export function automationDir(): string {
  return envPath('OPENBOT_AUTOMATION_DIR', () => join(homedir(), 'Library/Application Support/OpenBot/automation'))
}
/** DC2: what turns the voice into words. */
export function modelsDir(): string {
  return join(atrilHome(), 'models')
}
/** Claude Code's own folder (skills, commands, plugins, settings); Atril only reads it. */
export const claudeDir = (): string => envPath('ATRIL_CLAUDE_DIR', () => join(homedir(), '.claude'))

// Packaged: electron-builder must copy resources/* to <resourcesPath>/ (extraResources).
// Dev and tests: src/main and out/main both sit two levels under the repo root.
export const resourcesDir = (): string =>
  process.versions.electron && !process.defaultApp ? process.resourcesPath : join(__dirname, '../../resources')

/** BT9: where an app of the person's may be installed. */
export function appDirs(): string[] {
  return ['/Applications', join(homedir(), 'Applications')]
}
