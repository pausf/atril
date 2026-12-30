import { chmodSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSubagents } from './subagents'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const user = (content: unknown): object => ({ type: 'user', message: { role: 'user', content } })
const agent = (id: string, content: unknown[], usage?: object, model = 'claude-sonnet-5-6'): object => ({ type: 'assistant', message: { id, model, role: 'assistant', content, ...(usage && { usage }) } })
const use = (id: string, name: string, input: object): object => ({ type: 'tool_use', id, name, input })
const result = (id: string, bad?: unknown): object => user([{ type: 'tool_result', tool_use_id: id, content: 'x', ...(bad !== undefined && { is_error: bad }) }])
const text = (t: unknown): object => ({ type: 'text', text: t })

function seed(files: Record<string, (object | string)[] | null>): void {
  mkdirSync(join(home, 'subagents'), { recursive: true })
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ id: 'aaaaaaa1', repoId: 'demo', branch: 'b', path: home, mode: 'worktree', session: 'atril-aaaaaaa1', baseCommit: 'c', agent: 'claude', paneId: '%1' }] }))
  const entries = Object.entries(files).map(([id, lines]) => {
    const transcript = join(home, `${id}.jsonl`)
    if (lines) writeFileSync(transcript, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n')
    return { id, type: 'Explore', startedAt: 1, transcript }
  })
  writeFileSync(join(home, 'subagents', 'atril-aaaaaaa1.json'), JSON.stringify({ entries: [...entries, { id: 'nopath', type: 'Plan', startedAt: 2 }] }))
}
const team = () => createSubagents({ emit: () => undefined }).team('aaaaaaa1')
const EMPTY = { ask: '', steps: [], said: '', tokens: 0, model: null }

describe('team', () => {
  it('a subagent tells what it was asked, did, said and used', async () => {
    seed({
      one: [
        user('Busca dónde se usa la cookie\nen todo el repo'),
        '{ half a li',
        'null',
        agent('m1', [{ type: 'thinking', thinking: 'hm' }], { input_tokens: 10, output_tokens: 1 }),
        // The same message again, with its final usage: counted once.
        agent('m1', [text('Miro el código'), use('t1', 'Grep', { pattern: 'cookie' })], { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20 }),
        result('t1'),
        agent('m2', [use('t2', 'Bash', { command: 'pnpm   test' }), use('t3', 'Read', {})], { input_tokens: 1, output_tokens: 1 }),
        result('t2', true),
        result('t3', 'true'),
        result('unknown', true),
        user('A later message is not the ask'),
        agent('m3', [text('En 3 sitios.\nSolo falla uno.'), text('   '), text(7), { type: 'note', text: 'no' }], undefined, 'claude-haiku-5-5'),
        agent('m4', [], undefined, 7 as never)
      ],
      blocks: [user([{ type: 'image' }, text('a'.repeat(2500))]), agent('m1', Array.from({ length: 230 }, (_, i) => use(`t${i}`, 'Read', { file_path: `f${i}` })))],
      paths: [agent('m1', [use('t1', 'Read', { file_path: `${home}/src/${'deep/'.repeat(8)}holidays.ts` }), use('t2', 'Bash', { command: `cat ${home}/a.ts ${home}/b.ts` }), use('t3', 'Read', { file_path: '/etc/hosts' })])],
      gone: null
    })
    const got = await team()
    expect(got.map((m) => m.id)).toEqual(['one', 'blocks', 'paths', 'gone', 'nopath'])
    expect(got[0]).toEqual({
      id: 'one',
      ask: 'Busca dónde se usa la cookie\nen todo el repo',
      steps: [
        { name: 'Grep', arg: 'cookie', failed: false },
        { name: 'Bash', arg: 'pnpm test', failed: true },
        { name: 'Read', arg: '', failed: false }
      ],
      said: 'En 3 sitios.\nSolo falla uno.',
      tokens: 137,
      model: 'claude-haiku-5-5'
    })
    expect(got[1]!.ask).toBe('a'.repeat(2000))
    expect([got[1]!.steps.length, got[1]!.steps[0]!.arg, got[1]!.steps.at(-1)!.arg]).toEqual([200, 'f30', 'f229'])
    // Its folder goes before the cut: at the end of a path is the file.
    expect(got[2]!.steps.map((s) => s.arg)).toEqual([`src/${'deep/'.repeat(8)}holidays.ts`, 'cat a.ts b.ts', '/etc/hosts'])
    expect(got[3]).toEqual({ id: 'gone', ...EMPTY })
    expect(got[4]).toEqual({ id: 'nopath', ...EMPTY })

    expect(await createSubagents({ emit: () => undefined }).team('bbbbbbb1')).toEqual([])
    // A damaged list is none.
    writeFileSync(join(home, 'subagents', 'atril-aaaaaaa1.json'), '{ half')
    expect(await team()).toEqual([])
    rmSync(join(home, 'subagents'), { recursive: true })
    expect(await team()).toEqual([])
  })
})

