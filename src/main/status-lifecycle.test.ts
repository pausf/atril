import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WorkspaceView } from '../preload/api'
import type { Runner } from './run'
import { makeRegisteredRepo, untilWatched } from './test-helpers'
import { home, open, q, SLEEP, spied, until, useStatus, wait } from '../../test/status-harness'

useStatus()

describe('automatic', () => {
  async function openAuto(branch: string, auto = true): Promise<WorkspaceView> {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['cat'], ...(auto && { auto: true }) })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace
  }
  const working = (session: string, at: number): void => wait(session, { state: 'working', at })

  it('automatic answers its own questions with the recommended option', async () => {
    const { createStatus } = await import('./status')
    const { readActivity } = await import('./activity')
    const a = await openAuto('feat/auto-q')
    const m = await openAuto('feat/manual-q', false)
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()

    // Every question, each with its recommended option (else the first), by itself: no card, no notice.
    const questions = [q('¿Cómo?', ['Corto', 'Largo (Recommended)']), q('¿Pruebas?', ['Sí', 'No'])]
    wait(a.session, { at: 10, kind: 'question', text: 'Te pregunta: ¿Cómo?', questions })
    wait(m.session, { at: 10, kind: 'question', text: 'Te pregunta: ¿Cómo?', questions })
    await status.refresh()
    expect(sent.filter((x) => x.includes(a.paneId)).map((x) => x.at(-1))).toEqual(['2', 'Enter', '1', 'Enter', 'Enter'])
    expect(status.states()[a.id]).toBe('working')
    expect((await readActivity(a.session))[0]?.text).toBe('Decidió: Largo · Sí')
    // A manual workspace waits for the person, as before.
    expect(sent.filter((x) => x.includes(m.paneId))).toEqual([])
    expect(status.states()[m.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => c[0].branch)).toEqual(['feat/manual-q'])
    // Answered once: the next poll sends nothing more.
    sent.length = 0
    await status.refresh()
    expect(sent).toEqual([])

    // A call with a multiSelect question stops as Manual does.
    working(a.session, 11)
    await status.refresh()
    wait(a.session, { at: 12, kind: 'question', text: 'Te pregunta: ¿Cuáles?', questions: [q('¿Cómo?', ['A']), q('¿Cuáles?', ['A', 'B'], true)] })
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/manual-q', 'ask'], ['feat/auto-q', 'ask']])
  }, 30_000)

  it('automatic keeps going on its own and stops where it must', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-t')
    const { run, sent } = await spied()
    const notify = vi.fn()
    let now = 0
    const status = createStatus({ run, onChange: () => {}, notify, now: () => now })
    await status.refresh()
    const pastes = (): number => sent.filter((x) => x.includes('paste-buffer')).length
    let at = 1
    const turn = async (): Promise<void> => {
      wait(a.session, { at: at++, kind: 'turn-end', text: 'Claude dice: listo' })
      await status.refresh()
    }
    const work = async (ms: number): Promise<void> => {
      working(a.session, at++)
      await status.refresh()
      now += ms
      await status.refresh()
    }

    // Three ends of turn in a row: «Sigue con el plan…» by itself, no card, no notice.
    for (let i = 1; i <= 3; i++) {
      await turn()
      expect(pastes()).toBe(i)
      expect(status.states()[a.id]).toBe('working')
      await work(1000)
    }
    expect(notify).not.toHaveBeenCalled()
    // The fourth stops as Manual does.
    await turn()
    expect(pastes()).toBe(3)
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => c[1])).toEqual(['done'])
    // Working for less than 30 s without a break does not restart the count.
    await work(29_999)
    await turn()
    expect(pastes()).toBe(3)
    expect(notify).toHaveBeenCalledTimes(2)
    // 30 s working: the count restarts and the next end of turn goes on by itself.
    await work(30_000)
    await turn()
    expect(pastes()).toBe(4)
    expect(status.states()[a.id]).toBe('working')

    // A turn end behind a running subagent is working (W199): nothing is sent.
    await work(1000)
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', `${a.session}.json`), JSON.stringify({ entries: [{ id: 's', type: 'explorer', startedAt: 1 }] }))
    await turn()
    expect(pastes()).toBe(4)
    expect(status.states()[a.id]).toBe('working')
    expect(sent.filter((x) => x.includes('paste-buffer')).every((x) => x.includes(a.paneId))).toBe(true)
  }, 30_000)

  it('a done agent is done, not a wait', async () => {
    const { agentState, createStatus, waitOf } = await import('./status')
    const { nextUp } = await import('./nextup')
    const ws = await open(SLEEP)
    wait(ws.session, { state: 'done', at: 3, text: 'Claude dice: listo' })
    expect(await agentState(ws)).toBe('done')
    expect(await waitOf(ws.session)).toBeNull()
    expect(nextUp([{ id: ws.id, state: 'done', at: 3 }], null, [])).toEqual([])
    // Automático sends nothing to a done agent.
    const a = await openAuto('feat/auto-done')
    const { run, sent } = await spied()
    const status = createStatus({ run, onChange: () => {}, notify: () => {} })
    wait(a.session, { state: 'done', at: 4, text: 'Claude dice: listo' })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('done')
  }, 30_000)

  it('automatic leaves a question in prose to the person', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-prose')
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()
    wait(a.session, { at: 5, kind: 'question', text: 'Te pregunta: ¿Hago push?', questions: [{ question: '¿Hago push?', header: '', options: [], multiSelect: false }] })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['ask', 'Te pregunta: ¿Hago push?']])
  }, 30_000)

  it('automatic never grants a permission by itself', async () => {
    const { createStatus } = await import('./status')
    const a = await openAuto('feat/auto-p')
    const { run, sent } = await spied()
    const notify = vi.fn()
    const status = createStatus({ run, onChange: () => {}, notify })
    await status.refresh()
    // W59's push question and any other permission: the card and the notice, as Manual.
    wait(a.session, { at: 5, kind: 'permission', text: 'Te pregunta: ¿Puede usar Bash?', permission: { tool: 'Bash', summary: 'git push origin feat/auto-p' } })
    await status.refresh()
    await status.refresh()
    expect(sent).toEqual([])
    expect(status.states()[a.id]).toBe('needs-you')
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['ask', 'Te pregunta: ¿Puede usar Bash?']])
  }, 30_000)
})

