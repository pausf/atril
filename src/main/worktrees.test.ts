import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fireIn, home, useHook } from '../../test/hook-harness'
import { treeNames, withNames } from '../../resources/trees.mjs'
import { run as execRun } from './run'
import { serveTrees, treesOf } from './worktrees'

useHook()
let repo = ''
const git = (...args: string[]): string => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

it('the hook keeps only the names', async () => {
  const says: [string, string[]][] = [
    ['git worktree add ../mail', ['mail']],
    ['git -C /a/shop worktree add -b feat/mail "../my mail/tree one" main', ['feat/mail']],
    ["git -C '/a b/shop'  worktree  add ./trees/mail/ -B feat/mail origin/main", ['feat/mail', 'mail']],
    ['cd /x && git worktree add --lock --reason why ../a feat/other; git worktree add "$TMP/b" --detach', ['a', 'b']],
    ['(git worktree add ../a) || git worktree add ../b | tee log\n  git worktree add \\\n  ../c', ['a', 'b', 'c']],
    ['git worktree add $WHERE', []],
    ['git worktree add $(pick me)', []],
    ['git worktree add ..', []],
    ['git worktree add', []],
    ['git worktree list', []],
    ["git worktree add --lock --reason 'for sk-live-123 | prod' ../a", ['a']],
    ['git worktree add --reason "deploy key; AKIA9 \\" (rotates) & more" ../a && ls', ['a']],
    ["git worktree add --reason 'left open ../a", []],
    ['git worktree add 2>/dev/null ../a > log 2>&1', ['a']],
    ['git worktree add > log ../a', ['a']],
    ['git worktree add ../árbol -b feat/año', ['feat/año', 'árbol']],
    ['git worktree adds ../a', []],
    ['echo git worktree add ../a', []],
    ['ls ../a', []]
  ]
  for (const [command, names] of says) expect(treeNames(command), command).toEqual(names)
  expect(withNames('1 a\n2 b\n', ['a', 'c', 'c'], 9)).toBe('2 b\n9 a\n9 c\n')
  const many = Array.from({ length: 200 }, (_, n) => `1 n${n}`).join('\n') + '\n'
  expect(withNames(many, ['new'], 2).split('\n').slice(0, -1)).toEqual([...Array.from({ length: 199 }, (_, n) => `1 n${n + 1}`), '2 new'])

  const bash = (command: string): [string, object] => ['PreToolUse', { tool_name: 'Bash', tool_input: { command } }]
  const { session } = await fireIn([
    bash('TOKEN=s3cret git status && git worktree add ../mail -b feat/mail --reason s3cret'),
    bash('ls'),
    ['PreToolUse', { tool_name: 'Read', tool_input: { command: 'git worktree add ../no' } }],
    ['PostToolUse', { tool_name: 'Bash', tool_input: { command: 'git worktree add ../late' } }],
    ['SubagentStart', { agent_type: 'Explore', agent_id: 'abcdef0123456789' }],
    ['SubagentStop', { agent_type: 'Explore', agent_id: 'abcdef0123456789' }]
  ])
  expect(readFileSync(join(home, 'worktrees', session), 'utf8').replace(/^\d{10} /gm, '')).toBe('feat/mail\nmail\nagent-abcdef0123456789\n')
  const { session: quiet } = await fireIn([bash('git status')])
  expect(existsSync(join(home, 'worktrees', quiet))).toBe(false)
})

