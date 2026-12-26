import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { AgentState, MrItem, MrLists, WorkspaceView } from '../preload/api'
import { checkRepo, checkStuck } from './automations-checks'
import type { Runner } from './run'
import { cleanTmp, tmp } from './test-helpers'

const HOUR = 3_600_000
const now = Date.parse('2026-12-24T12:00:00Z')
let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const mr = (title: string, more: Partial<MrItem> = {}): MrItem => ({ forge: 'github', url: `https://github.com/acme/shop/pull/${title}`, title, project: 'acme/shop', author: 'ana', updatedAt: new Date(now - HOUR).toISOString(), ...more })
const lists = (mine: MrItem[], errors: MrLists['errors'] = []): MrLists => ({ connected: ['github'], mine, review: [mr('not-mine', { ci: 'fail' })], following: [], more: { mine: [], review: [], following: [] }, errors })
const answers = (out: Record<string, string>) => {
  const calls: string[] = []
  const run: Runner = async (cmd, args, opts) => {
    calls.push([cmd, ...args, opts?.cwd, opts?.timeoutMs].join(' '))
    return { code: 1, stdout: out[cmd] ?? '', stderr: '' }
  }
  return { run, calls }
}
const holes = (high: number, critical: number): string => JSON.stringify({ metadata: { vulnerabilities: { low: 9, high, critical } } })

it('what a repo has to look at', async () => {
  const path = tmp()
  const isOf = async (project: string): Promise<boolean> => project === 'acme/shop'
  const forge = async () => 'github' as const
  const mine = [
    mr('Fine', { ci: 'pass' }),
    mr('Red', { ci: 'fail' }),
    mr('Clash', { conflict: true, updatedAt: new Date(now - 72 * HOUR).toISOString() }),
    mr('Almost', { updatedAt: new Date(now - 71 * HOUR).toISOString() }),
    mr('Other', { ci: 'fail', project: 'acme/api' })
  ]
  const none = answers({})
  expect(await checkRepo({ id: 'shop', path }, { run: none.run, lists: async () => lists(mine), isOf, forge, now })).toEqual({
    found: ['Red: su CI está en rojo', 'Clash: tiene conflictos, no se mueve desde el 21 de diciembre'],
    unread: []
  })
  expect(none.calls).toEqual([])

  // Each lock file, its own package manager; the exit code says nothing.
  for (const f of ['pnpm-lock.yaml', 'package-lock.json', 'composer.lock']) writeFileSync(join(path, f), '')
  const advisories = { 'a/b': [{ severity: 'low' }, { severity: 'critical' }], 'c/d': { 3: { severity: 'high' } }, 'e/f': [{ severity: 'medium' }] }
  const all = answers({ pnpm: holes(2, 1), npm: holes(0, 1), composer: JSON.stringify({ advisories }) })
  expect((await checkRepo({ id: 'shop', path }, { run: all.run, lists: async () => lists([]), isOf, forge, now })).found).toEqual([
    '3 dependencias tienen un fallo de seguridad grave (pnpm-lock.yaml)',
    '1 dependencia tiene un fallo de seguridad grave (package-lock.json)',
    '2 dependencias tienen un fallo de seguridad grave (composer.lock)'
  ])
  expect(all.calls).toEqual([
    `pnpm audit --json ${path} 60000`,
    `npm audit --json --package-lock-only ${path} 60000`,
    `composer audit --locked --format=json --no-interaction --no-plugins --no-scripts ${path} 60000`
  ])
  const clean = answers({ pnpm: holes(0, 0), npm: holes(0, 0), composer: '{"advisories":[]}' })
  expect(await checkRepo({ id: 'shop', path }, { run: clean.run, lists: async () => lists([]), isOf, forge, now })).toEqual({ found: [], unread: [] })

  // What could not be read is not fine.
  const unread = ['tus MR', 'las dependencias de pnpm-lock.yaml', 'las dependencias de package-lock.json', 'las dependencias de composer.lock']
  const odd = answers({ pnpm: 'not json', npm: '{"error":{"code":"ENOLOCK"}}', composer: 'null' })
  expect(await checkRepo({ id: 'shop', path }, { run: odd.run, lists: async () => null, isOf, forge, now })).toEqual({ found: [], unread })
  expect((await checkRepo({ id: 'shop', path }, { run: odd.run, lists: async () => Promise.reject(new Error('x')), isOf, forge, now })).unread).toEqual(unread)
  const partly = async (npm: string): Promise<string[]> => (await checkRepo({ id: 'shop', path }, { run: answers({ pnpm: holes(0, 0), npm, composer: '{"advisories":[]}' }).run, lists: async () => lists([]), isOf, forge, now })).unread
  for (const one of ['{"high":1}', '{"critical":1}']) expect(await partly(`{"metadata":{"vulnerabilities":${one}}}`)).toEqual(['las dependencias de package-lock.json'])
  const half = lists([mr('Red', { ci: 'fail' })], [{ forge: 'gitlab', error: 'x', detail: 'HTTP 500', fix: 'retry' }])
  expect(await checkRepo({ id: 'shop', path: tmp() }, { run: odd.run, lists: async () => half, isOf, forge, now })).toEqual({ found: ['Red: su CI está en rojo'], unread: ['tus MR'] })
  // Of a forge that is not connected, or cut, nobody knows; of a folder without a remote there are none.
  const see = async (l: Partial<MrLists>, at: 'github' | 'gitlab' | null): Promise<string[]> => (await checkRepo({ id: 'shop', path: tmp() }, { run: none.run, lists: async () => ({ ...lists([]), ...l }), isOf, forge: async () => at, now })).unread
  const cut = { more: { mine: ['github' as const], review: [], following: [] } }
  expect([await see({}, 'github'), await see({}, 'gitlab'), await see({ connected: [] }, 'github'), await see(cut, 'github'), await see({ ...cut, connected: ['github', 'gitlab'] }, 'gitlab'), await see({ connected: [] }, null)]).toEqual([[], ['tus MR'], ['tus MR'], ['tus MR'], [], []])
})

