import { appendFileSync, chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AddressAnswer, CloneAnswer, ForgeRepos, OpenPlaces } from '../preload/api'
import type { SecretStore } from './credentials/store'
import { addressOf, forgeRepos, serveOpenProject } from './open-project'
import { run, type Runner } from './run'
import { cleanTmp, git, tmp } from './test-helpers'

let home: string
let code: string
let forge: string
const kept = { HOME: process.env['HOME'] }
beforeEach(() => {
  home = tmp()
  code = tmp()
  forge = tmp()
  process.env['ATRIL_HOME'] = home
  process.env['HOME'] = tmp()
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  process.env['HOME'] = kept.HOME
  cleanTmp()
})

const repoAt = (path: string, origin?: string): string => {
  mkdirSync(path, { recursive: true })
  git(path, 'init', '-q')
  git(path, 'commit', '-q', '--allow-empty', '-m', 'x')
  if (origin) git(path, 'remote', 'add', 'origin', origin)
  return path
}
const register = (...repos: [string, string][]): void => writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: repos.map(([id, path]) => ({ id, path })) }))
const ids = (): string[] => (existsSync(join(home, 'repos.json')) ? JSON.parse(readFileSync(join(home, 'repos.json'), 'utf8')).repos.map((r: { id: string }) => r.id) : [])
/** What the person's git reaches: the addresses that start so are folders of `forge`. */
const reach = (...prefixes: string[]): void => appendFileSync(join(process.env['HOME']!, '.gitconfig'), prefixes.map((p) => `[url "${forge}/"]\n\tinsteadOf = ${p}\n`).join(''))
const remote = (name: string): void => {
  git(repoAt(join(tmp(), 'src')), 'clone', '-q', '--bare', '.', join(forge, `${name}.git`))
}

function served(picked: string[] = [code], store: Partial<SecretStore> = {}, git: Runner = run) {
  const calls: string[] = []
  const handlers: Record<string, (...a: unknown[]) => Promise<unknown>> = {}
  const runner: Runner = (cmd, args, opts) => (calls.push(`${args.join(' ')} ${JSON.stringify(opts?.env ?? {})}`), git(cmd, args, opts))
  serveOpenProject({ handle: (n: string, fn: never) => void (handlers[n] = fn) } as never, { run: runner, store: store as SecretStore, picked: (f) => picked.includes(f) })
  return {
    calls,
    names: () => Object.keys(handlers),
    clones: () => calls.filter((c) => c.includes(' clone ')),
    places: () => handlers['atril:open:places']!({}) as Promise<OpenPlaces>,
    repos: (f: unknown) => handlers['atril:open:repos']!({}, f) as Promise<ForgeRepos>,
    address: (a: unknown) => handlers['atril:open:address']!({}, a) as Promise<AddressAnswer>,
    clone: (a: unknown, f: unknown = code) => handlers['atril:open:clone']!({}, a, f) as Promise<CloneAnswer>
  }
}

it('the folders beside the projects are offered', async () => {
  const s = served()
  expect(s.names()).toEqual(expect.arrayContaining(['atril:open:talk', 'atril:files:find']))
  expect(await s.places()).toEqual({ near: [], folder: join(process.env['HOME']!, 'Projects') })
  const other = tmp()
  register(['a', repoAt(join(code, 'a'))], ['gone', join(tmp(), 'nowhere', 'gone')], ['b', repoAt(join(other, 'b'))], ['c', repoAt(join(other, 'c'))])
  for (const [name, at] of [['old', 1000], ['new', 3000], ['mid', 2000]] as const) {
    repoAt(join(code, name))
    utimesSync(join(code, name, '.git'), at, at)
  }
  mkdirSync(join(code, 'plain'))
  writeFileSync(join(code, 'file'), '')
  git(join(code, 'a'), 'worktree', 'add', '-q', '-b', 'x', join(code, 'a-worktree'))
  expect(await s.places()).toEqual({ near: ['new', 'mid', 'old'].map((name) => ({ name, path: join(code, name) })), folder: other })
  for (let i = 0; i < 100; i++) mkdirSync(join(other, `m${i}`, '.git'), { recursive: true })
  expect((await s.places()).near).toHaveLength(100)
})