describe('a merged work', () => {
  // W306/W307 mark the record; the hook's file keeps the stale needs-you an older hook left (issue #4).
  const stale = (session: string, at = 1): void => wait(session, { at, kind: 'turn-end', text: 'Claude dice: PR abierta.' })
  async function merge(id: string): Promise<WorkspaceView> {
    const { listWorkspaces, readRecords, writeRecords } = await import('./workspaces')
    await writeRecords((await readRecords()).map((r) => (r.id === id ? { ...r, merged: true as const } : r)))
    return (await listWorkspaces()).find((w) => w.id === id)!
  }
  async function openAuto(branch: string): Promise<WorkspaceView> {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['cat'], auto: true })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace
  }

  it('a merged work is done in main whatever its state file says', async () => {
    const { agentState } = await import('./status')
    const ws = await open(SLEEP)
    stale(ws.session)
    expect(await agentState(ws)).toBe('needs-you')
    const merged = await merge(ws.id)
    expect(await agentState(merged)).toBe('done')
    // The pause mark does not outrank it either.
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', ws.session), '1')
    expect(await agentState(merged)).toBe('done')
    // Nor a session that is gone.
    expect(await agentState({ ...merged, alive: false })).toBe('done')
  }, 30_000)

  it('a merged work adds no up-next chip', async () => {
    const { createStatus } = await import('./status')
    const { nextUp } = await import('./nextup')
    const [done, open_] = [await open(SLEEP, 'feat/merged'), await open(SLEEP, 'feat/open')]
    stale(done.session)
    stale(open_.session)
    await merge(done.id)
    const status = createStatus({ onChange: () => {}, notify: () => {} })
    await status.refresh()
    expect(status.states()[done.id]).toBe('done')
    expect(nextUp(status.snapshot(), null, [])).toEqual([{ kind: 'agent', id: open_.id }])
  }, 30_000)

  it('a merged work gets no reminder and no automatic answer', async () => {
    const { createStatus } = await import('./status')
    // A manual work for the reminder: Automático alone would read as working and never be reminded.
    const [a, manual] = [await openAuto('feat/merged-auto'), await open(SLEEP, 'feat/merged-manual')]
    stale(a.session)
    stale(manual.session)
    await merge(a.id)
    await merge(manual.id)
    const { run, sent } = await spied()
    const idle = vi.fn()
    let now = 0
    const status = createStatus({ run, onChange: () => {}, notify: () => {}, idle, idleMinutes: async () => 15, now: () => now })
    await status.refresh()
    now = 60 * 60_000
    await status.refresh()
    await status.refresh()
    expect(idle).not.toHaveBeenCalled()
    expect(sent).toEqual([])
  }, 30_000)

  it('a merge sends no finished notice', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    stale(ws.session)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    expect(status.states()[ws.id]).toBe('needs-you')
    await merge(ws.id)
    await status.refresh()
    await status.refresh()
    expect(status.states()[ws.id]).toBe('done')
    expect(notify).not.toHaveBeenCalled()
  }, 30_000)
})

