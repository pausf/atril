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
  /** After this, the child is killed with SIGKILL and the run resolves with code 124. */
  timeoutMs?: number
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
        child.kill('SIGKILL')
        finish({ code: 124, stdout, stderr })
      }, opts.timeoutMs)
      child.on('close', () => clearTimeout(timer))
      child.on('error', () => clearTimeout(timer))
    }
  })
}
