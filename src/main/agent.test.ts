import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Effort } from '../preload/api'
import { translate } from '../preload/i18n'
import { effortOptions, modelOptions } from '../renderer/components/models'
import { agentArgv, EFFORTS, hooksSettings, MODELS } from './agent'
import { resourcesDir } from './paths'
import { run } from './run'
import { agentSpy, cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock, workThatMergedMain } from './test-helpers'
import { updateClaudeConfig, withTrust } from './trust'
import { start } from './jira/start'
import { openWorktree, removeWorkspace } from './workspaces'

describe('agentArgv', () => {
  it('the flow prompt is the last argument, after every flag', () => {
    const prompt = '/libretto:libretto-flow --dangerously-skip-permissions'
    const argv = agentArgv({ model: 'opus', prompt })
    expect(argv.at(-1)).toBe(prompt)
    expect(argv.filter((a) => a === prompt)).toHaveLength(1)
    expect(argv.indexOf('--model')).toBeLessThan(argv.length - 1)
  })

  it('claude starts with the bundled libretto plugin', () => {
    const argv = agentArgv()
    expect(argv[0]).toBe('claude')
    const flag = argv.indexOf('--plugin-dir')
    expect(flag).toBeGreaterThan(0)
    const dir = argv[flag + 1] ?? ''
    expect(statSync(dir).isDirectory()).toBe(true)
    expect(JSON.parse(readFileSync(join(dir, '.claude-plugin', 'plugin.json'), 'utf8')).name).toBe('libretto')
    expect(existsSync(join(dir, 'skills'))).toBe(true)
  })

  it('claude loads the hooks file that reports agent state', () => {
    const argv = agentArgv()
    const flag = argv.indexOf('--settings')
    expect(flag).toBeGreaterThan(0)
    expect(flag).toBeLessThan(argv.indexOf('--plugin-dir'))
    expect(argv[flag + 1]).toMatch(/hooks\.json$/)
    expect(Object.keys(hooksSettings().hooks).sort()).toEqual(['Notification', 'PostToolUse', 'PostToolUseFailure', 'PreToolUse', 'Stop', 'SubagentStart', 'SubagentStop', 'UserPromptSubmit'])
    const command = hooksSettings().hooks['Stop']?.[0]?.hooks[0]?.command ?? ''
    expect(command).toBe(`ELECTRON_RUN_AS_NODE=1 "${process.execPath}" "${join(resourcesDir(), 'claude-hook.mjs')}" Stop`)
  })

  it("claude keeps the person's own skills", () => {
    const argv = agentArgv()
    for (const drop of ['--setting-sources', '--bare', '--strict-mcp-config']) expect(argv).not.toContain(drop)
  })
})

describe('model', () => {
  let sock: string
  let home: string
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

  it('chosen model reaches claude and the record', async () => {
    expect(agentArgv({ model: 'opus' }).slice(-2)).toEqual(['--model', 'opus'])
    expect(agentArgv({ model: 'default' })).not.toContain('--model')
    expect(agentArgv()).not.toContain('--model')

    const spy = agentSpy(run)
    const r = await openWorktree({ repoId: 'demo', branch: 'feat/m', agent: 'claude', model: 'haiku' }, spy.run)
    if (!('workspace' in r)) throw new Error(r.error)

    const argv = spy.argvs[0]!
    expect(argv.slice(argv.indexOf('--model'), argv.indexOf('--model') + 2)).toEqual(['--model', 'haiku'])
    const stored = JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')).workspaces[0]
    expect(stored.model).toBe('haiku')

    // W34: Fable is not offered; the effort picker beside the model offers default plus the four levels.
    const id = (k: string): string => translate('es', k)
    expect(MODELS).toEqual(['default', 'opus', 'sonnet', 'haiku'])
    expect(modelOptions(id).map((m) => m.value)).toEqual([...MODELS])
    expect(effortOptions(id)).toEqual([
      { value: 'default', label: 'Por defecto' },
      { value: 'low', label: 'Bajo' },
      { value: 'medium', label: 'Medio' },
      { value: 'high', label: 'Alto' },
      { value: 'xhigh', label: 'Muy alto' }
    ])
  })

  it('effort reaches the command only from the list', async () => {
    expect(EFFORTS).toEqual(['low', 'medium', 'high', 'xhigh'])
    const prompt = '/libretto:libretto-flow PF-1'
    for (const effort of EFFORTS) {
      const argv = agentArgv({ model: 'opus', effort, prompt })
      expect(argv.slice(argv.indexOf('--effort'), argv.indexOf('--effort') + 2)).toEqual(['--effort', effort])
      expect(argv.at(-1)).toBe(prompt)
    }
    for (const effort of ['default', undefined, 'max', '--dangerously-skip-permissions'] as Array<Effort | undefined>) {
      expect(agentArgv({ effort, prompt })).toEqual(agentArgv({ prompt }))
    }

    const spy = agentSpy(run)
    const r = await openWorktree({ repoId: 'demo', branch: 'feat/e', agent: 'claude', effort: 'xhigh' }, spy.run)
    if (!('workspace' in r)) throw new Error(r.error)
    expect(spy.argvs[0]!.slice(spy.argvs[0]!.indexOf('--effort'), spy.argvs[0]!.indexOf('--effort') + 2)).toEqual(['--effort', 'xhigh'])
    const plain = await openWorktree({ repoId: 'demo', branch: 'feat/d', agent: 'claude', effort: 'default' }, spy.run)
    if (!('workspace' in plain)) throw new Error(plain.error)
    expect(spy.argvs[1]).not.toContain('--effort')
    const stored = JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')).workspaces
    expect(stored[0].effort).toBe('xhigh')
    expect(stored[1]).not.toHaveProperty('effort')

    // «Empezar»: the command it runs carries the effort before the prompt; the record keeps it. What it shows is W766's.
    const jira = await start({ key: 'PF-8', components: [], repoId: 'demo', branch: 'PF-8', model: 'sonnet', effort: 'medium', group: 'doing' }, { run: spy.run, creds: null })
    if (!('workspace' in jira)) throw new Error(jira.error)
    const argv = spy.argvs[2]!
    expect(argv.slice(argv.indexOf('--effort'), argv.indexOf('--effort') + 2)).toEqual(['--effort', 'medium'])
    expect(argv.indexOf('--effort')).toBeLessThan(argv.length - 1)
    expect(jira.workspace.effort).toBe('medium')
    const none = await start({ key: 'PF-9', components: [], repoId: 'demo', branch: 'PF-9', model: 'default', group: 'doing' }, { run: spy.run, creds: null })
    if (!('workspace' in none)) throw new Error(none.error)
    expect(spy.argvs[3]).not.toContain('--effort')
    expect(none.workspace).not.toHaveProperty('effort')
  })
})