it('a step names its file from the folder of the work, however long that is', async () => {
  const deep = 'src/'.repeat(10)
  seed({ one: [agent('m', [use('a', 'Read', { file_path: `${home}/${deep}cart.ts` }), use('b', 'Bash', { command: `cd ${home}/x && ${'y'.repeat(2000)}` }), use('c', 'Read', { file_path: `/other${home}` })])] })
  expect((await team())[0]!.steps.map((s) => s.arg)).toEqual([`${deep}cart.ts`, `cd x && ${'y'.repeat(72)}`, `/other${home}`.slice(0, 80)])
  expect(await createSubagents({ emit: () => undefined }).team('bbbbbbb2')).toEqual([])
})

it('a subagent tells the branch it made', async () => {
  const bash = (id: string, command: unknown): object => use(id, 'Bash', { command })
  const made = async (...lines: object[]): Promise<string | undefined> => {
    seed({ one: lines })
    return (await team())[0]!.branch
  }
  const says: [string, string | undefined][] = [
    ['git worktree add ../mail -b feat/mail origin/main', 'feat/mail'],
    ['cd /x && git checkout -q -b "feat/mail"', 'feat/mail'],
    ['git -C "/a b" checkout -B feat/mail', 'feat/mail'],
    ['git switch -c feat/a; git switch -C feat/b', 'feat/b'],
    ['git switch --create feat/a', 'feat/a'],
    ['git switch --force-create feat/a main', 'feat/a'],
    ['git worktree add ../mail', undefined],
    ['git switch feat/a', undefined],
    ['git checkout -b $NAME', undefined],
    ['git checkout -b', undefined],
    ['git commit -c feat/a', undefined],
    ['echo git checkout -b feat/a', undefined],
    ['git checkout -bfeat/a', 'feat/a'],
    ['git switch --create=feat/a', 'feat/a'],
    ['git switch -cfeat/a', 'feat/a'],
    ['git switch --created feat/a', undefined],
    [`git checkout -b "feat/a" && git commit -m 'it'`, 'feat/a'],
    // What only talks of git makes nothing.
    ['git commit -m "docs: how to start\ngit checkout -b feat/a"', undefined],
    ["git commit -m 'start\ngit checkout -b feat/a'", undefined],
    ["cat > README.md <<'EOF'\ngit checkout -b feat/a\nEOF\ngit switch -c feat/b", 'feat/b'],
    ["cat <<EOF\nEOF\ngit switch -c feat/b", 'feat/b'],
    ['cat <<EOF\ngit switch -c feat/b', 'feat/b'],
    ['rg "foo|git switch -c feat/a" .', undefined],
    ['git checkout main # -b feat/a', undefined],
    ["ls # don't; git checkout -b feat/a\ngit switch -c feat/b", 'feat/b'],
    ['echo \\"; git switch -c feat/b; echo \\"', 'feat/b']
  ]
  for (const [command, branch] of says) expect(await made(agent('m', [bash('a', command)])), command).toBe(branch)
  // The last one, whatever comes after it; one that failed made none, and only a command makes one.
  expect(await made(agent('m', [bash('a', 'git checkout -b first'), bash('b', 'git checkout -b second'), bash('c', 'ls')]))).toBe('second')
  expect(await made(agent('m', [bash('a', 'git checkout -b first'), bash('b', 'git checkout -b second')]), result('b', true))).toBe('first')
  expect(await made(agent('m', [use('a', 'Task', { command: 'git checkout -b first' }), bash('b', 7)]))).toBeUndefined()
  expect('branch' in (await team())[0]!).toBe(false)
})

it('the branch of the folder made for it', async () => {
  const at = (cwd: unknown): object => ({ ...user('go'), cwd })
  const tree = join(home, 'trees', 'agent-abcdef01')
  const git = join(home, 'git-data')
  const of = async (...lines: object[]): Promise<string | undefined> => {
    seed({ abcdef0123: lines })
    return (await team())[0]!.branch
  }
  mkdirSync(tree, { recursive: true })
  mkdirSync(git)
  writeFileSync(join(tree, '.git'), `gitdir: ${git}\n`)
  writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/worktree-agent/abc\n')
  expect(await of(at(home), at(tree))).toBe('worktree-agent/abc')
  // Git may say where from the folder itself.
  writeFileSync(join(tree, '.git'), 'gitdir: ../../git-data\n')
  expect(await of(at(tree), at(7))).toBe('worktree-agent/abc')
  // What it asked for goes first.
  expect(await of(at(tree), agent('m', [use('a', 'Bash', { command: 'git checkout -b mine' })]))).toBe('mine')
  // On no branch, in a folder of another, and in one that is gone.
  writeFileSync(join(git, 'HEAD'), `${'0123456789abcdef'.repeat(3)}\n`)
  expect(await of(at(tree))).toBeUndefined()
  writeFileSync(join(git, 'HEAD'), 'ref: refs/heads/other\n')
  seed({ other: [at(tree)] })
  expect((await team())[0]!.branch).toBeUndefined()
  rmSync(tree, { recursive: true })
  expect(await of(at(tree))).toBeUndefined()
})

