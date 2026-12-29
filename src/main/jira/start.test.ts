import { mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from 'node:fs'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hasSession } from '../tmux'
import { run } from '../run'
import { listWorkspaces, openWorktree, readRecords, writeRecords } from '../workspaces'
import { appendHistory, historyEntry } from '../history'
import { keepOrder } from './stack'
import { agentSpy, cleanTmp, git, killTmux, makeRegisteredRepo, tmp, tmuxSock } from '../test-helpers'
import type { Effort, Model } from '../../preload/api'
import { proposeStart, serveStart, start } from './start'

const CREDS = { site: 'https://acme.atlassian.net', email: 'ada@example.com', token: 'tok-SECRET-123' }
const TRANSITIONS = {
  transitions: [
    { id: '11', name: 'To Do', to: { statusCategory: { key: 'new' } } },
    { id: '21', name: 'In Progress', to: { statusCategory: { key: 'indeterminate' } } }
  ]
}

function fakeJira(postStatus = 204): { fetch: typeof fetch; calls: Array<{ method: string; path: string; body?: string }> } {
  const calls: Array<{ method: string; path: string; body?: string }> = []
  const impl = (async (input: URL | string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    calls.push({ method, path: new URL(String(input)).pathname, ...(typeof init?.body === 'string' && { body: init.body }) })
    return method === 'GET' ? new Response(JSON.stringify(TRANSITIONS)) : new Response(null, { status: postStatus })
  }) as typeof fetch
  return { fetch: impl, calls }
}

let sock: string
let home: string
let repo: string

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

const issue = { key: 'PF-1', components: ['checkout'] }
const req = { ...issue, repoId: 'demo', branch: 'PF-1', model: 'default' as const }