it('the repos of a forge are listed', async () => {
  const store = (site?: string): SecretStore => ({ readSecret: async (f: string) => (f === 'github' ? { token: 'tok-1' } : { token: 'tok-2', ...(site && { site }) }) }) as unknown as SecretStore
  const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }))
  const gh = answer([{ full_name: 'acme/shop', clone_url: 'https://github.com/acme/shop.git', ssh_url: 'git@github.com:acme/shop.git', pushed_at: '2026-12-24T10:00:00Z' }, { full_name: 'acme/empty', clone_url: 'u', ssh_url: 's', pushed_at: null }])
  expect(await forgeRepos(store(), 'github', gh as never)).toEqual({
    repos: [
      { name: 'acme/shop', url: 'https://github.com/acme/shop.git', sshUrl: 'git@github.com:acme/shop.git', at: '2026-12-24T10:00:00Z' },
      { name: 'acme/empty', url: 'u', sshUrl: 's', at: '' }
    ]
  })
  const [url, init] = gh.mock.calls[0] as unknown as [URL, RequestInit]
  expect(String(url)).toBe('https://api.github.com/user/repos?sort=pushed&per_page=100')
  expect([JSON.stringify(init.headers).includes('tok-1'), init.redirect, init.signal instanceof AbortSignal]).toEqual([true, 'error', true])
  const gl = answer([{ path_with_namespace: 'acme/web/shop', http_url_to_repo: 'https://git.acme.dev/acme/web/shop.git', ssh_url_to_repo: 'git@git.acme.dev:acme/web/shop.git', last_activity_at: '2026-12-01T00:00:00Z' }])
  expect(await forgeRepos(store('https://git.acme.dev'), 'gitlab', gl as never)).toEqual({ repos: [{ name: 'acme/web/shop', url: 'https://git.acme.dev/acme/web/shop.git', sshUrl: 'git@git.acme.dev:acme/web/shop.git', at: '2026-12-01T00:00:00Z' }] })
  expect(String((gl.mock.calls[0] as unknown as [URL])[0])).toBe('https://git.acme.dev/api/v4/projects?membership=true&simple=true&order_by=last_activity_at&per_page=100')
  await forgeRepos(store(), 'gitlab', gl as never)
  expect(String((gl.mock.calls[1] as unknown as [URL])[0])).toContain('https://gitlab.com/api/v4/')

  expect(await forgeRepos(store(), 'github', answer({}, 401) as never)).toEqual({ error: 'GitHub ha rechazado tu token.', detail: 'HTTP 401', fix: 'settings' })
  const down = vi.fn(async () => Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' })))
  expect(await forgeRepos(store(), 'gitlab', down as never)).toMatchObject({ detail: 'TimeoutError', fix: 'retry' })
  const bare = served([], { readSecret: async () => null } as never)
  expect([await bare.repos('github'), await bare.repos('bitbucket')]).toEqual([{ unconnected: true }, { unconnected: true }])
  const asked: string[] = []
  const both = served([], { readSecret: async (f: string) => (asked.push(f), null) } as never)
  for (const f of ['gitlab', 'github', 'bitbucket', null]) await both.repos(f)
  expect(asked).toEqual(['gitlab', 'github'])
})