const work = (id: string, path: string, over = {}) => ({ id, repoId: 'demo', branch: `b/${id}`, mode: 'worktree', path, baseCommit: 'x', agent: 'claude', session: `s-${id}`, paneId: '%1', ...over })
const save = (...works: object[]): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: works }))
const named = (id: string, ...lines: string[]): void => {
  mkdirSync(join(home, 'worktrees'), { recursive: true })
  writeFileSync(join(home, 'worktrees', `s-${id}`), lines.join('\n') + '\n')
}
const add = (path: string, ...more: string[]): string => {
  git('worktree', 'add', '-q', path, ...more)
  return realpathSync(path)
}
const change = (root: string, name: string, boxes: string): void => {
  const dir = join(root, '.agents', 'changes', name)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'proposal.md'), `# ${name}\n\n## Checklist\n\n${boxes}`)
}
beforeEach(() => {
  repo = realpathSync((JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8')) as { repos: { path: string }[] }).repos[0]!.path)
})
afterEach(() => vi.useRealTimers())
const paths = async (): Promise<Record<string, string[]>> => Object.fromEntries(Object.entries(await treesOf(execRun)).map(([id, ts]) => [id, ts.map((w) => w.path).toSorted()]))

it('each worktree goes with who made it', async () => {
  const at = (name: string): string => join(home, 'trees', name)
  const a = add(at('a'), '-b', 'b/a')
  const b = add(at('b'), '-b', 'b/b')
  const mail = add(at('mail'), '-b', 'x1')
  const branch = add(at('other'), '-b', 'feat/branch')
  const both = add(at('both'), '-b', 'x2')
  const held = add(join(a, '.trees', 'held'), '-b', 'x3')
  add(join(repo, '.trees', 'mine'), '-b', 'x4')
  add(at('nobody'), '-b', 'x5')
  const sub = add(join(repo, '.claude', 'worktrees', 'agent-abcdef01'), '-b', 'x6')
  const gone = add(at('gone'), '-b', 'x7')
  rmSync(gone, { recursive: true })
  // Locked, git goes on listing it as if it were there.
  const locked = add(at('locked'), '-b', 'x8')
  git('worktree', 'lock', locked)
  rmSync(locked, { recursive: true })
  const accents = add(at('árbol'), '-b', 'x9')
  const inner = add(join(a, '.trees', 'c'), '-b', 'b/c')
  const deep = add(join(inner, 'deep'), '-b', 'x10')
  // `t` talks with the project: its folder is the repo's own, and holds everything.
  save(work('a', a), work('b', b), work('c', inner), work('t', repo), work('old', at('nowhere'), { merged: true }))
  named('a', '10 mail', '10 both', '10 gone', '10 locked', '10 árbol', '10 b', '10 a')
  named('b', '10 feat/branch', '20 both', '5 mail')
  named('t', '10 agent-abcdef0123456789', '10 nob')
  named('old', '99 nobody')
  expect(await paths()).toEqual({ a: [held, mail, accents].toSorted(), c: [deep], b: [both, branch].toSorted(), t: [sub] })

  // One git lists with no commit at all is nobody's.
  const odd: typeof execRun = async (cmd, args, ...rest) => {
    const out = await execRun(cmd, args, ...rest)
    return args.includes('list') ? { ...out, stdout: `${out.stdout}worktree /x/nob\nbare\n\n` } : out
  }
  expect(Object.keys(await treesOf(odd)).toSorted()).toEqual(['a', 'b', 'c', 't'])
  // Left with its files and without its `.git`, it is no worktree any more.
  git('worktree', 'lock', mail)
  rmSync(join(mail, '.git'))
  expect((await paths())['a']).toEqual([held, accents].toSorted())

  // A work goes with the worktrees of its own project only.
  const second = join(home, 'second')
  execFileSync('git', ['clone', '-q', repo, second])
  execFileSync('git', ['-C', second, 'worktree', 'add', '-q', at('nob'), '-b', 'y1'])
  const known = JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8')) as { repos: object[] }
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ ...known, repos: [...known.repos, { ...known.repos[0], id: 'second', path: second }] }))
  save(work('t', repo), work('z', second, { repoId: 'second' }))
  expect(await paths()).toEqual({ t: [sub] })

  // Nobody named any, and nothing to ask git for dates of.
  rmSync(join(home, 'worktrees'), { recursive: true })
  save(work('b', b))
  const run = vi.fn(execRun)
  expect(await treesOf(run)).toEqual({})
  expect(run.mock.calls.map(([, args]) => args[2])).toEqual(['worktree'])
  run.mockClear()
  save()
  expect(await treesOf(run)).toEqual({})
  expect(run).not.toHaveBeenCalled()
})

