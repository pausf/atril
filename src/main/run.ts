import { spawn } from 'node:child_process'

export interface RunResult {
  code: number
  stdout: string
  stderr: string
}

export interface RunOptions {
  cwd?: string
  env?: NodeJS.ProcessEnv
  /** Output may hold credentials: callers must not log it. */
  secret?: boolean
  /** Written to the child's stdin, which is then closed. */
  input?: string
  /** After this, the child is killed and the run resolves with code 124. */
  timeoutMs?: number
  /** What that kill sends; SIGKILL without it. */
  killSignal?: 'SIGTERM'
}

export type Runner = (cmd: string, args: string[], opts?: RunOptions) => Promise<RunResult>

// The only place in main that spawns a process. Argument array, never a shell.
export const run: Runner = (cmd, args, opts = {}) => {
  // W1209: under vitest a tmux call without its own socket (a timed-out test's late call) never reaches the person's server.
  if (cmd === 'tmux' && process.env['VITEST'] && args[0] !== '-L' && args[0] !== '-V') return Promise.reject(new Error('ATRIL_TMUX_SOCKET no está fijado en este test')) // i18n-ignore
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (r: RunResult): void => {
      if (settled) return
      settled = true
      resolve(r)
    }

    const child = spawn(cmd, args, { cwd: opts.cwd, env: opts.env, shell: false })
    // W1566: a letter can come cut in two pieces.
    child.stdout.setEncoding('utf8').on('data', (d: string) => (stdout += d))
    child.stderr.setEncoding('utf8').on('data', (d: string) => (stderr += d))
    // 'error' (ENOENT, EACCES) may fire without 'close': resolve here too.
    child.on('error', (err) => finish({ code: 127, stdout, stderr: stderr || err.message }))
    child.on('close', (code) => finish({ code: code ?? 1, stdout, stderr }))
    if (opts.input !== undefined) {
      // A child that exits without reading would otherwise raise EPIPE as an uncaught error.
      child.stdin.on('error', () => undefined)
      child.stdin.end(opts.input)
    }
    if (opts.timeoutMs !== undefined) {
      const timer = setTimeout(() => {
        child.kill(opts.killSignal ?? 'SIGKILL')
        finish({ code: 124, stdout, stderr })
      }, opts.timeoutMs)
      child.on('close', () => clearTimeout(timer))
      child.on('error', () => clearTimeout(timer))
    }
  })
}

/** W1790: how long a read that is asked over and over may take. */
export const READ_LIMIT_MS = 30_000
export class TooSlow extends Error {}

/**
 * `run` for those reads: one out of time throws, so half an answer is never taken for one.
 * SIGTERM, not SIGKILL: `git diff` holds index.lock while it refreshes, and only so does git remove it.
 */
export const reading = (run: Runner): Runner => async (cmd, args, opts) => {
  const r = await run(cmd, args, { timeoutMs: READ_LIMIT_MS, killSignal: 'SIGTERM', ...opts })
  if (r.code === 124) throw new TooSlow(`${cmd} ${args.join(' ')}`)
  return r
}

/** W1794: works, or projects, that a round reads at once. */
export const AT_ONCE = 4

/** W1793: whoever asks while a round goes gets that one's answer. */
export function oneRound<T>(read: () => Promise<T>): () => Promise<T> {
  let going: Promise<T> | undefined
  return () => (going ??= read().finally(() => (going = undefined)))
}
