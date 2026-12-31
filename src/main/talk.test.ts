import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { WorkspaceRecord, WorkspaceResult } from '../preload/api'
import { LESSONS_NOTE, TALK_NOTE } from './agent'
import { createOpenMr } from './forge/openmr'
import type { Runner } from './run'
import { serveTalk } from './talk'
import { cleanTmp, tmp } from './test-helpers'
import { dropPanes } from './tmux'
import { reopenWorkspace } from './workspaces'

let home: string
let shop: string
let claude: string
let calls: string[][]
let branch: string
let health: number
let live: string[]
beforeEach(() => {
  home = tmp()
  shop = tmp()
  claude = join(home, 'claude.json')
  calls = []
  branch = 'main'
  health = 0
  live = []
  dropPanes()
  process.env['ATRIL_HOME'] = home
  process.env['ATRIL_CLAUDE_JSON'] = claude
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'shop', path: shop, override: 'in-place' }] }))
  trust(shop)
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  delete process.env['ATRIL_CLAUDE_JSON']
  cleanTmp()
})

const trust = (path: string, yes: unknown = true): void => writeFileSync(claude, JSON.stringify({ projects: { [path]: { hasTrustDialogAccepted: yes } } }))
const run: Runner = async (cmd, args) => {
  calls.push([cmd, ...args])
  const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' })
  if (args.includes('--show-current')) return { ...ok(`${branch}\n`), code: health }
  if (args.includes('--short')) return ok('abc1234\n')
  if (args.includes('--is-inside-work-tree') || args.includes('--show-toplevel') || args.includes('--git-dir')) return { ...ok(shop), code: health, stderr: health ? 'fatal: not a git repository' : '' }
  if (args.includes('list-panes')) return ok(live.map((s) => `${s} %7 0`).join('\n'))
  if (args.includes('new-session')) return ok('%7')
  if (args.includes('has-session')) return { ...ok(), code: 1 }
  if (args.includes('-v') || args.includes('get-url')) return ok('origin\thttps://github.com/acme/shop.git (fetch)')
  return ok('0123456789012345678901234567890123456789')
}
function serve() {
  const handlers: Record<string, (e: unknown, ...a: unknown[]) => unknown> = {}
  serveTalk({ handle: ((name: string, f: never) => void (handlers[name] = f)) as never }, run)
  return <T>(name: string, arg: unknown): Promise<T> => handlers[`atril:open:${name}`]!({}, arg) as Promise<T>
}
const records = (): WorkspaceRecord[] => JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')).workspaces
/** What the last agent was started with. */
const argv = (): string[] => {
  const c = calls.filter((x) => x.includes('respawn-pane')).at(-1)!
  return c.slice(c.indexOf('claude'))
}
const after = (flag: string): string | undefined => argv()[argv().indexOf(flag) + 1]
const READS = 'Read,Glob,Grep,WebFetch,WebSearch,AskUserQuestion'

