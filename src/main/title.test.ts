import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { start } from './jira/start'
import { agentSpy, cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from './test-helpers'
import { run as realRun } from './run'
import { listWorkspaces, openWorktree } from './workspaces'

const SLEEP = ['sh', '-c', 'sleep 300']
let sock: string

beforeEach(() => {
  sock = tmuxSock()
  const home = tmp()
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

it('a work keeps the first line of what was asked', async () => {
  const own = async (branch: string, task?: string): Promise<string | undefined> => {
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: SLEEP, ...(task !== undefined && { task }) })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace.title
  }
  expect(await own('a', '\n  Discounts   by\tvolume \nTen units, 5 %')).toBe('Discounts by volume')
  expect(await own('b', 'x'.repeat(80))).toBe('x'.repeat(80))
  expect(await own('c', 'x'.repeat(81))).toBe(`${'x'.repeat(79)}…`)
  expect(await own('d')).toBeUndefined()
  expect(await own('e', '🎁'.repeat(81))).toBe(`${'🎁'.repeat(79)}…`)

  const jira = async (branch: string, summary?: unknown): Promise<unknown> => {
    const { run } = agentSpy(realRun)
    const r = await start({ key: 'SHOP-7', components: [], group: 'doing', repoId: 'demo', branch, model: 'default', summary: summary as string }, { run, creds: null })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace.title
  }
  expect(await jira('SHOP-7', ' Export orders ')).toBe('Export orders')
  // The window's word over IPC: anything that is not text leaves the work named by its branch.
  expect(await jira('SHOP-7B', { a: 1 })).toBeUndefined()
  expect((await listWorkspaces()).map((w) => w.title)).toEqual(['Discounts by volume', 'x'.repeat(80), `${'x'.repeat(79)}…`, undefined, `${'🎁'.repeat(79)}…`, 'Export orders', undefined])

  // A title edited by hand into something else names nothing.
  const file = join(process.env['ATRIL_HOME']!, 'workspaces.json')
  const saved = JSON.parse(readFileSync(file, 'utf8')) as { workspaces: { title?: unknown }[] }
  saved.workspaces[0]!.title = 5
  writeFileSync(file, JSON.stringify(saved))
  expect((await listWorkspaces())[0]).not.toHaveProperty('title')
})