it('only the address of a repo is cloned', async () => {
  const seen = (raw: string): string | null => {
    const a = addressOf(raw)
    return a && `${a.protocol} ${a.at} ${a.path}${a.dot}`
  }
  const takes: [string, string][] = [
    [' https://github.com/acme/shop ', 'https github.com acme/shop'],
    ['https://github.com/acme/shop.git', 'https github.com acme/shop.git'],
    ['https://gitlab.com//acme/shop//', 'https gitlab.com acme/shop'],
    [' git@github.com:acme/shop ', 'ssh git@github.com acme/shop'],
    ['https://github.com/acme/shop/pull/3/files?w=1#top', 'https github.com acme/shop'],
    ['https://gitlab.com/acme/web/shop/-/tree/main/src', 'https gitlab.com acme/web/shop'],
    ['https://git.acme.dev:8443/acme/shop/', 'https git.acme.dev:8443 acme/shop'],
    ['git@github.com:acme/shop.git', 'ssh git@github.com acme/shop.git'],
    ['ssh://git@git.acme.dev:2222/acme/shop.git', 'ssh git@git.acme.dev:2222 acme/shop.git'],
    ['ssh://git.acme.dev/acme/shop', 'ssh git@git.acme.dev acme/shop']
  ]
  expect(takes.map(([raw]) => seen(raw))).toEqual(takes.map(([, a]) => a))
  const refused = ['', 'shop', '/x/shop', 'http://github.com/acme/shop', 'file:///x/shop', 'ext::sh -c whoami', '--upload-pack=x', 'https://github.com/acme', 'https://ana:tok@github.com/acme/shop', 'https://tok@github.com/acme/shop', 'ssh://git:pw@h/acme/shop', 'https://h/acme/..', 'https://h/acme/a%20b', 'git@h:acme/$(x)', 'ssh://-oProxyCommand=x/acme/shop', '-oProxyCommand=x@h:acme/shop', '-x@h:acme/shop', 'git@-h:acme/shop', 'git@h:acme/..', 'git@h:../shop', 'git@h:acme/shop\nx', 'https://a$(x)/acme/shop', 'ssh://a$(x)@h/acme/shop', 'ssh://a$(x)/acme/shop']
  expect(refused.map(seen)).toEqual(refused.map(() => null))

  const s = served()
  const bad = { error: 'Eso no es la dirección de un repo: es como https://github.com/acme/shop, sin usuario ni contraseña.' }
  expect([await s.clone('https://tok@github.com/acme/shop'), await s.clone(7), await s.address('shop'), await s.address(null)]).toEqual([bad, bad, bad, bad])
  expect(await s.address('https://github.com/acme/shop/pull/3')).toEqual({ name: 'acme/shop' })
  const place = { error: 'Elige la carpeta donde va.' }
  expect([await s.clone('https://github.com/acme/shop', '/etc'), await s.clone('https://github.com/acme/shop', 7)]).toEqual([place, place])
  expect(s.calls).toEqual([])
})