it('how far each one is', async () => {
  const at = (name: string): string => join(home, 'trees', name)
  const a = add(at('a'), '-b', 'b/a')
  const tree = add(at('mail'), '-b', 'feat/mail')
  const bare = add(at('bare'), '--detach')
  const states = add(at('agent-states-of-it'), '-b', 'x2')
  const sub = add(at('agent-abcdef01'), '-b', 'x1')
  const mine = add(at('my-agent-abcdef01'), '-b', 'x3')
  const notes = add(at('agent-abcdef01-notes'), '-b', 'x4')
  save(work('a', a))
  named('a', '10 mail', '10 bare', '10 agent-states-of-it', '10 agent-abcdef0123456789', '10 x3', '10 x4')
  const one = async (path: string) => (await treesOf(execRun))['a']!.find((w) => w.path === path)!
  const seen = async (path: string): Promise<[string, number | undefined, number | undefined, boolean]> => {
    const { name, closed, total, finished } = await one(path)
    return [name, closed, total, finished]
  }
  expect(await seen(tree)).toEqual(['feat/mail', undefined, undefined, false])
  expect(await seen(bare)).toEqual(['bare', undefined, undefined, false])
  // With no change in any, git is asked for the list and the dates and nothing else.
  const run = vi.fn(execRun)
  await treesOf(run)
  expect(run.mock.calls.map(([, args]) => args[2])).toEqual(['worktree', 'log'])

  // What came with the cut is of the work, however far that one goes on with it, until the worktree touches it.
  const inA = (...args: string[]) => execFileSync('git', ['-C', a, ...args])
  change(a, 'holidays', '- [x] one\n- [ ] two\n- [ ] three\n')
  inA('add', '-A')
  inA('commit', '-qm', 'one')
  const cut = add(at('cut'), '-b', 'feat/cut', 'b/a')
  named('a', '10 mail', '10 bare', '10 agent-states-of-it', '10 agent-abcdef0123456789', '10 x3', '10 x4', '10 cut')
  change(a, 'holidays', '- [x] one\n- [x] two\n- [ ] three\n')
  expect(await seen(cut)).toEqual(['feat/cut', undefined, undefined, false])
  change(cut, 'holidays', '- [x] one\n- [x] two\n- [x] three\n')
  expect(await seen(cut)).toEqual(['holidays', 3, 3, true])
  // Merged back, both have the same: it is still finished.
  execFileSync('git', ['-C', cut, 'commit', '-qam', 'all'])
  inA('checkout', '-q', '.')
  inA('merge', '-q', 'feat/cut')
  expect(await seen(cut)).toEqual(['holidays', 3, 3, true])
  change(tree, 'texts', '- [ ] one\n')
  expect(await seen(tree)).toEqual(['texts', 0, 1, false])
  change(tree, 'texts', '- [x] one\n')
  expect(await seen(tree)).toEqual(['texts', 1, 1, true])
  // Only what its checklist lists counts, and one in a file of its own counts whole.
  writeFileSync(join(tree, '.agents', 'changes', 'texts', 'proposal.md'), '# texts\n\n- [ ] an idea\n\n## Checklist\n\n- [x] one\n')
  expect(await seen(tree)).toEqual(['texts', 1, 1, true])
  rmSync(join(tree, '.agents', 'changes', 'texts', 'proposal.md'))
  writeFileSync(join(tree, '.agents', 'changes', 'texts', 'tasks.md'), '- [x] one\n- [ ] two\n')
  expect(await seen(tree)).toEqual(['texts', 1, 2, false])
  // Without its log, what it has touched since its last commit still says it.
  execFileSync('git', ['-C', tree, 'add', '-A'])
  execFileSync('git', ['-C', tree, 'commit', '-qm', 'texts'])
  writeFileSync(join(tree, '.agents', 'changes', 'texts', 'tasks.md'), '- [x] one\n- [ ] three\n')
  rmSync(join(repo, '.git', 'worktrees', 'mail', 'logs', 'HEAD'))
  expect(await seen(tree)).toEqual(['texts', 1, 2, false])
  mkdirSync(join(bare, '.agents', 'changes', 'idea'), { recursive: true })
  writeFileSync(join(bare, '.agents', 'changes', 'idea', 'notes.md'), 'later')
  expect(await seen(bare)).toEqual(['idea', undefined, undefined, false])

  // One made for a subagent is finished when that one is.
  const team = (...entries: object[]): void => {
    mkdirSync(join(home, 'subagents'), { recursive: true })
    writeFileSync(join(home, 'subagents', 's-a.json'), JSON.stringify({ entries }))
  }
  team({ id: 'abcdef0123456789', type: 'Explore', startedAt: 1 })
  expect(await seen(sub)).toEqual(['x1', undefined, undefined, false])
  expect(await seen(states)).toEqual(['x2', undefined, undefined, false])
  writeFileSync(join(home, 'subagents', 's-a.json'), '{half')
  expect(await seen(sub)).toEqual(['x1', undefined, undefined, false])
  team({ id: 'abcdef0123456789', type: 'Explore', startedAt: 1, endedAt: 2 }, { id: 'ffff', type: 'Explore', startedAt: 1 })
  expect(await seen(sub)).toEqual(['x1', undefined, undefined, true])
  expect([await seen(mine), await seen(notes)].map((s) => s[3])).toEqual([false, false])
  team({ id: 'abcdef0123456789', type: 'Explore', startedAt: 1 }, { id: 'ffff', type: 'Explore', startedAt: 1, endedAt: 2 })
  expect(await seen(sub)).toEqual(['x1', undefined, undefined, false])

  // The later of its latest commit and its making.
  const now = Math.floor(Date.now() / 1000)
  expect(Math.abs((await one(bare)).at - now)).toBeLessThan(60)
  execFileSync('git', ['-C', bare, 'commit', '-q', '--allow-empty', '-m', 'later'], { env: { ...process.env, GIT_COMMITTER_DATE: `${now + 5000} +0000` } })
  expect((await one(bare)).at).toBe(now + 5000)
  // One with nothing in it yet does not take the dates from the rest.
  git('worktree', 'add', '-q', '--orphan', '-b', 'x11', at('empty'))
  named('a', '10 bare', '10 empty')
  expect((await one(bare)).at).toBe(now + 5000)
  expect(await seen(realpathSync(at('empty')))).toEqual(['x11', undefined, undefined, false])
})

it('only what is listed is shown in Finder', async () => {
  const a = add(join(home, 'trees', 'a'), '-b', 'b/a')
  const mail = add(join(home, 'trees', 'mail'), '-b', 'x1')
  save(work('a', a))
  named('a', '10 mail')
  const handlers = new Map<string, (...args: unknown[]) => Promise<unknown>>()
  const show = vi.fn()
  serveTrees({ handle: (channel, f) => void handlers.set(channel, f as never) }, execRun, show)
  const reveal = (...args: unknown[]) => handlers.get('atril:ws:tree-reveal')!({}, ...args)
  expect(Object.keys((await handlers.get('atril:ws:trees')!({})) as object)).toEqual(['a'])
  for (const no of [['a', '/etc'], ['b', mail], ['a', undefined], []]) expect(await reveal(...no)).toBe(false)
  expect(show).not.toHaveBeenCalled()
  expect(await reveal('a', mail)).toBe(true)
  expect(show.mock.calls).toEqual([[mail]])
})
