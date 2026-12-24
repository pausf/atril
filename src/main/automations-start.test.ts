import { mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AutomationResult, AutomationRun, Automations, UsageResult } from '../preload/api'
import { branchOf, lineState, promptOf, startAutomations } from './automations-start'
import type { Runner } from './run'
import { cleanTmp, tmp } from './test-helpers'
import { dropPanes } from './tmux'
import { openWorktree } from './workspaces'

vi.mock('./workspaces', async (original) => {
  const real = await original<typeof import('./workspaces')>()
  return { ...real, openWorktree: vi.fn(real.openWorktree) }
})

let home: string
beforeEach(() => {
  home = tmp()
  dropPanes()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('a run reads the code of today and only reads', () => {
  const at = new Date(2026, 0, 5, 9, 7, 8).getTime()
  expect(branchOf('Revisión diaria: ¡ya!', at)).toBe('auto/revision-diaria-ya-20260105-090708')
  expect(branchOf('../x --force', at)).toBe('auto/x-force-20260105-090708')
  expect(branchOf('日本', at)).toBe('auto/x-20260105-090708')
  expect(branchOf('a'.repeat(39) + ' bcd', at)).toBe(`auto/${'a'.repeat(39)}-20260105-090708`)
  expect(promptOf({ name: 'Diaria', text: '/clear' })).toBe('Esto lo ha empezado Atril solo: es la automatización «Diaria». Solo lee e informa: no cambies ficheros ni hagas commit, push, merge ni publiques nada.\n\n/clear')
})

it('each automation reaches its check or its work', async () => {
  const shop = tmp()
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [{ id: 'shop', path: shop }, { id: 'api', path: join(home, 'api') }] }))
  const work = { id: 'w1', repoId: 'shop', branch: 'feat/x', mode: 'worktree', path: join(home, 'wt/shop/x'), baseCommit: 'abc', agent: 'claude', session: 'atril-w1', paneId: '%1' }
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [work] }))
  mkdirSync(join(home, 'state'))
  writeFileSync(join(home, 'state/atril-w1.json'), '{"state":"working"}')
  const old = Date.now() / 1000 - 5 * 3600
  utimesSync(join(home, 'state/atril-w1.json'), old, old)
  const calls: string[][] = []
  const run: Runner = async (cmd, args) => {
    calls.push([cmd, ...args])
    if (args.includes('remote')) return { code: 0, stdout: `origin\tgit@github.com:acme/${args[1] === shop ? 'shop' : 'api'}.git (fetch)\n`, stderr: '' }
    if (args.at(-1) === 'feat/bad') return { code: 128, stdout: '', stderr: "fatal: 'feat/bad' is not a valid branch name" }
    return { code: args.includes('check-ref-format') || args.includes('log') ? 0 : 1, stdout: '', stderr: '' }
  }
  const handlers: Record<string, (...a: unknown[]) => Promise<unknown>> = {}
  const told: Pick<AutomationRun, 'name'>[] = []
  let usage: UsageResult = { error: 'x' } as unknown as UsageResult
  const mr = (project: string, title: string) => ({ forge: 'github', url: `https://github.com/${project}/pull/1`, title, project, author: 'a', ci: 'fail', updatedAt: new Date().toISOString() })
  const autos = startAutomations({ handle: (n: string, fn: never) => void (handlers[n] = fn) } as never, {
    run,
    lists: async () => ({ connected: ['github'], mine: [mr('acme/shop', 'Mine'), mr('acme/api', 'Other')], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] }) as never,
    usage: () => usage,
    tell: (r) => void told.push(r),
    changed: () => undefined
  })
  const call = (name: string, ...a: unknown[]): Promise<AutomationResult> => handlers[`atril:auto:${name}`]!({}, ...a) as Promise<AutomationResult>
  const get = (): Promise<Automations> => handlers['atril:auto:get']!({}) as Promise<Automations>
  const go = async (i: number): Promise<AutomationRun> => {
    const n = (await get()).runs.length
    await call('run', (await get()).items[i]!.id)
    await vi.waitFor(async () => {
      const { runs } = await get()
      expect([runs.length, runs[0]!.state === 'running']).toEqual([n + 1, false])
    })
    return (await get()).runs[0]!
  }
  await call('save', { name: 'Salud', kind: 'repo', repoId: 'shop', when: { on: 'ci' } })
  await call('save', { name: 'Atascados', kind: 'stuck', when: { every: 'hour' } })
  await call('save', { name: 'Diaria', kind: 'ask', repoId: 'shop', when: { every: 'hour' }, text: 'Mira' })
  expect(await go(0)).toMatchObject({ state: 'found', lines: ['Mine: su CI está en rojo'] })
  // Its session is gone, and its last sign is five hours old.
  expect((await go(1)).lines).toEqual([expect.stringMatching(/^feat\/x está parado y sin dar señales desde el .+, \d\d:\d\d$/)])
  expect((await get()).week).toBeNull()
  usage = { fiveHour: { pct: 1, resetsAt: null }, sevenDay: { pct: 12, resetsAt: null } }
  expect((await get()).week).toBe(12)
  // The folder is no repo here: what matters is that it was asked for, by its own branch.
  expect(await go(2)).toMatchObject({ state: 'failed' })
  expect(calls.find((c) => c.includes('check-ref-format'))!.at(-1)).toMatch(/^auto\/diaria-\d{8}-\d{6}$/)
  // Another of the same name in the same moment has a branch of its own.
  await call('save', { name: 'Diaria', kind: 'ask', repoId: 'shop', when: { every: 'hour' }, text: 'Otra' })
  await Promise.all([2, 3].map(async (i) => call('run', (await get()).items[i]!.id)))
  await vi.waitFor(async () => expect((await get()).runs.filter((r) => r.state === 'failed')).toHaveLength(3))
  const branches = calls.filter((c) => c.includes('check-ref-format')).map((c) => c.at(-1))
  expect(new Set(branches).size).toBe(3)
  expect(told.map((r) => r.name)).toEqual(['Salud', 'Atascados', 'Diaria', 'Diaria'])

  // The line opens what was left in it, by its own branch, and counts it against the same week.
  const line = (name: string, ...a: unknown[]): Promise<unknown> => handlers[`atril:line:${name}`]!({}, ...a)
  expect(await line('add', { text: 'Haz algo', repoId: 'shop', branch: 'feat/bad' })).toEqual({ error: '«feat/bad» no es un nombre de rama válido' })
  await line('add', { text: 'Haz algo', repoId: 'shop', branch: 'feat/line', model: 'opus', effort: 'high', auto: true })
  expect(line('turn', true)).toBe(true)
  await vi.waitFor(async () => expect(await line('get')).toMatchObject({ on: false, tasks: [{ branch: 'feat/line', at: expect.any(Number), error: expect.any(String) }] }))
  expect(calls.filter((c) => c.includes('check-ref-format')).at(-1)!.at(-1)).toBe('feat/line')
  // As the dialog would start it, but never in the person's own copy.
  expect(openWorktree).toHaveBeenLastCalledWith({ repoId: 'shop', branch: 'feat/line', agent: 'claude', worktree: true, task: 'Haz algo', model: 'opus', effort: 'high', auto: true }, run)
  expect(told.pop()!.name).toBe('La fila ha terminado')

  // An event of its repo, and of no other; the rest of what a listing says is not one.
  const url = 'https://github.com/acme/shop/pull/1'
  autos.found([{ kind: 'comment', project: 'acme/shop', url }, { kind: 'ci', project: 'acme/api', url: 'https://github.com/acme/api/pull/1' }, { kind: 'ci', url }, { kind: 'ci', project: 'acme/shop', url }])
  await vi.waitFor(async () => expect((await get()).runs).toHaveLength(6))
  expect((await get()).runs[0]!.name).toBe('Salud')
  // Its project was taken out of Atril.
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: [] }))
  await vi.waitFor(async () => expect((await get()).runs[0]!.state).not.toBe('running'))
  expect(await go(0)).toMatchObject({ state: 'failed', lines: ['Su proyecto ya no está en Atril.'] })
  expect(JSON.parse(readFileSync(join(home, 'automations.json'), 'utf8')).runs).toHaveLength(7)
})

it('a work of the line that only waits for its own shell lets the next one go', async () => {
  const work = { id: 'w1', repoId: 'shop', branch: 'feat/x', mode: 'worktree', path: home, baseCommit: 'abc', agent: 'claude', session: 'atril-w1', paneId: '%1' }
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [work] }))
  mkdirSync(join(home, 'state'))
  const run: Runner = async (_cmd, args) => ({ code: 0, stdout: args.includes('-a') ? 'atril-w1 %1 0\n' : '', stderr: '' })
  expect([await lineState('other', run), await lineState('w1', run)]).toEqual([null, 'silent'])
  const file = join(home, 'state/atril-w1.json')
  const after = async (state: object, min: number): Promise<unknown> => {
    writeFileSync(file, JSON.stringify(state))
    utimesSync(file, Date.now() / 1000 - min * 60, Date.now() / 1000 - min * 60)
    return lineState('w1', run)
  }
  expect([await after({ state: 'working', waiting: 'shell' }, 29), await after({ state: 'working', waiting: 'shell' }, 31), await after({ state: 'working' }, 31), await after({ state: 'needs-you' }, 31)]).toEqual(['working', 'shell', 'working', 'needs-you'])
})