describe('start', () => {
  it('remembers the repo per project and component', async () => {
    const first = await proposeStart(issue)
    expect(first).not.toHaveProperty('repoId')

    const jira = fakeJira()
    const r = await start(req, { creds: CREDS, fetchImpl: jira.fetch })
    expect('workspace' in r).toBe(true)

    expect(await proposeStart({ key: 'PF-2', components: ['checkout'] })).toMatchObject({ repoId: 'demo' })
    expect(await proposeStart({ key: 'PF-3', components: [] })).not.toHaveProperty('repoId')
    expect(await proposeStart({ key: 'PF-4', components: ['cart'] })).not.toHaveProperty('repoId')
    expect(await proposeStart({ key: 'XX-2', components: ['checkout'] })).not.toHaveProperty('repoId')

    const file = JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8'))
    expect(file.jiraRepos).toEqual({ 'PF|checkout': 'demo' })
    expect(file.repos).toHaveLength(1)

    // I4: started in another repo, only that task goes there.
    const { path } = file.repos[0]
    writeFileSync2(join(home, 'repos.json'), JSON.stringify({ ...file, repos: [...file.repos, { id: 'other', path }] }))
    expect('workspace' in (await start({ ...req, key: 'PF-2', branch: 'PF-2', repoId: 'other' }, { creds: CREDS, fetchImpl: jira.fetch }))).toBe(true)
    expect(JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8')).jiraRepos).toEqual({ 'PF|checkout': 'demo', 'PF-2': 'other' })
  })

  it('proposes the issue key as the branch', async () => {
    const p = await proposeStart({ key: 'WEB-3535', components: [] }, { repoId: 'demo' })
    expect(p).toMatchObject({ repoId: 'demo', branch: 'WEB-3535', mode: 'worktree' })
    expect(p).not.toHaveProperty('note')
    expect((p as { reason: string }).reason).not.toBe('')
  })

  it('start launches libretto with the key', async () => {
    const spy = agentSpy(run)
    const jira = fakeJira()
    const r = await start({ ...req, model: 'sonnet' }, { run: spy.run, creds: CREDS, fetchImpl: jira.fetch })
    if (!('workspace' in r)) throw new Error(r.error)

    const argv = spy.argvs[0]!
    expect(argv[0]).toBe('claude')
    expect(argv[argv.indexOf('--settings') + 1]).toMatch(/hooks\.json$/)
    expect(argv).toContain('--plugin-dir')
    expect(argv.slice(argv.indexOf('--model'), argv.indexOf('--model') + 2)).toEqual(['--model', 'sonnet'])
    expect(argv.at(-1)).toBe('/libretto:libretto-attacca PF-1')

    expect(r.workspace).toMatchObject({ jiraKey: 'PF-1', agent: 'claude', model: 'sonnet', branch: 'PF-1', alive: true })
    expect(jira.calls).toEqual([
      { method: 'GET', path: '/rest/api/3/issue/PF-1/transitions' },
      { method: 'POST', path: '/rest/api/3/issue/PF-1/transitions', body: JSON.stringify({ transition: { id: '21' } }) }
    ])
    expect(r).not.toHaveProperty('transitionError')

    const plain = agentSpy(run)
    await start({ ...req, key: 'PF-2', branch: 'PF-2' }, { run: plain.run, creds: CREDS, fetchImpl: fakeJira().fetch })
    expect(plain.argvs[0]).not.toContain('--model')
  })

  it('a task starts in the copy or, when asked, in a worktree', async () => {
    const file = join(home, 'repos.json')
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    saved.repos[0].override = 'in-place'
    writeFileSync2(file, JSON.stringify(saved))
    const go = (more: object) => start({ ...req, ...more }, { run: agentSpy(run).run, creds: CREDS, fetchImpl: fakeJira().fetch })
    expect(await go({ worktree: true })).toMatchObject({ workspace: { mode: 'worktree' } })
    expect(await go({ branch: 'PF-9' })).toMatchObject({ workspace: { mode: 'in-place' } })
  })

  it('the window starts with its credentials and says that something changed', async () => {
    const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
    let asked = 0
    let changes = 0
    serveStart({ handle: (c: string, f: never) => void handlers.set(c, f) } as never, { run, creds: async () => (asked++, null), finished: async () => true, changed: () => void changes++ })
    expect(await handlers.get('atril:jira:start')!(null, { ...req, key: 'bad' })).toEqual({ error: expect.stringContaining('«bad»') })
    expect([asked, changes]).toEqual([1, 1])
  })

  it('refuses a malformed issue key', async () => {
    const spy = agentSpy(run)
    const jira = fakeJira()
    for (const key of ['pf-1', 'PF-', 'PF-1; rm -rf ~', '1PF-1', 'PF-1\n']) {
      expect(await start({ ...req, key }, { run: spy.run, creds: CREDS, fetchImpl: jira.fetch })).toHaveProperty('error')
      expect(await proposeStart({ key, components: [] })).toHaveProperty('error')
    }
    expect(spy.argvs).toHaveLength(0)
    expect(jira.calls).toHaveLength(0)
    expect(await listWorkspaces()).toEqual([])
  })

  it('an unknown effort is refused before anything runs', async () => {
    const spy = agentSpy(run)
    const jira = fakeJira()
    for (const effort of ['ultracode', 'turbo', '--dangerously-skip-permissions']) {
      const bad = { ...req, effort: effort as Effort }
      expect(await start(bad, { run: spy.run, creds: CREDS, fetchImpl: jira.fetch })).toEqual({ error: `«${effort}» no es un esfuerzo disponible` })
      expect(await proposeStart(issue, { repoId: 'demo', effort: effort as Effort })).toEqual({ error: `«${effort}» no es un esfuerzo disponible` })
    }
    // The command «Empezar» shows comes from the same lists: a model off the list is refused too.
    expect(await proposeStart(issue, { repoId: 'demo', model: '--dangerously-skip-permissions' as Model })).toEqual({ error: '«--dangerously-skip-permissions» no es un modelo disponible' })
    expect(spy.argvs).toHaveLength(0)
    expect(jira.calls).toHaveLength(0)
    expect(await listWorkspaces()).toEqual([])
  })

  it('transition failure keeps the workspace', async () => {
    const spy = agentSpy(run)
    const r = await start(req, { run: spy.run, creds: CREDS, fetchImpl: fakeJira(500).fetch })
    expect(r).toHaveProperty('workspace')
    if (!('workspace' in r)) return

    // W150: the cause in words, never the status number.
    expect(r.transitionError).toBe('No se pudo pasar a In Progress: Jira está fallando ahora mismo.')
    expect(JSON.stringify(r)).not.toContain(CREDS.token)
    expect(await hasSession(r.workspace.id)).toBe(true)
    expect((await listWorkspaces()).map((w) => w.id)).toEqual([r.workspace.id])
  })

  it('proposes a free branch when the slug is taken', async () => {
    git(repo, 'branch', 'PF-1')
    const b = await proposeStart(issue, { repoId: 'demo' })
    expect(b).toMatchObject({ branch: 'PF-1B' })
    expect((b as { note: string }).note).toContain('PF-1')

    // A leftover worktree folder counts as taken even when no branch has that name.
    mkdirSync(join(home, 'wt', 'demo', 'PF-1B'), { recursive: true })
    expect(await proposeStart(issue, { repoId: 'demo' })).toMatchObject({ branch: 'PF-1C' })
  })
  it('the shown command is the libretto command alone', async () => {
    // W766: whatever the repo keeps, the model or the effort, «Lanza» never shows claude, a flag or a path.
    mkdirSync2(join(repo, '.agents'), { recursive: true })
    writeFileSync2(join(repo, '.agents', 'lessons.md'), 'x\n')
    const untouched = await proposeStart(issue, { repoId: 'demo', model: 'opus', effort: 'high' })
    expect('command' in untouched && untouched.command).toBe('/libretto:libretto-attacca PF-1')
    const no = await proposeStart(issue, { repoId: 'demo', auto: false })
    expect('command' in no && no.command).toBe('/libretto:libretto-flow PF-1')
    const auto = await proposeStart(issue, { repoId: 'demo', auto: true })
    expect('command' in auto && auto.command).toBe('/libretto:libretto-attacca PF-1')
    const noRepo = await proposeStart({ key: 'PF-9', components: [] })
    expect('command' in noRepo && noRepo.command).toBe('/libretto:libretto-attacca PF-9')
  })

  /** PF-1 with a commit of its own, under PF-2 (ticked) and PF-3 (not ticked). */
  async function stack(): Promise<{ path: string; tip: string }> {
    const bare = tmp()
    git(bare, 'init', '--bare', '-q', '-b', 'main')
    git(repo, 'branch', '-M', 'main')
    git(repo, 'remote', 'add', 'origin', bare)
    git(repo, 'push', '-q', 'origin', 'main')
    await keepOrder('PF-10', [{ key: 'PF-1', onTop: false }, { key: 'PF-2', onTop: true }, { key: 'PF-3', onTop: false }])
    const r = await openWorktree({ repoId: 'demo', branch: 'PF-1', agent: 'claude', jiraKey: 'PF-1', argv: ['sh', '-c', 'sleep 300'] })
    if (!('workspace' in r)) throw new Error(r.error)
    writeFileSync2(join(r.workspace.path, 'lower.txt'), 'lower')
    git(r.workspace.path, 'add', '.')
    git(r.workspace.path, 'commit', '-q', '-m', 'lower')
    return { path: r.workspace.path, tip: git(r.workspace.path, 'rev-parse', 'HEAD').trim() }
  }
  const words = (branch: string): string => `This branch is stacked on \`${branch}\`: open its request into \`${branch}\`, not into the default branch, and push \`${branch}\` first if the remote does not have it.`
  const closedLine = (branch: string) => ({ branch, repoId: 'demo', jiraKey: 'PF-1', mode: 'worktree' as const, closedAt: 1, cost: null })

  it('a ticked sub-task starts on the branch below', async () => {
    const { tip } = await stack()
    const spy = agentSpy(run)
    const go = async (key: string, branch = key) => {
      const r = await start({ ...req, key, branch }, { creds: null, run: spy.run })
      if (!('workspace' in r)) throw new Error(r.error)
      return { ...r.workspace, head: git(r.workspace.path, 'rev-parse', 'HEAD').trim(), prompt: spy.argvs.at(-1)!.at(-1)! }
    }
    const main = git(repo, 'rev-parse', 'origin/main').trim()

    const on = await go('PF-2')
    expect(on).toMatchObject({ head: tip, baseCommit: tip, baseRef: 'refs/heads/PF-1', on: { key: 'PF-1', branch: 'PF-1' } })
    expect(on.prompt).toBe(`/libretto:libretto-attacca PF-2\n${words('PF-1')}`)

    const free = await go('PF-3')
    expect(free).toMatchObject({ head: main, prompt: '/libretto:libretto-attacca PF-3' })
    expect(free.on).toBeUndefined()

    const records = await readRecords()
    const below = records.find((r) => r.id !== on.id && r.jiraKey === 'PF-1')!
    const only = (extra: object) => writeRecords([{ ...below, ...extra }])
    // Merged into main.
    await only({ merged: true })
    expect((await go('PF-2', 'PF-2b')).head).toBe(main)
    // Started in another repo of the same folder: the work below is not there.
    await only({})
    const repos = JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8'))
    writeFileSync2(join(home, 'repos.json'), JSON.stringify({ ...repos, repos: [...repos.repos, { id: 'twin', path: repo }] }))
    const twin = await start({ ...req, key: 'PF-2', branch: 'PF-2t', repoId: 'twin' }, { creds: null, run: spy.run })
    expect(twin).toHaveProperty('workspace')
    expect(spy.argvs.at(-1)!.at(-1)).toBe('/libretto:libretto-attacca PF-2')
    await writeRecords((await readRecords()).filter((r) => r.repoId !== 'twin'))
    // In another repo.
    await only({ repoId: 'other' })
    expect((await go('PF-2', 'PF-2c')).on).toBeUndefined()
    // A branch that was already there is what it is.
    await only({})
    git(repo, 'branch', 'mine')
    const reused = await go('PF-2', 'mine')
    expect([reused.on, reused.prompt]).toEqual([undefined, '/libretto:libretto-attacca PF-2'])
    // Closed, its request still open: its branch is still the one below.
    await writeRecords([])
    await appendHistory(closedLine('PF-1'))
    expect((await go('PF-2', 'PF-2d')).on).toEqual({ key: 'PF-1', branch: 'PF-1' })
    // Closed and already in main, or with its branch gone.
    git(repo, 'branch', 'done', main)
    await appendHistory(closedLine('done'))
    expect((await go('PF-2', 'PF-2e')).on).toBeUndefined()
    await appendHistory(closedLine('gone'))
    expect((await go('PF-2', 'PF-2f')).on).toBeUndefined()
  }, 60_000)

  it('the dialog gets one sentence about the one below', async () => {
    const ask = async (key: string, finished: boolean) => {
      const p = await proposeStart({ key, components: [] }, { repoId: 'demo' }, run, async () => finished)
      if (!('command' in p)) throw new Error('refused')
      return [p.note, p.command]
    }
    await keepOrder('PF-10', [{ key: 'PF-8', onTop: false }, { key: 'PF-9', onTop: true }])
    expect(await ask('PF-9', false)).toEqual(['PF-8 no ha empezado: esta sale de main', '/libretto:libretto-attacca PF-9'])
    await stack()
    // Told nothing of what is finished, the one below is not.
    expect(await proposeStart({ key: 'PF-2', components: [] }, { repoId: 'demo' })).toMatchObject({ note: 'Va encima de PF-1, que aún no está terminada' })
    expect(await ask('PF-2', false)).toEqual(['Va encima de PF-1, que aún no está terminada', `/libretto:libretto-attacca PF-2\n${words('PF-1')}`])
    expect(await ask('PF-2', true)).toEqual(['Va encima de PF-1', `/libretto:libretto-attacca PF-2\n${words('PF-1')}`])
    // The first and the unticked one: only the note their own branch's name gives.
    expect(await ask('PF-1', false)).toEqual(['«PF-1» ya existe en este repo: se propone «PF-1B»', '/libretto:libretto-attacca PF-1'])
    for (const key of ['PF-3', 'PF-77']) expect(await ask(key, false), key).toEqual([undefined, `/libretto:libretto-attacca ${key}`])
    // A work that cannot be sat on.
    const [below] = await readRecords()
    await writeRecords([{ ...below!, repoId: 'other' }])
    expect((await ask('PF-2', false))[0]).toBe('PF-1 aún no está terminada: esta sale de main')
    expect((await ask('PF-2', true))[0]).toBeUndefined()
    // After the note of the branch's name.
    await writeRecords([below!])
    git(repo, 'branch', 'PF-2')
    expect((await ask('PF-2', true))[0]).toBe('«PF-2» ya existe en este repo: se propone «PF-2B» · Va encima de PF-1')
  }, 60_000)

  it('a sub-task starts from main when the one below is marked merged, whatever git says', async () => {
    await stack()
    const under = async () => (await proposeStart({ key: 'PF-2', components: [] }, { repoId: 'demo' }, run, async () => true))
    const note = async () => ((await under()) as { note?: string }).note
    expect(await note()).toBe('Va encima de PF-1')
    const [below] = await readRecords()
    await writeRecords([{ ...below!, merged: true }])
    expect(await note()).toBeUndefined()
    // Closed, the mark stays: git still sees its commits out of main (squashed, or a merge not fetched).
    const entry = await historyEntry({ ...below!, merged: true }, run)
    expect(entry.merged).toBe(true)
    expect((await historyEntry(below!, run)).merged).toBeUndefined()
    await writeRecords([])
    await appendHistory(entry)
    expect(await note()).toBeUndefined()
    // An entry from before the mark reads as it did.
    await appendHistory(closedLine('PF-1'))
    expect(await note()).toBe('Va encima de PF-1')
  }, 60_000)

  it('an open work below with nothing out of the main branch is not sat on', async () => {
    const { path } = await stack()
    const ask = async () => {
      const p = await proposeStart({ key: 'PF-2', components: [] }, { repoId: 'demo' }, run, async () => false)
      return 'command' in p ? [p.note, p.command] : []
    }
    const main = ['PF-1 aún no está terminada: esta sale de main', '/libretto:libretto-attacca PF-2']
    expect((await ask())[0]).toBe('Va encima de PF-1, que aún no está terminada')
    // Merged into main and fetched, with no mark yet.
    git(path, 'push', '-q', 'origin', 'PF-1:main')
    git(repo, 'fetch', '-q', 'origin')
    expect(await ask()).toEqual(main)
    // With no commit of its own there is nothing to sit on either.
    git(path, 'reset', '-q', '--hard', 'HEAD~1')
    expect(await ask()).toEqual(main)
  }, 60_000)

  it('a typed branch is told what will happen to it', async () => {
    await stack()
    git(repo, 'branch', 'mine')
    const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
    serveStart({ handle: (c: string, f: never) => void handlers.set(c, f) } as never, { run, creds: async () => null, finished: async () => true, changed: () => undefined })
    const propose = async (auto: unknown, branch?: unknown) =>
      (await handlers.get('atril:jira:proposeStart')!(null, { key: 'PF-2', components: [] }, 'demo', undefined, auto, undefined, branch)) as { note?: string; command: string; branch: string }
    const ask = async (branch?: unknown) => {
      const p = await propose(false, branch)
      return [p.branch, p.note, p.command.split('\n').length]
    }
    for (const [auto, command] of [[false, 'flow'], [undefined, 'attacca'], [true, 'attacca']] as const) expect((await propose(auto)).command.split('\n')[0]).toBe(`/libretto:libretto-${command} PF-2`)
    git(repo, 'branch', 'PF-2')
    expect(await ask()).toEqual(['PF-2B', '«PF-2» ya existe en este repo: se propone «PF-2B» · Va encima de PF-1', 2])
    // A new name of the person's own stacks; one that is already there is used as it is.
    expect(await ask(' fresh ')).toEqual(['PF-2B', 'Va encima de PF-1', 2])
    expect(await ask('mine')).toEqual(['PF-2B', undefined, 1])
    expect(await ask(' mine ')).toEqual(['PF-2B', undefined, 1])
    // Nothing typed, or the proposed name: the note of that name stays.
    for (const none of ['', 'PF-2B', 7]) expect(await ask(none), String(none)).toEqual(['PF-2B', '«PF-2» ya existe en este repo: se propone «PF-2B» · Va encima de PF-1', 2])
  }, 60_000)
})
