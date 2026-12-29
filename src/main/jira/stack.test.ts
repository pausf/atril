import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setLang } from '../lang'
import { appendHistory } from '../history'
import type { JiraIssue } from '../../preload/api'
import type { Runner } from '../run'
import { writeRecords } from '../workspaces'
import { atrilHome } from '../paths'
import { keepOrder, markStacks, readOrder } from './stack'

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

    for (const bad of ['{', '[]', '{"WEB-1":1}', '{"WEB-1":[{"key":1,"onTop":true}]}', '{"WEB-1":[null]}']) {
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
    expect((await read(linked(), false))[0]).toEqual(['WEB-2', 'WEB-7'])

    expect(await markStacks({ error: 'unconfigured' }, none, async () => true)).toEqual({ error: 'unconfigured' })
    writeFileSync(file(), '{')
    const damaged = await markStacks(list(), none, async () => true)
    expect('notice' in damaged && damaged.notice?.text).toMatch(/stacks\.damaged-\d+\.json/)
  })
})
