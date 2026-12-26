import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, BranchCard, WorkspaceRecord } from '../../preload/api'
import { run, type Runner } from '../run'
import { cleanTmp, git, killTmux, makeRegisteredRepo, tmp, tmuxSock } from '../test-helpers'
import { writeRecords } from '../workspaces'
import { createBranches } from './branches'

const agent = vi.hoisted(() => ({ state: 'done' as string, rest: true, moving: false, held: false, said: [] as string[][], answer: 'sent' }))
vi.mock('../status', () => ({
  agentState: async () => agent.state as AgentState,
  atRest: async (_ws: unknown, _run: unknown, sure?: boolean) => agent.rest && sure === true,
  whileAtRest: async (_ws: unknown, _run: unknown, act: () => Promise<unknown>) => {
    if (agent.moving) return 'moving'
    if (!agent.rest) return 'busy'
    agent.held = true
    return act().finally(() => (agent.held = false))
  },
  replyToAgent: async (id: string, text: string) => (agent.said.push([id, text]), agent.answer)
}))

let sock: string
let home: string
let repo: string
let bare: string
beforeEach(() => {
  Object.assign(agent, { state: 'done', rest: true, moving: false, held: false, said: [], answer: 'sent' })
  sock = tmuxSock()
  home = tmp()
  process.env['ATRIL_TMUX_SOCKET'] = sock
  process.env['ATRIL_HOME'] = home
  repo = makeRegisteredRepo(home)
  git(repo, 'branch', '-M', 'main')
  // The app's git reads the person's name from its configuration.
  git(repo, 'config', 'user.name', 't')
  git(repo, 'config', 'user.email', 't@t')
  bare = tmp()
  git(bare, 'init', '--bare', '-q', '-b', 'main')
  git(repo, 'remote', 'add', 'origin', bare)
  git(repo, 'push', '-q', 'origin', 'main')
})
afterEach(() => {
  killTmux(sock)
  delete process.env['ATRIL_TMUX_SOCKET']
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const commit = (path: string, file: string, text: string, message: string): void => {
  writeFileSync(join(path, file), text)
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', message)
}
/** Somebody else's commit, in origin and not yet here. */
const landed = (file: string, text: string): void => {
  const other = tmp()
  git(other, 'clone', '-q', bare, '.')
  commit(other, file, text, `landed ${file}`)
  git(other, 'push', '-q', 'origin', 'main')
}
const records: WorkspaceRecord[] = []
beforeEach(() => void records.splice(0))
async function work(id: string, over: Partial<WorkspaceRecord> = {}): Promise<string> {
  const path = join(tmp(), 'wt')
  git(repo, 'worktree', 'add', '-q', '--no-track', '-b', `feat/${id}`, path, 'main')
  records.push({ id, repoId: 'demo', branch: `feat/${id}`, mode: 'worktree', path, baseCommit: 'x', agent: 'claude', session: `atril-${id}`, paneId: '%1', ...over })
  await writeRecords(records)
  return path
}
const spied = (): { run: Runner; calls: Array<{ args: string[]; env: NodeJS.ProcessEnv | undefined; ms: number | undefined }> } => {
  const calls: Array<{ args: string[]; env: NodeJS.ProcessEnv | undefined; ms: number | undefined }> = []
  return { calls, run: (cmd, args, o) => (cmd === 'git' && calls.push({ args, env: o?.env, ms: o?.timeoutMs }), run(cmd, args, o)) }
}
const cards = async (b = createBranches()): Promise<BranchCard[]> => (await b.branches()).flatMap((p) => p.cards)

it('where each branch stands', async () => {
  expect(await createBranches().branches()).toEqual([])
  const a = await work('a', { title: 'El descuento' })
  for (let i = 1; i <= 7; i++) commit(a, `n${i}.txt`, 'x', `paso ${i}`)
  landed('main.txt', 'm')
  await work('b')
  // Not cards: a review, one that landed, one whose folder is gone, one on the default branch.
  await work('r', { mode: 'review' })
  await work('m', { merged: true })
  rmSync(await work('gone'), { recursive: true })
  records.push({ ...records[0]!, id: 'home', branch: 'main', path: repo })
  await writeRecords(records)

  const s = spied()
  const all = await createBranches(s.run).branches()
  expect(all.map((p) => [p.id, p.stale, p.cards.map((c) => c.id)])).toEqual([['demo', false, ['a', 'b']]])
  expect(all[0]!.cards[0]).toEqual({ id: 'a', title: 'El descuento', branch: 'feat/a', base: 'main', ahead: 7, behind: 1, commits: ['paso 7', 'paso 6', 'paso 5', 'paso 4', 'paso 3'], dirty: 0, clash: [], state: 'done', rest: true })
  expect(all[0]!.cards[1]).toMatchObject({ title: 'feat/b', ahead: 0, behind: 1, commits: [] })
  // Once per project, and nothing that asks for a password.
  expect(s.calls.filter((c) => c.args.includes('fetch'))).toHaveLength(1)
  expect(s.calls.filter((c) => c.args.includes('fetch') || c.args.includes('merge-tree')).every((c) => c.env?.['GIT_TERMINAL_PROMPT'] === '0' && c.env['GIT_SSH_COMMAND']?.includes('BatchMode=yes'))).toBe(true)

  // One again, without a fetch.
  const f = spied()
  const again = createBranches(f.run)
  expect([await again.branch('b'), await again.branch('nadie')]).toEqual([all[0]!.cards[1], null])
  expect(f.calls.some((c) => c.args.includes('fetch'))).toBe(false)
  // Where origin is, however it is written and without who signs in.
  // An alias of the person's ssh is the host it stands for.
  const places = ['https://git.acme.dev/shop/web.git', 'http://git.acme.dev/shop/web', 'https://u:clave@Git.acme.dev/Shop/web.git', 'git@git.acme.dev:shop/web.git', 'ssh://git@git.acme.dev:2222/shop/web/', 'git@Shop-Work:shop/web.git', 'ssh://git@Shop-Work/shop/web']
  const asked: string[][] = []
  const waits = new Set<unknown>()
  const ssh = (args: string[]) => (asked.push(args), args.at(-1) === 'Shop-Work' ? { code: 0, stdout: 'user git\ncanonicalizehostname false\nhostname git.acme.dev\nport 22\n', stderr: '' } : args.at(-1) === 'mudo' ? { code: 0, stdout: '', stderr: '' } : { code: 255, stdout: 'hostname x', stderr: '' })
  const put: Runner = async (cmd, args, o) => (cmd === 'ssh' ? (waits.add(o?.timeoutMs), ssh(args)) : args.includes('get-url') ? { code: 0, stdout: `${places[0]}\n`, stderr: '' } : args.includes('fetch') ? { code: 0, stdout: '', stderr: '' } : run(cmd, args, o))
  for (; places[0]; places.shift()) expect((await createBranches(put).branches())[0]!.origin).toBe('git.acme.dev/shop/web')
  expect(asked.map((a) => a.join(' '))).toEqual(['-G -- git.acme.dev', '-G -- git.acme.dev', '-G -- Shop-Work', '-G -- Shop-Work'])
  expect([...waits]).toEqual([10_000])
  // The forges' other door for ssh, and a folder, which has no host.
  for (const [url, place] of [['ssh://git@ssh.github.com:443/acme/web.git', 'github.com/acme/web'], ['ssh://git@altssh.gitlab.com:443/acme/web.git', 'gitlab.com/acme/web'], ['git@mudo:shop/web.git', 'mudo/shop/web'], ['ssh://git@Shop-Work/https:/web', 'git.acme.dev/https:/web'], ['/srv/git/web.git', '/srv/git/web'], ['/srv/a@b/git://web//', '/srv/a@b/git://web']]) {
    places[0] = url!
    expect((await createBranches(put).branches())[0]!.origin).toBe(place)
  }

  // By project, in the order they were registered.
  const root = tmp()
  git(root, 'init', '-q', '-b', 'feat/z')
  commit(root, 'a.txt', 'x', 'init')
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'other', path: root }, { id: 'demo', path: repo }] }))
  records.push({ ...records[0]!, id: 'z', repoId: 'other', branch: 'feat/z', path: root })
  await writeRecords(records)
  // One of a project that is no longer registered, and one whose own folder is gone, are read from the work's.
  records.push({ ...records[0]!, id: 'q', repoId: 'nobody' }, { ...records[0]!, id: 'v', repoId: 'moved' })
  await writeRecords(records)
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'other', path: root }, { id: 'demo', path: repo }, { id: 'moved', path: join(home, 'nada') }] }))
  const every = await createBranches().branches()
  expect(every.map((p) => [p.id, p.cards.map((c) => c.id)])).toEqual([['other', ['z']], ['demo', ['a', 'b']], ['moved', ['v']], ['nobody', ['q']]])
  expect(every.map((p) => p.cards[0]!.why)).toEqual(['origin', undefined, undefined, undefined])
})