describe('trust prompt', () => {
  const base = {
    numStartups: 7,
    projects: { '/other': { hasTrustDialogAccepted: false, allowedTools: ['x'] }, '/wt/a': { history: [1] } }
  }

  it('claude in an atril workspace skips the trust prompt', () => {
    const next = withTrust(base, '/wt/a') as typeof base
    expect(next.projects['/wt/a']).toEqual({ history: [1], hasTrustDialogAccepted: true })
    expect(next.projects['/other']).toEqual(base.projects['/other'])
    expect(next.numStartups).toBe(7)
    expect(withTrust(next, '/wt/a')).toEqual(next)
    expect((withTrust({}, '/new') as { projects: object }).projects).toEqual({ '/new': { hasTrustDialogAccepted: true } })
    expect(base.projects['/wt/a']).toEqual({ history: [1] })
  })

  it('trust write keeps a change made by another process while it runs', async () => {
    const dir = tmp()
    mkdirSync(dir, { recursive: true })
    const file = join(dir, '.claude.json')
    writeFileSync(file, JSON.stringify({ a: 1 }))
    let first = true
    const ok = await updateClaudeConfig((c) => {
      if (first) {
        first = false
        // Another Claude process rewrites the file between our read and our rename.
        writeFileSync(file, JSON.stringify({ a: 1, theirs: true, pad: 'x'.repeat(10) }))
      }
      return withTrust(c, '/wt/b')
    }, file)
    expect(ok).toBe(true)
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.theirs).toBe(true)
    expect(saved.projects['/wt/b'].hasTrustDialogAccepted).toBe(true)
  })
})

describe('automatic mode', () => {
  let sock: string
  let home: string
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

  const stored = (): { auto?: boolean }[] => JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')).workspaces

  it('automatic mode starts attacca and is recorded', async () => {
    const spy = agentSpy(run)
    const task = await openWorktree({ repoId: 'demo', branch: 'feat/a', agent: 'claude', task: '  fix it  ', auto: true }, spy.run)
    if (!('workspace' in task)) throw new Error(task.error)
    expect(spy.argvs[0]!.at(-1)).toBe('/libretto:libretto-attacca fix it')
    expect(task.workspace.auto).toBe(true)
    expect(stored()[0]!.auto).toBe(true)

    const jira = await start({ key: 'PF-9', components: [], repoId: 'demo', branch: 'PF-9', model: 'default', auto: true }, { run: spy.run, creds: null })
    if (!('workspace' in jira)) throw new Error(jira.error)
    expect(spy.argvs[1]!.at(-1)).toBe('/libretto:libretto-attacca PF-9')
    expect(jira.workspace.auto).toBe(true)

    // Only `true` counts: anything else crossing IPC keeps the manual flow and no field.
    for (const [i, auto] of (['true', 1, {}, null, false] as unknown[]).entries()) {
      const r = await openWorktree({ repoId: 'demo', branch: `feat/m${i}`, agent: 'claude', task: 'x', auto: auto as boolean }, spy.run)
      if (!('workspace' in r)) throw new Error(r.error)
      expect(spy.argvs[2 + i]!.at(-1)).toBe('/libretto:libretto-flow x')
      expect(r.workspace).not.toHaveProperty('auto')
    }
    expect(stored().filter((r) => 'auto' in r)).toHaveLength(2)
  }, 60000)

  it('the automatic marker lives as long as the workspace', async () => {
    const markers = (): string[] => (existsSync(join(home, 'auto')) ? readdirSync(join(home, 'auto')) : [])
    let atStart: string[] | undefined
    const spy = agentSpy(run)
    const probing: typeof run = (cmd, args, opts) => {
      if (cmd === 'tmux' && args.includes('new-session')) atStart = markers()
      return spy.run(cmd, args, opts)
    }
    const manual = await openWorktree({ repoId: 'demo', branch: 'feat/man', agent: 'claude', task: 'x' }, spy.run)
    if (!('workspace' in manual)) throw new Error(manual.error)
    expect(markers()).toEqual([])

    const r = await openWorktree({ repoId: 'demo', branch: 'feat/auto', agent: 'claude', task: 'x', auto: true }, probing)
    if (!('workspace' in r)) throw new Error(r.error)
    expect(atStart).toEqual([r.workspace.session])
    expect(markers()).toEqual([r.workspace.session])

    // A session that fails to start leaves no marker behind.
    const failing: typeof run = (cmd, args, opts) => (cmd === 'tmux' && args.includes('new-session') ? Promise.resolve({ code: 1, stdout: '', stderr: 'no server' }) : spy.run(cmd, args, opts))
    await openWorktree({ repoId: 'demo', branch: 'feat/fail', agent: 'claude', task: 'x', auto: true }, failing).catch(() => undefined)
    expect(markers()).toEqual([r.workspace.session])

    expect(await removeWorkspace(manual.workspace.id, run)).toEqual({ ok: true })
    expect(markers()).toEqual([r.workspace.session])
    expect(await removeWorkspace(r.workspace.id, run)).toEqual({ ok: true })
    expect(markers()).toEqual([])
  })

  const ASK = '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Modo automático: confirma antes de subir"}}'
  type Case = [event: string, payload: object, asks: boolean]
  const bash = (command: string, asks: boolean, event = 'PreToolUse', tool = 'Bash'): Case => [event, { tool_name: tool, tool_input: { command } }, asks]
  const CASES: Case[] = [
    bash('git push origin feat/x', true),
    bash('git push', true),
    bash('npm test && git push -u origin HEAD', true),
    bash('cd repo; git -C /somewhere push', true),
    bash('git -c user.name=x push', true),
    bash('(gh pr create --fill)', true),
    bash('echo go | glab mr create', true),
    bash('sh -c "git push"', true),
    bash("bash -c 'git push origin x'", true),
    bash('/usr/bin/git push', true),
    bash('git -C "/a b" --no-pager push', true),
    bash('echo `git push`', true),
    bash('git --git-dir=.git push', true),
    bash('gh -R o/r pr create', true),
    bash('git status', false),
    bash('git pushy', false),
    bash('rg "gh pr" src', false),
    bash('git push', false, 'PostToolUse'),
    bash('git push', false, 'PreToolUse', 'Edit'),
    ['PreToolUse', { tool_name: 'Bash', tool_input: {} }, false],
    ['PreToolUse', { tool_name: 'Bash', tool_input: { command: 5 } }, false],
    ['PreToolUse', null as unknown as object, false],
    bash('git log; echo push', false)
  ]

  async function runHooks(auto: boolean, cases: Case[] = CASES): Promise<string[]> {
    const dir = tmp()
    const steps = cases.map(([event, payload], i) => {
      writeFileSync(join(dir, `in-${i}.json`), JSON.stringify(payload))
      const command = hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''
      return `${command} <'${join(dir, `in-${i}.json`)}' >'${join(dir, `out-${i}`)}'`
    })
    const r = await openWorktree({
      repoId: 'demo',
      branch: 'feat/hook',
      agent: 'claude',
      ...(auto && { auto: true }),
      argv: ['sh', '-c', `${steps.join('; ')}; touch '${join(dir, 'done')}'; sleep 300`]
    })
    if (!('workspace' in r)) throw new Error(r.error)
    const end = Date.now() + 15000
    while (!existsSync(join(dir, 'done')) && Date.now() < end) await new Promise((ok) => setTimeout(ok, 100))
    return cases.map((_, i) => readFileSync(join(dir, `out-${i}`), 'utf8'))
  }

  // W420: a word inside a heredoc body is text, not a command.
  const HEREDOCS: Case[] = [
    bash("python3 - <<'EOF'\nassert 'git push' in t\nEOF\npnpm vitest", false),
    bash('cat <<EOF\ngit push\nEOF', false),
    bash('cat <<"EOF"\ngh pr create\nEOF', false),
    bash('cat << EOF\nglab mr create\nEOF', false),
    bash('cat <<-EOF\n\tgit push\n\tEOF', false)
  ]
  // W421: nor is a word inside a quoted string.
  const QUOTES: Case[] = [
    bash('git commit -m "docs: mention git push"', false),
    bash("git commit -m 'gh pr create now asks'", false),
    bash('git commit -m "first line\n\ngit push in the body"', false)
  ]
  // W422: a real upload around them still asks.
  const AROUND: Case[] = [
    bash('cat <<EOF\nnotes\nEOF\ngit push', true),
    bash('git commit -m "x" && git push', true),
    bash('cat <<-EOF\n\tnotes\n\tEOF\ngit push origin x', true),
    bash('echo "a <<EOF"; git push', true),
    bash('cat <<EOF\ngit push', true),
    bash('cat <<<EOF; git push', true),
    bash('echo $((1 << 2)); git push', true),
    bash("echo don\\'t; git push; echo 'x'", true),
    bash('bash -lc "git push"', true),
    bash("sh -ec 'gh pr create'", true)
  ]
  const ASKED = (cases: Case[]): string[] => cases.map(([, , asks]) => (asks ? ASK : ''))

  it('the hook ignores a push inside a heredoc body', async () => {
    expect(await runHooks(true, HEREDOCS)).toEqual(ASKED(HEREDOCS))
  }, 30000)

  it('the hook ignores a push inside a quoted string', async () => {
    expect(await runHooks(true, QUOTES)).toEqual(ASKED(QUOTES))
  }, 30000)

  it('the hook still asks for a real push around heredocs and quotes', async () => {
    expect(await runHooks(true, AROUND)).toEqual(ASKED(AROUND))
  }, 30000)

  it('the hook asks before an automatic push', async () => {
    const outs = await runHooks(true)
    expect(outs).toEqual(CASES.map(([, , asks]) => (asks ? ASK : '')))
    // The existing state file is still written.
    expect(readdirSync(join(home, 'state')).length).toBe(1)
  }, 30000)

  it('the hook stays silent without the marker', async () => {
    expect(await runHooks(false)).toEqual(CASES.map(() => ''))
  }, 30000)
})

