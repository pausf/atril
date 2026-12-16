import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { WorkspaceView } from '../preload/api'
import { cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from './test-helpers'
import type { Runner } from './run'

let sock: string
let home: string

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

async function open(branch: string): Promise<WorkspaceView> {
  const { openWorktree } = await import('./workspaces')
  const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['cat'] })
  if (!('workspace' in r)) throw new Error(r.error)
  return r.workspace
}

const hook = (ws: WorkspaceView, body: object): void => {
  mkdirSync(join(home, 'state'), { recursive: true })
  writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify({ at: 1, blocks: 0, ...body }))
}

async function spied(): Promise<{ run: Runner; sent: string[][] }> {
  const { run } = await import('./run')
  const sent: string[][] = []
  return { sent, run: (cmd, args, opts) => (args.includes('send-keys') && sent.push(args), run(cmd, args, opts)) }
}

describe('compact', () => {
  it('compact types /compact only at the prompt', async () => {
    makeRegisteredRepo(home)
    const { compactAgent } = await import('./status')
    const { removeWorkspace } = await import('./workspaces')
    const a = await open('feat/ca')
    const b = await open('feat/cb')
    const { run, sent } = await spied()
    const refused = { error: 'Ese agente no está esperando en su prompt: compacta cuando acabe su turno.' }

    // Not at the prompt: working, a question, a permission, paused, a turn end behind a running subagent.
    hook(a, { state: 'working' })
    expect(await compactAgent(a.id, run)).toEqual(refused)
    hook(a, { state: 'needs-you', kind: 'question', questions: [{ question: '¿?', header: '', options: [{ label: 'x' }], multiSelect: false }] })
    expect(await compactAgent(a.id, run)).toEqual(refused)
    hook(a, { state: 'needs-you', kind: 'permission', text: 'Te pregunta: ¿Puede usar Bash?' })
    expect(await compactAgent(a.id, run)).toEqual(refused)
    hook(a, { state: 'needs-you', kind: 'turn-end', text: 'Claude dice: listo' })
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', `${a.session}.json`), JSON.stringify({ entries: [{ id: 's', type: 'explorer', startedAt: 1 }] }))
    expect(await compactAgent(a.id, run)).toEqual(refused)
    writeFileSync(join(home, 'subagents', `${a.session}.json`), JSON.stringify({ entries: [] }))
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', a.session), '1')
    expect(await compactAgent(a.id, run)).toEqual(refused)
    expect(sent).toEqual([])

    // A damaged workspaces.json: its sentence, no fix, nothing typed.
    const { readFileSync } = await import('node:fs')
    const records = readFileSync(join(home, 'workspaces.json'), 'utf8')
    writeFileSync(join(home, 'workspaces.json'), '{ broken')
    hook(a, { state: 'done' })
    const damaged = await compactAgent(a.id, run)
    expect(damaged).toHaveProperty('error')
    expect(damaged).not.toHaveProperty('fix')
    expect(sent).toEqual([])
    writeFileSync(join(home, 'workspaces.json'), records)
    hook(a, { state: 'needs-you', kind: 'turn-end', text: 'Claude dice: listo' })

    // At the prompt after a turn end, and done: `/compact` typed, then Enter, into that pane only.
    const { rmSync } = await import('node:fs')
    rmSync(join(home, 'paused', a.session))
    expect(await compactAgent(a.id, run)).toEqual({ ok: true })
    expect(sent).toEqual([
      ['-L', sock, 'send-keys', '-t', a.paneId, '-l', '--', '/compact'],
      ['-L', sock, 'send-keys', '-t', a.paneId, 'Enter']
    ])
    sent.length = 0
    hook(b, { state: 'done' })
    expect(await compactAgent(b.id, run)).toEqual({ ok: true })
    expect(sent.every((s) => s.includes(b.paneId))).toBe(true)
    expect(sent).toHaveLength(2)
    // At its prompt with nothing given (W1162).
    sent.length = 0
    hook(b, { state: 'idle' })
    expect(await compactAgent(b.id, run)).toEqual({ ok: true })
    expect(sent).toHaveLength(2)

    // Gone: W660's refusal.
    sent.length = 0
    expect(await removeWorkspace(b.id, run)).toMatchObject({ ok: true })
    expect(await compactAgent(b.id, run)).toEqual({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' })
    expect(sent).toEqual([])
  })
})