it('what each branch is waiting for', async () => {
  const a = await work('a')
  writeFileSync(join(a, 'suelto.txt'), 'x')
  writeFileSync(join(a, 'a.txt'), 'y')
  Object.assign(agent, { state: 'working', rest: false })
  expect((await cards())[0]).toMatchObject({ dirty: 2, state: 'working', rest: false, clash: [] })
  rmSync(join(a, 'suelto.txt'))
  commit(a, 'a.txt', 'mía', 'mía')
  commit(a, 'año.txt', 'mía', 'otra')
  landed('a.txt', 'suya')
  landed('año.txt', 'suya')
  expect((await cards())[0]).toMatchObject({ dirty: 0, clash: ['a.txt', 'año.txt'] })
  // An older git does not know how to look without touching the folder.
  const old: Runner = async (cmd, args, o) => (args.includes('merge-tree') ? { code: 129, stdout: '', stderr: 'usage' } : run(cmd, args, o))
  expect((await cards(createBranches(old)))[0]).toMatchObject({ clash: null })
  expect(await createBranches(old).updateBranch('a')).toMatchObject({ error: 'No sé si choca con main: este git no sabe decirlo.' })
  expect(await createBranches(old).solveBranch('a')).toMatchObject({ error: 'Ya no choca: actualiza.' })
})

