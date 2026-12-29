import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { appendHistory } from '../history'
import { heard } from '../mcp/door'
import { serveQa } from '../qa-ipc'
import { reportFile } from '../qa-profile'
import type { JiraIssue } from '../../preload/api'
import type { Runner } from '../run'
import { writeRecords } from '../workspaces'
import { atrilHome } from '../paths'
import { finishedBy, keepOrder, markStacks, readOrder, sitsOn } from './stack'

const file = (): string => join(atrilHome(), 'stacks.json')
const none: Runner = async () => ({ code: 1, stdout: '', stderr: '' })
const issue = (key: string): JiraIssue => ({ key, summary: key, group: 'todo', status: 'To Do', priority: null, sprint: null, url: '', repoIds: [], components: [] }) as unknown as JiraIssue
const p = (key: string, onTop = true) => ({ key, onTop })
const rec = (id: string, key: string, extra: object = {}) => ({ id, repoId: 'web', branch: key, jiraKey: key, mode: 'worktree', path: `/nowhere/${id}`, baseCommit: 'abc', agent: 'claude', session: `atril-${id}`, paneId: '%1', ...extra })

beforeEach(() => {
  setLang('en')
  rmSync(atrilHome(), { recursive: true, force: true })
})
afterEach(() => setLang('es'))

