import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { agentSpy, cleanTmp, git, killTmux, makeRegisteredRepo, tmp, tmuxSock } from './test-helpers'
import { dropIdea, editIdea, ideaToJira, librettoCounts, librettoState, librettoStateFor, queueIdea, readLessons, startQueued, startRetro, initLibretto } from './libretto'
import { readRecords, writeRecords } from './workspaces'
import { run, type Runner } from './run'
import type { WorkspaceRecord } from '../preload/api'

let sock: string
let home: string
let repo: string

const changes = (): string => join(repo, '.agents', 'changes')
const proposal = (name: string, body: string, root = repo): void => {
  mkdirSync(join(root, '.agents', 'changes', name), { recursive: true })
  writeFileSync(join(root, '.agents', 'changes', name, 'proposal.md'), body)
}
const queuedBody = (name: string, date: string, reading = 'something'): string =>
  `# ${name}\n\nTracker: none\nQueued: ${date}\n\n## The ask, verbatim\n\n> x\n\n## Reading\n\n\n${reading}\nsecond line\n`
const commitAll = (): void => {
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '-m', 'seed')
}

beforeEach(() => {
  sock = tmuxSock()
  home = tmp()
  process.env['ATRIL_TMUX_SOCKET'] = sock
  process.env['ATRIL_HOME'] = home
  repo = makeRegisteredRepo(home)
})
afterEach(() => {
  killTmux(sock)
  delete process.env['ATRIL_TMUX_SOCKET']
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

describe('libretto', () => {
  it("a repo's queue and work in flight are read from disk", async () => {
    expect(await librettoState(repo)).toEqual({ none: true })

    proposal('b-idea', queuedBody('b-idea', '2026-11-02'))
    proposal('a-idea', queuedBody('a-idea', '2026-11-02', 'first reading'))
    proposal('old-idea', queuedBody('old-idea', '2026-10-01'))
    // An empty «## Reading» falls back to the first line of the request, without its «> ».
    proposal('bare', '# bare\n\nTracker: none\nQueued: 2026-11-03\n\n## The ask, verbatim\n\n> Pedir descuentos\n> más\n\n## Reading\n\n')
    // «Queued:» after the first heading does not count: that folder is in flight.
    proposal('late', '# late\n\n## Reading\n\nQueued: 2026-09-01\n')
    proposal('doing', '# doing\n\nTracker: none\n\n## Checklist\n\n- [x] one\n- [ ] two\n- [ ] three\n')
    proposal('nobox', '# nobox\n')
    mkdirSync(join(changes(), 'empty'))
    commitAll()
    git(repo, 'branch', 'feat/a-idea')

    const s = await librettoState(repo)
    if (!('queued' in s)) throw new Error('expected a state')
    expect(s.queued).toEqual([
      { name: 'old-idea', date: '2026-10-01', ask: 'x', reading: 'something', started: false },
      { name: 'a-idea', date: '2026-11-02', ask: 'x', reading: 'first reading', started: true },
      { name: 'b-idea', date: '2026-11-02', ask: 'x', reading: 'something', started: false },
      { name: 'bare', date: '2026-11-03', ask: 'Pedir descuentos\nmás', reading: 'Pedir descuentos', started: false }
    ])
    const flight = Object.fromEntries(s.inFlight.map((f) => [f.name, f]))
    expect(Object.keys(flight).sort()).toEqual(['doing', 'empty', 'late', 'nobox'])
    expect(await librettoCounts('demo')).toEqual({ none: false, queued: 4, inFlight: 4 })
    writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'demo', path: repo }, { id: 'nowhere', path: join(repo, 'nowhere') }] }))
    expect(await librettoCounts('nowhere')).toEqual({ none: true, queued: 0, inFlight: 0 })
    expect(flight['doing']).toEqual({ name: 'doing', closed: 1, total: 3, firstOpen: 'two' })
    expect(flight['nobox']).toEqual({ name: 'nobox', closed: 0, total: 0 })
  })

  it('queueing an idea writes and commits only its proposal', async () => {
    mkdirSync(changes(), { recursive: true })
    writeFileSync(join(changes(), '.gitkeep'), '')
    commitAll()
    // Another file already staged, and another one dirty: neither may ride in the commit.
    writeFileSync(join(repo, 'staged.txt'), 's')
    git(repo, 'add', 'staged.txt')
    writeFileSync(join(repo, 'a.txt'), 'dirty')
    const head = git(repo, 'rev-parse', 'HEAD').trim()

    const r = await queueIdea(repo, '  Añadir «descuentos» relativos!!\nsegunda línea  ', run)
    expect(r).toEqual({ name: 'anadir-descuentos-relativos' })

    const file = join(changes(), 'anadir-descuentos-relativos', 'proposal.md')
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    expect(readFileSync(file, 'utf8')).toBe(
      `# anadir-descuentos-relativos\n\nTracker: none\nQueued: ${iso}\n\n## The ask, verbatim\n\n> Añadir «descuentos» relativos!!\n> segunda línea\n\n## Reading\n\nAñadir «descuentos» relativos!!\n`
    )
    expect(git(repo, 'log', '-1', '--format=%s').trim()).toBe('docs(queue): capture anadir-descuentos-relativos')
    expect(git(repo, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').trim()).toBe('.agents/changes/anadir-descuentos-relativos/proposal.md')
    expect(git(repo, 'rev-parse', 'HEAD~1').trim()).toBe(head)
    expect(git(repo, 'status', '--porcelain').split('\n').filter(Boolean).sort()).toEqual([' M a.txt', 'A  staged.txt'])

    // Taken names get a suffix that still fits in 40; a long one is cut; a symbol-only one is «idea».
    expect(await queueIdea(repo, 'Añadir descuentos relativos', run)).toEqual({ name: 'anadir-descuentos-relativos-2' })
    const long = await queueIdea(repo, 'x'.repeat(60), run)
    expect(long).toEqual({ name: 'x'.repeat(40) })
    expect(await queueIdea(repo, 'x'.repeat(60), run)).toEqual({ name: `${'x'.repeat(38)}-2` })
    expect(await queueIdea(repo, '¡¿?!', run)).toEqual({ name: 'idea' })
  })

  it('a long idea name is cut between words', async () => {
    // W101: whole words up to 40 characters, the suffix included; a word ending exactly at 40 stays.
    mkdirSync(changes(), { recursive: true })
    writeFileSync(join(changes(), '.gitkeep'), '')
    commitAll()
    expect(await queueIdea(repo, 'Mostrar el coste de envío antes del checkout', run)).toEqual({ name: 'mostrar-el-coste-de-envio-antes-del' })
    expect(await queueIdea(repo, 'Mostrar el coste de envío antes del checkout', run)).toEqual({ name: 'mostrar-el-coste-de-envio-antes-del-2' })
    const exact = `${'a'.repeat(30)} ${'b'.repeat(9)} c`
    expect(await queueIdea(repo, exact, run)).toEqual({ name: `${'a'.repeat(30)}-${'b'.repeat(9)}` })
    // Taken: the base loses its last word so the suffix fits.
    expect(await queueIdea(repo, exact, run)).toEqual({ name: `${'a'.repeat(30)}-2` })
  })

  it('queueing refuses blank text or a repo without changes and cleans up a failed commit', async () => {
    expect('error' in (await queueIdea(repo, '   \n ', run))).toBe(true)
    expect(existsSync(join(repo, '.agents'))).toBe(false)
    // No .agents/changes/: nothing written.
    expect('error' in (await queueIdea(repo, 'idea', run))).toBe(true)
    expect(existsSync(join(repo, '.agents'))).toBe(false)

    mkdirSync(changes(), { recursive: true })
    writeFileSync(join(changes(), '.gitkeep'), '')
    commitAll()
    const failing: typeof run = (cmd, args, opts) => (args.includes('commit') ? Promise.resolve({ code: 1, stdout: '', stderr: 'boom' }) : run(cmd, args, opts))
    expect(await queueIdea(repo, 'hola mundo', failing)).toEqual({ error: 'git no ha podido poner la idea en la cola.', detail: 'boom', fix: 'terminal' })
    expect(existsSync(join(changes(), 'hola-mundo'))).toBe(false)
    expect(git(repo, 'status', '--porcelain').trim()).toBe('')
  })

  it('starting a queued idea opens its work at attacca', async () => {
    proposal('my-idea', queuedBody('my-idea', '2026-11-02'))
    commitAll()
    const spy = agentSpy(run)

    const r = await startQueued('demo', 'my-idea', spy.run)
    if (!('workspace' in r)) throw new Error(r.error)

    expect([r.workspace.branch, r.workspace.agent]).toEqual(['feat/my-idea', 'claude'])
    const text = readFileSync(join(r.workspace.path, '.agents', 'changes', 'my-idea', 'proposal.md'), 'utf8')
    expect(text).not.toMatch(/^Queued:/m)
    expect(git(r.workspace.path, 'log', '-1', '--format=%s').trim()).toBe('docs(queue): start my-idea')
    expect(git(r.workspace.path, 'status', '--porcelain').trim()).toBe('')
    // The commit is in before the agent is given its first message, which starts the flow.
    expect(spy.argvs).toHaveLength(1)
    expect(spy.argvs[0]?.at(-1)).toBe('/libretto:libretto-attacca my-idea')
    // W59: it goes on alone, so it asks before a push.
    expect(r.workspace.auto).toBe(true)
    expect(existsSync(join(process.env['ATRIL_HOME']!, 'auto', r.workspace.session))).toBe(true)
    // The queued file in the repo's own checkout is untouched.
    expect(readFileSync(join(changes(), 'my-idea', 'proposal.md'), 'utf8')).toMatch(/^Queued:/m)

    const s = await librettoState(repo)
    if (!('queued' in s)) throw new Error('expected a state')
    expect(s.queued[0]?.started).toBe(true)
  })

  it('starting refuses what it cannot open and commits nothing', async () => {
    proposal('my-idea', queuedBody('my-idea', '2026-11-02'))
    commitAll()
    const head = git(repo, 'rev-parse', 'HEAD').trim()
    expect('error' in (await startQueued('nope', 'my-idea', run))).toBe(true)
    expect('error' in (await startQueued('demo', '../x', run))).toBe(true)
    // A name with no proposal: the worktree opened for it is taken away again.
    const r = await startQueued('demo', 'ghost', agentSpy(run).run)
    expect('error' in r).toBe(true)
    expect(git(repo, 'branch', '--list', 'feat/ghost').trim()).toBe('')
    expect(git(repo, 'worktree', 'list').trim().split('\n')).toHaveLength(1)
    expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(head)
  })

  it("a failed git step in Libretto says what it could not do and folds git's words", async () => {
    mkdirSync(changes(), { recursive: true })
    proposal('my-idea', queuedBody('my-idea', '2026-11-02'))
    commitAll()
    const failing: typeof run = (cmd, args, opts) => (args.includes('commit') ? Promise.resolve({ code: 1, stdout: '', stderr: ' fatal: boom \n' }) : run(cmd, args, opts))
    const refused = (error: string) => ({ error, detail: 'fatal: boom', fix: 'terminal' })

    expect(await queueIdea(repo, 'otra idea', failing)).toEqual(refused('git no ha podido poner la idea en la cola.'))
    expect(await editIdea(repo, 'my-idea', 'nuevo', failing)).toEqual(refused('git no ha podido guardar el cambio de la idea.'))
    expect(await dropIdea(repo, 'my-idea', failing)).toEqual(refused('git no ha podido quitar la idea de la cola.'))
    const spy = agentSpy(run)
    const startFailing: typeof run = (cmd, args, opts) => (args.includes('commit') ? failing(cmd, args, opts) : spy.run(cmd, args, opts))
    expect(await startQueued('demo', 'my-idea', startFailing)).toEqual(refused('git no ha podido marcar la idea como empezada.'))
    // The folder and the branch it made are gone again (W102).
    expect(git(repo, 'branch', '--list', 'feat/my-idea').trim()).toBe('')
    expect(spy.argvs).toEqual([])
  })

  describe('managing the queue', () => {
    const seed = (name = 'my-idea', body = `# ${name}\n\nTracker: none\nQueued: 2026-11-02\n\n## The ask, verbatim\n\n> old\n\n## Reading\n\nold\n`): void => {
      proposal(name, body)
      commitAll()
    }
    const dirty = (): string[] => git(repo, 'status', '--porcelain').split('\n').filter(Boolean).sort()
    const strayChanges = (): void => {
      writeFileSync(join(repo, 'staged.txt'), 's')
      git(repo, 'add', 'staged.txt')
      writeFileSync(join(repo, 'a.txt'), 'dirty')
    }
    const strays = [' M a.txt', 'A  staged.txt']
    const files = (): string => git(repo, 'diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').trim()

    it('editing a queued idea commits only its proposal', async () => {
      seed()
      strayChanges()
      const r = await editIdea(repo, 'my-idea', ' new text\n\nsecond ', run)
      expect(r).toEqual({ ok: true })
      expect(readFileSync(join(changes(), 'my-idea', 'proposal.md'), 'utf8')).toBe(
        '# my-idea\n\nTracker: none\nQueued: 2026-11-02\n\n## The ask, verbatim\n\n> new text\n>\n> second\n\n## Reading\n\nold\n'
      )
      expect(git(repo, 'log', '-1', '--format=%s').trim()).toBe('docs(queue): edit my-idea')
      expect(files()).toBe('.agents/changes/my-idea/proposal.md')
      expect(dirty()).toEqual(strays)

      // Saving the same text again is a quiet no-op, not a git error.
      const same = git(repo, 'rev-parse', 'HEAD').trim()
      expect(await editIdea(repo, 'my-idea', 'new text\n\nsecond', run)).toEqual({ ok: true })
      expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(same)

      // Nothing is written for blank text, an unsafe name, a started idea or one that is not queued.
      const head = git(repo, 'rev-parse', 'HEAD').trim()
      proposal('doing', '# doing\n\n## Checklist\n\n- [ ] a\n')
      proposal('begun', queuedBody('begun', '2026-11-02'))
      git(repo, 'add', '.agents')
      git(repo, 'commit', '-q', '-m', 'more', '--', '.agents')
      git(repo, 'branch', 'feat/begun')
      const after = git(repo, 'rev-parse', 'HEAD').trim()
      for (const [name, text] of [['my-idea', '  \n '], ['../x', 'a'], ['doing', 'a'], ['begun', 'a'], ['ghost', 'a']] as const) {
        expect('error' in (await editIdea(repo, name, text, run))).toBe(true)
      }
      expect(head).not.toBe(after)
      expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(after)
      expect(readFileSync(join(changes(), 'doing', 'proposal.md'), 'utf8')).toBe('# doing\n\n## Checklist\n\n- [ ] a\n')
      expect(readFileSync(join(changes(), 'begun', 'proposal.md'), 'utf8')).toBe(queuedBody('begun', '2026-11-02'))
      expect(dirty()).toEqual(strays)
    })

    it('deleting a queued idea commits only its removal', async () => {
      seed()
      proposal('keep', queuedBody('keep', '2026-11-03'))
      commitAll()
      // An untracked file inside the folder goes too; other dirt stays.
      writeFileSync(join(changes(), 'my-idea', 'notes.md'), 'scratch')
      strayChanges()
      expect(await dropIdea(repo, 'my-idea', run)).toEqual({ ok: true })
      expect(existsSync(join(changes(), 'my-idea'))).toBe(false)
      expect(existsSync(join(changes(), 'keep', 'proposal.md'))).toBe(true)
      expect(git(repo, 'log', '-1', '--format=%s').trim()).toBe('docs(queue): drop my-idea')
      expect(files()).toBe('.agents/changes/my-idea/proposal.md')
      expect(dirty()).toEqual(strays)

      // Unsafe, unknown, not queued or started: nothing is removed.
      proposal('doing', '# doing\n\n## Checklist\n\n- [ ] a\n')
      proposal('begun', queuedBody('begun', '2026-11-02'))
      commitAll()
      git(repo, 'branch', 'feat/begun')
      const head = git(repo, 'rev-parse', 'HEAD').trim()
      for (const name of ['../keep', 'doing', 'begun', 'ghost']) expect('error' in (await dropIdea(repo, name, run))).toBe(true)
      expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(head)
      expect(existsSync(join(changes(), 'doing'))).toBe(true)
      expect(existsSync(join(changes(), 'begun'))).toBe(true)

      // A failed commit puts the folder back.
      const failing: typeof run = (cmd, args, opts) => (args.includes('commit') ? Promise.resolve({ code: 1, stdout: '', stderr: 'boom' }) : run(cmd, args, opts))
      expect(await dropIdea(repo, 'keep', failing)).toEqual({ error: 'git no ha podido quitar la idea de la cola.', detail: 'boom', fix: 'terminal' })
      expect(readFileSync(join(changes(), 'keep', 'proposal.md'), 'utf8')).toBe(queuedBody('keep', '2026-11-03'))
      expect(dirty()).toEqual([])
    })

    describe('to Jira', () => {
      const creds = { site: 'https://shop.atlassian.net/', email: 'a@b.c', token: 'tok' }
      const board = { id: 7, name: 'TEAM' }
      type Call = { url: string; method: string; auth: string | null; body?: unknown }
      const fake = (opts: { types?: unknown; postStatus?: number } = {}): { calls: Call[]; fetchImpl: typeof fetch } => {
        const calls: Call[] = []
        const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), { status })
        const fetchImpl = (async (input: URL | string, init?: RequestInit) => {
          const url = String(input)
          const method = init?.method ?? 'GET'
          calls.push({ url, method, auth: new Headers(init?.headers).get('authorization'), ...(init?.body !== undefined && { body: JSON.parse(String(init.body)) }) })
          if (url.endsWith('/rest/agile/1.0/board/7')) return json({ location: { projectKey: 'WEB' } })
          if (url.endsWith('/rest/api/3/issue/createmeta/WEB/issuetypes'))
            return json(opts.types ?? { issueTypes: [{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Bug', subtask: false }, { id: '3', name: 'Task', subtask: false }] })
          if (url.endsWith('/rest/api/3/issue') && method === 'POST')
            return opts.postStatus ? json({ errors: { x: 'secret detail' } }, opts.postStatus) : json({ key: 'WEB-9' }, 201)
          return json({}, 404)
        }) as typeof fetch
        return { calls, fetchImpl }
      }
      const seedIdea = (text = 'Primera línea\nsegunda\n\ntercera'): void => {
        const quoted = text.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')
        seed('my-idea', `# my-idea\n\nTracker: none\nQueued: 2026-11-02\n\n## The ask, verbatim\n\n${quoted}\n\n## Reading\n\n`)
      }

      it('sending an idea to Jira creates one issue and drops the idea', async () => {
        // The proposal's clauses, one case each.
        seedIdea()
        const ok = fake()
        expect(await ideaToJira(repo, 'my-idea', { creds, board, fetchImpl: ok.fetchImpl, run })).toEqual({ key: 'WEB-9' })
        expect(ok.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
          'GET https://shop.atlassian.net/rest/agile/1.0/board/7',
          'GET https://shop.atlassian.net/rest/api/3/issue/createmeta/WEB/issuetypes',
          'POST https://shop.atlassian.net/rest/api/3/issue'
        ])
        expect(ok.calls[0]?.auth).toBe(`Basic ${Buffer.from('a@b.c:tok').toString('base64')}`)
        const text = (s: string): unknown => ({ type: 'paragraph', content: [{ type: 'text', text: s }] })
        expect(ok.calls[2]?.body).toEqual({
          fields: {
            project: { key: 'WEB' },
            issuetype: { id: '3' },
            summary: 'Primera línea',
            description: { type: 'doc', version: 1, content: [text('Primera línea'), text('segunda'), { type: 'paragraph', content: [] }, text('tercera')] }
          }
        })
        expect(existsSync(join(changes(), 'my-idea'))).toBe(false)
        expect(git(repo, 'log', '-1', '--format=%s').trim()).toBe('docs(queue): WEB-9 en Jira, my-idea')

        // No «Task»: the first type that is not a subtask, read from `values`; the summary is cut to 255.
        seedIdea('x'.repeat(300))
        const noTask = fake({ types: { values: [{ id: '1', name: 'Sub-task', subtask: true }, { id: '2', name: 'Story', subtask: false }] } })
        expect(await ideaToJira(repo, 'my-idea', { creds, board, fetchImpl: noTask.fetchImpl, run })).toEqual({ key: 'WEB-9' })
        const sent = (noTask.calls[2]?.body as { fields: { issuetype: unknown; summary: string } }).fields
        expect(sent.issuetype).toEqual({ id: '2' })
        expect(sent.summary).toBe('x'.repeat(255))

        // Jira answers an error: nothing removed, and what Jira said is not echoed.
        seedIdea()
        const head = git(repo, 'rev-parse', 'HEAD').trim()
        const bad = fake({ postStatus: 400 })
        const failed = await ideaToJira(repo, 'my-idea', { creds, board, fetchImpl: bad.fetchImpl, run })
        expect(failed).toEqual({ error: 'Jira ha contestado algo que no esperaba.' })
        expect(JSON.stringify(failed)).not.toContain('secret detail')
        expect(existsSync(join(changes(), 'my-idea', 'proposal.md'))).toBe(true)
        expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(head)

        // No credentials or no board: Jira is not even asked.
        const none = fake()
        expect('error' in (await ideaToJira(repo, 'my-idea', { creds: null, board, fetchImpl: none.fetchImpl, run }))).toBe(true)
        expect('error' in (await ideaToJira(repo, 'my-idea', { creds, board: null, fetchImpl: none.fetchImpl, run }))).toBe(true)
        expect('error' in (await ideaToJira(repo, '../x', { creds, board, fetchImpl: none.fetchImpl, run }))).toBe(true)
        expect(none.calls).toEqual([])

        // The issue exists but the removal fails: both the key and the error come back, the idea stays.
        const failing: typeof run = (cmd, args, opts) => (args.includes('commit') ? Promise.resolve({ code: 1, stdout: '', stderr: 'boom' }) : run(cmd, args, opts))
        expect(await ideaToJira(repo, 'my-idea', { creds, board, fetchImpl: fake().fetchImpl, run: failing })).toEqual({ key: 'WEB-9', error: 'git no ha podido quitar la idea de la cola.', detail: 'boom', fix: 'terminal' })
        expect(existsSync(join(changes(), 'my-idea', 'proposal.md'))).toBe(true)
        expect(git(repo, 'rev-parse', 'HEAD').trim()).toBe(head)
      })
    })
  })

  describe('libretto init', () => {
    // A runner whose PATH holds only a temp folder: `libretto` there is a fake, never the person's.
    const fakeBin = (script?: string): { bin: string; runner: Runner } => {
      const bin = tmp()
      if (script !== undefined) {
        writeFileSync(join(bin, 'libretto'), `#!/bin/sh\n${script}\n`)
        chmodSync(join(bin, 'libretto'), 0o755)
      }
      return { bin, runner: (c, a, o) => run(c, a, { ...o, env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` } }) }
    }

    it('libretto init runs in the repo and its layout reads as Libretto', async () => {
      const { bin, runner } = fakeBin(`printf '%s\\n' "$@" > "${'$'}{0%/*}/argv"; pwd > "${'$'}{0%/*}/cwd"; mkdir -p .agents/changes && : > .agents/changes/.gitkeep`)
      expect(await librettoState(repo)).toEqual({ none: true })
      expect(await initLibretto('demo', runner)).toEqual({ ok: true })
      expect(readFileSync(join(bin, 'argv'), 'utf8')).toBe('init\n')
      expect(readFileSync(join(bin, 'cwd'), 'utf8').trim()).toBe(repo)
      expect(await librettoState(repo)).toEqual({ queued: [], inFlight: [] })

      // An unknown id runs nothing.
      const calls: string[][] = []
      const spy: Runner = async (c, a) => (calls.push([c, ...a]), { code: 0, stdout: '', stderr: '' })
      expect(await initLibretto('nope', spy)).toEqual({ error: 'No hay ningún repo «nope»' })
      expect(calls).toEqual([])

      // The 15 s limit reaches the runner.
      const opts: unknown[] = []
      await initLibretto('demo', async (_c, _a, o) => (opts.push(o), { code: 0, stdout: '', stderr: '' }))
      expect(opts[0]).toEqual({ cwd: repo, timeoutMs: 15000 })
    })

    // Extra check, not a clause's proof: the person's real CLI, only ever in a temp repo.
    it.runIf(spawnSync('libretto', ['--help']).status === 0)('the real libretto init bootstraps a temp repo', async () => {
      const fresh = tmp()
      git(fresh, 'init', '-q')
      writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'fresh', path: fresh }] }))
      expect(await initLibretto('fresh')).toEqual({ ok: true })
      for (const f of ['specs/.gitkeep', 'changes/.gitkeep', 'lessons.md']) expect(existsSync(join(fresh, '.agents', f)), f).toBe(true)
      expect(git(fresh, 'status', '--porcelain').trim()).toBe('?? .agents/')
      expect(await librettoState(fresh)).toEqual({ queued: [], inFlight: [] })
    })

    it('a failed libretto init says why and offers Terminal', async () => {
      expect(await initLibretto('demo', fakeBin().runner)).toMatchObject({ error: 'No encuentro el comando libretto en este Mac.', fix: 'terminal' })
      expect(await initLibretto('demo', fakeBin('echo "libretto: this project already consolidates elsewhere: specs/" >&2; exit 1').runner)).toEqual({
        error: 'Libretto no ha podido empezar en este repo.',
        detail: 'libretto: this project already consolidates elsewhere: specs/',
        fix: 'terminal'
      })
      expect(await initLibretto('demo', fakeBin('echo only-out; exit 3').runner)).toEqual({ error: 'Libretto no ha podido empezar en este repo.', detail: 'only-out', fix: 'terminal' })
      expect(await initLibretto('demo', fakeBin('exit 2').runner)).toEqual({ error: 'Libretto no ha podido empezar en este repo.', detail: 'exit 2', fix: 'terminal' })
      const timeout: Runner = async () => ({ code: 124, stdout: '', stderr: '' })
      expect(await initLibretto('demo', timeout)).toEqual({ error: 'Libretto no ha podido empezar en este repo.', detail: 'exit 124', fix: 'terminal' })
      expect(existsSync(join(repo, '.agents'))).toBe(false)
    })
  })

  describe('lessons', () => {
    const ledger = (text: string): string => {
      mkdirSync(join(repo, '.agents'), { recursive: true })
      const file = join(repo, '.agents', 'lessons.md')
      writeFileSync(file, text)
      return file
    }
    const rmLedger = (): void => rmSync(join(repo, '.agents', 'lessons.md'), { force: true })

    it('the lessons ledger is read and grouped by seam', async () => {
      // No file, a file behind a link, a file with no heading: no lessons.
      expect(await readLessons(repo)).toEqual({ groups: [] })
      const outside = join(tmp(), 'lessons.md')
      writeFileSync(outside, '## 2026-11-01 · x · 6\nbody\n')
      mkdirSync(join(repo, '.agents'), { recursive: true })
      symlinkSync(outside, join(repo, '.agents', 'lessons.md'))
      expect(await readLessons(repo)).toEqual({ groups: [] })
      rmLedger()
      // `.agents` itself a link to a folder holding a ledger.
      rmSync(join(repo, '.agents'), { recursive: true, force: true })
      const elsewhere = tmp()
      writeFileSync(join(elsewhere, 'lessons.md'), '## 2026-11-01 · x · 6\nbody\n')
      symlinkSync(elsewhere, join(repo, '.agents'))
      expect(await readLessons(repo)).toEqual({ groups: [] })
      rmSync(join(repo, '.agents'), { force: true })
      ledger('# Lessons\n\nNothing yet.\n')
      expect(await readLessons(repo)).toEqual({ groups: [] })

      ledger(
        [
          '# Lessons',
          'Preamble is ignored.',
          '',
          '## 2026-11-01 · add-a · 6→7',
          'First 6→7.',
          'Second line.',
          '',
          '## 2026-11-02 · add-b · real app',
          'Seen live.',
          '## 2026-11-03 · add-c · 6',
          'Plain six.',
          'Resolved: 2026-11-04 · one-off',
          '## 2026-11-04 · add-d · 6→7',
          '',
          'Second 6→7.',
          '',
          '## 2026-11-05 · odd',
          'Two parts only, and ## mid-line.',
          '## 2026-11-06 · a · b · 8',
          'Change name with a dot.',
          '## 2026-11-07 · add-e · 10',
          'Ten.',
          '## 2026-11-08 · add-f · arnés',
          'Harness.',
          '## 2026-11-09 · add-g · 4→5',
          'Four.',
          'Not Resolved: mid-line, and',
          '  Resolved: indented, do not count.',
          '## lonely',
          'One part.',
          ''
        ].join('\n') + '## 2026-11-10 · add-h · 4→5\r\nWindows line.\r\nSecond.\r\n'
      )
      const r = await readLessons(repo)
      if (!('groups' in r)) throw new Error(r.error)
      expect(r.groups.map((g) => g.seam)).toEqual(['4→5', '6', '6→7', '8', '10', 'arnés', 'real app', ''])
      expect(r.groups.find((g) => g.seam === '6→7')?.lessons).toEqual([
        { date: '2026-11-04', change: 'add-d', seam: '6→7', text: 'Second 6→7.', resolved: false },
        { date: '2026-11-01', change: 'add-a', seam: '6→7', text: 'First 6→7.\nSecond line.', resolved: false }
      ])
      expect(r.groups.find((g) => g.seam === '6')?.lessons).toEqual([
        { date: '2026-11-03', change: 'add-c', seam: '6', text: 'Plain six.\nResolved: 2026-11-04 · one-off', resolved: true }
      ])
      expect(r.groups.find((g) => g.seam === '8')?.lessons[0]?.change).toBe('a · b')
      expect(r.groups.at(-1)?.lessons).toEqual([
        { date: 'lonely', change: '', seam: '', text: 'One part.', resolved: false },
        { date: '2026-11-05', change: 'odd', seam: '', text: 'Two parts only, and ## mid-line.', resolved: false }
      ])
      // «Resolved:» counts only at a line's start; CRLF reads as LF.
      expect(r.groups[0]?.lessons).toEqual([
        { date: '2026-11-10', change: 'add-h', seam: '4→5', text: 'Windows line.\nSecond.', resolved: false },
        { date: '2026-11-09', change: 'add-g', seam: '4→5', text: 'Four.\nNot Resolved: mid-line, and\n  Resolved: indented, do not count.', resolved: false }
      ])
    })

    it('an unreadable lessons file says so with its code', async () => {
      const file = ledger('## 2026-11-01 · x · 6\nbody\n')
      chmodSync(file, 0o000)
      try {
        expect(await readLessons(repo)).toEqual({ error: 'No he podido leer las lecciones de este repo.', detail: 'EACCES' })
      } finally {
        chmodSync(file, 0o644)
      }
    })

    /** A `libretto` that answers `lessons` as said, and keeps what it was asked. */
    const cli = (stdout: string, code = 0) => {
      const asked: unknown[] = []
      const fake: Runner = async (cmd, args, opts) => {
        asked.push([cmd, args, opts])
        return { code, stdout, stderr: '' }
      }
      return { asked, run: fake }
    }
    const summary = 'lessons: 1 open · 0 one-off · 0 flow defect · 1 checked · 1 debt · 1 broken · 0 legacy prose\n'
    const broken = (header: string, why: string): string => `BROKEN  ${header} — Check: ${why}\n`
    const debt = (header: string): string => `DEBT    ${header} — resolved as prose; land a test, lint rule, hook or CLI refusal and add \`Check: <path> [<test>]\`\n`
    const marked = async (fake: Runner): Promise<string[]> => {
      const r = await readLessons(repo, fake)
      if (!('groups' in r)) throw new Error(r.error)
      return r.groups.flatMap((g) => g.lessons).filter((l) => l.noCheck === true).map((l) => l.text.split('\n')[0]!)
    }

    it('the lessons the CLI names have no check', async () => {
      const none = cli(summary)
      expect(await readLessons(repo, none.run)).toEqual({ groups: [] })
      ledger('# Lessons\n')
      expect(await readLessons(repo, none.run)).toEqual({ groups: [] })
      expect(none.asked).toEqual([])

      ledger('## 2026-12-20 · a · 6\nWords.\nCheck: none — why\n\n## 2026-12-21 · b · 6\nHeld.\nCheck: a.test.ts name\n\n## 2026-12-22 · c · 7\nSpent as prose.\nResolved: 2026-12-23 · prose\n')
      const two = cli(summary + broken('2026-12-20 · a · 6', 'none does not exist') + debt('2026-12-22 · c · 7'))
      expect(await marked(two.run)).toEqual(['Words.', 'Spent as prose.'])
      expect(two.asked).toEqual([['libretto', ['lessons'], { cwd: repo, timeoutMs: 2000 }]])
      expect(await marked(cli(summary).run)).toEqual([])
      // Windows line ends, in the file and from the CLI, change nothing.
      ledger('## 2026-12-20 · a · 6\r\nWords.\r\nCheck: none\r\n')
      expect(await marked(cli(`${summary}BROKEN  2026-12-20 · a · 6 \r — Check: none does not exist\r\n`).run)).toEqual(['Words.'])
    })

    it('entries with one heading are told apart by the reason', async () => {
      const header = '2026-12-20 · a · 6'
      const entry = (...lines: string[]): string => [`## ${header}  `, ...lines, '', ''].join('\n')
      ledger(
        entry('No file.', 'Check:   gone.ts  name') +
          entry('No name.', 'Check: a.test.ts \t missing', 'Not a Check: line.') +
          entry('Held.', 'Check: b.test.ts there') +
          entry('The last check counts.', 'Check: gone.ts', 'Check: b.test.ts there') +
          entry('Prose.', 'Resolved: kept as words') +
          entry('Prose with an empty check.', 'Check:  ', 'Resolved: kept as words') +
          entry('One-off.', 'Resolved: One-Off') +
          entry('Flow defect, wrapped.', 'Resolved: 2026-12-21 · flow', '  defect') +
          entry('Open.') +
          entry('Open that names a one-off.', 'It was a one-off.') +
          entry('Prose after a one-off story.', 'Not a one-off.', 'Resolved: kept') +
          entry('Prose with a later note.', 'Resolved: kept as words', '', 'Later: the sibling was a flow defect.') +
          entry('The last reading counts.', 'Resolved: one-off', 'Resolved: kept as words') +
          entry('One-off at last.', 'Resolved: kept as words', 'Resolved: one-off') +
          entry('Mid-line is no reading.', 'Resolved: one-off', '', 'Not Resolved: kept') +
          entry('Wrapped with a dash alone.', 'Resolved: seen once', '—', 'one-off')
      )
      expect(await marked(cli(summary + broken(header, 'gone.ts does not exist')).run)).toEqual(['No file.'])
      expect(await marked(cli(summary + broken(header, 'a.test.ts has no missing')).run)).toEqual(['No name.'])
      expect(await marked(cli(summary + debt(header)).run)).toEqual(['The last reading counts.', 'Prose with a later note.', 'Prose after a one-off story.', 'Prose with an empty check.', 'Prose.'])
      // Another heading's line, and a line that is neither, mark nothing.
      expect(await marked(cli(summary + broken('2026-12-20 · a · 7', 'gone.ts does not exist') + debt('2026-12-19 · a · 6') + `  ${debt(header)}` + `x ${broken(header, 'gone.ts does not exist')}`).run)).toEqual([])
    })

    it('a check written with angle quotes is not judged', async () => {
      ledger('## 2026-12-20 · a · 6\nQuoted.\nCheck: a.test.ts «a name»\n')
      expect(await marked(cli(summary + broken('2026-12-20 · a · 6', 'a.test.ts has no «a')).run)).toEqual([])
      // The same file gone is judged: the CLI did read that.
      expect(await marked(cli(summary + broken('2026-12-20 · a · 6', 'a.test.ts does not exist')).run)).toEqual(['Quoted.'])
    })

    it('with no CLI or an old one the lessons are as before', async () => {
      ledger('## 2026-12-20 · a · 6\nWords.\nCheck: none\n')
      const before = { groups: [{ seam: '6', lessons: [{ date: '2026-12-20', change: 'a', seam: '6', text: 'Words.\nCheck: none', resolved: false }] }] }
      const line = broken('2026-12-20 · a · 6', 'none does not exist')
      for (const [stdout, code] of [['', 127], ['', 1], ['', 0], [summary + line, 1], [`libretto-automata v0.1.0\n${line}`, 0]] as const) {
        expect(await readLessons(repo, cli(stdout, code).run), `${code} ${stdout}`).toStrictEqual(before)
      }
    })

    it('a retro opens a work whose first message is the retro command', async () => {
      const today = new Date()
      const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      const spy = agentSpy(run)
      const first = await startRetro('demo', spy.run)
      if (!('workspace' in first)) throw new Error(first.error)
      expect(first.workspace.branch).toBe(`retro/${day}`)
      expect(first.workspace.agent).toBe('claude')
      expect(spy.argvs[0]?.at(-1)).toBe('/libretto:libretto-retro')
      // Once that work is closed (its record gone), a second retro the same day takes the next free name.
      await writeRecords([])
      git(repo, 'branch', `retro/${day}-2`)
      const second = await startRetro('demo', spy.run)
      if (!('workspace' in second)) throw new Error(second.error)
      expect(second.workspace.branch).toBe(`retro/${day}-3`)
      expect(spy.argvs[1]?.at(-1)).toBe('/libretto:libretto-retro')
      await writeRecords([])
      // A repo that works in place, with a dirty copy: the retro still opens its own folder and leaves the copy alone.
      writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'demo', path: repo, override: 'in-place' }] }))
      writeFileSync(join(repo, 'a.txt'), 'dirty')
      const third = await startRetro('demo', spy.run)
      if (!('workspace' in third)) throw new Error(third.error)
      expect(third.workspace.branch).toBe(`retro/${day}-4`)
      expect(third.workspace.path).not.toBe(repo)
      expect(git(repo, 'branch', '--show-current').trim()).not.toMatch(/^retro/)
      expect(readFileSync(join(repo, 'a.txt'), 'utf8')).toBe('dirty')
      // An unknown repo opens nothing.
      expect(await startRetro('nope', spy.run)).toEqual({ error: 'No hay ningún repo «nope»' })
      expect(spy.argvs).toHaveLength(3)
    })
  })
})