it('a branch that cannot be compared', async () => {
  const a = await work('a')
  await work('b')
  git(a, 'checkout', '-q', '-b', 'otra')
  expect((await cards()).map((c) => [c.id, c.why])).toEqual([['a', 'elsewhere'], ['b', undefined]])
  expect((await cards())[0]).toEqual({ id: 'a', title: 'feat/a', branch: 'feat/a', why: 'elsewhere', on: 'otra' })
  git(a, 'checkout', '-q', '--detach')
  expect((await cards())[0]).toMatchObject({ why: 'elsewhere', on: '' })
  expect(await createBranches().updateBranch('a')).toMatchObject({ error: 'Esa carpeta no está ahora en ninguna rama.' })

  // A folder that git cannot read says so, and takes no other with it.
  git(a, 'checkout', '-q', 'feat/a')
  for (const word of ['status', 'rev-list', 'log', 'symbolic-ref']) {
    const lost: Runner = async (cmd, args, o) => (args[1] === a && args.includes(word) ? { code: 128, stdout: '', stderr: 'x' } : run(cmd, args, o))
    expect(await cards(createBranches(lost)), word).toMatchObject([{ id: 'a', why: 'unread' }, { id: 'b', base: 'main' }])
    expect(await createBranches(lost).updateBranch('a')).toMatchObject({ error: 'No he podido mirar esa carpeta.' })
  }
  const link = readFileSync(join(a, '.git'), 'utf8')
  rmSync(join(a, '.git'))
  expect(await cards()).toMatchObject([{ id: 'a', why: 'unread' }, { id: 'b', base: 'main' }])
  writeFileSync(join(a, '.git'), link)
  git(a, 'checkout', '-q', '--detach')

  // The fetch fails: what was last fetched stays, and it says so.
  git(repo, 'remote', 'set-url', 'origin', join(home, 'nada'))
  let [p] = await createBranches().branches()
  expect([p!.stale, p!.cards[1]]).toMatchObject([true, { base: 'main' }])
  git(repo, 'update-ref', '-d', 'refs/remotes/origin/main')
  ;[p] = await createBranches().branches()
  expect([p!.stale, p!.cards.map((c) => c.why)]).toEqual([true, ['main', 'main']])
  git(repo, 'remote', 'remove', 'origin')
  ;[p] = await createBranches().branches()
  expect('origin' in p!).toBe(false)
  expect([p!.stale, p!.origin, p!.cards.map((c) => c.why)]).toEqual([false, undefined, ['origin', 'origin']])
  expect(await createBranches().updateBranch('a')).toMatchObject({ error: 'Ese trabajo ya no está: actualiza.' })
})

