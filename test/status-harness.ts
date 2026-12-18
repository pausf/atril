import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, vi } from 'vitest'
import type { WorkspaceView } from '../src/preload/api'
import { hooksSettings } from '../src/main/agent'
import type { Runner } from '../src/main/run'
import { cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from '../src/main/test-helpers'

export let sock: string
export let home: string

/** Each status test gets its own tmux socket and ATRIL_HOME, and fresh modules (status.ts keeps module state). */
export function useStatus(): void {
  beforeEach(() => {
    sock = tmuxSock()
    home = tmp()
    process.env['ATRIL_TMUX_SOCKET'] = sock
    process.env['ATRIL_HOME'] = home
    vi.resetModules()
  })
  afterEach(() => {
    killTmux(sock)
    delete process.env['ATRIL_TMUX_SOCKET']
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })
}

export const SLEEP = ['sh', '-c', 'sleep 300']

export const hookCommand = (event: string): string => hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''

// Claude closes the hook's stdin; a tmux pane's stdin is a tty, so the test closes it too.
export const runHooks = (...events: string[]): string[] => [
  'sh',
  '-c',
  events.map((e) => `${hookCommand(e)} </dev/null`).join('; ') + '; sleep 300'
]

export async function open(argv: string[], branch = 'feat/x'): Promise<WorkspaceView> {
  makeRegisteredRepo(home)
  const { openWorktree } = await import('../src/main/workspaces')
  const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv })
  if (!('workspace' in r)) throw new Error(r.error)
  return r.workspace
}

export async function until<T>(read: () => Promise<T> | T, done: (v: T) => boolean, ms = 3000): Promise<T> {
  const end = Date.now() + ms
  let v = await read()
  while (!done(v) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 25))
    v = await read()
  }
  return v
}

export const setHook = (session: string, state: string): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state, at: 1 }))
}

export const say = (session: string, state: string, text?: string): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state, at: 1, blocks: 0, ...(text !== undefined && { text }) }))
}

export const kill = (ws: WorkspaceView): void => void execFileSync('tmux', ['-L', sock, 'kill-session', '-t', ws.session])

// tmux is read through a one-second snapshot: refresh until the pass has seen what changed.
export const settle = (status: { refresh(): Promise<void> }, calls: () => number, n: number): Promise<number> =>
  until(async () => (await status.refresh(), calls()), (c) => c >= n)

/** Records every tmux send-keys and paste so "nothing was sent" is observed, not assumed. */
export async function spied(): Promise<{ run: Runner; sent: string[][] }> {
  const { run } = await import('../src/main/run')
  const sent: string[][] = []
  return { sent, run: (cmd, args, opts) => ((args.includes('send-keys') || args.includes('paste-buffer')) && sent.push(args.slice(2)), run(cmd, args, opts)) }
}

export const wait = (session: string, body: object): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify({ state: 'needs-you', at: 1, blocks: 0, ...body }))
}

export const q = (question: string, labels: string[], multiSelect = false) => ({ question, header: question, multiSelect, options: labels.map((label) => ({ label, description: '' })) })

export const NOT_WAITING = { error: 'Ese agente ya no está esperando una respuesta.' }

export const FAST = { tries: 20, every: 50 }

export const NO_OPTION = { error: 'Esa opción ya no existe.' }