it('a repo is cloned once and opened', async () => {
  remote('acme/shop')
  remote('acme/api')
  reach('https://github.com/')
  process.env['GITHUB_TOKEN'] = 'inherited-token'
  const s = served()
  // Two presses, one clone.
  expect(await Promise.all([s.clone('https://github.com/acme/shop'), s.clone('https://github.com/acme/shop')])).toEqual([{ id: 'shop' }, { id: 'shop' }])
  delete process.env['GITHUB_TOKEN']
  expect(s.clones()).toHaveLength(1)
  expect(s.clones()[0]).toContain(`clone -- https://github.com/acme/shop ${join(code, '.atril-clone-')}`)
  expect(s.clones()[0]).toContain('GIT_TERMINAL_PROMPT')
  expect(s.clones()[0]).not.toContain('inherited-token')
  expect([readdirSync(code), existsSync(join(code, 'shop', '.git')), ids()]).toEqual([['shop'], true, ['shop']])

  // The one there is, by the other protocol and wherever it is; and a folder that was only not registered.
  expect(await s.clone('git@github.com:Acme/shop.git')).toEqual({ id: 'shop' })
  repoAt(join(code, 'web'), 'git@github.com:acme/web.git')
  expect(await s.clone('https://github.com/acme/web')).toEqual({ id: 'web' })
  expect(s.clones()).toHaveLength(1)

  // The same name in another place is another repo.
  expect(await s.clone('https://gitlab.com/acme/shop')).toMatchObject({ error: `La carpeta ${join(code, 'shop')} ya existe y no es este repo: elige otro sitio.` })

  // SSH does not let the person in, HTTPS does; and to the folder main proposes, with none picked.
  const free = served([])
  expect(s.clones()[0]).toContain('"GIT_SSH_COMMAND":"ssh -o BatchMode=yes')
  git(code, 'config', '--global', 'core.sshCommand', 'ssh -i other-key')
  register(['shop', join(code, 'shop')], ['web', join(code, 'web')])
  expect(await free.clone('git@github.com:acme/api.git', null)).toEqual({ id: 'api' })
  expect(free.clones().map((c) => /-- (\S+)/.exec(c)![1])).toEqual(['git@github.com:acme/api.git', 'https://github.com/acme/api.git'])
  expect(free.clones()[0]).toContain('"GIT_SSH_COMMAND":"ssh -i other-key -o BatchMode=yes"')
  // Until it is whole it has not the name of the repo; and the folder is made if it is not there.
  remote('acme/late')
  const late = join(tmp(), 'new', 'place')
  let during: string[] = []
  const watching = served([late], {}, async (cmd, args, opts) => {
    const r = await run(cmd, args, opts)
    if (args.includes('clone')) during = readdirSync(late)
    return r
  })
  expect(await watching.clone('https://github.com/acme/late', late)).toEqual({ id: 'late' })
  expect([during.length, during[0]!.startsWith('.atril-clone-'), readdirSync(late)]).toEqual([1, true, ['late']])
  // A name that is taken gets another id.
  remote('other/shop')
  const folder = tmp()
  expect(await served([folder]).clone('https://github.com/other/shop', folder)).toEqual({ id: 'shop-2' })
  // An origin with a user is still that repo.
  const mine = repoAt(join(tmp(), 'mine'), 'https://ana@github.com/acme/mine.git')
  register(['mine', mine])
  expect(await served().clone('https://github.com/acme/mine')).toEqual({ id: 'mine' })
}, 60_000)

it('clones at once do not mix', async () => {
  for (const name of ['acme/shop', 'other/shop', 'acme/one', 'acme/two', 'acme/three']) remote(name)
  reach('https://github.com/')
  const s = served()
  // A fork and where it comes from want the same folder: the second is told, never given the first.
  expect(await Promise.all([s.clone('https://github.com/acme/shop'), s.clone('https://github.com/other/shop')])).toEqual([
    { id: 'shop' },
    { error: `La carpeta ${join(code, 'shop')} ya existe y no es este repo: elige otro sitio.`, command: `git clone https://github.com/other/shop '${join(code, 'shop')}'` }
  ])
  // And none is lost from the list, with two of one name in two folders.
  const more = tmp()
  const t = served([code, more])
  const all = await Promise.all([...['one', 'two', 'three'].map((n) => t.clone(`https://github.com/acme/${n}`)), t.clone('https://github.com/other/shop', more)])
  expect(all).toEqual([{ id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'shop-2' }])
  expect(ids().sort()).toEqual(['one', 'shop', 'shop-2', 'three', 'two'])
}, 60_000)

it('each clone waits only for those it could clash with', async () => {
  for (const name of ['acme/slow', 'acme/fast']) remote(name)
  reach('https://github.com/')
  const other = tmp()
  let slow: () => void = () => undefined
  const held = new Promise<void>((ok) => (slow = ok))
  const s = served([code, other], {}, async (cmd, args, opts) => {
    if (args.some((a) => a.endsWith('acme/slow'))) await held
    return run(cmd, args, opts)
  })
  const first = s.clone('https://github.com/acme/slow')
  // Another ends meanwhile, and does not make the first one forgotten: asked again, elsewhere, it is not cloned twice.
  expect(await s.clone('https://github.com/acme/fast')).toEqual({ id: 'fast' })
  const again = s.clone('https://github.com/acme/slow', other)
  slow()
  expect([await first, await again]).toEqual([{ id: 'slow' }, { id: 'slow' }])
  expect([s.clones().length, readdirSync(other)]).toEqual([2, []])
}, 60_000)