describe('a finished work from an older hook', () => {
  // W580–W582 (issue #21): a hook older than W220 wrote no `blocks`; main applies W220 itself.
  const OLD = { kind: 'turn-end', text: 'Claude dice: PR abierta, todo hecho.', blocks: undefined }
  const openBox = (path: string): void => {
    mkdirSync(join(path, '.agents', 'changes', 'x'), { recursive: true })
    writeFileSync(join(path, '.agents', 'changes', 'x', 'proposal.md'), '# x\n\n## Checklist\n\n- [x] done\n- [ ] next\n')
  }

  it('an old turn end with nothing open reads done', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, OLD)
    expect(JSON.parse(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8'))).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    expect(await agentState(ws)).toBe('done')
    expect(await waitOf(ws.session)).toBeNull()
    // The legacy text alone, before the hook wrote a kind, is a turn end too.
    wait(ws.session, { text: 'Claude ha terminado', blocks: undefined })
    expect(await agentState(ws)).toBe('done')
  }, 30_000)

  it('an old turn end with a box or a question keeps needing you', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { ...OLD, questions: [q('¿Sigo?', ['Sí'])] })
    expect(await agentState(ws)).toBe('needs-you')
    wait(ws.session, { ...OLD, text: 'Claude dice: ¿Abro la PR?' })
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
    openBox(ws.path)
    wait(ws.session, OLD)
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
    // A work whose folder is gone cannot be looked at, so it keeps asking.
    const gone = await open(SLEEP, 'feat/gone')
    wait(gone.session, OLD)
    rmSync(gone.path, { recursive: true, force: true })
    expect(await waitOf(gone.session)).toMatchObject({ kind: 'turn-end' })
    // A state file with no work behind it is never guessed finished.
    wait('atril-nobody', OLD)
    expect(await waitOf('atril-nobody')).toMatchObject({ kind: 'turn-end' })
  }, 30_000)

  it('a current hook turn end is read as written', async () => {
    const { agentState, waitOf } = await import('./status')
    const ws = await open(SLEEP)
    wait(ws.session, { ...OLD, blocks: 0 })
    expect(await agentState(ws)).toBe('needs-you')
    expect(await waitOf(ws.session)).toMatchObject({ kind: 'turn-end' })
  }, 30_000)
})

