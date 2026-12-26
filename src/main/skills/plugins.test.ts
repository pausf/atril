import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { RunResult, Runner } from '../run'
import { createPlugins } from './plugins'

const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-plugins-')))
  made.push(d)
  return d
}
const saved = process.env['ATRIL_CLAUDE_DIR']
afterEach(() => {
  if (saved === undefined) delete process.env['ATRIL_CLAUDE_DIR']
  else process.env['ATRIL_CLAUDE_DIR'] = saved
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})

type Call = { cmd: string; args: string[]; cwd?: string; timeoutMs?: number }
const ok = (json: unknown): RunResult => ({ code: 0, stdout: `noise\n${JSON.stringify(json)}\n`, stderr: '' })

/** A fake runner that notes every call and answers with `reply`; never the real `claude`. */
function fake(reply: (c: Call) => RunResult | Promise<RunResult>): { run: Runner; calls: Call[] } {
  const calls: Call[] = []
  const run: Runner = async (cmd, args, opts) => {
    const c = { cmd, args, cwd: opts?.cwd, timeoutMs: opts?.timeoutMs }
    calls.push(c)
    return reply(c)
  }
  return { run, calls }
}

const CATALOG = {
  installed: [
    { pluginId: 'a@mk', scope: 'user', extra: 1 },
    { pluginId: 'b@mk', scope: 'local', projectPath: '/r' }
  ],
  available: [{ pluginId: 'c@mk', name: 'c', marketplace: 'mk', description: 'Hace c', version: '1.2.0', extra: 2 }, { pluginId: 'd@mk', name: 'd', marketplace: 'mk' }]
}

function setup(reply: (c: Call) => RunResult | Promise<RunResult>) {
  process.env['ATRIL_CLAUDE_DIR'] = tmp()
  const repo = tmp()
  const f = fake(reply)
  const plugins = createPlugins({ run: f.run, repos: async () => [{ id: 'shop-web', path: repo }], libretto: tmp() })
  return { ...f, plugins, repo }
}