it('a subagent with nothing new is not read again', async () => {
  const subagents = createSubagents({ emit: () => undefined })
  const tree = join(home, 'trees', 'agent-abcdef01')
  mkdirSync(tree, { recursive: true })
  writeFileSync(join(tree, '.git'), `gitdir: ${tree}\n`)
  writeFileSync(join(tree, 'HEAD'), 'ref: refs/heads/first\n')
  const put = (file: string, word: string, at = 1000): void => {
    writeFileSync(join(home, file), [{ ...user('go'), cwd: tree }, agent('m', [text(word)])].map((l) => JSON.stringify(l)).join('\n'))
    utimesSync(join(home, file), at, at)
  }
  const list = (files: Record<string, string>): void =>
    writeFileSync(join(home, 'subagents', 'atril-aaaaaaa1.json'), JSON.stringify({ entries: Object.entries(files).map(([id, file]) => ({ id, type: 'Explore', startedAt: 1, transcript: join(home, file) })) }))
  const says = async (): Promise<string[]> => (await subagents.team('aaaaaaa1')).map((m) => [m.id, m.said, m.branch].filter(Boolean).join(' '))
  const both = { abcdef0123: 'a.jsonl', two: 'b.jsonl' }
  seed({})
  // With another work, that is not the one asked.
  const works = join(home, 'workspaces.json')
  const [ws] = (JSON.parse(readFileSync(works, 'utf8')) as { workspaces: object[] }).workspaces
  writeFileSync(works, JSON.stringify({ workspaces: [ws, { ...ws, id: 'aaaaaaa3' }] }))
  put('a.jsonl', 'one')
  put('b.jsonl', 'two')
  list(both)
  expect(await says()).toEqual(['abcdef0123 one first', 'two two'])
  // Its branch is asked every time.
  put('a.jsonl', 'ONE')
  put('b.jsonl', 'TWO')
  writeFileSync(join(tree, 'HEAD'), 'ref: refs/heads/second\n')
  expect(await says()).toEqual(['abcdef0123 one second', 'two two'])
  // Nor when several ask at once, as the card and the tab do.
  expect(await Promise.all(Array.from({ length: 20 }, says))).toEqual(Array(20).fill(['abcdef0123 one second', 'two two']))
  expect('own' in (await subagents.team('aaaaaaa1'))[0]!).toBe(false)
  // Another date, and another size: only that one is read.
  put('a.jsonl', 'ONE', 2000)
  expect(await says()).toEqual(['abcdef0123 ONE second', 'two two'])
  put('b.jsonl', 'three')
  expect(await says()).toEqual(['abcdef0123 ONE second', 'two three'])
  // Another file, with the same size and date.
  put('c.jsonl', 'THREE')
  list({ ...both, two: 'c.jsonl' })
  expect(await says()).toEqual(['abcdef0123 ONE second', 'two THREE'])

  // One no longer listed is forgotten, and only that one.
  list({ two: 'c.jsonl' })
  expect(await says()).toEqual(['two THREE'])
  put('a.jsonl', 'new', 2000)
  put('c.jsonl', 'other')
  list({ ...both, two: 'c.jsonl' })
  expect(await says()).toEqual(['abcdef0123 new second', 'two THREE'])
  // So are the ones of a work that is gone.
  const was = readFileSync(works, 'utf8')
  writeFileSync(works, was.replaceAll('aaaaaaa1', 'aaaaaaa2'))
  expect(await says()).toEqual([])
  writeFileSync(works, was)
  expect(await says()).toEqual(['abcdef0123 new second', 'two other'])

  // One that could not be read is read as soon as it can, with nothing new in it.
  put('c.jsonl', 'later', 3000)
  chmodSync(join(home, 'c.jsonl'), 0)
  expect(await says()).toEqual(['abcdef0123 new second', 'two'])
  chmodSync(join(home, 'c.jsonl'), 0o644)
  expect(await says()).toEqual(['abcdef0123 new second', 'two later'])
  // Gone, it tells nothing.
  rmSync(join(home, 'c.jsonl'))
  expect(await says()).toEqual(['abcdef0123 new second', 'two'])
})
