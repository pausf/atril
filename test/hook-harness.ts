import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach } from 'vitest'
import { hooksSettings } from '../src/main/agent'
import { cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from '../src/main/test-helpers'
import { openWorktree } from '../src/main/workspaces'
import { until } from './wait'

export let sock: string
export let home: string
let n = 0

/** Each hook test gets its own tmux socket and ATRIL_HOME with a registered repo; fireIn runs the real hook in a fresh workspace there. */
export function useHook(): void {
  beforeEach(() => {
    sock = tmuxSock()
    home = tmp()
    process.env['ATRIL_TMUX_SOCKET'] = sock
    process.env['ATRIL_HOME'] = home
    makeRegisteredRepo(home)
  })
  afterEach(() => {
    killTmux(sock)
    delete process.env['ATRIL_TMUX_SOCKET']
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })
}

export interface Entry { id: string; type: string; description?: string; transcript?: string; startedAt: number; endedAt?: number }

export interface Pending { type: string; description: string; at: number }

export interface Seed { entries?: Entry[]; pending?: Pending[]; state?: object; paused?: true; permanent?: true; noState?: true; allowed?: string; mode?: 'review' | 'in-place'; tell?: Record<string, string[]> }

export const NOW = (): number => Math.floor(Date.now() / 1000)

export const agent = (type: string, extra: object = {}, tool = 'Agent'): [string, object] => ['PreToolUse', { tool_name: tool, tool_input: { subagent_type: type, description: `d-${type}`, prompt: 'SECRET-PROMPT', ...extra } }]

/** Runs the real hook for each event in a fresh workspace; the optional seed is on disk before the first one. */
export async function fireIn(events: [string, object][], seed?: Seed): Promise<{ session: string; file: Seed | undefined; outs: string[] }> {
  const dir = tmp()
  const gate = join(dir, 'go')
  const steps = events.map(([event, payload], i) => {
    writeFileSync(join(dir, `in-${i}.json`), JSON.stringify(payload))
    return `${hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''} <'${join(dir, `in-${i}.json`)}' >'${join(dir, `out-${i}`)}'`
  })
  const r = await openWorktree({
    repoId: 'demo',
    branch: `feat/sub${n++}`,
    agent: 'claude',
    argv: ['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.02; done; ${steps.join('; ')}; touch '${join(dir, 'done')}'; sleep 300`]
  })
  if (!('workspace' in r)) throw new Error(`${r.error} ${r.detail ?? ''}`)
  const session = r.workspace.session
  if (seed?.state) {
    mkdirSync(join(home, 'state'), { recursive: true })
    writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify(seed.state))
  }
  // A work started with a first message has no state file until its first hook (W1162).
  if (seed?.noState) rmSync(join(home, 'state', `${session}.json`), { force: true })
  if (seed?.mode) {
    const list = join(home, 'workspaces.json')
    const all = JSON.parse(readFileSync(list, 'utf8')) as { workspaces: { session: string }[] }
    writeFileSync(list, JSON.stringify({ workspaces: all.workspaces.map((w) => (w.session === session ? { ...w, mode: seed.mode } : w)) }))
  }
  if (seed?.paused) {
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', session), '1')
  }
  if (seed?.permanent) {
    mkdirSync(join(home, 'permanent'), { recursive: true })
    writeFileSync(join(home, 'permanent', session), '{}')
  }
  if (seed?.allowed !== undefined) {
    mkdirSync(join(home, 'allowed'), { recursive: true })
    writeFileSync(join(home, 'allowed', session), seed.allowed)
  }
  if (seed && !seed.state && !seed.paused && !seed.permanent && !seed.noState && !seed.mode && seed.allowed === undefined) {
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', `${session}.json`), JSON.stringify({ entries: seed.entries ?? [], pending: seed.pending ?? [] }))
  }
  for (const [agent, texts] of Object.entries(seed?.tell ?? {})) {
    mkdirSync(join(home, 'tell', session, agent), { recursive: true })
    texts.forEach((t, i) => writeFileSync(join(home, 'tell', session, agent, String(i)), t))
  }
  writeFileSync(gate, '')
  await until(() => existsSync(join(dir, 'done')))
  const path = join(home, 'subagents', `${session}.json`)
  const outs = events.map((_, i) => (existsSync(join(dir, `out-${i}`)) ? readFileSync(join(dir, `out-${i}`), 'utf8') : ''))
  return { session, file: existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined, outs }
}

export const start = (id: string, type: string, extra: object = {}): [string, object] => ['SubagentStart', { agent_id: id, agent_type: type, prompt: 'SECRET-PROMPT', ...extra }]

export const stop = (id: string, type: string): [string, object] => ['SubagentStop', { agent_id: id, agent_type: type, agent_transcript_path: '/SECRET-PATH.jsonl', last_assistant_message: 'SECRET-LAST', stop_hook_active: false }]

export const finished = (i: number): Entry => ({ id: `f${i}`, type: 'explorer', startedAt: i, endedAt: i + 1 })

/** Started after its session, as a real one is. */
export const running = (i: number): Entry => ({ id: `r${i}`, type: 'explorer', startedAt: 9e9 + i })

export const stateOf = (session: string): Record<string, unknown> => JSON.parse(readFileSync(join(home, 'state', `${session}.json`), 'utf8'))

export const ask = (questions: unknown): [string, object] => ['PreToolUse', { tool_name: 'AskUserQuestion', tool_input: { questions } }]

export const bash = (command: string): [string, object] => ['PreToolUse', { tool_name: 'Bash', tool_input: { command } }]

export const permit = (extra: object = { notification_type: 'permission_prompt' }): [string, object] => ['Notification', { message: 'Claude needs your permission to use Bash', ...extra }]

/** What Claude Code sends when it is about to ask. */
export const request = (tool: string, input: object = {}): [string, object] => ['PermissionRequest', { tool_name: tool, tool_input: input }]

export const idle: [string, object] = ['Notification', { notification_type: 'idle_prompt', message: 'Claude is waiting for your input' }]

/** A repo folder with one change whose checklist has `open` open boxes; returns a folder inside it. */
export function repoWithBoxes(open: number, name = 'demo-change'): string {
  const root = tmp()
  mkdirSync(join(root, '.git'))
  mkdirSync(join(root, '.agents', 'changes', name), { recursive: true })
  const boxes = [...Array.from({ length: open }, (_, i) => `- [ ] box ${i}`), '- [x] done one'].join('\n')
  writeFileSync(join(root, '.agents', 'changes', name, 'proposal.md'), `# ${name}\n\n## Checklist\n\n${boxes}\n`)
  mkdirSync(join(root, 'src'))
  return join(root, 'src')
}

export const stopIn = (cwd: string, active?: boolean): [string, object] => ['Stop', { cwd, ...(active !== undefined && { stop_hook_active: active }) }]