it('what has been left halfway', async () => {
  const work = (id: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ alive: true, id, repoId: 'shop', branch: `feat/${id}`, mode: 'worktree', path: join(home, 'wt/shop/feat', id), baseCommit: 'abc', agent: 'claude', session: id, paneId: '%1', ...more })
  const states: Record<string, [AgentState, number]> = { asks: ['needs-you', 5], soon: ['needs-you', 3.9], dead: ['stopped', 4], busy: ['working', 50], seen: ['needs-you', 90], landed: ['stopped', 90] }
  const commits: Record<string, string> = { busy: String((now - 24 * HOUR) / 1000), soon: String((now - 23 * HOUR) / 1000), landed: '1' }
  const works = [work('asks', { title: 'Descuentos' }), work('soon'), work('dead'), work('busy'), work('none'), work('broken'), work('seen', { mode: 'review' }), work('landed', { merged: true })]
  const clock = (h: number): string => new Date(now - h * HOUR).toTimeString().slice(0, 5)
  const calls: string[] = []
  const run: Runner = async (cmd, args) => {
    calls.push([cmd, ...args].join(' '))
    const id = args[1]!.split('/').at(-1)!
    return { code: id === 'broken' ? 128 : 0, stdout: commits[id] ? `${commits[id]}\n` : '', stderr: '' }
  }
  for (const p of ['wt/shop/feat/asks/.git', 'wt/shop/fix/left/.git', 'wt/shop/fix/left/inner/.git', 'wt/api/empty', 'wt/1/2/3/4/5/6/7/.git', 'wt/1/2/3/4/5/6/x/8/.git', 'elsewhere/.git']) mkdirSync(join(home, p), { recursive: true })
  // What a link leads to is not a folder of Atril's.
  symlinkSync(join(home, 'elsewhere'), join(home, 'wt/linked'))
  const stateOf = async ({ session: s }: WorkspaceView) => (states[s] ? { state: states[s][0], at: now - states[s][1] * HOUR } : null)
  expect(await checkStuck(works, { run, stateOf, now })).toEqual({
    found: [`Descuentos te espera desde el 24 de diciembre, ${clock(5)}`, `feat/dead está parado y sin dar señales desde el 24 de diciembre, ${clock(4)}`, 'feat/busy tiene commits que solo están en este Mac', `La carpeta ${join(home, 'wt/1/2/3/4/5/6/7')} no es de ningún trabajo`, `La carpeta ${join(home, 'wt/shop/fix/left')} no es de ningún trabajo`],
    unread: ['los commits de feat/broken']
  })
  expect(calls[0]).toBe(`git -C ${join(home, 'wt/shop/feat/asks')} log -1 --format=%ct abc..HEAD --not --remotes`)
})
