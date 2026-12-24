import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Tune, UsageResult, WorkspaceRecord, WorkspaceView } from '../preload/api'
import type { Runner } from './run'
import { home, kill, open, setHook, SLEEP, useStatus, wait } from '../../test/status-harness'

useStatus()

const week = (pct: number, resetsAt: string | null = '2027-01-01T10:00:00Z'): UsageResult => ({ fiveHour: { pct: 1, resetsAt: null }, sevenDay: { pct, resetsAt } })
const NO_USAGE: UsageResult = { error: 'x', detail: '', fix: 'retry' }
const records = (): WorkspaceRecord[] => (JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')) as { workspaces: WorkspaceRecord[] }).workspaces
const flags = (id: string): object => {
  const { model, effort, permanent, tuning } = records().find((r) => r.id === id)!
  return JSON.parse(JSON.stringify({ model, effort, permanent, tuning })) as object
}
const markFile = (ws: WorkspaceView): string => join(home, 'permanent', ws.session)
const mark = (ws: WorkspaceView): unknown => JSON.parse(readFileSync(markFile(ws), 'utf8'))
/** Records what each pane is given to run, and puts a harmless command in it. */
async function watched(): Promise<{ run: Runner; started: string[][] }> {
  const { run } = await import('./run')
  const started: string[][] = []
  return {
    started,
    run: (cmd, args, opts) => {
      const at = args.indexOf('respawn-pane')
      if (at < 0) return run(cmd, args, opts)
      const cut = args.indexOf('claude')
      started.push([args[args.indexOf('-t') + 1]!, ...args.slice(cut)])
      return run(cmd, [...args.slice(0, cut), ...SLEEP], opts)
    }
  }
}
const talk = (ws: WorkspaceView, name: string): void => {
  const file = join(home, `${name}.jsonl`)
  writeFileSync(file, '')
  mkdirSync(join(home, 'transcripts'), { recursive: true })
  writeFileSync(join(home, 'transcripts', ws.session), `${file}\n`)
}

describe('tune', () => {
  it('what is not a choice is refused before anything is written', async () => {
    const { tuneWorkspace } = await import('./tune')
    const { run } = await import('./run')
    const { writeRecords } = await import('./workspaces')
    const a = await open(SLEEP)
    const before = readFileSync(join(home, 'workspaces.json'), 'utf8')
    const tune = (id: string, choice: unknown) => tuneWorkspace(id, choice, week(10), run)
    expect(await tune(a.id, { model: 'gpt', effort: 'low' })).toEqual({ error: '«gpt» no es un modelo disponible' })
    expect(await tune(a.id, { model: 'opus', effort: 'huge' })).toEqual({ error: '«huge» no es un esfuerzo disponible' })
    for (const permanent of [0, 15, '20', null]) expect(await tune(a.id, { model: 'opus', effort: 'max', permanent })).toEqual({ error: 'Esa parte de la semana no es una de las que se pueden elegir.' })
    expect(await tune('nosuchid', { model: 'opus', effort: 'low' })).toEqual({ error: 'Ese trabajo ya no existe' })
    expect(readFileSync(join(home, 'workspaces.json'), 'utf8')).toBe(before)
    await writeRecords(records().map((r) => ({ ...r, mode: 'review' as const })))
    expect(await tune(a.id, { model: 'opus', effort: 'low', all: true })).toEqual({ error: 'Una sesión de revisión sigue con el modelo con el que empezó.' })
    expect(flags(a.id)).toEqual({})
    expect(existsSync(join(home, 'ui.json'))).toBe(false)
    writeFileSync(join(home, 'workspaces.json'), '{')
    expect(await tune(a.id, { model: 'opus', effort: 'low' })).toHaveProperty('error')
  }, 30_000)

  it('a waiting agent goes on in its pane with its conversation and the new flags', async () => {
    const { tuneWorkspace, booted } = await import('./tune')
    const { createStatus } = await import('./status')
    const { listWorkspaces } = await import('./workspaces')
    const { run, started } = await watched()
    const a = await open(SLEEP)
    talk(a, 'aaaa-bbbb')
    started.length = 0
    const status = createStatus({ run, onChange: () => undefined, notify: () => undefined })
    const choose = (choice: Tune): Promise<unknown> => tuneWorkspace(a.id, choice, week(10), run)

    setHook(a.session, 'done')
    expect(await choose({ model: 'opus', effort: 'high', all: true })).toEqual({ ok: true })
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'high', tuning: true })
    expect(started).toEqual([])
    await status.refresh()
    expect(started).toHaveLength(1)
    expect(started[0]![0]).toBe(a.paneId)
    expect(started[0]!.join(' ')).toContain('--resume aaaa-bbbb --model opus --effort high')
    expect(started[0]!.join(' ')).not.toContain('--continue')
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'high' })
    expect((await listWorkspaces(run))[0]).toMatchObject({ alive: true, paneId: a.paneId })
    expect(JSON.parse(readFileSync(join(home, 'ui.json'), 'utf8'))).toMatchObject({ startWith: { model: 'opus', effort: 'high' } })
    await status.refresh()
    expect(started).toHaveLength(1)

    // The same again, or only how far it goes: nothing starts.
    await choose({ model: 'opus', effort: 'high' })
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'high' })
    await choose({ model: 'opus', effort: 'max' })
    await booted(a.id)
    await status.refresh()
    await choose({ model: 'opus', effort: 'low', permanent: 20 })
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'max', permanent: 20 })
    expect(started).toHaveLength(2)
    // Back to Claude Code's own, and a work with no conversation yet.
    rmSync(join(home, 'transcripts', a.session))
    await choose({ model: 'default', effort: 'default' })
    await booted(a.id)
    await status.refresh()
    expect(flags(a.id)).toEqual({})
    expect(started[2]!.join(' ')).not.toMatch(/--(model|effort|resume)/)
    // One that is stopped only keeps it.
    kill(a)
    await choose({ model: 'haiku', effort: 'low' })
    expect(flags(a.id)).toEqual({ model: 'haiku', effort: 'low' })
  }, 30_000)

  it('a working agent is left alone until its turn ends', async () => {
    const { tuneWorkspace } = await import('./tune')
    const { createStatus, compactAgent } = await import('./status')
    const { run, started } = await watched()
    const a = await open(SLEEP)
    started.length = 0
    const status = createStatus({ run, onChange: () => undefined, notify: () => undefined })
    const waits = async (): Promise<void> => {
      await status.refresh()
      expect(started).toEqual([])
      expect(flags(a.id)).toHaveProperty('tuning', true)
    }
    setHook(a.session, 'working')
    await tuneWorkspace(a.id, { model: 'opus', effort: 'low' }, week(10), run)
    await waits()
    // Two choices in the same turn: the last one, and it still waits though it is back to what it had stored.
    await tuneWorkspace(a.id, { model: 'opus', effort: 'low' }, week(10), run)
    await waits()
    wait(a.session, { kind: 'question', questions: [] })
    await waits()
    wait(a.session, { kind: 'permission' })
    await waits()
    setHook(a.session, 'done')
    mkdirSync(join(home, 'subagents'), { recursive: true })
    const subs = (more: object): void => writeFileSync(join(home, 'subagents', `${a.session}.json`), JSON.stringify({ entries: [{ id: 'x', type: 'Explore', startedAt: 1, ...more }] }))
    subs({})
    await waits()
    subs({ endedAt: 2 })
    expect(await compactAgent(a.id, run)).toEqual({ ok: true })
    await waits()
    // Atril starts anew: what was waiting still does.
    const { vi } = await import('vitest')
    vi.resetModules()
    const later = (await import('./status')).createStatus({ run, onChange: () => undefined, notify: () => undefined })
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', a.session), '1')
    setHook(a.session, 'working')
    await later.refresh()
    expect(started).toHaveLength(1)
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'low' })
  }, 30_000)

  it('words sent around a change reach the agent', async () => {
    const { tuneWorkspace, booted } = await import('./tune')
    const { createStatus, composeAgent, answerAgent } = await import('./status')
    const { run: base } = await import('./run')
    const started: string[][] = []
    const a = await open(SLEEP)
    const order: string[] = []
    const run: Runner = async (cmd, args, opts) => {
      if (args.includes('paste-buffer')) order.push('paste')
      if (args.includes('respawn-pane')) {
        order.push('start')
        // A process that draws its prompt a moment later.
        started.push(args.slice(args.indexOf('claude')))
        return base('tmux', ['-L', process.env['ATRIL_TMUX_SOCKET']!, 'respawn-pane', '-k', '-t', a.paneId, 'sh', '-c', 'sleep 1; echo ready; sleep 300'], opts)
      }
      return base(cmd, args, opts)
    }
    const status = createStatus({ run, onChange: () => undefined, notify: () => undefined })
    const choose = (effort: Tune['effort']): Promise<unknown> => tuneWorkspace(a.id, { model: 'opus', effort }, week(10), run)
    // It waits: the words start the new process with them, and a dash is no flag.
    setHook(a.session, 'done')
    await choose('low')
    expect(await composeAgent(a.id, '-v no es una opción', run)).toEqual({ ok: true })
    expect(order).toEqual(['start'])
    expect(started.at(-1)!.at(-1)).toBe(' -v no es una opción')
    // The next ones wait for its prompt.
    expect(await composeAgent(a.id, 'otra cosa', run)).toEqual({ ok: true })
    expect(order).toEqual(['start', 'paste'])
    const { execFileSync } = await import('node:child_process')
    expect(execFileSync('tmux', ['-L', process.env['ATRIL_TMUX_SOCKET']!, 'capture-pane', '-p', '-t', a.paneId], { encoding: 'utf8' })).toMatch(/ready[\s\S]*otra cosa/)
    // «Sigue» from the card, the same.
    wait(a.session, { kind: 'turn-end', text: 'Claude dice: listo' })
    await choose('high')
    const { vi } = await import('vitest')
    const real = Date.now()
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => real + 60_000)
    expect(await answerAgent(a.id, { continue: true }, run)).toEqual({ ok: true })
    expect(order.at(-1)).toBe('start')
    expect(started.at(-1)!.at(-1)).toMatch(/^Sigue/)
    // Typed before the choice arrived, or while it worked: the change waits for that turn.
    setHook(a.session, 'working')
    await composeAgent(a.id, 'y después esto', run)
    await choose('medium')
    writeFileSync(join(home, 'state', `${a.session}.json`), JSON.stringify({ state: 'done', at: (real + 60_000) / 1000 }))
    const n = order.length
    clock.mockImplementation(() => real + 64_000)
    await status.refresh()
    expect(order).toHaveLength(n)
    clock.mockImplementation(() => real + 66_000)
    await status.refresh()
    expect(order).toHaveLength(n + 1)
    await booted(a.id)
    // Its own `/compact`, two minutes.
    await composeAgent(a.id, '/compact lo de las pruebas', run)
    await choose('max')
    clock.mockImplementation(() => real + 180_000)
    await status.refresh()
    expect(order).toHaveLength(n + 2)
    clock.mockImplementation(() => real + 190_000)
    await status.refresh()
    expect(order).toHaveLength(n + 3)
    clock.mockRestore()
  }, 60_000)

  it('what is not a wait is never cut', async () => {
    const { tuneWorkspace, retune } = await import('./tune')
    const { createStatus } = await import('./status')
    const { run, started } = await watched()
    const { writeRecords } = await import('./workspaces')
    const a = await open(SLEEP)
    const status = createStatus({ run, onChange: () => undefined, notify: () => undefined })
    const choose = (effort: Tune['effort']): Promise<unknown> => tuneWorkspace(a.id, { model: 'opus', effort }, week(10), run)
    // Merged reads as done whatever its agent does.
    await writeRecords(records().map((r) => ({ ...r, merged: true as const })))
    wait(a.session, { kind: 'permission' })
    await choose('low')
    await status.refresh()
    expect(started).toEqual([])
    // Paused over a shell of its own.
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', a.session), '1')
    writeFileSync(join(home, 'state', `${a.session}.json`), JSON.stringify({ state: 'working', waiting: 'shell', at: 1 }))
    await status.refresh()
    expect(started).toEqual([])
    // A choice made while the process is being replaced marks it again.
    rmSync(join(home, 'paused', a.session))
    setHook(a.session, 'done')
    let late: Promise<unknown> | undefined
    const during: Runner = (cmd, args, opts) => {
      if (args.includes('respawn-pane')) late = choose('high')
      return run(cmd, args, opts)
    }
    expect(await retune(a.id, during)).toBe(true)
    await late
    expect(started.at(-1)!.join(' ')).toContain('--effort low')
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'high', tuning: true })
    // A dead pane in a live session is a stopped work: it only keeps the choice.
    const { execFileSync } = await import('node:child_process')
    const tmux = (...args: string[]): string => execFileSync('tmux', ['-L', process.env['ATRIL_TMUX_SOCKET']!, ...args], { encoding: 'utf8' })
    tmux('set', '-g', 'remain-on-exit', 'on')
    tmux('respawn-pane', '-k', '-t', a.paneId, 'true')
    for (let i = 0; i < 50 && tmux('display', '-p', '-t', a.paneId, '#{pane_dead}').trim() !== '1'; i++) await new Promise((ok) => setTimeout(ok, 50))
    await new Promise((ok) => setTimeout(ok, 1100))
    const n = started.length
    await status.refresh()
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'high' })
    await choose('max')
    expect(flags(a.id)).toEqual({ model: 'opus', effort: 'max' })
    expect(started).toHaveLength(n)
  }, 60_000)

  it('the share of the week ends the permanent mark once', async () => {
    const { tuneWorkspace, spentShares } = await import('./tune')
    const { run } = await import('./run')
    const a = await open(SLEEP)
    const b = await open(SLEEP, 'feat/other')
    const names = async (u: UsageResult): Promise<string[]> => (await spentShares(u)).map((w) => w.branch)
    const allow = (ws: WorkspaceView, permanent: number, u: UsageResult): Promise<unknown> => tuneWorkspace(ws.id, { model: 'default', effort: 'max', permanent }, u, run)
    await allow(a, 20, week(30))
    expect(mark(a)).toEqual({ share: 20, from: 30, resetsAt: '2027-01-01T10:00:00Z' })
    // Another share keeps the first reading.
    await allow(a, 10, week(35))
    expect(mark(a)).toEqual({ share: 10, from: 30, resetsAt: '2027-01-01T10:00:00Z' })
    expect(await names(NO_USAGE)).toEqual([])
    expect(await names(week(39.9, '2027-01-01T10:00:01Z'))).toEqual([])
    expect(await names(week(40))).toEqual(['feat/x'])
    expect(existsSync(markFile(a))).toBe(false)
    expect(flags(a.id)).toMatchObject({ effort: 'max' })
    expect(flags(a.id)).not.toHaveProperty('permanent')
    expect(await names(week(90))).toEqual([])

    // No reading yet: the next one is the first. Another week counts from nothing.
    await allow(b, 40, NO_USAGE)
    expect(mark(b)).toEqual({ share: 40, from: null, resetsAt: null })
    expect(await names(week(70))).toEqual([])
    expect(mark(b)).toEqual({ share: 40, from: 70, resetsAt: '2027-01-01T10:00:00Z' })
    expect(await names(week(39, '2027-01-08T10:00:00Z'))).toEqual([])
    expect(mark(b)).toEqual({ share: 40, from: 0, resetsAt: '2027-01-08T10:00:00Z' })
    expect(await names(week(40, '2027-01-08T10:00:00Z'))).toEqual(['feat/other'])
    // All of the week, whatever the share; a mark that cannot be read is written again.
    await allow(b, 100, week(50))
    writeFileSync(markFile(b), '{')
    expect(await names(week(60, null))).toEqual([])
    expect(mark(b)).toEqual({ share: 100, from: 60, resetsAt: null })
    expect(await names(week(100, null))).toEqual(['feat/other'])
    // Another level, and a work that goes.
    await allow(b, 20, week(1))
    await tuneWorkspace(b.id, { model: 'default', effort: 'max' }, week(1), run)
    expect(existsSync(markFile(b))).toBe(false)
    await allow(b, 20, week(1))
    await (await import('./workspaces')).forgetWorkspace(b.id, run)
    expect(existsSync(markFile(b))).toBe(false)
  }, 30_000)
})