it('main is brought in once and only when it can', async () => {
  const a = await work('a')
  commit(a, 'mia.txt', 'x', 'mía')
  landed('main.txt', 'm')
  await cards()
  const tip = (): string => git(a, 'rev-parse', 'HEAD').trim()
  const before = tip()
  const no = async (id = 'a', r: Runner = run) => {
    const out = await createBranches(r).updateBranch(id)
    expect([tip(), existsSync(join(a, 'main.txt'))]).toEqual([before, false])
    return 'error' in out ? out.error : 'done'
  }
  expect(await no('nadie')).toBe('Ese trabajo ya no está: actualiza.')
  git(a, 'checkout', '-q', '-b', 'otra')
  expect(await no()).toBe('Esa carpeta está ahora en otra rama: otra.')
  git(a, 'checkout', '-q', 'feat/a')
  writeFileSync(join(a, 'suelto.txt'), 'x')
  expect(await no()).toBe('Hay cambios sin confirmar en esa carpeta.')
  rmSync(join(a, 'suelto.txt'))
  agent.rest = false
  expect(await no()).toBe('El agente está con algo: espera a que acabe.')
  Object.assign(agent, { rest: true, moving: true })
  expect(await no()).toBe('El agente está con algo: espera a que acabe.')
  agent.moving = false
  // Somebody left a merge of their own to finish: it is not ours to undo.
  git(repo, 'branch', 'side', 'main')
  const side = tmp()
  git(repo, 'worktree', 'add', '-q', join(side, 'wt'), 'side')
  commit(join(side, 'wt'), 'side.txt', 'x', 'side')
  git(a, 'merge', '-q', '-s', 'ours', '--no-commit', 'side')
  expect(git(a, 'status', '--porcelain')).toBe('')
  expect(await createBranches().updateBranch('a')).toMatchObject({ error: 'Hay una mezcla sin acabar en esa carpeta.', fix: 'terminal' })
  expect([tip(), git(a, 'rev-parse', 'MERGE_HEAD')]).toEqual([before, git(repo, 'rev-parse', 'side')])
  git(a, 'merge', '--abort')

  // Git's own merge fails: it is undone, with git's words.
  const hook = join(repo, '.git/hooks/pre-merge-commit')
  writeFileSync(hook, '#!/bin/sh\necho no quiero >&2\nexit 1\n')
  chmodSync(hook, 0o755)
  const failed = await createBranches().updateBranch('a')
  expect(failed).toMatchObject({ error: 'No he podido traer main: la carpeta está como estaba.', detail: expect.stringMatching(/^no quiero[^]*\S$/) })
  expect([tip(), git(a, 'status', '--porcelain')]).toEqual([before, ''])
  // And when it cannot be undone, it says so.
  const stuck: Runner = async (cmd, args, o) => (args.includes('--abort') ? { code: 1, stdout: '', stderr: '' } : run(cmd, args, o))
  expect(await createBranches(stuck).updateBranch('a')).toMatchObject({ error: 'La mezcla se ha quedado a medias en esa carpeta.', fix: 'terminal' })
  git(a, 'merge', '--abort')
  // Each of the three signs is enough by itself.
  const after = (status: { code: number; stdout: string }, abort: boolean): Runner => {
    let undone = false
    return async (cmd, args, o) => {
      if (args.includes('--abort')) return (undone = true), abort ? run(cmd, args, o) : { code: 1, stdout: '', stderr: '' }
      return undone && args.includes('status') ? { ...status, stderr: '' } : run(cmd, args, o)
    }
  }
  for (const [status, abort] of [[{ code: 0, stdout: '' }, false], [{ code: 128, stdout: '' }, true], [{ code: 0, stdout: ' M x\n' }, true]] as const) {
    expect(await createBranches(after(status, abort)).updateBranch('a')).toMatchObject({ error: 'La mezcla se ha quedado a medias en esa carpeta.' })
    if (!abort) git(a, 'merge', '--abort')
  }
  rmSync(hook)

  // Once, without a fetch, and the card as it is now.
  const s = spied()
  // While it runs, what is said to the agent waits.
  const held: boolean[] = []
  const b = createBranches((cmd, args, o) => (args.includes('merge') && held.push(agent.held), s.run(cmd, args, o)))
  const [one, two] = await Promise.all([b.updateBranch('a'), b.updateBranch('a')])
  expect(two).toBe(one)
  expect(one).toMatchObject({ card: { id: 'a', behind: 0, ahead: 2, clash: [] } })
  expect(held).toEqual([true])
  expect([s.calls.find((c) => c.args.includes('merge'))!.ms, s.calls.find((c) => c.args.includes('MERGE_HEAD'))!.ms]).toEqual([60_000, 10_000])
  expect(s.calls.some((c) => c.args.includes('fetch') || c.args.includes('push'))).toBe(false)
  expect(readFileSync(join(a, 'main.txt'), 'utf8')).toBe('m')
  expect(git(a, 'log', '-1', '--format=%s').trim()).toMatch(/^Merge remote-tracking branch 'origin\/main'/)

  // A clash is left to the AI.
  commit(a, 'a.txt', 'mía', 'choca')
  landed('a.txt', 'suya')
  await cards()
  const tip2 = tip()
  expect(await b.updateBranch('a')).toMatchObject({ error: 'Choca con main: que lo resuelva la IA.', card: { clash: ['a.txt'] } })
  expect([tip(), git(a, 'status', '--porcelain')]).toEqual([tip2, ''])
})

