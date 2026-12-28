import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Runner } from './run'
import { cleanTmp, killTmux, makeRegisteredRepo, reapTestServers, tmp, tmuxOut, tmuxSock } from './test-helpers'
import { until } from '../../test/wait'

const SLEEP = ['sh', '-c', 'sleep 300']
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

describe('tmux', () => {
  it('a Mac with no terminal free for a moment is asked again', async () => {
    const { newSession, respawn, splitCommand } = await import('./tmux')
    const busy = { code: 1, stdout: '', stderr: 'respawn pane failed: fork failed: Device not configured\n' }
    const answers = (...all: object[]) => vi.fn(async () => (all.length > 1 ? all.shift() : all[0]) as never)
    const twice = answers(busy, busy, { code: 0, stdout: '', stderr: '' })
    await respawn('%1', '/', ['true'], twice)
    expect(twice).toHaveBeenCalledTimes(3)
    // An agent beside another, too.
    const beside = answers(busy, { code: 0, stdout: '%2\n', stderr: '' })
    expect(await splitCommand('w1', '/', ['true'], beside)).toBe('%2')
    const fresh = answers(busy, { code: 0, stdout: '%3\n', stderr: '' })
    expect(await newSession('w2', '/', ['true'], fresh)).toBe('%3')
    // Three times at most; and anything else is not asked again.
    const never = answers(busy)
    await expect(respawn('%1', '/', ['true'], never)).rejects.toThrow('Device not configured')
    expect(never).toHaveBeenCalledTimes(3)
    const gone = answers({ code: 1, stdout: '', stderr: "can't find pane: %1" })
    await expect(respawn('%1', '/', ['true'], gone)).rejects.toThrow("can't find pane")
    expect(gone).toHaveBeenCalledTimes(1)
  })

  it('without its own socket a tmux call throws and starts nothing', async () => {
    // W1209: a late call from a timed-out test must never reach the person's default tmux server.
    const tmux = await import('./tmux')
    const { run } = await import('./run')
    delete process.env['ATRIL_TMUX_SOCKET']
    // Even a broken guard could only reach a fresh, empty socket folder.
    const prev = process.env['TMUX_TMPDIR']
    const dir = tmp()
    process.env['TMUX_TMPDIR'] = dir
    try {
      await expect(tmux.newSession('nosock', tmp(), ['true'])).rejects.toThrow(/ATRIL_TMUX_SOCKET/)
      await expect(tmux.hasSession('nosock')).rejects.toThrow(/ATRIL_TMUX_SOCKET/)
      await expect(run('tmux', ['list-sessions'])).rejects.toThrow(/ATRIL_TMUX_SOCKET/)
      expect(readdirSync(dir)).toEqual([])
      // `tmux -V` reaches no server; a fake runner is never stopped.
      expect((await run('tmux', ['-V'])).code).toBe(0)
      expect(await tmux.hasSession('nosock', async () => ({ code: 0, stdout: '', stderr: '' }))).toBe(true)
    } finally {
      // A broken guard's server lives in that folder only: end it before the folder goes.
      spawnSync('tmux', ['kill-server'], { env: { ...process.env, TMUX_TMPDIR: dir }, stdio: 'ignore' })
      if (prev === undefined) delete process.env['TMUX_TMPDIR']
      else process.env['TMUX_TMPDIR'] = prev
    }
  })

  it("the reaper kills dead runs' test servers and nothing else", () => {
    // W1210: a run killed before afterEach leaves its servers; the next run's setup ends them by the dead pid.
    expect(sock).toMatch(new RegExp(`^atril-test-${process.env['ATRIL_TEST_PID']}-`))
    let dead = 4_000_000
    for (;;) {
      try {
        process.kill(dead, 0)
        dead++
      } catch {
        break
      }
    }
    const rand = Math.random().toString(36).slice(2, 8)
    const socks = { dead: `atril-test-${dead}-${rand}`, live: `atril-test-${process.pid}-${rand}`, old: `atril-test-${rand}x` }
    const up = (s: string): boolean => {
      try {
        tmuxOut(s, 'has-session')
        return true
      } catch {
        return false
      }
    }
    try {
      for (const s of Object.values(socks)) tmuxOut(s, 'new-session', '-d', 'sleep', '300')
      reapTestServers()
      expect([up(socks.dead), up(socks.live), up(socks.old)]).toEqual([false, true, true])
      reapTestServers(process.pid)
      expect([up(socks.live), up(socks.old)]).toEqual([false, true])
    } finally {
      for (const s of Object.values(socks)) killTmux(s)
    }
  })

  it('a session sees the bundled libretto first on an older server', async () => {
    // A server started before Atril, with a PATH that has no bundled folder.
    const tmuxDir = execFileSync('sh', ['-c', 'command -v tmux'], { encoding: 'utf8' }).trim().replace(/\/tmux$/, '')
    const own = tmp()
    writeFileSync(join(own, 'libretto'), '#!/bin/sh\necho own\n')
    chmodSync(join(own, 'libretto'), 0o755)
    execFileSync('tmux', ['-L', sock, 'new-session', '-d', '-s', 'older', 'sleep', '300'], { env: { ...process.env, PATH: `${own}:/usr/bin:/bin:${tmuxDir}` } })
    const bundled = join(tmp(), 'bin')
    mkdirSync(bundled)
    writeFileSync(join(bundled, 'libretto'), '#!/bin/sh\necho bundled\n')
    chmodSync(join(bundled, 'libretto'), 0o755)
    const saved = process.env['PATH']
    process.env['PATH'] = `${bundled}:${own}:/usr/bin:/bin:${tmuxDir}`
    try {
      const tmux = await import('./tmux')
      const cwd = tmp()
      await tmux.newSession('lb', cwd, ['sh', '-c', 'command -v libretto > agent.txt; exec sleep 300'])
      await tmux.splitCommand('lb', cwd, ['sh', '-c', 'command -v libretto > split.txt; exec sleep 300'])
      // The shell makes the file before it writes in it.
      const read = (f: string): Promise<string> => until(() => (existsSync(join(cwd, f)) ? readFileSync(join(cwd, f), 'utf8').trim() : ''))
      expect(await read('agent.txt')).toBe(join(bundled, 'libretto'))
      expect(await read('split.txt')).toBe(join(bundled, 'libretto'))
    } finally {
      process.env['PATH'] = saved
    }
  })

  it('keys reach a pane that a read-only client watches', async () => {
    // W196: Atril's terminal is `tmux attach -r`; tmux 3.7 then refuses send-keys to that session ("client is read-only").
    const tmux = await import('./tmux')
    const pane = await tmux.newSession('roro', tmp(), ['cat'])
    // `script` gives the client the tty it needs; the sleep keeps its stdin open while the test runs.
    const attach = `tmux -L ${sock} attach -r -t =atril-roro`
    const watcher = spawn('sh', ['-c', `sleep 30 | script -q ${process.platform === 'darwin' ? `/dev/null ${attach}` : `-c '${attach}' /dev/null`}`], { stdio: 'ignore', detached: true, env: { ...process.env, TERM: 'xterm-256color' } })
    try {
      const clients = (): string => tmuxOut(sock, 'list-clients', '-F', '#{client_readonly}').trim()
      await until(clients, (v) => v === '1')
      const shown = (want: string): Promise<string> => until(() => tmuxOut(sock, 'capture-pane', '-p', '-t', pane), (v) => v.includes(want))
      expect(await tmux.sendText(pane, 'hola literal', undefined)).toBe(true)
      expect(await tmux.sendKey(pane, '2')).toBe(true)
      expect(await tmux.pasteText(pane, 'pegado')).toBe(true)
      expect(await tmux.pressKey(pane, 'Enter')).toBe(true)
      // `cat` echoes each line it gets: the typed one, the key with its Enter, the paste with its Enter.
      const lines = (await shown('pegado\npegado')).split('\n')
      expect(lines.filter((l) => l === 'hola literal')).toHaveLength(2)
      expect(lines.filter((l) => l === '2')).toHaveLength(2)
      expect(lines.filter((l) => l === 'pegado')).toHaveLength(2)
    } finally {
      process.kill(-watcher.pid!, 'SIGTERM')
    }
  })

  it('an agent that exits at once still leaves its session', async () => {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    // `true` exits before any option could be set after the fact: the race that lost the session.
    const results = await Promise.all(
      ['feat/q1', 'feat/q2', 'feat/q3'].map((branch) => openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['true'] }))
    )
    for (const r of results) {
      if (!('workspace' in r)) throw new Error(r.error)
      // The session must survive the agent's exit; under load the exit itself may take a moment.
      const dead = (): string => tmuxOut(sock, 'display', '-p', '-t', r.workspace.paneId, '#{pane_dead}').trim()
      await until(dead, (v) => v === '1')
    }
  })

  it('task text reaches the agent as one literal argument', async () => {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const out = join(home, 'agent')
    // The fake agent records how many arguments it got and each one NUL-terminated.
    const agent = ['sh', '-c', 'printf %s "$#" > "$0.n"; for a; do printf "%s\\0" "$a"; done > "$0.args"; : > "$0.done"', out]
    const text = `--dangerously-skip-permissions $(touch ${home}/pwned); echo "a" 'b'\nsecond line`
    for (const [i, command] of ['flow', 'attacca'].entries()) {
      const r = await openWorktree({ repoId: 'demo', branch: `feat/own${i}`, agent: 'claude', task: `  ${text} `, ...(i === 1 && { auto: true }), argv: agent })
      if (!('workspace' in r)) throw new Error(r.error)
      await until(() => existsSync(`${out}.done`))

      expect(readFileSync(`${out}.n`, 'utf8')).toBe('1')
      expect(readFileSync(`${out}.args`, 'utf8')).toBe(`/libretto:libretto-${command} ${text}\0`)
      expect(existsSync(join(home, 'pwned'))).toBe(false)
      rmSync(`${out}.done`)
    }
  })

  it('starts the agent in a named tmux session', async () => {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch: 'feat/x', agent: 'claude', argv: SLEEP })
    if (!('workspace' in r)) throw new Error(r.error)
    const ws = r.workspace

    expect(ws.session).toBe(`atril-${ws.id}`)
    expect(ws.id).toMatch(/^[a-z0-9]{8}$/)
    expect(tmuxOut(sock, 'list-sessions', '-F', '#{session_name}').trim()).toBe(`atril-${ws.id}`)
    expect(tmuxOut(sock, 'show-options', '-v', '-t', ws.session, 'remain-on-exit').trim()).toBe('on')
    expect(tmuxOut(sock, 'list-panes', '-t', ws.session, '-F', '#{pane_id}').split('\n')).toContain(ws.paneId)
  })

  it('reattaches to sessions that outlived the app', async () => {
    makeRegisteredRepo(home)
    const first = await import('./workspaces')
    const r = await first.openWorktree({ repoId: 'demo', branch: 'feat/y', agent: 'claude', argv: SLEEP })
    if (!('workspace' in r)) throw new Error(r.error)
    const before = tmuxOut(sock, 'list-sessions', '-F', '#{session_name}').trim().split('\n')

    // Simulated restart: a fresh module graph reads everything from disk and tmux.
    vi.resetModules()
    const second = await import('./workspaces')
    const list = await second.listWorkspaces()

    expect(list).toHaveLength(1)
    expect(list[0]?.id).toBe(r.workspace.id)
    expect(list[0]?.alive).toBe(true)
    expect(tmuxOut(sock, 'list-sessions', '-F', '#{session_name}').trim().split('\n')).toEqual(before)
  })

  it('split adds a pane to the session', async () => {
    makeRegisteredRepo(home)
    const { openWorktree } = await import('./workspaces')
    const r = await openWorktree({ repoId: 'demo', branch: 'feat/z', agent: 'claude', argv: SLEEP })
    if (!('workspace' in r)) throw new Error(r.error)
    const ws = r.workspace
    const panes = (): string[] => tmuxOut(sock, 'list-panes', '-t', ws.session, '-F', '#{pane_current_path}').trim().split('\n')
    expect(panes()).toHaveLength(1)
    // A decoy opened later is tmux's "most recent" session: a sloppy target would split it instead.
    const d = await openWorktree({ repoId: 'demo', branch: 'feat/decoy', agent: 'claude', argv: SLEEP })
    if (!('workspace' in d)) throw new Error(d.error)
    const decoyPanes = (): number => tmuxOut(sock, 'list-panes', '-t', d.workspace.session, '-F', '#{pane_id}').trim().split('\n').length

    const { splitPane } = await import('./tmux')
    await splitPane(ws.id, 'h', ws.path)

    expect(panes()).toHaveLength(2)
    expect(decoyPanes()).toBe(1)
    expect(panes().map((p) => realpathSync(p))).toEqual([realpathSync(ws.path), realpathSync(ws.path)])
    expect(tmuxOut(sock, 'list-panes', '-t', ws.session, '-F', '#{pane_id}').split('\n')).toContain(ws.paneId)
  })

  it('the snapshot is shared for a second and dropped by any session change', async () => {
    const { run } = await import('./run')
    const tmux = await import('./tmux')
    const cwd = tmp()
    let lists = 0
    const spy: Runner = (cmd, args, opts) => {
      if (cmd === 'tmux' && args.includes('list-panes')) lists++
      return run(cmd, args, opts)
    }
    const a = await tmux.newSession('aaaa', cwd, SLEEP)
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      // Many readers within a second: one tmux command.
      expect(await tmux.sessionListed('aaaa', spy)).toBe(true)
      expect(await tmux.paneListedDead(a, spy)).toBe(false)
      expect(await tmux.sessionListed('bbbb', spy)).toBe(false)
      expect(lists).toBe(1)
      vi.setSystemTime(Date.now() + 999)
      await tmux.sessionListed('aaaa', spy)
      expect(lists).toBe(1)
      vi.setSystemTime(Date.now() + 2)
      await tmux.sessionListed('aaaa', spy)
      expect(lists).toBe(2)

      // Creating, splitting, killing: each is seen at once.
      const b = await tmux.newSession('bbbb', cwd, SLEEP)
      expect(await tmux.sessionListed('bbbb', spy)).toBe(true)
      expect(lists).toBe(3)
      await tmux.splitPane('bbbb', 'h', cwd)
      expect((await tmux.panes(spy)).filter((p) => p.session === 'atril-bbbb')).toHaveLength(2)
      expect(lists).toBe(4)
      await tmux.killPane(b)
      expect(await tmux.paneListedDead(b, spy)).toBe(true)
      expect(lists).toBe(5)
      await tmux.killSession('aaaa')
      expect(await tmux.sessionListed('aaaa', spy)).toBe(false)
      expect(await tmux.paneListedDead(a, spy)).toBe(true)
      expect(lists).toBe(6)
      // An agent that exits keeps its session, with its pane marked dead (remain-on-exit).
      const c = await tmux.newSession('cccc', cwd, ['true'])
      vi.useRealTimers()
      await until(() => (tmux.dropPanes(), tmux.paneListedDead(c, spy)))
      expect(await tmux.sessionListed('cccc', spy)).toBe(true)
      // No server at all: nothing is listed, nothing throws.
      killTmux(sock)
      tmux.dropPanes()
      expect(await tmux.panes(spy)).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})
    it('a server that does not answer does not hang the cleanup', async () => {
      // It takes the call and says nothing, as one that went round in circles did for half an hour.
      const sock = tmuxSock()
      const dir = join(process.env['TMUX_TMPDIR'] ?? '/tmp', `tmux-${process.getuid!()}`)
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      const stuck = spawn(process.execPath, ['-e', `require('net').createServer(() => {}).listen(process.argv[2], () => console.log('up'))`, `tmux -L ${sock} `, join(dir, sock)])
      try {
        await once(stuck.stdout, 'data')
        const gone = once(stuck, 'exit')
        killTmux(sock)
        expect((await gone)[1]).toBe('SIGKILL')
      } finally {
        stuck.kill('SIGKILL')
      }
    }, 15_000)

