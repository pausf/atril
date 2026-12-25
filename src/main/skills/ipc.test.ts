import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { IpcMain, Shell } from 'electron'
import { afterEach, expect, it, vi } from 'vitest'
import type { SkillsList } from '../../preload/api'
import type { Runner } from '../run'
import { registerSkills } from './ipc'

const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-skills-ipc-')))
  made.push(d)
  return d
}
const put = (root: string, rel: string, text: string): string => {
  const file = join(root, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}
afterEach(() => {
  vi.unstubAllEnvs()
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})

it('every channel of the skills screen does its job', async () => {
  const [claude, repo] = [tmp(), tmp()]
  vi.stubEnv('ATRIL_CLAUDE_DIR', claude)
  vi.stubEnv('ATRIL_HOME', tmp())
  const uno = put(claude, 'skills/uno/SKILL.md', '---\nname: uno\n---\nHaz esto.')
  put(repo, '.claude/commands/probar.md', 'Prueba.')
  const shell = { trashItem: vi.fn(async (p: string) => rmSync(p, { recursive: true })), showItemInFolder: vi.fn(), openPath: vi.fn(async () => '') }
  const run = vi.fn<Runner>(async () => ({ code: 0, stdout: JSON.stringify({ outcome: 'ok', installed: [], available: [{ pluginId: 'a@mk' }] }), stderr: '' }))
  const channels = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  registerSkills({ ipcMain: { handle: (c: string, f: never) => channels.set(c, f) } as unknown as IpcMain, shell: shell as unknown as Shell, run, repos: async () => [{ id: 'shop-web', path: repo }] })
  const call = async <T = SkillsList>(channel: string, ...args: unknown[]) => (await channels.get(`atril:skills:${channel}`)!({}, ...args)) as T
  const mine = ({ items }: SkillsList): string[] => items.filter((i) => i.origin !== 'atril').map((i) => `${i.name} ${i.state}`)

  expect(mine(await call('list', 'shop-web'))).toEqual(['uno on', 'probar on'])
  // Anything that is not a repo's id is no repo.
  expect(await call('list', 7)).toMatchObject({ warnings: [] })
  expect(mine(await call('list', 7))).toEqual(['uno on'])
  expect(await call('usage')).toEqual(expect.any(Object))

  // Finder shows the file, or its folder while there is none.
  const ref = { origin: 'personal', name: 'uno' }
  await call('reveal', ref)
  expect(shell.openPath).toHaveBeenCalledWith(claude)
  expect(shell.showItemInFolder).not.toHaveBeenCalled()
  expect(mine(await call('set', { ...ref, state: 'off' }))).toEqual(['uno off'])
  await call('reveal', ref)
  expect(shell.showItemInFolder).toHaveBeenCalledWith(join(claude, 'settings.json'))
  expect(shell.openPath).toHaveBeenCalledTimes(1)
  expect(mine(await call('setMany', 'shop-web', [{ ...ref, state: 'on' }, { origin: 'project', name: 'probar', state: 'off' }]))).toEqual(['uno on', 'probar off'])

  const base = await call<string>('read', { path: uno })
  expect(base).toBe(readFileSync(uno, 'utf8'))
  await call('save', { path: uno, base, text: base + ' Ya.' })
  expect(readFileSync(uno, 'utf8')).toBe(base + ' Ya.')
  expect(mine(await call('create', { origin: 'personal', name: 'nueva' }))).toContain('nueva on')
  const { undo } = await call<{ undo: string }>('trash', { path: uno })
  expect(shell.trashItem).toHaveBeenCalledWith(dirname(uno))
  expect(existsSync(uno)).toBe(false)
  expect(mine(await call('untrash', undo))).toContain('uno on')
  expect(await call('copy', { path: uno })).toMatchObject({ path: join(claude, 'skills/uno-copia/SKILL.md') })

  const said = (): string[] => run.mock.calls.splice(0).map(([, args, o]) => `${args.join(' ')} ${o?.cwd ?? ''}`.trim())
  const catalog = { catalog: { installed: [], available: [{ pluginId: 'a@mk' }] } }
  expect(await call('catalog', 'shop-web')).toMatchObject(catalog)
  expect(said()).toEqual([`plugin list --available --json ${repo}`])
  expect(await call('plugin', { action: 'install', plugin: 'a@mk', scope: 'user' })).toHaveProperty('list')
  expect(said()).toEqual(['plugin install a@mk --scope user --json'])
  expect(await call('marketplace', { source: 'acme/tools' })).toMatchObject(catalog)
  expect(said()[0]).toBe('plugin marketplace add acme/tools --scope user --json')
  expect(await call('plugin-terminal', { action: 'update', plugin: 'a@mk', scope: 'user' })).toEqual({ ok: true })
  expect(said()[0]).toContain('claude plugin update a@mk --scope user')
})