describe('libretto across works and repos', () => {
  const record = (id: string, path: string, over: Partial<WorkspaceRecord> = {}): WorkspaceRecord => ({
    id,
    repoId: 'demo',
    branch: `feat/${id}`,
    mode: 'worktree',
    path,
    baseCommit: 'x',
    agent: 'claude',
    session: `atril-${id}`,
    paneId: '%0',
    ...over
  })
  const boxes = (closed: number, open: number): string =>
    `# x\n\n## Checklist\n\n${[...Array(closed).fill('- [x] done'), ...Array(open).fill('- [ ] next')].join('\n')}\n`

  it("works in flight in a work's folder count on the repo", async () => {
    proposal('shared', boxes(0, 2))
    proposal('later', queuedBody('later', '2026-11-02'))
    proposal('begun', queuedBody('begun', '2026-11-01'))
    commitAll()
    const a = tmp()
    // Started from the queue: the checkout still holds it queued, the work holds it in flight.
    proposal('begun', boxes(0, 1), a)
    proposal('shared', boxes(1, 1), a)
    proposal('mine', boxes(2, 1), a)
    proposal('qidea', queuedBody('qidea', '2026-11-03'), a)
    const b = tmp()
    proposal('shared', boxes(2, 0), b)
    proposal('other-b', boxes(0, 1), b)
    const merged = tmp()
    proposal('landed', boxes(1, 0), merged)
    const review = tmp()
    proposal('reviewed', boxes(1, 0), review)
    const foreign = tmp()
    proposal('foreign', boxes(1, 0), foreign)
    await writeRecords([
      record('a', a),
      record('b', b),
      record('m', merged, { merged: true }),
      record('r', review, { mode: 'review' }),
      record('gone', join(a, 'nowhere')),
      record('f', foreign, { repoId: 'other' }),
      record('here', repo, { mode: 'in-place' })
    ])

    const s = await librettoStateFor('demo')
    if (!('queued' in s)) throw new Error('expected a state')
    expect(s.queued.map((q) => q.name)).toEqual(['later'])
    const flight = Object.fromEntries(s.inFlight.map((f) => [f.name, f]))
    expect(Object.keys(flight).sort()).toEqual(['begun', 'mine', 'other-b', 'shared'])
    // The work's copy wins over the checkout's, and the first work over a later one.
    expect(flight['shared']).toEqual({ name: 'shared', closed: 1, total: 2, firstOpen: 'next' })
    expect(flight['mine']).toEqual({ name: 'mine', closed: 2, total: 3, firstOpen: 'next' })
    expect(await librettoCounts('demo')).toEqual({ none: false, queued: 1, inFlight: 4 })

    // A checkout without Libretto stays without it, whatever its works hold.
    rmSync(join(repo, '.agents'), { recursive: true, force: true })
    expect(await librettoStateFor('demo')).toEqual({ none: true })
  })

  it('a second retro goes to the open one', async () => {
    const spy = agentSpy(run)
    const first = await startRetro('demo', spy.run)
    if (!('workspace' in first)) throw new Error(first.error)
    const calls: string[][] = []
    const watch: Runner = (c, a, o) => (calls.push([c, ...a]), spy.run(c, a, o))
    const again = await startRetro('demo', watch)
    if (!('workspace' in again)) throw new Error(again.error)
    expect(again.workspace.id).toBe(first.workspace.id)
    expect(again.workspace.alive).toBe(true)
    // Only a read of the panes, for `alive`.
    expect(calls.filter((c) => c[0] === 'git' || (c[0] === 'tmux' && !c.includes('list-panes')))).toEqual([])
    expect(spy.argvs).toHaveLength(1)
    // Any date counts; a merged one does not.
    const recs = await readRecords()
    await writeRecords(recs.map((r) => ({ ...r, branch: 'retro/2026-01-02-3' })))
    const old = await startRetro('demo', watch)
    expect('workspace' in old && old.workspace.id).toBe(first.workspace.id)
    await writeRecords(recs.map((r) => ({ ...r, merged: true as const })))
    const fresh = await startRetro('demo', spy.run)
    if (!('workspace' in fresh)) throw new Error(fresh.error)
    expect(fresh.workspace.id).not.toBe(first.workspace.id)
    expect(spy.argvs).toHaveLength(2)
  })

  it('a missing repo folder is said as such, not as a missing libretto', async () => {
    const gone = join(repo, 'moved-away')
    writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'docs', path: gone }] }))
    const calls: string[][] = []
    const spy: Runner = async (c, a) => (calls.push([c, ...a]), { code: 0, stdout: '', stderr: '' })
    const said = { error: `La carpeta de docs ya no existe (${gone}).`, fix: 'settings' }
    expect(await librettoStateFor('docs', spy)).toEqual(said)
    expect(await initLibretto('docs', spy)).toEqual(said)
    expect(await librettoCounts('docs', spy)).toEqual({ none: true, queued: 0, inFlight: 0 })
    expect(calls).toEqual([])
  })

  it('an uncommitted .agents folder is flagged', async () => {
    mkdirSync(changes(), { recursive: true })
    writeFileSync(join(repo, '.agents', 'lessons.md'), '')
    const s = await librettoStateFor('demo')
    expect(s).toEqual({ queued: [], inFlight: [], untracked: true })
    // Ignored on purpose: the repo chose not to track it.
    writeFileSync(join(repo, '.gitignore'), '.agents/\n')
    expect(await librettoStateFor('demo')).toEqual({ queued: [], inFlight: [] })
    rmSync(join(repo, '.gitignore'))
    // A failing ls-files says nothing.
    const broken: Runner = (c, a, o) => (a.includes('ls-files') ? Promise.resolve({ code: 128, stdout: '', stderr: 'fatal' }) : run(c, a, o))
    expect(await librettoStateFor('demo', broken)).toEqual({ queued: [], inFlight: [] })
    // Tracked: no flag.
    git(repo, 'add', '-f', '.agents/lessons.md')
    git(repo, 'commit', '-q', '-m', 'agents')
    expect(await librettoStateFor('demo')).toEqual({ queued: [], inFlight: [] })
  })
})