describe('plugins', () => {
  it('the catalog comes from the cli json', async () => {
    const { plugins, calls, repo } = setup(() => ok(CATALOG))
    const r = await plugins.catalog('shop-web')
    expect(calls).toEqual([{ cmd: 'claude', args: ['plugin', 'list', '--available', '--json'], cwd: repo, timeoutMs: 120_000 }])
    expect(r).toEqual({
      catalog: {
        installed: [
          { pluginId: 'a@mk', scope: 'user' },
          { pluginId: 'b@mk', scope: 'local', projectPath: '/r' }
        ],
        available: [
          { pluginId: 'c@mk', name: 'c', marketplace: 'mk', description: 'Hace c', version: '1.2.0' },
          { pluginId: 'd@mk', name: 'd', marketplace: 'mk' }
        ]
      }
    })
    // Two reads at once (the screen's and the dialog's) both answer.
    const both = await Promise.all([plugins.catalog(), plugins.catalog('shop-web')])
    expect(both.every((x) => 'catalog' in x)).toBe(true)
  })

  it('plugin actions run the cli with fixed arguments', async () => {
    const { plugins, calls, repo } = setup((c) => (c.args[1] === 'list' ? ok(CATALOG) : ok({ outcome: 'ok' })))
    for (const action of ['install', 'uninstall', 'update'] as const) {
      const r = await plugins.action({ action, plugin: 'a.b_c-1@mk-2', scope: 'user' })
      expect('list' in r).toBe(true)
    }
    const local = await plugins.action({ action: 'install', plugin: 'a@mk', scope: 'local', repoId: 'shop-web' })
    expect('list' in local).toBe(true)
    const acts = calls.filter((c) => c.args[1] !== 'list')
    expect(acts.map((c) => c.args)).toEqual([
      ['plugin', 'install', 'a.b_c-1@mk-2', '--scope', 'user', '--json'],
      ['plugin', 'uninstall', 'a.b_c-1@mk-2', '--scope', 'user', '--json'],
      ['plugin', 'update', 'a.b_c-1@mk-2', '--scope', 'user', '--json'],
      ['plugin', 'install', 'a@mk', '--scope', 'local', '--json']
    ])
    expect(acts[3]?.cwd).toBe(repo)
    for (const c of acts) {
      expect(c.cmd).toBe('claude')
      expect(c.timeoutMs).toBe(120_000)
      expect(c.args.some((a) => ['-y', '--yes', '--accept-command'].includes(a))).toBe(false)
    }
  })

  it('adding a marketplace runs the cli', async () => {
    const { plugins, calls } = setup((c) => (c.args.includes('add') ? ok({ outcome: 'ok' }) : ok(CATALOG)))
    const r = await plugins.marketplace({ source: 'acme/tools' })
    expect(calls[0]?.args).toEqual(['plugin', 'marketplace', 'add', 'acme/tools', '--scope', 'user', '--json'])
    expect(calls[1]?.args).toEqual(['plugin', 'list', '--available', '--json'])
    expect('catalog' in r && r.catalog.available).toHaveLength(2)
  })

  it('a failed plugin action says why and bad input runs nothing', async () => {
    const req = { action: 'install', plugin: 'a@mk', scope: 'user' } as const
    const code = async (reply: RunResult | (() => RunResult)) => {
      const { plugins } = setup(() => (typeof reply === 'function' ? reply() : reply))
      return plugins.action(req)
    }
    expect(await code({ code: 127, stdout: '', stderr: 'ENOENT' })).toEqual({ error: 'No encuentro Claude Code en este Mac.', code: 'missing' })
    expect(await code({ code: 124, stdout: '', stderr: '' })).toEqual({ error: 'Claude Code no ha contestado a tiempo.', code: 'timeout' })
    const long = 'x'.repeat(400)
    expect(await code({ code: 1, stdout: '', stderr: long })).toEqual({ error: long.slice(-300), code: 'failed' })
    expect(await code({ code: 0, stdout: 'not json\n', stderr: 'boom' })).toEqual({ error: 'boom', code: 'failed' })
    expect(await code(ok({ outcome: 'failed', message: 'Plugin no encontrado' }))).toEqual({ error: 'Plugin no encontrado', code: 'failed' })
    expect(await code({ code: 1, stdout: JSON.stringify({ outcome: 'failed', message: 'pide aceptar' }), stderr: 'x' })).toEqual({ error: 'pide aceptar', code: 'failed' })
    // Exit 0 is not success unless `outcome` says ok.
    expect(await code(ok({}))).toMatchObject({ code: 'failed' })
    expect(await code(ok({ outcome: 'pending' }))).toMatchObject({ code: 'failed' })

    // Validation: nothing runs.
    const v = setup(() => ok({ outcome: 'ok' }))
    const bad = [
      { ...req, action: 'configure' },
      { ...req, plugin: 'a b@mk' },
      { ...req, plugin: '--scope@mk' },
      { ...req, plugin: '-y@x' },
      { ...req, plugin: 'a@-y' },
      { ...req, plugin: 'sin-marketplace' },
      { ...req, plugin: 'a@mk;rm' },
      { ...req, scope: 'project' },
      { ...req, scope: 'local' },
      { ...req, scope: 'local', repoId: 'otro' }
    ]
    for (const b of bad) expect(await v.plugins.action(b as never)).toMatchObject({ code: 'invalid' })
    expect(await v.plugins.marketplace({ source: '-x' })).toMatchObject({ code: 'invalid' })
    expect(await v.plugins.marketplace({ source: 'a b' })).toMatchObject({ code: 'invalid' })
    expect(await v.plugins.marketplace({ source: '' })).toMatchObject({ code: 'invalid' })
    expect(await v.plugins.marketplace({ source: 'a'.repeat(501) })).toMatchObject({ code: 'invalid' })
    expect(await v.plugins.catalog('nadie')).toMatchObject({ code: 'invalid' })
    expect(v.calls).toEqual([])

    // One at a time: a second request while one runs answers busy and runs nothing.
    let release: (r: RunResult) => void = () => undefined
    const b = setup((c) => (c.args[1] === 'install' ? new Promise<RunResult>((res) => (release = res)) : c.args[1] === 'list' ? ok(CATALOG) : ok({ outcome: 'ok' })))
    const first = b.plugins.action(req)
    expect(await b.plugins.action(req)).toMatchObject({ code: 'busy' })
    expect(await b.plugins.marketplace({ source: 'acme/tools' })).toMatchObject({ code: 'busy' })
    expect(await b.plugins.catalog()).toMatchObject({ code: 'busy' })
    expect(b.calls).toHaveLength(1)
    release(ok({ outcome: 'ok' }))
    expect('list' in (await first)).toBe(true)
    expect(await b.plugins.action({ ...req, action: 'update' })).toMatchObject({ list: expect.anything() })
  })

  it('a catalog that fails says why', async () => {
    const { plugins } = setup(() => ({ code: 127, stdout: '', stderr: '' }))
    expect(await plugins.catalog()).toEqual({ error: 'No encuentro Claude Code en este Mac.', code: 'missing' })
  })

  it('doing it in terminal runs the same command visibly', async () => {
    const { plugins, calls, repo } = setup(() => ({ code: 0, stdout: '', stderr: '' }))
    const req = { action: 'update', plugin: 'a@mk', scope: 'user' } as const
    expect(await plugins.terminal(req)).toEqual({ ok: true })
    expect(calls[0]?.cmd).toBe('osascript')
    expect(calls[0]?.args[3]).toBe('tell application "Terminal" to do script "claude plugin update a@mk --scope user"')
    expect(await plugins.terminal({ ...req, scope: 'local', repoId: 'shop-web' })).toEqual({ ok: true })
    expect(calls[1]?.args[3]).toBe(`tell application "Terminal" to do script "cd '${repo}' && claude plugin update a@mk --scope local"`)
    const n = calls.length
    expect(await plugins.terminal({ ...req, plugin: 'x y@mk' })).toMatchObject({ error: expect.any(String) })
    expect(await plugins.terminal({ ...req, scope: 'local' })).toMatchObject({ error: expect.any(String) })
    expect(calls).toHaveLength(n)
    const fail = setup(() => ({ code: 1, stdout: '', stderr: 'no Terminal\nmore' }))
    expect(await fail.plugins.terminal(req)).toEqual({ error: 'no Terminal' })
  })

  it('what a plugin brings is read only from this Mac', async () => {
    const root = tmp()
    const put = (rel: string, text: string | object = '', base = root): void => {
      mkdirSync(dirname(join(base, rel)), { recursive: true })
      writeFileSync(join(base, rel), typeof text === 'string' ? text : JSON.stringify(text))
    }
    const card = { description: 'd', version: '1', category: 'x', strict: false }
    const entries: Record<string, unknown>[] = [
      { ...card, name: 'solo', source: './p/solo', author: { name: 'Ana' }, homepage: 'https://acme.dev/solo' },
      { name: 'declarado', source: './p/declarado', skills: ['./otras', './otras/uno', './skills/uno'], commands: './mas/ir.md', agents: ['./gente'], author: 'Luis', homepage: 'http://acme.dev' },
      { name: 'suyo', source: './p/suyo' },
      { name: 'tapado', source: './p/tapado' },
      { name: 'raro', source: './p/solo', loQueSea: 1 },
      { name: 'raro-dentro', source: './p/raro-dentro' },
      { name: 'fuera', source: '../fuera' },
      { name: 'enlace', source: './p/enlace' },
      { name: 'remoto', source: { source: 'github', repo: 'a/b' }, homepage: 'https://acme.dev/remoto' },
      { name: 'no-esta', source: './p/no-esta' },
      { name: 'sale', source: './p/solo', skills: ['../../../fuera'] },
      { name: 'mapa', source: './p/solo', commands: { ir: { content: 'x' } } },
      { name: 'roto', source: './p/roto' },
      { name: 'ya', source: './p/solo' },
      { name: 'raiz', source: './', author: 7 },
      { name: 'sola', source: './p/sola', skills: ['./una'], author: '' },
      { name: 'lista', source: './p/lista' },
      { name: 'espacio', source: './p/espacio' },
      'basura' as never,
      null as never
    ]
    for (const n of ['hooks', 'bin', 'monitors']) entries.push({ name: n, source: `./p/${n}` })
    for (const n of ['mcp', 'lsp', 'settings', 'hondo']) entries.push({ name: n, source: `./p/${n}` })
    put('.claude-plugin/marketplace.json', { name: 'mk', plugins: entries })
    for (const f of ['skills/uno/SKILL.md', 'skills/dos/SKILL.md', 'skills/sin/LEEME.md', 'skills/suelto.md', 'commands/ir.md', 'commands/nota.txt']) put(`p/solo/${f}`)
    put('p/solo/.claude-plugin/plugin.json', { name: 'solo', $schema: 'x', keywords: [], outputStyles: './estilos' })
    for (const f of ['skills/uno/SKILL.md', 'otras/uno/SKILL.md', 'otras/dos/SKILL.md', 'mas/ir.md', 'gente/ana.md', 'gente/leo.md']) put(`p/declarado/${f}`)
    put('p/suyo/.claude-plugin/plugin.json', { commands: ['./extra/'] })
    put('p/suyo/extra/a.md')
    put('p/tapado/skills/a/SKILL.md', '---\nname: a\nhooks:\n  Stop: []\n---\n')
    // A line that only ends like one with hooks is not one; a space before the colon is.
    put('p/sola/una/SKILL.md', '---\nname: una\nwebhooks: no\n---\n')
    put('p/lista/.claude-plugin/plugin.json', '[]')
    put('p/espacio/agents/a.md', '---\nhooks : {}\n---\n')
    // Skills sit one folder down, no deeper.
    put('p/solo/skills/grupo/tres/SKILL.md')
    put('p/raro-dentro/.claude-plugin/plugin.json', { mcpServers: {} })
    put('p/roto/.claude-plugin/plugin.json', '{')
    const real = tmp()
    put('skills/a/SKILL.md', '', real)
    symlinkSync(real, join(root, 'p/enlace'))
    for (const n of ['hooks', 'bin', 'monitors']) put(`p/${n}/${n}/x`)
    for (const n of ['mcp', 'lsp']) put(`p/${n}/.${n}.json`)
    put('p/settings/settings.json', '{}')
    put('p/hondo/commands/git/subir.md', '---\nhooks:\n---\n')

    const names = entries.flatMap((e) => (typeof e === 'object' && e ? [e['name'] as string] : []))
    const reply = { installed: [{ pluginId: 'ya@mk', scope: 'user' }], available: [...names, 'nadie'].map((n) => ({ pluginId: `${n}@mk` })) }
    const { plugins } = setup(() => ok(reply))
    const known = (json: unknown): void => put('plugins/known_marketplaces.json', json as object, process.env['ATRIL_CLAUDE_DIR'])
    const read = async () => {
      const r = await plugins.catalog()
      if (!('catalog' in r)) throw new Error(r.error)
      return Object.fromEntries(r.catalog.available.map(({ name, brings, by, page }) => [name, { brings, by, page }]))
    }
    const says = (skills: number, commands: number, agents: number, runs: boolean) => ({ skills, commands, agents, runs })
    known({ mk: { installLocation: root }, otra: null, vacia: { installLocation: join(root, 'nada') } })
    const got = await read()
    expect(got['solo']).toEqual({ brings: says(2, 1, 0, false), by: 'Ana', page: 'https://acme.dev/solo' })
    // Each file once, whatever declares it; `http:` is not a page.
    expect(got['declarado']).toEqual({ brings: says(3, 1, 2, false), by: 'Luis', page: undefined })
    expect(got['suyo']!.brings).toEqual(says(0, 1, 0, false))
    // What runs: a folder, a file, a key that is not known, or a skill with hooks of its own.
    for (const n of ['hooks', 'bin', 'monitors', 'mcp', 'lsp', 'settings', 'raro-dentro']) expect([n, got[n]!.brings]).toEqual([n, says(0, 0, 0, true)])
    expect(got['hondo']!.brings).toEqual(says(0, 1, 0, true))
    expect(got['raro']!.brings).toEqual(says(2, 1, 0, true))
    expect(got['tapado']!.brings).toEqual(says(1, 0, 0, true))
    expect(got['raiz']).toEqual({ brings: says(0, 0, 0, false), by: undefined, page: undefined })
    expect(got['sola']).toEqual({ brings: says(1, 0, 0, false), by: undefined, page: undefined })
    expect(got['espacio']!.brings).toEqual(says(0, 0, 1, true))
    // Unknown rather than guessed.
    for (const n of ['lista', 'fuera', 'enlace', 'no-esta', 'sale', 'mapa', 'roto', 'remoto', 'nadie', 'ya']) expect([n, got[n]!.brings]).toEqual([n, undefined])
    expect(got['remoto']!.page).toBe('https://acme.dev/remoto')

    // Nothing unreadable fails the catalog.
    for (const bad of ['{', '[]', '{"mk":{"installLocation":7}}']) {
      known(bad)
      expect((await read())['solo']).toEqual({ brings: undefined, by: undefined, page: undefined })
    }
    known({ mk: { installLocation: root } })
    put('.claude-plugin/marketplace.json', '{"plugins":{}}')
    expect((await read())['solo']!.brings).toBeUndefined()
    // A marketplace with its own root for sources: the folder is not guessed.
    put('.claude-plugin/marketplace.json', { metadata: { pluginRoot: './otra' }, plugins: entries })
    expect((await read())['solo']).toEqual({ brings: undefined, by: 'Ana', page: 'https://acme.dev/solo' })
    put('.claude-plugin/marketplace.json', { metadata: { description: 'd' }, plugins: entries })
    expect((await read())['solo']!.brings).toEqual(says(2, 1, 0, false))
  })
})