describe('an agent going round', () => {
  const stuck = (n: number, o: object = {}) => ({ stuck: { key: 'abcdef0123456789', cmd: 'pnpm test', n, since: 10, at: 20 + n }, ...o })

  it('a command failing three times in a row tops the feed while working', async () => {
    const { readActivity } = await import('./activity')
    const ws = await open(SLEEP)
    const top = async () => (await readActivity(ws.session))[0]
    wait(ws.session, { state: 'working', ...stuck(2) })
    expect((await top())?.kind).not.toBe('stuck')
    wait(ws.session, { state: 'working', ...stuck(3) })
    expect(await top()).toEqual({ at: 23, kind: 'stuck', text: 'Atascado en pnpm test' })
    // Not while it waits on a shell, waits for you, or is paused; gone with the streak.
    wait(ws.session, { state: 'working', waiting: 'shell', ...stuck(3) })
    expect((await top())?.kind).toBe('agent')
    for (const state of ['needs-you', 'done']) {
      wait(ws.session, { state, text: 'Claude dice: no', ...stuck(4) })
      expect((await top())?.kind, state).not.toBe('stuck')
    }
    wait(ws.session, { state: 'working', ...stuck(3) })
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', ws.session), '')
    expect((await top())?.kind).not.toBe('stuck')
    rmSync(join(home, 'paused', ws.session))
    wait(ws.session, { state: 'working' })
    expect((await top())?.kind).not.toBe('stuck')
  }, 30_000)

  it('a pause drops the stuck line from the feed without a hook event', async () => {
    const { createActivity } = await import('./activity')
    const ws = await open(SLEEP)
    wait(ws.session, { state: 'working', ...stuck(3) })
    const seen: string[] = []
    const activity = createActivity({ emit: (_id, lines) => seen.push(lines[0]?.kind ?? '') })
    await activity.start()
    try {
      expect(seen.at(-1)).toBe('stuck')
      const passes = vi.spyOn(activity, 'refresh')
      await untilWatched(join(home, 'paused'), () => passes.mock.calls.length)
      writeFileSync(join(home, 'paused', ws.session), '')
      expect(await until(() => seen.at(-1), (k) => k !== 'stuck', 5000)).not.toBe('stuck')
    } finally {
      activity.stop()
    }
  }, 30_000)

  it('a stuck agent is announced once per streak and never interrupted', async () => {
    const { createStatus } = await import('./status')
    const [old, ws] = [await open(SLEEP, 'feat/old'), await open(SLEEP, 'feat/s')]
    const calls: string[][] = []
    const run: Runner = async (cmd, args, opts) => {
      if (cmd === 'tmux' && args.some((a) => a === 'send-keys' || a === 'paste-buffer')) calls.push(args)
      return (await import('./run')).run(cmd, args, opts)
    }
    const stuckFn = vi.fn()
    // Already stuck when Atril starts: recorded, not announced (W15).
    wait(old.session, { state: 'working', ...stuck(3) })
    const status = createStatus({ run, onChange: () => {}, notify: () => {}, stuck: stuckFn })
    await status.refresh()
    wait(ws.session, { state: 'working', ...stuck(2) })
    await status.refresh()
    expect(stuckFn).not.toHaveBeenCalled()
    wait(ws.session, { state: 'working', ...stuck(3) })
    await status.refresh()
    wait(ws.session, { state: 'working', ...stuck(5) })
    await status.refresh()
    wait(old.session, { state: 'working', ...stuck(4) })
    await status.refresh()
    expect(stuckFn.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/s', 'Atascado en pnpm test']])
    // A needs-you file with a streak is no stuck agent.
    wait(ws.session, { state: 'needs-you', text: 'Claude dice: x', ...stuck(6, { stuck: { key: 'ffff', cmd: 'a', n: 6, since: 50, at: 60 } }) })
    await status.refresh()
    expect(stuckFn).toHaveBeenCalledTimes(1)
    // A new streak, even of the same command, is news again.
    wait(ws.session, { state: 'working', stuck: { key: 'abcdef0123456789', cmd: 'pnpm test', n: 3, since: 90, at: 95 } })
    await status.refresh()
    expect(stuckFn).toHaveBeenCalledTimes(2)
    expect(calls).toEqual([])
  }, 30_000)
})