it('the agent is asked to resolve', async () => {
  const a = await work('a')
  const b = createBranches()
  expect(await b.solveBranch('nadie')).toEqual({ error: 'Ese trabajo ya no está: actualiza.' })
  expect(await b.solveBranch('a')).toMatchObject({ error: 'Ya no choca: actualiza.' })
  for (let i = 10; i < 32; i++) commit(a, `f${i}.txt`, 'mía', `mía ${i}`)
  const other = tmp()
  git(other, 'clone', '-q', bare, '.')
  for (let i = 10; i < 32; i++) commit(other, `f${i}.txt`, 'suya', `suya ${i}`)
  git(other, 'push', '-q', 'origin', 'main')
  await cards(b)
  writeFileSync(join(a, 'suelto.txt'), 'x')
  expect(await b.solveBranch('a')).toMatchObject({ error: 'Hay cambios sin confirmar en esa carpeta.' })
  rmSync(join(a, 'suelto.txt'))
  agent.state = 'stopped'
  expect(await b.solveBranch('a')).toMatchObject({ error: 'Su agente está parado: ábrelo para que lo resuelva.' })
  Object.assign(agent, { state: 'done', rest: false })
  expect(await b.solveBranch('a')).toEqual({ error: 'El agente está con algo: espera a que acabe.' })
  expect(agent.said).toEqual([])

  agent.rest = true
  const [one, two] = await Promise.all([b.solveBranch('a'), b.solveBranch('a')])
  expect([one, two === one]).toMatchObject([{ card: { id: 'a' } }, true])
  const files = Array.from({ length: 20 }, (_, i) => `f${i + 10}.txt`).join(', ')
  expect(agent.said).toEqual([['a', `Mezcla origin/main en esta rama y resuelve los choques en: ${files}. Conserva lo que querían las dos partes, pasa las pruebas hasta que estén bien y confírmalo. No subas nada.`]])
  agent.answer = 'gone'
  expect(await b.solveBranch('a')).toEqual({ error: 'No he podido escribir al agente.' })
})