it('a talk opens once and can only read', async () => {
  const call = serve()
  // Neither another project's talk nor another work of this one is it.
  const other = { branch: 'main', path: shop, baseCommit: 'abc', agent: 'claude', mode: 'review', paneId: '%1', createdAt: 1 }
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ ...other, id: 'o', repoId: 'other', session: 'atril-o', talk: true }, { ...other, id: 'mr', repoId: 'shop', session: 'atril-mr' }] }))
  const [a, b] = await Promise.all([call<WorkspaceResult>('talk', 'shop'), call<WorkspaceResult>('talk', 'shop')])
  if (!('workspace' in a)) throw new Error(a.error)
  expect(b).toEqual(a)
  expect(a.workspace).toMatchObject({ repoId: 'shop', mode: 'review', talk: true, title: 'Conversación', branch: 'main', path: shop })
  const started = (): number => calls.filter((c) => c.includes('new-session')).length
  const again = async (): Promise<object> => (dropPanes(), await call<object>('talk', 'shop'))
  live = [a.workspace.session]
  expect([await again(), started()]).toEqual([{ workspace: expect.objectContaining({ id: a.workspace.id, alive: true }) }, 1])
  // Stopped: started again, for its message box to take what is typed.
  live = []
  expect([await again(), started()]).toEqual([{ workspace: expect.objectContaining({ id: a.workspace.id, alive: true }) }, 2])
  expect(records().map((w) => [w.id, w.agent])).toEqual([['o', 'claude'], ['mr', 'claude'], [a.workspace.id, 'claude']])
  expect(calls).toContainEqual(['git', '-C', shop, 'branch', '--show-current'])

  expect([after('--tools'), argv().includes('--strict-mcp-config'), argv().includes('--no-chrome'), after('--append-system-prompt')]).toEqual([READS, true, true, TALK_NOTE])
  expect(TALK_NOTE).toContain('solo puedes leer')
  // Nothing that writes, and the person's trust is theirs.
  const gits = calls.filter((c) => c[0] === 'git').map((c) => c.slice(c[1] === '-C' ? 3 : 1).join(' '))
  expect(gits.filter((g) => !/^(check-ref-format|rev-parse|branch --show-current)/.test(g))).toEqual([])
  expect(JSON.parse(readFileSync(claude, 'utf8'))).toEqual({ projects: { [shop]: { hasTrustDialogAccepted: true } } })

  // On no branch, and with lessons.
  writeFileSync(join(home, 'workspaces.json'), '{"workspaces":[]}')
  branch = ''
  mkdirSync(join(shop, '.agents'))
  writeFileSync(join(shop, '.agents/lessons.md'), '# x')
  trust(shop)
  expect(await call('talk', 'shop')).toMatchObject({ workspace: { branch: 'abc1234' } })
  expect(calls).toContainEqual(['git', '-C', shop, 'rev-parse', '--short', 'HEAD'])
  expect(argv().filter((x) => x === '--append-system-prompt')).toHaveLength(1)
  expect(after('--append-system-prompt')).toBe(`${TALK_NOTE} ${LESSONS_NOTE}`)

  // Refused, with nothing started.
  writeFileSync(join(home, 'workspaces.json'), '{"workspaces":[]}')
  calls = []
  expect(await call('talk', 'nope')).toEqual({ error: 'No hay ningún repo «nope»' })
  for (const no of [() => trust(shop, false), () => trust(shop, 'yes'), () => trust(join(shop, 'inner')), () => trust(dirname(shop)), () => writeFileSync(claude, '{}'), () => writeFileSync(claude, 'broken')]) {
    no()
    expect(await call('talk', 'shop')).toEqual({ error: expect.stringContaining('aún no conoce la carpeta de shop'), fix: 'trust' })
  }
  // What is wrong with the folder goes first.
  health = 128
  expect(await call('talk', 'shop')).toMatchObject({ error: expect.stringContaining('no es un repo de git'), fix: 'settings' })
  expect(calls.filter((c) => c.includes('new-session'))).toEqual([])

  // Claude in Terminal, to answer it there.
  expect(await call('claude', 'nope')).toEqual({ error: 'No hay ningún repo «nope»' })
  const quoted = join(home, "it's")
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'odd', path: quoted }] }))
  expect(await call('claude', 'odd')).toEqual({ ok: true })
  expect(calls.at(-1)!.join(' ')).toContain('&& claude')
  expect(calls.at(-1)!.join(' ')).toContain("it'\\")
})

it("a session in the person's folder goes on with its own conversation", async () => {
  const base = { repoId: 'shop', branch: 'main', path: shop, baseCommit: 'abc', agent: 'claude', paneId: '%1', createdAt: 1 }
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ ...base, id: 't', session: 'atril-t', mode: 'review', talk: true }, { ...base, id: 'r', session: 'atril-r', mode: 'review' }, { ...base, id: 'p', session: 'atril-p', mode: 'in-place' }] }))
  mkdirSync(join(home, 'transcripts'))
  for (const id of ['t', 'r', 'p']) {
    // None yet, one with none written, and one that is gone.
    writeFileSync(join(home, 'transcripts', `atril-${id}`), '\n')
    expect(await reopenWorkspace(id, {}, run)).toMatchObject({ workspace: { alive: true } })
    expect(argv().filter((x) => x === '--continue' || x === '--resume')).toEqual([])
    writeFileSync(join(home, 'transcripts', `atril-${id}`), join(home, 'gone.jsonl') + '\n')
    await reopenWorkspace(id, {}, run)
    expect(argv().filter((x) => x === '--continue' || x === '--resume')).toEqual([])
    const file = join(home, `said-${id}.jsonl`)
    writeFileSync(file, '')
    writeFileSync(join(home, 'transcripts', `atril-${id}`), file + '\n')
    await reopenWorkspace(id, {}, run)
    expect([after('--resume'), argv().includes('--continue')]).toEqual([`said-${id}`, false])
    // Only the talk is kept to reading.
    expect(argv().includes('--tools')).toBe(id === 't')
  }
})

