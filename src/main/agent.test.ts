import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Effort } from '../preload/api'
import { translate } from '../preload/i18n'
import { familyOf } from '../preload/models'
import { effortOptions, modelOptions } from '../renderer/components/models'
import { agentArgv, EFFORTS, hooksSettings, MODELS, writeHooksFile } from './agent'
import { resourcesDir } from './paths'
import { run } from './run'
import { agentSpy, cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from './test-helpers'
import { updateClaudeConfig, withTrust } from './trust'
import { start } from './jira/start'
import { openWorktree, removeWorkspace } from './workspaces'
import { until } from '../../test/wait'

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

  it('claude loads the hooks file that reports agent state', async () => {
    const argv = agentArgv()
    const flag = argv.indexOf('--settings')
    expect(flag).toBeGreaterThan(0)
    expect(flag).toBeLessThan(argv.indexOf('--plugin-dir'))
    expect(argv[flag + 1]).toMatch(/hooks\.json$/)
    expect(Object.keys(hooksSettings().hooks).sort()).toEqual(['Notification', 'PermissionRequest', 'PostToolUse', 'PostToolUseFailure', 'PreToolUse', 'Stop', 'StopFailure', 'SubagentStart', 'SubagentStop', 'UserPromptSubmit'])
    const command = hooksSettings().hooks['Stop']?.[0]?.hooks[0]?.command ?? ''
    expect(command).toBe(`ELECTRON_RUN_AS_NODE=1 "${process.execPath}" "${join(resourcesDir(), 'claude-hook.mjs')}" Stop`)
    // W1607: and may read the pictures given to it, from a folder that is there.
    const before = process.env['ATRIL_HOME']
    process.env['ATRIL_HOME'] = join(tmp(), 'new', 'home')
    await writeHooksFile()
    const { permissions } = JSON.parse(readFileSync(join(process.env['ATRIL_HOME'], 'hooks.json'), 'utf8')) as ReturnType<typeof hooksSettings>
    expect(permissions.additionalDirectories).toEqual([join(process.env['ATRIL_HOME'], 'given')])
    expect(statSync(permissions.additionalDirectories[0]!).isDirectory()).toBe(true)
    process.env['ATRIL_HOME'] = before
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

  it('an exact version is offered under its family and reaches claude as it is', () => {
    const id = (k: string): string => translate('es', k)
    expect(modelOptions(id).map((m) => m.label)).toEqual(['Por defecto (tu Claude Code)', 'Opus · el más capaz', 'Opus 5.6', 'Opus 5.5', 'Opus 5', 'Opus 4.8', 'Sonnet · equilibrado', 'Sonnet 5.6', 'Sonnet 5.5', 'Sonnet 5', 'Haiku · rápido y barato', 'Haiku 5.5', 'Haiku 4.5'])
    expect(agentArgv({ model: 'claude-opus-5-5' }).slice(-2)).toEqual(['--model', 'claude-opus-5-5'])
    expect(MODELS.map(familyOf)).toEqual(['default', ...Array(5).fill('opus'), ...Array(4).fill('sonnet'), ...Array(3).fill('haiku')])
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

    // W34: Fable is not offered; the effort picker beside the model offers default plus the five levels.
    const id = (k: string): string => translate('es', k)
    expect(MODELS.filter((m) => m === familyOf(m))).toEqual(['default', 'opus', 'sonnet', 'haiku'])
    expect(MODELS.filter((m) => m.includes('fable'))).toEqual([])
    expect(modelOptions(id).map((m) => m.value)).toEqual([...MODELS])
    expect(effortOptions(id)).toEqual([
      { value: 'default', label: 'Por defecto' },
      { value: 'low', label: 'Bajo' },
      { value: 'medium', label: 'Medio' },
      { value: 'high', label: 'Alto' },
      { value: 'xhigh', label: 'Extra' },
      { value: 'max', label: 'Máximo' }
    ])
  })

  it('effort reaches the command only from the list', async () => {
    expect(EFFORTS).toEqual(['low', 'medium', 'high', 'xhigh', 'max'])
    const prompt = '/libretto:libretto-flow PF-1'
    for (const effort of EFFORTS) {
      const argv = agentArgv({ model: 'opus', effort, prompt })
      expect(argv.slice(argv.indexOf('--effort'), argv.indexOf('--effort') + 2)).toEqual(['--effort', effort])
      expect(argv.at(-1)).toBe(prompt)
    }
    for (const effort of ['default', undefined, 'ultracode', '--dangerously-skip-permissions'] as Array<Effort | undefined>) {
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
    // Nor is the attempt that came late left beside it.
    expect(readdirSync(dir)).toEqual(['.claude.json'])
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

    const manual = await openWorktree({ repoId: 'demo', branch: 'feat/m', agent: 'claude', task: 'x', auto: false }, spy.run)
    if (!('workspace' in manual)) throw new Error(manual.error)
    expect(spy.argvs[2]!.at(-1)).toBe('/libretto:libretto-flow x')
    expect(manual.workspace).not.toHaveProperty('auto')
    expect(stored().filter((r) => 'auto' in r)).toHaveLength(2)

    // Without a task there is no default: plain Claude, or another command, is never marked by itself.
    for (const [i, extra] of ([{}, { prompt: '/libretto:libretto-retro' }, { auto: false }] as { prompt?: string; auto?: boolean }[]).entries()) {
      const r = await openWorktree({ repoId: 'demo', branch: `feat/p${i}`, agent: 'claude', ...extra }, spy.run)
      if (!('workspace' in r)) throw new Error(r.error)
      expect(r.workspace).not.toHaveProperty('auto')
    }
    expect(stored().filter((r) => 'auto' in r)).toHaveLength(2)
  }, 60000)

  it('a task goes on alone unless the person said no', async () => {
    const spy = agentSpy(run)
    const jira = (branch: string, auto?: boolean) => start({ key: 'PF-9', components: [], repoId: 'demo', branch, model: 'default', ...(auto !== undefined && { auto }) }, { run: spy.run, creds: null })
    const task = (branch: string, auto?: unknown) => openWorktree({ repoId: 'demo', branch, agent: 'claude', task: 'x', ...(auto !== undefined && { auto: auto as boolean }) }, spy.run)
    const opened = [await task('feat/a'), await task('feat/b', 'no'), await jira('PF-9'), await jira('PF-9B', false), await task('feat/c', false)]
    expect(spy.argvs.map((a) => a.at(-1))).toEqual(['/libretto:libretto-attacca x', '/libretto:libretto-attacca x', '/libretto:libretto-attacca PF-9', '/libretto:libretto-flow PF-9', '/libretto:libretto-flow x'])
    expect(opened.map((r) => 'workspace' in r && r.workspace.auto === true)).toEqual([true, true, true, false, false])
    // W59: no agent goes on alone without the marker that asks before a push.
    expect(readdirSync(join(home, 'auto')).sort()).toEqual(opened.slice(0, 3).map((r) => ('workspace' in r ? r.workspace.session : '')).sort())
  }, 60000)

  it('the automatic marker lives as long as the workspace', async () => {
    const markers = (): string[] => (existsSync(join(home, 'auto')) ? readdirSync(join(home, 'auto')) : [])
    let atStart: string[] | undefined
    const spy = agentSpy(run)
    const probing: typeof run = (cmd, args, opts) => {
      if (cmd === 'tmux' && args.includes('new-session')) atStart = markers()
      return spy.run(cmd, args, opts)
    }
    const manual = await openWorktree({ repoId: 'demo', branch: 'feat/man', agent: 'claude', task: 'x', auto: false }, spy.run)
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
    await until(() => existsSync(join(dir, 'done')))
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

  // W59: nor does it merge alone.
  const MERGES: Case[] = [
    bash('gh pr merge 12 --squash', true),
    bash('gh -R a/b pr merge', true),
    bash('gh pr merge --auto', true),
    bash('glab mr merge 3', true),
    bash('glab mr accept 3', true),
    bash('glab -R a/b mr merge 3', true),
    bash('npm test && gh pr merge', true),
    bash('cd repo; glab mr accept', true),
    bash('gh pr \\\n  merge 12', true),
    bash('bash -c "gh pr merge 1"', true),
    bash('gh api -X PUT repos/o/r/pulls/1/merge', true),
    bash('gh api repos/o/r/pulls/1/merge -X PUT', true),
    bash('gh api "repos/o/r/pulls/1/merge" -X PUT', true),
    bash("gh api -X POST 'repos/o/r/merges' -f base=main", true),
    bash('gh --hostname git.acme.dev api repos/o/r/pulls/1/merge', true),
    bash('glab api --method PUT projects/1/merge_requests/2/merge', true),
    bash('git status && glab api "projects/1/merge_requests/2/merge?squash=true"', true),
    bash('git log --grep merge', false),
    bash('git merge main', false),
    bash('git mergetool', false),
    bash('gh pr view --json mergeable', false),
    bash('gh pr list --search "to merge"', false),
    bash('glab mr list --search merge', false),
    bash('gh api repos/o/r/pulls/1', false),
    bash('gh api repos/o/r/merge-upstream', false),
    bash('gh api repos/o/r/pulls; cat notes/merge', false),
    bash('git commit -m "gh pr merge asks now"', false),
    bash('cat <<EOF\ngh pr merge\nEOF', false)
  ]

  it('the hook asks before an automatic merge', async () => {
    expect(await runHooks(true, MERGES)).toEqual(ASKED(MERGES))
  }, 30000)

  it('the hook asks before an automatic release', async () => {
    const releases = [
      bash('npm publish', true),
      bash('pnpm -r publish --access public', true),
      bash('pnpm test && yarn npm publish', true),
      bash('cargo publish', true),
      bash('gh release create v1.0.0', true),
      bash('gh -R a/b release upload v1 x.dmg', true),
      bash('glab release create v1', true),
      bash('gh release list', false),
      bash('npm run publisher', false),
      bash('rg publish src', false),
      bash('git commit -m "npm publish"', false)
    ]
    expect(await runHooks(true, releases)).toEqual(ASKED(releases))
  }, 30000)

  it('a request the guard refuses is not asked about', async () => {
    const bin = tmp()
    writeFileSync(join(bin, 'libretto'), `#!/bin/sh\ncase "$(cat)" in *'gh pr create'*) echo 'libretto guard: blocked, no ## Demo' >&2; exit 2;; esac\nexit 0\n`)
    chmodSync(join(bin, 'libretto'), 0o755)
    const PATH = process.env['PATH']
    process.env['PATH'] = `${bin}:${PATH ?? ''}`
    try {
      expect(await runHooks(true, [bash('gh pr create --fill', false), bash('git push', true)])).toEqual(['', ASK])
    } finally {
      process.env['PATH'] = PATH
    }
  }, 30000)

  it('the hook stays silent without the marker', async () => {
    expect(await runHooks(false)).toEqual(CASES.map(() => ''))
  }, 30000)
})

describe('subagents hook', () => {
  // The hook's own tests live in agent-hook-*.test.ts; this one only reads agentArgv, which needs a home.
  beforeEach(() => void (process.env['ATRIL_HOME'] = tmp()))
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })

  it('lessons are pointed out only when the repo keeps them', () => {
    const with_ = agentArgv({ prompt: 'go', lessons: true })
    const at = with_.indexOf('--append-system-prompt')
    expect(with_[at + 1]).toBe('Este repo guarda en .agents/lessons.md los errores que ya se pagaron aquí. Léelo antes de empezar y no los repitas.')
    expect(at).toBeLessThan(with_.indexOf('go'))
    expect(agentArgv({ prompt: 'go' })).not.toContain('--append-system-prompt')
    expect(agentArgv({ prompt: 'go', tone: '' })).not.toContain('--append-system-prompt')
  })

  it('how to speak goes once, after the rest', () => {
    const after = (argv: string[]): string => argv[argv.indexOf('--append-system-prompt') + 1]!
    expect(after(agentArgv({ prompt: 'go', tone: 'softly' }))).toBe('softly')
    const both = agentArgv({ prompt: 'go', lessons: true, tone: 'softly' })
    expect(both.filter((x) => x === '--append-system-prompt')).toHaveLength(1)
    expect(after(both)).toMatch(/repitas\. softly$/)
    expect(after(agentArgv({ prompt: 'go', talk: true }))).toMatch(/^Esta conversación es sobre el proyecto y no tiene tarea: solo puedes leer\..*desde Atril\.$/)
    expect(after(agentArgv({ prompt: 'go', talk: false, tone: 'softly' }))).toBe('softly')
  })
})