describe('the order of a split', () => {
  it('a second split merges the order by key', async () => {
    expect(await readOrder()).toEqual({ order: {} })
    await keepOrder('WEB-1', [p('WEB-2', false), p('WEB-3')])
    // Earlier ones keep their place and take the new tick, new ones go at the end, none goes away.
    await keepOrder('WEB-1', [p('WEB-4'), p('WEB-3', false)])
    await keepOrder('WEB-9', [p('WEB-10', false)])
    expect((await readOrder()).order).toEqual({ 'WEB-1': [p('WEB-2', false), p('WEB-3', false), p('WEB-4')], 'WEB-9': [p('WEB-10', false)] })

    const good = '{"key":"A","onTop":true}'
    for (const bad of ['{', '5', 'null', '[]', '{"WEB-1":1}', `{"WEB-1":[${good}],"WEB-2":1}`, `{"WEB-1":[${good},{"key":1,"onTop":true}]}`, '{"WEB-1":[{"key":"A"}]}', '{"WEB-1":[null]}']) {
      rmSync(atrilHome(), { recursive: true, force: true })
      await keepOrder('WEB-1', [p('WEB-2')])
      writeFileSync(file(), bad)
      const got = await readOrder()
      expect(got, bad).toEqual({ order: {}, aside: expect.stringMatching(/^stacks\.damaged-\d+\.json$/) })
      expect(existsSync(join(atrilHome(), got.aside!))).toBe(true)
      expect(existsSync(file())).toBe(false)
    }
    expect(readdirSync(atrilHome()).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })

  it('the tasks carry what they sit on and which one is next', async () => {
    const list = () => ({ issues: ['WEB-2', 'WEB-3', 'WEB-4', 'WEB-5'].map((k) => ({ ...issue(k) })), groups: [] })
    const linked = () => {
      const l = list()
      Object.assign(l.issues[0]!, { workspaceId: 'w2' })
      return l
    }
    await keepOrder('WEB-1', [p('WEB-2', false), p('WEB-3'), p('WEB-4')])
    const read = async (l: ReturnType<typeof list>, finished: boolean) => {
      const r = await markStacks(l, none, async () => finished)
      return 'issues' in r ? r.issues.map((i) => [i.key, i.on?.key, i.next?.after, i.next?.workId].filter(Boolean)) : []
    }

    // Nothing started: nothing to say.
    expect(await read(list(), true)).toEqual([['WEB-2'], ['WEB-3'], ['WEB-4'], ['WEB-5']])
    await writeRecords([rec('w2', 'WEB-2')] as never)
    // The one below is not finished: still nothing.
    expect(await read(linked(), false)).toEqual([['WEB-2'], ['WEB-3'], ['WEB-4'], ['WEB-5']])
    expect(await read(linked(), true)).toEqual([['WEB-2'], ['WEB-3', 'WEB-2', 'w2'], ['WEB-4'], ['WEB-5']])
    // Closed: finished, with no work to hang the offer from.
    await writeRecords([])
    await appendHistory({ branch: 'WEB-2', repoId: 'web', jiraKey: 'WEB-2', mode: 'worktree', closedAt: 1, cost: null })
    expect(await read(list(), false)).toEqual([['WEB-2'], ['WEB-3', 'WEB-2'], ['WEB-4'], ['WEB-5']])
    // A work sits on what its own record says, whatever the order says.
    await writeRecords([rec('w2', 'WEB-2', { on: { key: 'WEB-7', branch: 'WEB-7' } })] as never)
    expect(await read(linked(), false)).toEqual([['WEB-2', 'WEB-7'], ['WEB-3'], ['WEB-4'], ['WEB-5']])

    expect(await markStacks({ error: 'unconfigured' }, none, async () => true)).toEqual({ error: 'unconfigured' })
    writeFileSync(file(), '{')
    const damaged = await markStacks(list(), none, async () => true)
    expect('notice' in damaged && damaged.notice?.text).toMatch(/stacks\.damaged-\d+\.json/)
  })

  it('an order that cannot be read is said, and never stops a start', async () => {
    mkdirSync(file(), { recursive: true })
    await expect(readOrder()).rejects.toMatchObject({ code: 'EISDIR' })
    expect(await sitsOn('WEB-2', { id: 'web', path: '/nowhere' }, none)).toEqual({})
    const list = { issues: [issue('WEB-2')], groups: [] }
    const said = { text: "Atril couldn't read the order of your splits.", detail: 'EISDIR' }
    expect(await markStacks(list, none, async () => true)).toEqual({ ...list, notice: said })
    const notice = { text: 'mine' }
    expect(await markStacks({ ...list, notice }, none, async () => true)).toEqual({ ...list, notice })
  })

  it('a damaged order is told until Atril quits, over no other notice', async () => {
    // A fresh module: nothing has been set aside in it yet.
    vi.resetModules()
    const fresh = await import('./stack')
    ;(await import('../lang')).setLang('en')
    const list = { issues: [issue('WEB-2')], groups: [] }
    const notice = async (more: object = {}) => {
      const r = await fresh.markStacks({ ...list, ...more }, none, async () => true)
      return 'issues' in r ? r.notice?.text : 'refused'
    }
    expect(await notice()).toBeUndefined()
    mkdirSync(atrilHome(), { recursive: true })
    writeFileSync(file(), '{')
    const told = /^I set aside the order of your splits, which could not be read \(stacks\.damaged-\d+\.json\)\.$/
    expect(await notice()).toMatch(told)
    expect(await notice()).toMatch(told)
    expect(await notice({ notice: { text: 'mine' } })).toBe('mine')
  })

  it('a sub-task is found in its own split, and sits on a work of its own repo', async () => {
    await keepOrder('WEB-1', [p('WEB-2', false), p('WEB-3')])
    await keepOrder('WEB-9', [p('WEB-10', false), p('WEB-11')])
    // A git where every branch is there and none is in the main one.
    const git: Runner = async (_c, args) => ({ code: args.includes('merge-base') ? 1 : 0, stdout: 'abc\n', stderr: '' })
    const sits = (key: string) => sitsOn(key, { id: 'web', path: '/nowhere' }, git)
    await writeRecords([rec('w10', 'WEB-10')] as never)
    expect(await sits('WEB-11')).toEqual({ on: { key: 'WEB-10', branch: 'WEB-10' }, note: 'It goes on top of WEB-10, which is not finished yet' })
    expect(await sits('WEB-77')).toEqual({})
    await writeRecords([])
    await appendHistory({ branch: 'WEB-10', repoId: 'other', jiraKey: 'WEB-10', mode: 'worktree', closedAt: 1, cost: null })
    expect(await sits('WEB-11')).toEqual({})
  })

  it('a merged work is finished, and so is one whose QA runs', async () => {
    const work = (more: object = {}) => ({ ...rec('w2', 'WEB-2'), alive: true, ...more }) as never
    expect(await finishedBy(new Map(), none)(work({ merged: true }))).toBe(true)
    expect(await finishedBy(new Map(), none)(work())).toBe(false)
    expect(await finishedBy(new Map([['atril:qa:status', async () => ({ live: true })]]) as never, none)(work())).toBe(true)
    // A stage that cannot be told finishes nothing and breaks nothing.
    mkdirSync(join(atrilHome(), 'wt', '.agents'), { recursive: true })
    const broken: Runner = async () => {
      throw new Error('spawn')
    }
    expect(await finishedBy(new Map(), broken)(work({ path: join(atrilHome(), 'wt') }))).toBe(false)
  })

  it('two readers of a damaged order set it aside once, and never a good one', async () => {
    const asides = (): string[] => readdirSync(atrilHome()).filter((n) => n.includes('damaged'))
    mkdirSync(atrilHome(), { recursive: true })
    writeFileSync(file(), '{')
    const both = await Promise.all([readOrder(), readOrder()])
    expect(both.map((r) => r.order)).toEqual([{}, {}])
    expect(asides()).toHaveLength(1)
    rmSync(join(atrilHome(), asides()[0]!))
    writeFileSync(file(), '{')
    await Promise.all([keepOrder('WEB-1', [p('WEB-2')]), readOrder(), readOrder()])
    expect((await readOrder()).order).toEqual({ 'WEB-1': [p('WEB-2')] })
    expect(asides()).toHaveLength(1)
  })

  it('what the Board looks at is asked by the names main answers to', async () => {
    // index.ts hands main's own handlers over, and registers the states under this name.
    const main = readFileSync('src/main/index.ts', 'utf8')
    for (const wired of ['const handlers = heard(ipcMain)', "ipcMain.handle('atril:status:list', () => status.states())", 'finishedBy(handlers, run)', 'markStacks(await readInboxResult(), run, finished)', 'serveQa(ipcMain, run, smallPicture)']) expect(main).toContain(wired)

    let states: Record<string, string> = {}
    let broken = false
    const ipc = { handle: () => undefined }
    const handlers = heard(ipc as never)
    ipc.handle = ipc.handle.bind(ipc)
    const on = ipc as unknown as { handle(c: string, f: () => unknown): void }
    serveQa(on as never, none, () => ({ jpeg: Buffer.from(''), w: 1, h: 1 }))
    on.handle('atril:status:list', () => {
      if (broken) throw new Error('boom')
      return states
    })
    const path = join(atrilHome(), 'wt')
    mkdirSync(join(path, '.agents', 'changes', 'c'), { recursive: true })
    writeFileSync(join(path, '.agents', 'changes', 'c', 'proposal.md'), '## Verification criteria\n\n- **A1** it works\n')
    await writeRecords([rec('w2', 'WEB-2', { path })] as never)
    await keepOrder('WEB-1', [p('WEB-2', false), p('WEB-3')])
    const next = async (): Promise<unknown> => {
      const list = { issues: [{ ...issue('WEB-2'), workspaceId: 'w2' }, issue('WEB-3')], groups: [] }
      const r = await markStacks(list, none, finishedBy(handlers, none))
      expect('issues' in r && r.issues).toHaveLength(2)
      return 'issues' in r ? r.issues[1]!.next : undefined
    }
    const offered = { after: 'WEB-2', workId: 'w2' }
    expect(await next()).toBeUndefined()
    // A report of the tests: the Board puts it in Test, unless its agent is at work.
    mkdirSync(join(reportFile('w2'), '..'), { recursive: true })
    writeFileSync(reportFile('w2'), JSON.stringify({ criteria: [{ id: 'A1', status: 'pass' }] }))
    expect(await next()).toEqual(offered)
    states = { w2: 'working' }
    expect(await next()).toBeUndefined()
    // A handler that fails finishes nothing and breaks nothing.
    states = {}
    rmSync(reportFile('w2'))
    broken = true
    expect(await next()).toBeUndefined()
    // Only in the history.
    await writeRecords([])
    await appendHistory({ branch: 'WEB-2', repoId: 'web', jiraKey: 'WEB-2', mode: 'worktree', closedAt: 1, cost: null })
    const list = { issues: [issue('WEB-3')], groups: [] }
    const r = await markStacks(list, none, finishedBy(handlers, none))
    expect('issues' in r && r.issues[0]!.next).toEqual({ after: 'WEB-2' })
  })

  it('a sub-task not started says what it will go on top of', async () => {
    await keepOrder('WEB-1', [p('WEB-2', false), p('WEB-3'), p('WEB-4'), p('WEB-5', false)])
    const goes = async (): Promise<unknown> => {
      const r = await markStacks({ issues: ['WEB-2', 'WEB-3', 'WEB-4', 'WEB-5', 'WEB-9'].map(issue), groups: [] }, none, async () => false)
      return 'issues' in r ? r.issues.map((i) => i.goesOn) : []
    }
    expect(await goes()).toEqual([undefined, 'WEB-2', 'WEB-3', undefined, undefined])
    // A review of a request is nobody's start, open or closed.
    await writeRecords([rec('r2', 'WEB-2', { mode: 'review', merged: true })] as never)
    await appendHistory({ branch: 'WEB-2', repoId: 'web', jiraKey: 'WEB-2', mode: 'review', closedAt: 1, cost: null, merged: true })
    expect(await goes()).toEqual([undefined, 'WEB-2', 'WEB-3', undefined, undefined])
    rmSync(join(atrilHome(), 'history.jsonl'))
    // Started, open or closed: it says nothing of what is to come. Below a merged one it will start from main.
    await writeRecords([rec('w3', 'WEB-3', { merged: true })] as never)
    expect(await goes()).toEqual([undefined, undefined, undefined, undefined, undefined])
    await writeRecords([])
    await appendHistory({ branch: 'WEB-2', repoId: 'web', jiraKey: 'WEB-2', mode: 'worktree', closedAt: 1, cost: null })
    expect(await goes()).toEqual([undefined, 'WEB-2', 'WEB-3', undefined, undefined])
    await appendHistory({ branch: 'WEB-2', repoId: 'web', jiraKey: 'WEB-2', mode: 'worktree', closedAt: 2, cost: null, merged: true })
    expect(await goes()).toEqual([undefined, undefined, 'WEB-3', undefined, undefined])
  })
})