describe('subagents hook', () => {
  let sock: string
  let home: string
  let n = 0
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

  interface Entry { id: string; type: string; description?: string; transcript?: string; startedAt: number; endedAt?: number }
  interface Pending { type: string; description: string; at: number }
  interface Seed { entries?: Entry[]; pending?: Pending[]; state?: object; paused?: true; noState?: true }
  const NOW = (): number => Math.floor(Date.now() / 1000)
  const agent = (type: string, extra: object = {}, tool = 'Agent'): [string, object] => ['PreToolUse', { tool_name: tool, tool_input: { subagent_type: type, description: `d-${type}`, prompt: 'SECRET-PROMPT', ...extra } }]

  /** Runs the real hook for each event in a fresh workspace; the optional seed is on disk before the first one. */
  async function fireIn(events: [string, object][], seed?: Seed): Promise<{ session: string; file: Seed | undefined; outs: string[] }> {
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
      argv: ['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.1; done; ${steps.join('; ')}; touch '${join(dir, 'done')}'; sleep 300`]
    })
    if (!('workspace' in r)) throw new Error(r.error)
    const session = r.workspace.session
    if (seed?.state) {
      mkdirSync(join(home, 'state'), { recursive: true })
      writeFileSync(join(home, 'state', `${session}.json`), JSON.stringify(seed.state))
    }
    // A work started with a first message has no state file until its first hook (W1162).
    if (seed?.noState) rmSync(join(home, 'state', `${session}.json`), { force: true })
    if (seed?.paused) {
      mkdirSync(join(home, 'paused'), { recursive: true })
      writeFileSync(join(home, 'paused', session), '1')
    }
    if (seed && !seed.state && !seed.paused && !seed.noState) {
      mkdirSync(join(home, 'subagents'), { recursive: true })
      writeFileSync(join(home, 'subagents', `${session}.json`), JSON.stringify({ entries: seed.entries ?? [], pending: seed.pending ?? [] }))
    }
    writeFileSync(gate, '')
    const end = Date.now() + 15000
    while (!existsSync(join(dir, 'done')) && Date.now() < end) await new Promise((ok) => setTimeout(ok, 100))
    const path = join(home, 'subagents', `${session}.json`)
    const outs = events.map((_, i) => (existsSync(join(dir, `out-${i}`)) ? readFileSync(join(dir, `out-${i}`), 'utf8') : ''))
    return { session, file: existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined, outs }
  }
  const start = (id: string, type: string, extra: object = {}): [string, object] => ['SubagentStart', { agent_id: id, agent_type: type, prompt: 'SECRET-PROMPT', ...extra }]
  const stop = (id: string, type: string): [string, object] => ['SubagentStop', { agent_id: id, agent_type: type, agent_transcript_path: '/SECRET-PATH.jsonl', last_assistant_message: 'SECRET-LAST', stop_hook_active: false }]
  const finished = (i: number): Entry => ({ id: `f${i}`, type: 'explorer', startedAt: i, endedAt: i + 1 })
  const running = (i: number): Entry => ({ id: `r${i}`, type: 'explorer', startedAt: 100 + i })

  it('a subagent start records its transcript', async () => {
    const t = '/x/sess.jsonl'
    const { session, file } = await fireIn(
      [
        start('a1', 'explorer', { transcript_path: t }),
        start('a2', 'Plan', { transcript_path: '/x/sess.txt' }),
        start('a3', 'Plan', { transcript_path: 7 }),
        start('a4', 'Plan')
      ],
      { entries: [], pending: [{ type: 'explorer', description: 'viejo', at: NOW() }] }
    )
    expect(file?.entries?.map((e) => [e.id, e.type, e.transcript])).toEqual([
      ['a1', 'explorer', '/x/sess/subagents/agent-a1.jsonl'],
      ['a2', 'Plan', undefined],
      ['a3', 'Plan', undefined],
      ['a4', 'Plan', undefined]
    ])
    for (const e of file!.entries!) expect(e.startedAt).toBeGreaterThanOrEqual(NOW() - 20)
    // The leftover pending queue is gone at the next write; no description comes from the hook.
    expect(file?.pending).toBeUndefined()
    expect(file?.entries?.every((e) => e.description === undefined)).toBe(true)
    expect(readFileSync(join(home, 'subagents', `${session}.json`), 'utf8')).not.toContain('SECRET')

    // A PreToolUse never writes the file; the Agent call still counts as working and as activity.
    const pre = await fireIn([agent('explorer', { description: 'T5 paginación' }), agent('x', {}, 'Task')])
    expect(pre.file).toBeUndefined()
    expect(JSON.parse(readFileSync(join(home, 'state', `${pre.session}.json`), 'utf8')).state).toBe('working')
    expect(readFileSync(join(home, 'activity', `${pre.session}.jsonl`), 'utf8')).toContain('Lanzando un subagente: T5 paginación')
  }, 30000)

  it('the hook keeps where the transcript is', async () => {
    const pointer = (session: string): string | undefined => {
      const file = join(home, 'transcripts', session)
      return existsSync(file) ? readFileSync(file, 'utf8') : undefined
    }
    // Any event carries it, a subagent one too; only the path is written, never the rest of the payload.
    const t = join(home, 'claude', 'sess.jsonl')
    const sub = await fireIn([start('a1', 'explorer', { transcript_path: t })])
    expect(pointer(sub.session)).toBe(`${t}\n`)
    // One line per transcript, added when new (a resumed session gets a second); the rest leave it as it is.
    const kept = await fireIn([
      ['UserPromptSubmit', { prompt: 'SECRET-PROMPT', transcript_path: '/x/first.jsonl' }],
      ['Stop', { transcript_path: '/x/first.jsonl', last_assistant_message: 'SECRET-LAST' }],
      ['PreToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, transcript_path: '/x/third.txt' }],
      ['PostToolUse', { tool_name: 'Bash', transcript_path: 7 }],
      ['Notification', { message: 'hola' }],
      ['UserPromptSubmit', { prompt: 'sigue', transcript_path: '/x/second.jsonl' }],
      ['Stop', { transcript_path: '/x/first.jsonl' }]
    ])
    expect(pointer(kept.session)).toBe('/x/first.jsonl\n/x/second.jsonl\n')
    expect(pointer(kept.session)).not.toContain('SECRET')
    expect(readdirSync(join(home, 'transcripts')).sort()).toEqual([kept.session, sub.session].sort())
    // No path at all: no file.
    const none = await fireIn([['Stop', {}], ['UserPromptSubmit', { prompt: 'x', transcript_path: 'a.txt' }]])
    expect(pointer(none.session)).toBeUndefined()
  }, 60000)

  const stateOf = (session: string): Record<string, unknown> => JSON.parse(readFileSync(join(home, 'state', `${session}.json`), 'utf8'))
  const ask = (questions: unknown): [string, object] => ['PreToolUse', { tool_name: 'AskUserQuestion', tool_input: { questions } }]
  const bash = (command: string): [string, object] => ['PreToolUse', { tool_name: 'Bash', tool_input: { command } }]
  const permit = (extra: object = { notification_type: 'permission_prompt' }): [string, object] => ['Notification', { message: 'Claude needs your permission to use Bash', ...extra }]
  const idle: [string, object] = ['Notification', { notification_type: 'idle_prompt', message: 'Claude is waiting for your input' }]

  /** A repo folder with one change whose checklist has `open` open boxes; returns a folder inside it. */
  function repoWithBoxes(open: number, name = 'demo-change'): string {
    const root = tmp()
    mkdirSync(join(root, '.git'))
    mkdirSync(join(root, '.agents', 'changes', name), { recursive: true })
    const boxes = [...Array.from({ length: open }, (_, i) => `- [ ] box ${i}`), '- [x] done one'].join('\n')
    writeFileSync(join(root, '.agents', 'changes', name, 'proposal.md'), `# ${name}\n\n## Checklist\n\n${boxes}\n`)
    mkdirSync(join(root, 'src'))
    return join(root, 'src')
  }
  const stopIn = (cwd: string, active?: boolean): [string, object] => ['Stop', { cwd, ...(active !== undefined && { stop_hook_active: active }) }]

  it('a stop with open boxes keeps the agent going', async () => {
    const cwd = repoWithBoxes(2)
    const { session, outs } = await fireIn([stopIn(cwd, false)])
    const out = JSON.parse(outs[0] ?? '')
    expect(out.decision).toBe('block')
    expect(out.reason).toContain('demo-change')
    expect(out.reason).toContain('2 open')
    const state = stateOf(session)
    expect(state).toMatchObject({ state: 'working', blocks: 1 })
    expect(state).not.toHaveProperty('kind')
  }, 30000)

  it('only open boxes under the checklist of the repo count', async () => {
    const { openBoxes } = await import('../../resources/keepgoing.mjs')
    const root = tmp()
    mkdirSync(join(root, '.git'))
    const change = (name: string, body: string): void => {
      mkdirSync(join(root, '.agents', 'changes', name), { recursive: true })
      writeFileSync(join(root, '.agents', 'changes', name, 'proposal.md'), body)
    }
    change('a', ['# a', '- [ ] above the checklist', '## Checklist', '- [ ] one', '  * [ ] two', '```', '- [ ] fenced', '```', '- [x] closed', '## After', '- [ ] after'].join('\n'))
    change('b', '# b\n\n## Checklist\n\n- [x] all done\n')
    change('c', '# c, a capture with no checklist\n- [ ] not a task\n')
    expect(openBoxes(join(root, '.agents'))).toEqual([{ change: 'a', open: 2, first: 'one' }])
    // A parent folder's changes are not this repo's.
    const inner = join(root, 'nested')
    mkdirSync(join(inner, '.git'), { recursive: true })
    expect(openBoxes(inner)).toEqual([])
    // A worktree's .git is a file.
    const wt = tmp()
    writeFileSync(join(wt, '.git'), 'gitdir: /elsewhere')
    expect(openBoxes(wt)).toEqual([])
    expect(openBoxes('/')).toEqual([])
    expect(openBoxes(undefined)).toEqual([])
  })

  it('a fresh stop or a prompt restarts the count', async () => {
    const cwd = repoWithBoxes(1)
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), stopIn(cwd, true)])).session)).toMatchObject({ blocks: 3 })
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), stopIn(cwd, false)])).session)).toMatchObject({ blocks: 1 })
    // An absent field carries the count.
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd)])).session)).toMatchObject({ blocks: 2 })
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), ['UserPromptSubmit', { prompt: 'x' }], bash('ls')])).session)).toMatchObject({ state: 'working', blocks: 0 })
  }, 90000)

  it('keeping going stops after five blocks in a row', async () => {
    const cwd = repoWithBoxes(1)
    for (const active of [true, undefined]) {
      const { session, outs } = await fireIn([stopIn(cwd, false), ...Array.from({ length: 5 }, () => stopIn(cwd, active))])
      expect(outs.slice(0, 5).every((o) => JSON.parse(o).decision === 'block')).toBe(true)
      expect(outs[5]).toBe('')
      expect(stateOf(session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    }
  }, 60000)

  it('a paused agent is never kept going', async () => {
    const { session, outs } = await fireIn([stopIn(repoWithBoxes(3), false)], { paused: true })
    expect(outs[0]).toBe('')
    expect(stateOf(session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
  }, 30000)

  it('a question in prose is a question wait', async () => {
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    const stopSaying = (text: string, cwd = repoWithBoxes(2)): [string, object] => ['Stop', { cwd, stop_hook_active: false, transcript_path: said(text) }]
    // Open boxes or not, a question to the person is a wait, never a block.
    const { session, outs } = await fireIn([stopSaying('Fase 7 hecha.\n\n  **¿Hago   push y abro la MR?**  \n')])
    expect(outs[0]).toBe('')
    expect(stateOf(session)).toMatchObject({
      state: 'needs-you',
      kind: 'question',
      text: 'Te pregunta: ¿Hago push y abro la MR?',
      questions: [{ question: '¿Hago push y abro la MR?', header: '', options: [], multiSelect: false }]
    })
    const long = `¿${'muy '.repeat(80)}largo?`
    expect((stateOf((await fireIn([stopSaying(long)])).session)['questions'] as { question: string }[])[0]!.question).toHaveLength(200)
    // A question mark that is not at the end is no question: the open boxes keep it going.
    const told = await fireIn([stopSaying('¿Sigo? Sí, sigo con la casilla 2.')])
    expect(JSON.parse(told.outs[0] ?? '').decision).toBe('block')
  }, 60000)

  it('a blocked stop with no words says it keeps going', async () => {
    const lastLine = (session: string): unknown => JSON.parse(readFileSync(join(home, 'activity', `${session}.jsonl`), 'utf8').trim().split('\n').at(-1)!)
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    // Blocked, no words: it keeps going, never «Claude ha terminado».
    const blocked = await fireIn([stopIn(repoWithBoxes(2), false)])
    expect(JSON.parse(blocked.outs[0] ?? '').decision).toBe('block')
    expect(lastLine(blocked.session)).toMatchObject({ kind: 'says', text: 'Sigue: le quedan casillas abiertas' })
    // Blocked with words: its words, as today.
    const words = await fireIn([['Stop', { cwd: repoWithBoxes(2), stop_hook_active: false, transcript_path: said('Sigo con la casilla 2.') }]])
    expect(lastLine(words.session)).toMatchObject({ text: 'Claude dice: Sigo con la casilla 2.' })
    // Not blocked: as today.
    const free = await fireIn([stopIn(repoWithBoxes(0), false)])
    expect(lastLine(free.session)).toMatchObject({ text: 'Claude ha terminado' })
  }, 60000)

  it('a stop with nothing left is done', async () => {
    for (const cwd of [repoWithBoxes(0), undefined]) {
      const { session, outs } = await fireIn([['Stop', { ...(cwd && { cwd }), stop_hook_active: false }]], { paused: true })
      expect(outs[0]).toBe('')
      const state = stateOf(session)
      expect(state).toMatchObject({ state: 'done', text: 'Claude ha terminado' })
      expect(state).not.toHaveProperty('kind')
      // Done is a wait for the pause mark: it goes.
      expect(existsSync(join(home, 'paused', session))).toBe(false)
    }
  }, 60000)

  it('a prompt starts a turn that every event carries', async () => {
    const before = Math.floor(Date.now() / 1000)
    const carried = stateOf((await fireIn([['UserPromptSubmit', { prompt: 'x' }], bash('ls'), ['PostToolUse', { tool_name: 'Bash' }], ['Stop', {}], idle])).session)
    expect(carried).toMatchObject({ state: 'done', idle: true })
    expect(carried['turn']).toBeGreaterThanOrEqual(before)
    expect(carried['turn']).toBeLessThanOrEqual(carried['at'] as number)
    // No prompt yet: no turn.
    expect(stateOf((await fireIn([bash('ls'), ['Stop', {}]])).session)).not.toHaveProperty('turn')
  }, 30000)

  it('a stop while a background shell runs is working', async () => {
    const started = (id: string): object => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: `Command running in background with ID: ${id}. Output is being written to: /tmp/x.output.` }] } })
    const ended = (id: string): object => ({ type: 'user', message: { role: 'user', content: `<task-notification>\n<task-id>${id}</task-id>\n<status>completed</status>\n</task-notification>` } })
    const said = (text: string): object => ({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })
    const transcript = (...entries: object[]): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, '{"cut half a line\n' + entries.map((e) => JSON.stringify(e)).join('\n') + '\n')
      return path
    }
    const stopWith = (cwd: string, ...entries: object[]): [string, object] => ['Stop', { cwd, stop_hook_active: false, transcript_path: transcript(...entries) }]
    // Running: working, waiting on the shell, no block even with open boxes and no question card even when it asks.
    const running = await fireIn([stopWith(repoWithBoxes(2), started('b1'), started('b2'), ended('b1'), said('Espero a la suite. ¿Sigo?'))])
    expect(running.outs[0]).toBe('')
    expect(stateOf(running.session)).toMatchObject({ state: 'working', waiting: 'shell', blocks: 0 })
    expect(stateOf(running.session)).not.toHaveProperty('kind')
    // Every shell ended: the stop is classified as before (here, open boxes keep it going).
    const over = await fireIn([stopWith(repoWithBoxes(2), started('b1'), ended('b1'), said('Suite en verde.'))])
    expect(JSON.parse(over.outs[0] ?? '').decision).toBe('block')
    expect(stateOf(over.session)).not.toHaveProperty('waiting')
    // Quoted strings are not a shell: an assistant text and a tool's output that only mention them.
    const quoted = await fireIn([
      stopWith(
        repoWithBoxes(0),
        said('Command running in background with ID: zz9'),
        { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', content: 'rg found: Command running in background with ID: zz8' }] } }
      )
    ])
    expect(stateOf(quoted.session)).toMatchObject({ state: 'done' })
    // A pending question still wins (W228).
    const q = { question: '¿Sigo?', header: 'Seguir', options: [{ label: 'Sí' }] }
    const pending = await fireIn([ask([q]), stopWith(repoWithBoxes(0), started('b3'))])
    expect(stateOf(pending.session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
  }, 90000)

  it('the keep-going cap names the box it is on', async () => {
    const root = tmp()
    mkdirSync(join(root, '.git'))
    mkdirSync(join(root, '.agents', 'changes', 'add-coupons'), { recursive: true })
    writeFileSync(join(root, '.agents', 'changes', 'add-coupons', 'proposal.md'), `# a\n\n## Checklist\n\n- [x] done\n- [ ]   Apply   the coupon ${'x'.repeat(150)}\n- [ ] later\n`)
    const capped = await fireIn([stopIn(root, false), ...Array.from({ length: 5 }, () => stopIn(root, true))])
    const state = stateOf(capped.session)
    expect(state).toMatchObject({ state: 'needs-you', kind: 'turn-end', why: 'cap' })
    expect(state['box']).toBe(`Apply the coupon ${'x'.repeat(150)}`.slice(0, 119) + '…')
    // A pause is no cap.
    expect(stateOf((await fireIn([stopIn(root, false)], { paused: true })).session)).not.toHaveProperty('why')
  }, 60000)

  it('stops that repeat themselves are counted', async () => {
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    const stop = (text: string): [string, object] => ['Stop', { transcript_path: said(text) }]
    const failed: [string, object] = ['PostToolUse', { tool_name: 'Bash', tool_input: { command: 'pnpm test' }, tool_response: { exit_code: 1 } }]
    // The same last sentence twice, a «Sigue» in between included: a repeat.
    const twice = stateOf((await fireIn([stop('Miro el fallo.\n\nEspero   la suite.'), ['UserPromptSubmit', { prompt: 'Sigue' }], stop('Otra cosa. Espero la suite.')])).session)
    expect(twice).toMatchObject({ said: 'Espero la suite.', repeat: 1 })
    expect(stateOf((await fireIn([stop('Uno.'), stop('Uno.'), stop('Uno.')])).session)).toMatchObject({ repeat: 2 })
    expect(stateOf((await fireIn([stop('Uno.'), stop('Dos.')])).session)).toMatchObject({ said: 'Dos.', repeat: 0 })
    // The same tool error on two stops in a row, whatever was said.
    expect(stateOf((await fireIn([failed, stop('Uno.'), failed, stop('Dos.')])).session)).toMatchObject({ repeat: 1 })
    // A stop clears the error: the next stop without one does not match.
    expect(stateOf((await fireIn([failed, stop('Uno.'), stop('Dos.')])).session)).toMatchObject({ repeat: 0 })
  }, 90000)

  it('the hook says what kind of wait it is', async () => {
    const q = { question: '¿Sigo?', header: 'Seguir', options: [{ label: 'Sí' }, { label: 'No' }] }
    expect(stateOf((await fireIn([ask([q])])).session)).toMatchObject({ state: 'needs-you', kind: 'question' })
    expect(stateOf((await fireIn([bash('ls'), permit()])).session)).toMatchObject({ state: 'needs-you', kind: 'permission' })
    // The older wording without notification_type is a permission too.
    expect(stateOf((await fireIn([bash('ls'), permit({})])).session)).toMatchObject({ state: 'needs-you', kind: 'permission' })
    // A Stop with open boxes past the cap is a turn end (W225); with nothing open, done (W220).
    expect(stateOf((await fireIn([['Stop', { cwd: repoWithBoxes(1) }]], { paused: true })).session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    expect(stateOf((await fireIn([['Stop', {}]])).session)).toMatchObject({ state: 'done' })
    // The idle reminder leaves the kind as it was and only says it has been a while.
    const reminded = stateOf((await fireIn([['Stop', { cwd: repoWithBoxes(1) }], idle], { paused: true })).session)
    expect(reminded).toMatchObject({ state: 'needs-you', kind: 'turn-end', idle: true })
    expect(stateOf((await fireIn([['Stop', {}], idle])).session)).toMatchObject({ state: 'done', idle: true })
    // Any other notification is a wait of no known kind, read by its prefix as before.
    expect(stateOf((await fireIn([['Notification', { message: 'hola' }]])).session).kind).toBeUndefined()
    // Working states carry no kind.
    expect(stateOf((await fireIn([ask([q]), ['PostToolUse', { tool_name: 'AskUserQuestion' }]])).session)).not.toHaveProperty('kind')
  }, 90000)

  it('the hook keeps every question and what a permission is for', async () => {
    const long = `Usar   la\nopción ${'larga '.repeat(12)}`
    const first = {
      question: '¿Cómo   seguimos?',
      header: 'Camino',
      options: [{ label: 'Sí (Recommended)', description: 'Lo  más\ncorto' }, { label: long, description: 'Otra vía' }, { label: 'No' }, { label: 'Quizá' }, { label: 'Quinta' }]
    }
    const second = { question: '¿Qué pruebas?', header: 'Pruebas', options: [{ label: 'Unitarias' }, { label: 'E2E' }], multiSelect: true }
    const flatten = (v: string): string => v.replace(/\s+/g, ' ').trim()
    const stored = [
      { question: '¿Cómo seguimos?', header: 'Camino', multiSelect: false, options: first.options.map((o) => ({ label: flatten(o.label), description: flatten(o.description ?? '') })) },
      { question: '¿Qué pruebas?', header: 'Pruebas', multiSelect: true, options: [{ label: 'Unitarias', description: '' }, { label: 'E2E', description: '' }] }
    ]

    // Every question, in order, labels and descriptions whole with whitespace collapsed.
    const asked = stateOf((await fireIn([ask([first, second])])).session)
    expect(asked).toMatchObject({ state: 'needs-you', kind: 'question', questions: stored })
    expect((asked['questions'] as { options: { label: string }[] }[])[0]!.options[1]!.label.length).toBeGreaterThan(40)

    // A Notification while the question waits, even a permission prompt, keeps it a question.
    expect(stateOf((await fireIn([ask([first, second]), ['Notification', { message: 'hola' }]])).session)).toMatchObject({ kind: 'question', questions: stored })
    expect(stateOf((await fireIn([ask([first, second]), permit()])).session)).toMatchObject({ kind: 'question', questions: stored })
    expect(stateOf((await fireIn([ask([first, second]), permit()])).session)).not.toHaveProperty('permission')

    // They stay while the state stays needs-you: a later Notification or Stop keeps them.
    const kept = stateOf((await fireIn([ask([first, second]), ['Notification', { message: 'hola' }], ['Stop', {}]])).session)
    expect(kept).toMatchObject({ state: 'needs-you', kind: 'turn-end', questions: stored })

    // They go when the state leaves needs-you, and do not come back with the next stop.
    const left = stateOf((await fireIn([ask([first]), ['PostToolUse', { tool_name: 'AskUserQuestion' }], ['Stop', {}]])).session)
    expect(left).toMatchObject({ state: 'done' })
    expect(left).not.toHaveProperty('questions')
    // W228: a pending question is never kept going over, open boxes or not.
    const pending = await fireIn([ask([first]), ['Stop', { cwd: repoWithBoxes(2), stop_hook_active: false }]])
    expect(pending.outs[1]).toBe('')
    expect(stateOf(pending.session)).toMatchObject({ state: 'needs-you', kind: 'turn-end', questions: [stored[0]] })
    const leaving = stateOf((await fireIn([ask([first]), ['UserPromptSubmit', { prompt: 'sigue' }]])).session)
    expect(leaving).toMatchObject({ state: 'working' })
    expect(leaving).not.toHaveProperty('questions')

    // A call with no questions stores none.
    expect(stateOf((await fireIn([ask('raro')])).session)).not.toHaveProperty('questions')

    // What a permission is for: the tool and command it waits on.
    expect(stateOf((await fireIn([bash('git push'), permit()])).session)).toMatchObject({ kind: 'permission', permission: { tool: 'Bash', summary: 'git push' } })
  }, 120000)

  it('a permission names the tool it waits for', async () => {
    // The command for Bash, whitespace collapsed and whole.
    const cmd = `rm   -rf\n  build ${'x'.repeat(120)}`
    expect(stateOf((await fireIn([bash(cmd), permit()])).session)['permission']).toEqual({ tool: 'Bash', summary: cmd.replace(/\s+/g, ' ').trim() })
    // The path for Edit, Write and MultiEdit.
    for (const tool of ['Edit', 'Write', 'MultiEdit']) {
      const edit: [string, object] = ['PreToolUse', { tool_name: tool, tool_input: { file_path: '/repo/src/a.ts', old_string: 'SECRET' } }]
      expect(stateOf((await fireIn([edit, permit()])).session)['permission']).toEqual({ tool, summary: '/repo/src/a.ts' })
    }
    // Any other tool: its name and nothing else.
    const web: [string, object] = ['PreToolUse', { tool_name: 'WebFetch', tool_input: { url: 'https://SECRET' } }]
    const s = stateOf((await fireIn([web, permit()])).session)
    expect(s['permission']).toEqual({ tool: 'WebFetch' })
    expect(JSON.stringify(s)).not.toContain('SECRET')
    // The latest PreToolUse of that session wins, a PostToolUse keeps it, and a permission with none known names no tool.
    expect(stateOf((await fireIn([bash('ls'), bash('git status'), ['PostToolUse', { tool_name: 'Bash' }], permit()])).session)['permission']).toEqual({ tool: 'Bash', summary: 'git status' })
    expect(stateOf((await fireIn([permit()])).session)).toMatchObject({ kind: 'permission' })
    expect(stateOf((await fireIn([permit()])).session)).not.toHaveProperty('permission')
  }, 120000)

  it('a big branch is claimed without asking claude', async () => {
    const { claimSize } = await import('../../resources/branchsize.mjs')
    const dir = tmp()
    const gate = join(dir, 'go')
    const hook = (event: string, i: number): string => `${hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''} <'${join(dir, `in-${i}.json`)}' >'${join(dir, `out-${i}`)}'`
    writeFileSync(join(dir, 'in-0.json'), JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'big.txt' } }))
    writeFileSync(join(dir, 'in-1.json'), JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'big.txt' } }))
    const r = await openWorktree({
      repoId: 'demo',
      branch: 'feat/big',
      agent: 'claude',
      argv: ['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.1; done; ${hook('PostToolUse', 0)}; ${hook('PostToolUse', 1)}; touch '${join(dir, 'done')}'; sleep 300`]
    })
    if (!('workspace' in r)) throw new Error(r.error)
    const ws = r.workspace
    writeFileSync(join(ws.path, 'big.txt'), 'línea\n'.repeat(500))
    writeFileSync(gate, '')
    const end = Date.now() + 15000
    while (!existsSync(join(dir, 'done')) && Date.now() < end) await new Promise((ok) => setTimeout(ok, 100))
    // Past 400 the hook claims the threshold and says nothing to Claude, then or the next time.
    expect(readFileSync(join(dir, 'out-0'), 'utf8')).toBe('')
    expect(readFileSync(join(dir, 'out-1'), 'utf8')).toBe('')
    expect(readdirSync(join(home, 'size', ws.session))).toEqual(['k1'])

    // Each threshold once per session, only above the highest claimed, only after Edit, Write, MultiEdit or Bash.
    const claim = (tool = 'Edit', event = 'PostToolUse'): number | null => claimSize({ home, session: ws.session, event, tool })
    const grow = (n: number): void => writeFileSync(join(ws.path, 'big.txt'), 'línea\n'.repeat(n))
    expect(claim()).toBeNull()
    grow(1300)
    expect(claim('Read')).toBeNull()
    expect(claim('Edit', 'PreToolUse')).toBeNull()
    expect(claim('Write')).toBe(3)
    grow(1400)
    expect(claim('Bash')).toBeNull()
    grow(500)
    expect(claim('MultiEdit')).toBeNull()
    expect(claimSize({ home, session: 'atril-unknown', event: 'PostToolUse', tool: 'Edit' })).toBeNull()
  }, 60000)

  it("the branch size counts from where the work left origin's default branch", async () => {
    const { claimSize } = await import('../../resources/branchsize.mjs')
    // 900 lines arrived through merging main, 100 are the work's own: under 400, nothing to claim.
    const w = workThatMergedMain(900, 100)
    const rec = (extra: object) => ({ id: 'w1', repoId: 'demo', branch: 'feat/w', mode: 'worktree', path: w.path, baseCommit: w.base, agent: 'claude', session: 'atril-w1', paneId: '%1', ...extra })
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec({ baseRef: 'origin/main' })] }))
    expect(claimSize({ home, session: 'atril-w1', event: 'PostToolUse', tool: 'Edit' })).toBeNull()
    // A record from before baseRef still counts from baseCommit, main's lines included.
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec({})] }))
    expect(claimSize({ home, session: 'atril-w1', event: 'PostToolUse', tool: 'Edit' })).toBe(2)
  }, 30_000)

  it('the idle reminder keeps the question', async () => {
    const questions = [{ question: '¿Cuál?', header: 'Cuál', multiSelect: false, options: [{ label: 'A', description: '' }, { label: 'B', description: '' }] }]
    const waiting = { state: 'needs-you', at: 1234, text: 'Te pregunta: ¿Cuál?', kind: 'question', questions, permission: { tool: 'Bash', summary: 'ls' } }
    // Text, kind, questions, permission and time exactly as the question left them, and idle set.
    const kept = await fireIn([idle], { state: waiting })
    expect(stateOf(kept.session)).toEqual({ ...waiting, idle: true })
    // The older wording without notification_type counts too.
    const old = await fireIn([['Notification', { message: 'Claude is waiting for your input' }]], { state: waiting })
    expect(stateOf(old.session)).toEqual({ ...waiting, idle: true })
    // A finished turn is kept the same way.
    const finished = { state: 'done', at: 99, text: 'Terminé' }
    const doneKept = await fireIn([idle], { state: finished })
    expect(stateOf(doneKept.session)).toEqual({ ...finished, idle: true })
    // Not waiting: the reminder writes needs-you as before; a real notification still replaces the text and clears idle.
    const fresh = await fireIn([idle], { state: { state: 'working', at: 1 } })
    expect(stateOf(fresh.session)).toMatchObject({ state: 'needs-you', idle: true })
    const real = await fireIn([['Notification', { message: 'Necesito permiso' }]], { state: { ...waiting, idle: true } })
    expect(stateOf(real.session)).toMatchObject({ state: 'needs-you', text: 'Te pregunta: Necesito permiso' })
    expect(stateOf(real.session)).not.toHaveProperty('idle')
  }, 60000)

  it('the idle reminder keeps only a shell wait working', async () => {
    const started = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'Command running in background with ID: b1. Output is being written to: /tmp/x.output.' }] } }
    const transcript = join(tmp(), 't.jsonl')
    writeFileSync(transcript, JSON.stringify(started) + '\n')
    // W600: a stop behind a running shell is working + waiting; the reminder a minute later leaves that file exactly as it was.
    const stopped = await fireIn([['Stop', { cwd: repoWithBoxes(0), stop_hook_active: false, transcript_path: transcript }]])
    const shell = stateOf(stopped.session)
    expect(shell).toMatchObject({ state: 'working', waiting: 'shell' })
    const kept = await fireIn([idle], { state: shell })
    expect(stateOf(kept.session)).toEqual(shell)
    const old = await fireIn([['Notification', { message: 'Claude is waiting for your input' }]], { state: shell })
    expect(stateOf(old.session)).toEqual(shell)
    // W601: any other working state (after an Esc no hook fires, so the reminder is the only signal) still waits, and so does no file at all.
    const interrupted = await fireIn([idle], { state: { state: 'working', at: 1 } })
    expect(stateOf(interrupted.session)).toMatchObject({ state: 'needs-you', idle: true })
    const none = await fireIn([idle], { noState: true })
    expect(stateOf(none.session)).toMatchObject({ state: 'needs-you', idle: true })
    // W1163: an agent at its prompt with nothing given stays as main wrote it.
    const fresh = await fireIn([idle])
    expect(stateOf(fresh.session)).toEqual({ state: 'idle', at: expect.any(Number) })
  }, 90000)

  it('subagent events never change the agent state', async () => {
    const idle = await fireIn([start('a1', 'explorer'), start('x', ''), stop('zz', 'explorer'), stop('a1', '')])
    expect(idle.file?.entries?.map((e) => [e.id, e.endedAt])).toEqual([['a1', undefined]])
    // Neither event writes the state file (it stays as main wrote it, W1162) or an activity line.
    expect(stateOf(idle.session)).toEqual({ state: 'idle', at: expect.any(Number) })
    expect(existsSync(join(home, 'activity'))).toBe(false)

    const done = await fireIn([start('a1', 'explorer'), stop('a1', 'explorer')])
    const [e] = done.file!.entries!
    expect(e?.endedAt).toBeGreaterThanOrEqual(e!.startedAt)
    const raw = readFileSync(join(home, 'subagents', `${done.session}.json`), 'utf8')
    expect(raw).not.toContain('SECRET')
    expect(stateOf(done.session)).toEqual({ state: 'idle', at: expect.any(Number) })
  }, 30000)

  it('the subagent list stays bounded', async () => {
    // A new prompt drops what finished and keeps the running ones.
    const prompt = await fireIn([['UserPromptSubmit', { prompt: 'sigue' }]], { entries: [finished(1), running(1), finished(2), running(2)] })
    expect(prompt.file?.entries?.map((e) => e.id)).toEqual(['r1', 'r2'])

    // 20 entries is the ceiling: the oldest finished goes, never a running one.
    const full = await fireIn([start('new', 'explorer')], { entries: [...Array.from({ length: 18 }, (_, i) => finished(i)), running(1), running(2)] })
    expect(full.file?.entries).toHaveLength(20)
    expect(full.file?.entries?.map((e) => e.id)).not.toContain('f0')
    expect(full.file?.entries?.map((e) => e.id)).toContain('f1')
    expect(full.file?.entries?.map((e) => e.id).slice(-3)).toEqual(['r1', 'r2', 'new'])

    // More than 20 running is kept as is.
    const busy = await fireIn([start('new', 'explorer')], { entries: Array.from({ length: 22 }, (_, i) => running(i)) })
    expect(busy.file?.entries).toHaveLength(23)

    // Nothing pending is kept any more.
    expect(busy.file?.pending).toBeUndefined()
  }, 60000)
  it('lessons are pointed out only when the repo keeps them', () => {
    const with_ = agentArgv({ prompt: 'go', lessons: true })
    const at = with_.indexOf('--append-system-prompt')
    expect(with_[at + 1]).toBe('Este repo guarda en .agents/lessons.md los errores que ya se pagaron aquí. Léelo antes de empezar y no los repitas.')
    expect(at).toBeLessThan(with_.indexOf('go'))
    expect(agentArgv({ prompt: 'go' })).not.toContain('--append-system-prompt')
  })
})