it('a folder once offered is good for a retry', async () => {
  const s = served([])
  const { folder } = await s.places()
  // Another project moves the proposal.
  register(['a', repoAt(join(code, 'a'), 'https://github.com/acme/a.git')])
  expect((await s.places()).folder).toBe(code)
  expect(await s.clone('https://github.com/acme/a', folder)).toEqual({ id: 'a' })
})

it('a clone that fails leaves nothing behind', async () => {
  reach('https://github.com/', 'ssh://git@github.com/')
  const s = served()
  const r = await s.clone('https://github.com/acme/none')
  expect(r).toMatchObject({ error: 'git no ha podido clonar acme/none: comprueba que llegas a él desde este Mac.', command: `git clone https://github.com/acme/none '${join(code, 'none')}'` })
  expect('detail' in r && r.detail).toMatch(/^https:\/\/github\.com\/acme\/none\n[\s\S]+\n\nssh:\/\/git@github\.com\/acme\/none\n/)
  expect([readdirSync(code), ids()]).toEqual([[], []])
  // It can be tried again.
  remote('acme/none')
  expect(await s.clone('https://github.com/acme/none')).toEqual({ id: 'none' })

  // Something else is there: a folder, a repo of another origin, a folder inside a repo.
  mkdirSync(join(code, 'shop'))
  repoAt(join(code, 'api'), 'https://github.com/acme/other.git')
  const outer = repoAt(tmp(), 'https://github.com/acme/inner.git')
  mkdirSync(join(outer, 'inner'))
  const t = served([code, outer])
  for (const [name, folder] of [['shop', code], ['api', code], ['inner', outer]] as const)
    expect(await t.clone(`https://github.com/acme/${name}`, folder)).toMatchObject({ error: `La carpeta ${join(folder, name)} ya existe y no es este repo: elige otro sitio.` })
  expect([t.clones(), ids()]).toEqual([[], ['none']])

  // git itself does not work: that, and not the repo, is what is said.
  const broken = served([code], {}, async () => ({ code: 127, stdout: '', stderr: ` ${'x'.repeat(700)}spawn git ENOENT\n` }))
  expect(await broken.clone('https://github.com/acme/other')).toMatchObject({ error: 'git no funciona en este Mac.', detail: ['https://github.com/', 'ssh://git@github.com/'].map((h) => `${h}acme/other\n${'x'.repeat(600 - 16)}spawn git ENOENT`).join('\n\n') })
  // Cloned, but not added: the folder is the person's now, and the next try adds it.
  remote('acme/kept')
  const unlisted = served([code], {}, async (cmd, args, opts) => (args.includes('--show-toplevel') ? { code: 1, stdout: '', stderr: '' } : run(cmd, args, opts)))
  expect(await unlisted.clone('https://github.com/acme/kept')).toMatchObject({ error: `Clonado en ${join(code, 'kept')}, pero no se ha podido añadir a Atril.` })
  expect([existsSync(join(code, 'kept', '.git')), await s.clone('https://github.com/acme/kept')]).toEqual([true, { id: 'kept' }])
  expect(await broken.clone('https://github.com/acme/api')).toMatchObject({ error: 'git no funciona en este Mac.', detail: `${'x'.repeat(700)}spawn git ENOENT` })

  // The disk says no: what happened and the command, which a shell takes whatever the folder is called.
  const locked = join(tmp(), "Pau's code")
  mkdirSync(locked)
  chmodSync(locked, 0o500)
  expect(await served([locked]).clone('https://github.com/acme/late', locked)).toEqual({
    error: `No he podido guardar acme/late en ${locked}.`,
    detail: expect.stringContaining('EACCES'),
    command: `git clone https://github.com/acme/late '${locked.replace("'", "'\\''")}/late'`
  })
}, 60_000)
