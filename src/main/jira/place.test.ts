import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { InboxResult, JiraIssue } from '../../preload/api'
import { cleanTmp, tmp } from '../test-helpers'
import { place, projectOf, servePlaces, withProjects } from './place'

let home: string
const write = (repos: string[], jiraRepos: Record<string, string> = {}): void =>
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: repos.map((id) => ({ id, path: `/x/${id}` })), jiraRepos }))
const kept = (): Record<string, string> => JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8')).jiraRepos ?? {}

beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
  write(['shop', 'api'])
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const issue = (key: string, components: string[] = [], more: Partial<JiraIssue> = {}): JiraIssue => ({ key, summary: key, type: 'Story', status: '', statusId: '', project: 'PF', components, group: 'todo', ...more })
const list = (issues: JiraIssue[]): InboxResult => ({ issues, groups: [{ id: 'todo', title: 'x', folded: false, keys: issues.map((i) => i.key) }] })
const goes = (r: InboxResult): (string | undefined)[] => ('issues' in r ? r.issues.map((i) => i.repoId) : [])

it('each task carries the project it goes to', async () => {
  write(['shop', 'api'], { 'PF|': 'shop', 'PF|cart': 'gone', 'PF-2': 'api', 'PF-3': 'gone' })
  const read = await withProjects(
    list([issue('PF-1'), issue('PF-2'), issue('PF-3'), issue('PF-4', ['cart', 'x']), issue('PF-5', ['pay']), issue('WEB-1'), issue('PF-6', [], { workspaceId: 'w', repoId: 'old' })])
  )
  expect(goes(read)).toEqual(['shop', 'api', 'shop', undefined, undefined, undefined, 'old'])
  expect('groups' in read && read.groups).toHaveLength(1)
  // An earlier answer is not a reason to keep saying it.
  write(['api'], { 'PF|': 'shop' })
  expect(goes(await withProjects(read))).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, 'old'])
  // What is not a list goes through, and a damaged file does not take the tasks away.
  expect(await withProjects({ error: 'unconfigured' })).toEqual({ error: 'unconfigured' })
  writeFileSync(join(home, 'repos.json'), '{ half')
  expect(goes(await withProjects(list([issue('PF-1', [], { repoId: 'shop' })])))).toEqual([undefined])
})

it('the first choice places the group and a later one only its task', async () => {
  const cart = (n: number): { key: string; components: string[] } => ({ key: `PF-${n}`, components: ['cart', 'other'] })
  expect(await place(cart(1), 'shop')).toBeNull()
  expect(kept()).toEqual({ 'PF|cart': 'shop' })
  expect([await projectOf(cart(2)), await projectOf({ key: 'PF-2', components: [] }), await projectOf({ key: 'WEB-2', components: ['cart'] })]).toEqual(['shop', undefined, undefined])
  // The same again writes nothing.
  expect(await place(cart(2), 'shop')).toBeNull()
  expect(kept()).toEqual({ 'PF|cart': 'shop' })
  expect(await place(cart(2), 'api')).toBeNull()
  expect(kept()).toEqual({ 'PF|cart': 'shop', 'PF-2': 'api' })
  expect([await projectOf(cart(1)), await projectOf(cart(2))]).toEqual(['shop', 'api'])
  // A repo that is gone counts as none: the group is placed again.
  write(['api'], { 'PF|cart': 'shop' })
  await place(cart(1), 'api')
  expect(kept()).toEqual({ 'PF|cart': 'api' })

  // Two at once are both kept.
  write(['shop', 'api'])
  await Promise.all([place({ key: 'PF-1', components: [] }, 'shop'), place({ key: 'WEB-1', components: [] }, 'api')])
  expect(kept()).toEqual({ 'PF|': 'shop', 'WEB|': 'api' })

  // Refused, and nothing written.
  expect(await place({ key: '../x', components: [] }, 'shop')).toEqual({ error: '«../x» no es una clave de Jira válida (por ejemplo PF-123)' })
  expect(await place({ key: 'OPS-1', components: [] }, 'gone')).toEqual({ error: 'No hay ningún repo «gone»' })
  expect(kept()).toEqual({ 'PF|': 'shop', 'WEB|': 'api' })
  // One refused does not stop the next.
  expect(await place({ key: 'OPS-1', components: [] }, 'api')).toBeNull()
  writeFileSync(join(home, 'repos.json'), '{ half')
  expect(await place({ key: 'OPS-1', components: [] }, 'shop')).toMatchObject({ file: 'repos', fix: 'reveal' })
})

it('choosing answers with the last list read, without asking Jira again', async () => {
  const handlers: Record<string, (...a: unknown[]) => Promise<unknown>> = {}
  const read = vi.fn(async () => list([issue('PF-1'), issue('PF-2')]))
  const heard: InboxResult[] = []
  servePlaces({ handle: (name: string, fn: never) => void (handlers[name] = fn) } as never, read, (r) => void heard.push(r))
  expect(goes((await handlers['atril:jira:inbox']!({})) as InboxResult)).toEqual([undefined, undefined])
  const r = (await handlers['atril:jira:place']!({}, issue('PF-1'), 'shop')) as { list: InboxResult }
  expect(goes(r.list)).toEqual(['shop', 'shop'])
  expect(read).toHaveBeenCalledTimes(1)
  expect(heard.map(goes)).toEqual([[undefined, undefined], ['shop', 'shop']])
  expect(await handlers['atril:jira:place']!({}, issue('PF-1'), 'nope')).toEqual({ error: 'No hay ningún repo «nope»' })
  expect(heard).toHaveLength(2)
})
