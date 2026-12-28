import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { WorkspaceView } from '../preload/api'
import type { Runner } from './run'
import { heldBursts, tmp, tmuxOut, untilWatched } from './test-helpers'
import { home, hookCommand, kill, open, runHooks, say, setHook, settle, SLEEP, sock, until, useStatus } from '../../test/status-harness'

useStatus()

describe('status', () => {
  it('claude notification marks needs-you', async () => {
    const { agentState } = await import('./status')
    const ws = await open(runHooks('Notification'))

    const state = await until(() => agentState(ws), (s) => s === 'needs-you')

    expect(state).toBe('needs-you')
    const file = JSON.parse(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8')) as { state: string; at: number }
    expect(file.state).toBe('needs-you')
    expect(typeof file.at).toBe('number')
  })

  it('stop marks done and prompt submit marks working', async () => {
    const { agentState } = await import('./status')
    // No checklist and no question: done (W220).
    const stopped = await open(runHooks('Stop'), 'feat/stop')
    expect(await until(() => agentState(stopped), (s) => s === 'done')).toBe('done')

    const resumed = await open(runHooks('Stop', 'UserPromptSubmit'), 'feat/resume')
    const file = join(home, 'state', `${resumed.session}.json`)
    const written = await until(
      () => {
        try {
          return (JSON.parse(readFileSync(file, 'utf8')) as { state: string }).state
        } catch {
          return ''
        }
      },
      (s) => s === 'working'
    )
    expect(written).toBe('working')
    expect(await agentState(resumed)).toBe('working')
  })

  it('exited agent marks stopped', async () => {
    const { agentState } = await import('./status')
    // W1332: the agent exits on the test's cue, not after a fixed sleep.
    const gate = join(tmp(), 'go')
    const ws = await open(['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.02; done`])
    // A second, live pane in the same session must not keep the agent "alive".
    execFileSync('tmux', ['-L', sock, 'split-window', '-d', '-t', ws.session, 'sleep 300'])
    // Started with no first message: at its prompt (W1162) until it exits.
    expect(await agentState(ws)).toBe('idle')
    writeFileSync(gate, '')

    const state = await until(() => agentState(ws), (s) => s === 'stopped')

    expect(state).toBe('stopped')
    expect(tmuxOut(sock, 'list-panes', '-t', ws.session, '-F', '#{pane_dead}').trim().split('\n').sort()).toEqual(['0', '1'])
  })

  it('notifies once per needs-you transition', async () => {
    const { createStatus, shouldNotify } = await import('./status')
    expect(shouldNotify('working', 'needs-you')).toBe(true)
    expect(shouldNotify('needs-you', 'needs-you')).toBe(false)

    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    setHook(ws.session, 'needs-you')
    await status.refresh()
    await status.refresh()
    await status.refresh()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0]?.[0].branch).toBe('feat/x')
    // No text from the hook: a question (V3).
    expect(notify.mock.calls[0]?.[1]).toBe('ask')
    setHook(ws.session, 'working')
    await status.refresh()
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('re-entering needs-you notifies again', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()

    for (const state of ['needs-you', 'working', 'needs-you']) {
      setHook(ws.session, state)
      await status.refresh()
    }

    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('hook writes the state of its own session when several exist', async () => {
    // A's hook fires after B exists, so B is tmux's most recent session when the hook asks.
    const gate = join(tmp(), 'go')
    const a = await open(['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.02; done; ${hookCommand('Notification')} </dev/null; sleep 300`], 'feat/a')
    const b = await open(['sh', '-c', 'sleep 300'], 'feat/b')
    writeFileSync(gate, '')
    const fileA = join(home, 'state', `${a.session}.json`)
    const fileB = join(home, 'state', `${b.session}.json`)

    // Both start as main wrote them (W1162); only A's hook writes.
    const stateIn = (f: string): string => JSON.parse(readFileSync(f, 'utf8')).state
    await until(() => stateIn(fileA), (v) => v !== 'idle')

    expect(stateIn(fileB)).toBe('idle')
    expect(stateIn(fileA)).toBe('needs-you')
  })
  it('a damaged list does not break the poll', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const onChange = vi.fn()
    const notify = vi.fn()
    const status = createStatus({ onChange, notify })
    await status.refresh()
    expect(onChange).toHaveBeenCalledTimes(1)
    writeFileSync(join(home, 'workspaces.json'), '{not json')
    setHook(ws.session, 'needs-you')
    // The watcher and the timer call refresh with `void`: a rejection there is unhandled.
    await expect(status.refresh()).resolves.toBeUndefined()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it('a wait that takes the place of another is told', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const file = join(home, 'state', `${ws.session}.json`)
    const put = (at: number | undefined, state = 'needs-you'): void => writeFileSync(file, JSON.stringify({ state, at, kind: 'permission', text: 'Te pregunta: x' }))
    const onChange = vi.fn()
    const notify = vi.fn()
    const status = createStatus({ onChange, notify })
    put(5)
    await status.refresh()
    await status.refresh()
    expect(onChange).toHaveBeenCalledTimes(1)
    put(6)
    await status.refresh()
    await status.refresh()
    expect(onChange.mock.calls).toEqual([[ws.id, 'needs-you'], [ws.id, 'needs-you']])
    expect(status.snapshot()).toEqual([{ id: ws.id, state: 'needs-you', at: 6 }])
    expect(notify).not.toHaveBeenCalled()
    // Without a time, or at work, it is told once and no more.
    put(undefined)
    await status.refresh()
    await status.refresh()
    expect(onChange).toHaveBeenCalledTimes(3)
    put(7, 'working')
    await status.refresh()
    put(8, 'working')
    await status.refresh()
    expect(onChange).toHaveBeenCalledTimes(4)
  })

  it('one tmux call per tick whatever the number of works', async () => {
    const { run } = await import('./run')
    const { createStatus } = await import('./status')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b'), await open(SLEEP, 'feat/c')]
    setHook(works[1]!.session, 'needs-you')
    const calls: string[][] = []
    const spy: Runner = (cmd, args, opts) => (cmd === 'tmux' && calls.push(args), run(cmd, args, opts))
    const status = createStatus({ run: spy, onChange: () => {}, notify: () => {} })
    await status.refresh()
    expect(status.states()).toEqual({ [works[0]!.id]: 'idle', [works[1]!.id]: 'needs-you', [works[2]!.id]: 'idle' })
    expect(calls.map((a) => a.find((x) => !x.startsWith('-') && x !== sock))).toEqual(['list-panes'])
  }, 30_000)

  it('a burst of hook writes refreshes once', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const status = createStatus({ onChange: () => {}, notify: () => {} })
    // Its own look every 2 s is not what is counted here.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await status.start()
    let free = (): void => undefined
    try {
      const refresh = vi.spyOn(status, 'refresh')
      await untilWatched(join(home, 'state'), () => refresh.mock.calls.length)
      refresh.mockClear()
      // The events are real and the clock is held: each one that comes pushes the 200 ms, and nothing runs until it is moved.
      const held = heldBursts()
      free = held.free
      await held.step(() => {
        for (let i = 0; i < 10; i++) setHook(ws.session, i % 2 ? 'working' : 'needs-you')
      }, 200)
      expect(refresh).toHaveBeenCalledTimes(1)
      // Events that never stop still refresh at least once a second.
      refresh.mockClear()
      for (let i = 0; i < 14; i++) {
        await held.step(() => setHook(ws.session, i % 2 ? 'working' : 'needs-you'), 100)
      }
      expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(1)
    } finally {
      free()
      vi.useRealTimers()
      status.stop()
    }
  }, 30_000)
})

describe('status notices', () => {
  it('a question after an end of turn notifies again', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const notify = vi.fn()
    const status = createStatus({ onChange: () => {}, notify })
    await status.refresh()
    say(ws.session, 'needs-you', 'Claude dice: He terminado el paso.')
    await status.refresh()
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([['done', 'Claude dice: He terminado el paso.']])
    // Same wait, now a question: one more, with the new text; the same question again is nothing.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Sigo?')
    await status.refresh()
    await status.refresh()
    // A question after a question, or an end of turn after a question, is not news.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Y ahora?')
    await status.refresh()
    say(ws.session, 'needs-you', 'Claude dice: Vale.')
    await status.refresh()
    expect(notify.mock.calls.map((c) => [c[1], c[2]])).toEqual([
      ['done', 'Claude dice: He terminado el paso.'],
      ['ask', 'Te pregunta: ¿Sigo?']
    ])
    // One that says nothing is not news either.
    setHook(ws.session, 'needs-you')
    await status.refresh()
    expect(notify).toHaveBeenCalledTimes(2)
    say(ws.session, 'needs-you', 'Claude dice: Vale.')
    await status.refresh()
    // Once per such change: back to «dice» then «pregunta» is a new change.
    say(ws.session, 'needs-you', 'Te pregunta: ¿Otra?')
    await status.refresh()
    expect(notify).toHaveBeenCalledTimes(3)
  })

  it('an agent that stops is a notice', async () => {
    const { createStatus } = await import('./status')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b'), await open(SLEEP, 'feat/c')]
    // Already stopped when Atril starts: no notice (the first pass only records).
    kill(works[2]!)
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped })
    await status.refresh()
    say(works[1]!.session, 'needs-you')
    await status.refresh()
    kill(works[0]!)
    await settle(status, () => stopped.mock.calls.length, 1)
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch))).toEqual([['feat/a']])
    // From needs-you too; staying stopped is not a second notice.
    kill(works[1]!)
    await settle(status, () => stopped.mock.calls.length, 2)
    await status.refresh()
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch))).toEqual([['feat/a'], ['feat/b']])
  }, 30_000)

  it('closing a work from Atril is not a stop', async () => {
    const { createStatus } = await import('./status')
    const ws = await open(SLEEP)
    const closing = new Set<string>()
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped, closing: (id) => closing.has(id) })
    await status.refresh()
    closing.add(ws.id)
    kill(ws)
    // It is seen stopped, and still no notice.
    await settle(status, () => (status.states()[ws.id] === 'stopped' ? 1 : 0), 1)
    expect(status.states()[ws.id]).toBe('stopped')
    expect(stopped).not.toHaveBeenCalled()
  })

  it('several stops in one pass are one Mac notice', async () => {
    const { createStatus } = await import('./status')
    const { createNotices } = await import('./notices')
    const works = [await open(SLEEP, 'feat/a'), await open(SLEEP, 'feat/b')]
    const notices = createNotices()
    const stopped = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, stopped })
    await status.refresh()
    works.forEach(kill)
    await settle(status, () => stopped.mock.calls.length, 1)
    // One call for the pass, with both: main turns it into one Mac notification.
    expect(stopped.mock.calls.map((c) => c[0].map((w: WorkspaceView) => w.branch).sort())).toEqual([['feat/a', 'feat/b']])
    // Notices keeps one per workspace; the Mac gets a single notification for both, as main wires it.
    const added = []
    for (const w of stopped.mock.calls[0]![0] as WorkspaceView[]) added.push(...(await notices.onAgent(w, 'stopped')))
    expect((await notices.list()).map((n) => [n.kind, n.title]).sort()).toEqual([['stopped', 'feat/a'], ['stopped', 'feat/b']])
    const { createNotifier } = await import('./notify')
    const { readNotifySettings } = await import('./notices')
    const made: Array<{ title: string; body: string }> = []
    const notifier = createNotifier({
      make: (o) => (made.push({ title: o.title, body: o.body }), { on: () => {}, show: () => {} }),
      settings: readNotifySettings,
      context: () => ({ focusOn: false, windowFocused: false }),
      markRead: () => {},
      front: () => {},
      openExternal: () => {},
      reply: async () => 'sent',
      options: async () => 0,
      reopen: async () => ({}),
      closable: async () => undefined
    })
    await notifier.stopped(added)
    expect(made).toEqual([{ title: '2 trabajos se han parado', body: expect.stringMatching(/^feat\/[ab] y feat\/[ab]$/) }])
  }, 30_000)

  it('a long wait reminds you once', async () => {
    const { createStatus } = await import('./status')
    const [old, fresh, gone] = [await open(SLEEP, 'feat/old'), await open(SLEEP, 'feat/new'), await open(SLEEP, 'feat/gone')]
    // Already waiting when Atril starts: it counts from that start.
    say(old.session, 'needs-you')
    let now = 0
    let minutes = 15
    const idle = vi.fn()
    const status = createStatus({ onChange: () => {}, notify: () => {}, idle, idleMinutes: async () => minutes, now: () => now })
    await status.refresh()
    now = 60_000
    say(fresh.session, 'needs-you')
    say(gone.session, 'needs-you')
    await status.refresh()
    // One that leaves needs-you before its time gets none.
    now = 5 * 60_000
    say(gone.session, 'working')
    await status.refresh()
    now = 15 * 60_000 - 1
    await status.refresh()
    expect(idle).not.toHaveBeenCalled()
    now = 15 * 60_000
    await status.refresh()
    expect(idle.mock.calls.map((c) => c[0].branch)).toEqual(['feat/old'])
    // Changing the minutes applies to waits in progress: 10 min is already past for the newer one.
    minutes = 10
    await status.refresh()
    await status.refresh()
    expect(idle.mock.calls.map((c) => [c[0].branch, c[1]])).toEqual([['feat/old', 15], ['feat/new', 10]])
    // Once per entry: a new entry counts again.
    say(old.session, 'working')
    await status.refresh()
    say(old.session, 'needs-you')
    now = 30 * 60_000
    await status.refresh()
    now = 40 * 60_000
    await status.refresh()
    expect(idle).toHaveBeenCalledTimes(3)
  }, 30_000)
})