it('one that asks before each command goes on asking', async () => {
  const base = { repoId: 'shop', branch: 'main', path: shop, baseCommit: 'abc', agent: 'claude', paneId: '%1', createdAt: 1, mode: 'in-place' }
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ ...base, id: 'a', session: 'atril-a', asks: true }, { ...base, id: 'b', session: 'atril-b' }] }))
  await reopenWorkspace('a', {}, run)
  expect(after('--permission-mode')).toBe('default')
  await reopenWorkspace('b', {}, run)
  expect(argv()).not.toContain('--permission-mode')
})

it('what was said becomes a request', async () => {
  const work = { id: 't', repoId: 'shop', branch: 'main', mode: 'review', talk: true, path: shop, baseCommit: 'abc', agent: 'claude', session: 'atril-t', paneId: '%1', createdAt: 1 }
  const list = (over: object = {}): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ ...work, ...over }] }))
  list()
  mkdirSync(join(home, 'transcripts'))
  const file = join(home, 'said.jsonl')
  writeFileSync(join(home, 'transcripts/atril-t'), file + '\n')
  const me = (text: string) => ({ type: 'user', message: { role: 'user', content: text } })
  const it = (text: string) => ({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })
  const say = (...lines: object[]): void => writeFileSync(file, lines.map((l, i) => JSON.stringify({ uuid: `u${i}`, timestamp: '2026-12-25T10:00:00.000Z', ...l })).join('\n') + '\n')
  const request = (id = 't'): Promise<string> => serve()<string>('request', id)

  const card = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'q', content: 'x' }] }, toolUseResult: { answers: { '¿Cuál?': 'La primera' } } }
  say(me('  ¿Cómo se paga?\n'), { type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }] } }, it('Con tarjeta.'), card, me('<command-name>/clear</command-name>'), me('/tmp se llena al pagar'), it('Sí.\n'))
  expect(await request()).toBe('¿Cómo se paga?\n\n/tmp se llena al pagar\n\nLo último que dijo Claude:\nSí.')
  say(me('Solo yo'))
  expect(await request()).toBe('Solo yo')
  say(it('Nadie ha dicho nada'))
  expect(await request()).toBe('')

  // Whole at 2000 exactly; past it the oldest go first, and Claude's answer is never over 800.
  say(me('a'.repeat(900)), me('b'.repeat(1098)))
  expect((await request()).length).toBe(2000)
  say(me('a'.repeat(901)), me('b'.repeat(1098)))
  expect(await request()).toBe('b'.repeat(1098))
  const head = '\n\nLo último que dijo Claude:\n'
  say(me('a'), it('c'.repeat(800)))
  expect(await request()).toBe(`a${head}${'c'.repeat(800)}`)
  say(me('a'.repeat(1990)), me('b'), it('c'.repeat(801)))
  expect(await request()).toBe(`b${head}${'c'.repeat(799)}…`)
  say(me('b'), it(`${'c'.repeat(798)} dd`))
  expect(await request()).toBe(`b${head}${'c'.repeat(798)}…`)
  say(me('b'.repeat(3000)), it('fin'))
  const cut = await request()
  expect([cut.length, cut.endsWith(`b…${head}fin`)]).toEqual([2000, true])

  // Neither a work, nor one that is gone, nor a conversation that cannot be read.
  const both = (talks: string): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: ['t', 'u'].map((id) => ({ ...work, id, session: `atril-${id}`, talk: id === talks || undefined })) }))
  both('t')
  expect([await request(), await request('nope')]).toEqual([cut, ''])
  both('u')
  expect(await request()).toBe('')
  list()
  writeFileSync(join(home, 'transcripts/atril-t'), join(home, 'gone.jsonl') + '\n')
  expect(await request()).toBe('')
})

it("an MR's review is never the talk", async () => {
  await serve()('talk', 'shop')
  const url = 'https://github.com/acme/shop/pull/1'
  const mrs = createOpenMr({ latest: () => ({ url, project: 'acme/shop', branch: 'main', list: 'review', title: 'x', forge: 'github' }) as never, run })
  expect(await mrs.workFor(url)).toEqual({ kind: 'review' })
  await vi.waitFor(() => expect(records()).toHaveLength(1))
})
