import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PodChange } from '../preload/api'
import { compare, createPodChange, servePodChange, type ReplicaSet } from './podchange'
import { run as real, type Runner, type RunResult } from './run'
import { cleanTmp, git, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  vi.stubEnv('ATRIL_HOME', home)
})
afterEach(() => {
  vi.unstubAllEnvs()
  cleanTmp()
})

const ok = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' })
type Spec = ReplicaSet['spec']['template']['spec']
const at = (minute: number): string => `2026-12-27T10:${String(minute).padStart(2, '0')}:00Z`
/** A version of `api`: its number, the image of `app`, and what else its template has. */
const version = (n: number, image: string, over: { created?: string; of?: string; kind?: string; template?: object; spec?: Partial<Spec> & object } = {}): ReplicaSet => ({
  metadata: { creationTimestamp: over.created ?? at(n), annotations: { 'deployment.kubernetes.io/revision': String(n) }, ownerReferences: [{ kind: over.kind ?? 'Deployment', name: over.of ?? 'api', controller: true }] },
  spec: { template: { metadata: { labels: { app: 'api', 'pod-template-hash': `h${n}` } }, ...over.template, spec: { containers: [{ name: 'app', image }], ...over.spec } } }
})
const said = (items: ReplicaSet[]) => {
  const c = compare(items, 'api')
  return c && { at: c.at, back: c.back, other: c.other, images: c.images }
}

/** kubectl's double over real git; `sets` are the Deployment's versions. */
function boot(sets: ReplicaSet[] | RunResult, { site, pod = {}, log = ok(''), events = [], deaf = false, of = 'ReplicaSet/api-h2', gitLog }: { deaf?: boolean; of?: string; gitLog?: RunResult; site?: string; pod?: object; log?: RunResult; events?: { message: string; lastTimestamp: string }[] } = {}) {
  const asked: string[] = []
  const run = vi.fn<Runner>(async (cmd, args, o) => {
    if (cmd === 'git') return gitLog && args[2] === 'log' ? gitLog : real(cmd, args, o)
    if (cmd === 'ssh') return ok(`hostname ${args.at(-1) === 'work' ? 'github.com' : args.at(-1)}\n`)
    asked.push(args.join(' '))
    if (args[1] === 'get-contexts' || args[1] === 'current-context') return ok('shop\n')
    if (args[1] === 'replicasets') return Array.isArray(sets) ? ok(JSON.stringify({ items: sets })) : sets
    if (args[0] === 'logs') return log
    if (args[1] === 'events' && deaf) return { code: 1, stdout: '', stderr: 'events is forbidden' }
    if (args[1] === 'events') return ok(JSON.stringify({ items: events }))
    if (args[1] === 'pods')
      return ok(
        JSON.stringify({
          items: [{ metadata: { name: 'api-h2-x', namespace: 'pay', creationTimestamp: at(2), labels: { 'pod-template-hash': 'h2' }, ownerReferences: [{ kind: of.split('/')[0], name: of.split('/')[1], controller: true }] }, status: { phase: 'Running', containerStatuses: [{ name: 'app', state: { waiting: { reason: 'CrashLoopBackOff' } } }] }, ...pod }]
        })
      )
    return ok('{}')
  })
  const { change, brief } = createPodChange({ run, gitlab: async () => site })
  return { run, asked, brief, change: (of = 'Deployment/api') => change('shop', 'pay', of, undefined) }
}
/** A project whose first-parent history is `messages`, the oldest first; answers the hash of each. */
function project(id: string, origin: string, messages: string[]): { path: string; hashes: string[] } {
  const path = tmp()
  git(path, 'init', '-q', '-b', 'main')
  if (origin) git(path, 'remote', 'add', 'origin', origin)
  const hashes = messages.map((m) => {
    git(path, 'commit', '-q', '--allow-empty', '-m', m)
    return git(path, 'rev-parse', 'HEAD').trim()
  })
  projects.push({ id, path })
  mkdirSync(home, { recursive: true })
  writeFileSync(join(home, 'repos.json'), JSON.stringify({ repos: projects }))
  return { path, hashes }
}
let projects: { id: string; path: string }[] = []
beforeEach(() => void (projects = []))
const found = (c: PodChange) => (c && 'images' in c ? c.found : undefined)
/** A commit's short hash with both a letter and a digit, as a tag needs. */
const short = (hash: string): string => {
  for (let n = 7; n <= 40; n++) if (/\d/.test(hash.slice(0, n)) && /[a-f]/.test(hash.slice(0, n))) return hash.slice(0, n)
  throw new Error('no letter or digit')
}

it('what the last deployment changed', () => {
  // By its revision, not by its place nor its time.
  expect(said([version(10, 'r.io:5000/shop/api:1.3'), version(2, 'r.io:5000/shop/api:1.1'), version(9, 'r.io:5000/shop/api:1.2')])).toEqual({ at: at(10), back: false, other: false, images: [{ name: 'api', from: '1.2', to: '1.3' }] })
  expect(said([version(1, 'api:1'), version(2, 'api:2'), version(7, 'web:7', { of: 'web' }), version(8, 'api:8', { kind: 'Rollout' })])!.images).toEqual([{ name: 'api', from: '1', to: '2' }])
  // Back to an earlier one: its set is older than the one it takes the place of.
  expect(said([version(3, 'api:1', { created: at(1) }), version(2, 'api:2')])).toMatchObject({ back: true })
  // What else is in it, whatever its order; a restart changes nothing.
  const env = { containers: [{ name: 'app', image: 'api:1', env: [{ name: 'A', value: '1' }], ports: [] }] }
  const turned = { containers: [{ ports: [], env: [{ value: '1', name: 'A' }], image: 'api:1', name: 'app' }] }
  expect(said([version(1, '', { spec: env }), version(2, '', { spec: turned, template: { metadata: { labels: { app: 'api', 'pod-template-hash': 'z' }, annotations: { 'kubectl.kubernetes.io/restartedAt': 'x' } } } })])).toMatchObject({ other: false, images: [] })
  expect(said([version(1, '', { spec: env }), version(2, 'api:1')])).toMatchObject({ other: true, images: [] })
  for (const metadata of [{ labels: { app: 'web' } }, { labels: { app: 'api' }, annotations: { a: 'b' } }]) expect(said([version(1, 'api:1'), version(2, 'api:1', { template: { metadata } })])).toMatchObject({ other: true })
  expect(said([version(1, 'api:1', { template: { metadata: undefined } }), version(2, 'api:1', { template: { metadata: undefined } })])).toMatchObject({ other: false })
  // The one that prepares, too; two containers of one image are one change, and one that comes or goes has one side.
  const two = (tag: string) => ({ initContainers: [{ name: 'migrate', image: `api:${tag}` }], containers: [{ name: 'app', image: `api:${tag}` }] })
  expect(said([version(1, '', { spec: two('1') }), version(2, '', { spec: two('2') })])).toMatchObject({ other: false, images: [{ name: 'api', from: '1', to: '2' }] })
  const side = { containers: [{ name: 'app', image: 'api:1' }, { name: 'side', image: 'proxy:3' }] }
  expect(said([version(1, 'api:1'), version(2, '', { spec: side })])).toMatchObject({ other: true, images: [{ name: 'proxy', from: '', to: '3' }] })
  expect(said([version(1, '', { spec: side }), version(2, 'api:1')])!.images).toEqual([{ name: 'proxy', from: '3', to: '' }])
  // One that is nobody's, or that has no number, is before any other; two of the same moment are no way back.
  const bare = version(1, 'api:0')
  delete bare.metadata.annotations
  const orphan = version(9, 'api:9')
  delete orphan.metadata.ownerReferences
  const shared = version(3, 'api:3', { created: at(2) })
  shared.metadata.ownerReferences!.push({ kind: 'Thing', name: 'x' })
  expect(said([orphan, bare, version(2, 'api:2')])!.images).toEqual([{ name: 'api', from: '0', to: '2' }])
  expect(said([version(2, 'api:2'), shared])).toMatchObject({ back: false, images: [{ from: '2', to: '3' }] })
  // The digest is what tells two of the same tag, or of none.
  const sum = (c: string): string => `sha256:${c.repeat(64)}`
  expect(said([version(1, `api:latest@${sum('a')}`), version(2, `api:latest@${sum('b')}`)])!.images).toEqual([{ name: 'api', from: 'a'.repeat(12), to: 'b'.repeat(12) }])
  expect(said([version(1, `api@${sum('a')}`), version(2, `api:2@${sum('b')}`)])!.images).toEqual([{ name: 'api', from: 'a'.repeat(12), to: '2' }])
  expect(said([version(1, 'api'), version(2, `api@${sum('b')}`)])!.images).toEqual([{ name: 'api', from: '', to: 'b'.repeat(12) }])
})

it('with nothing to compare it says so', async () => {
  expect(await boot([version(1, 'api:1'), version(1, 'web:1', { of: 'web' })]).change()).toEqual({ alone: true })
  expect(await boot([]).change()).toEqual({ alone: true })
  expect(await boot({ code: 1, stdout: '', stderr: 'replicasets is forbidden\n' }).change()).toEqual({ why: 'replicasets is forbidden' })
  expect(await boot({ code: 1, stdout: '', stderr: '' }).change()).toEqual({ why: 'other' })
  // Asked again by a press, it is asked; by itself, a cluster that opens a browser is not.
  let fails = true
  const { run } = boot([])
  const shy = vi.fn<Runner>(async (cmd, args, o) => {
    if (args[1] === 'view') return ok(JSON.stringify({ users: [{ user: { exec: { command: 'tsh' } } }], contexts: [] }))
    return args[1] === 'replicasets' && fails ? { code: 1, stdout: '', stderr: 'i/o timeout' } : run(cmd, args, o)
  })
  const again = createPodChange({ run: shy, gitlab: async () => undefined }).change
  expect(await again('shop', 'pay', 'Deployment/api', true)).toEqual({ why: 'i/o timeout' })
  fails = false
  expect(await again('shop', 'pay', 'Deployment/api', undefined)).toEqual({ why: 'i/o timeout' })
  expect(await again('shop', 'pay', 'Deployment/api', true)).toEqual({ alone: true })
  const { change, asked } = boot([])
  for (const of of ['StatefulSet/db', 'CronJob/night', 'Pod/one']) expect(await change(of)).toBeNull()
  expect(asked.filter((a) => a.startsWith('get'))).toEqual([])
  for (const bad of ['Deployment/', 'Deployment', 'Deployment/-x', 'Deployment/a/b', 'Deployment/A']) await expect(change(bad)).rejects.toThrow('not a pod')
  await change()
  expect(asked.at(-1)).toBe('get replicasets --namespace=pay -o json --context=shop --request-timeout=15s')
})

it('no value of a template leaves main', async () => {
  const loud = (n: number): ReplicaSet =>
    version(n, `api:${n}`, {
      template: { metadata: { labels: { l: `hush${n}` }, annotations: { a: `hush${n}` } } },
      spec: { volumes: [{ name: `hush${n}` }], containers: [{ name: 'app', image: `api:${n}`, env: [{ name: 'KEY', value: `hush${n}` }], args: [`hush${n}`] }] } as never
    })
  const c = await boot([loud(1), loud(2)]).change()
  expect(c).toEqual({ at: at(2), back: false, other: true, images: [{ name: 'api', from: '1', to: '2' }], found: 'nowhere' })
})

it('the changes between two versions', async () => {
  const { hashes, path } = project('store', 'https://github.com/acme/store.git', ['one', 'two', 'three', 'four'])
  const [one, , , four] = hashes as [string, string, string, string]
  project('other', '', ['x'])
  // A commit is recognised whatever the project is called.
  for (const tag of [(h: string) => h, short, (h: string) => `main-${short(h)}`, (h: string) => `1.0.${short(h)}`, (h: string) => `b_${short(h)}`])
    expect(found(await boot([version(1, `api:${tag(one)}`), version(2, `api:${tag(four)}@sha256:${'a'.repeat(64)}`)]).change())).toEqual({ project: 'store', commits: ['four', 'three', 'two'].map((title) => ({ title })), more: false })
  // A version, only where the image has the project's name: its own or its remote's.
  git(path, 'tag', 'v1.0', one)
  git(path, 'tag', '1.1', four)
  const tagged = async (name: string, from: string, to: string) => found(await boot([version(1, `r.io/x/${name}:${from}`), version(2, `r.io/x/${name}:${to}`)]).change())
  expect(await tagged('api', '1.0', '1.1')).toBe('nowhere')
  expect(await tagged('store', '1.0', '1.1')).toMatchObject({ project: 'store', commits: [{}, {}, {}] })
  expect(await tagged('store', 'v1.0', 'v1.1')).toMatchObject({ project: 'store' })
  const { path: shop } = project('shop-id', 'git@github.com:acme/shop.git', ['a', 'b'])
  git(shop, 'tag', '1', 'HEAD~1')
  git(shop, 'tag', '2')
  expect([await tagged('shop', '1', '2'), await tagged('shop-id', '1', '2')]).toEqual([1, 2].map(() => ({ project: 'shop-id', commits: [{ title: 'b' }], more: false })))
  // Only its own line of history, twenty at most.
  git(path, 'checkout', '-q', '-b', 'side', one)
  git(path, 'commit', '-q', '--allow-empty', '-m', 'aside')
  git(path, 'checkout', '-q', 'main')
  git(path, 'merge', '-q', '--no-ff', '-m', 'joined', 'side')
  git(path, 'tag', '1.2')
  expect(await tagged('store', '1.1', '1.2')).toEqual({ project: 'store', commits: [{ title: 'joined' }], more: false })
  for (let i = 0; i < 20; i++) git(path, 'commit', '-q', '--allow-empty', '-m', `n${i}`)
  git(path, 'tag', '1.3')
  expect(await tagged('store', '1.2', '1.3')).toMatchObject({ commits: { length: 20 }, more: false })
  const many = await tagged('store', '1.1', '1.3')
  expect(many).toMatchObject({ commits: { length: 20, 0: { title: 'n19' } }, more: true })
  // One that is not ahead has none; and with two images, or going back, nothing is looked up.
  expect(await tagged('store', '1.3', '1.1')).toEqual({ project: 'store', commits: [], more: false })
  const pair = (n: number) => ({ containers: [{ name: 'a', image: `store:1.${n}` }, { name: 'b', image: `proxy:${n}` }] })
  expect(await boot([version(1, '', { spec: pair(1) }), version(2, '', { spec: pair(2) })]).change()).not.toHaveProperty('found')
  expect(await boot([version(3, 'store:1.0', { created: at(1) }), version(2, 'store:1.1')]).change()).not.toHaveProperty('found')
  expect(await boot([version(1, 'store:1.0'), version(2, 'store:1.0', { spec: { hostname: 'x' } as never })]).change()).not.toHaveProperty('found')
  // One that comes with it does not count.
  const beside = { containers: [{ name: 'app', image: 'store:1.1' }, { name: 'side', image: 'proxy:3' }] }
  expect(found(await boot([version(1, 'store:1.0'), version(2, '', { spec: beside })]).change())).toMatchObject({ project: 'store' })
  const without = { containers: [{ name: 'app', image: 'store:1.0' }, { name: 'side', image: 'proxy:3' }] }
  expect(found(await boot([version(1, '', { spec: without }), version(2, 'store:1.1')]).change())).toMatchObject({ project: 'store' })
  // What git cannot say is nowhere; and it is never left waiting for a person.
  const mute = boot([version(1, 'store:1.0'), version(2, 'store:1.1')], { gitLog: { code: 128, stdout: '', stderr: 'bad' } })
  expect(found(await mute.change())).toBe('nowhere')
  for (const [cmd, , o] of mute.run.mock.calls) if (cmd === 'git') expect(o).toMatchObject({ timeoutMs: 10_000, env: { GIT_TERMINAL_PROMPT: '0' } })
})

it('what is only in one of two versions', async () => {
  const { path } = project('store', 'https://github.com/acme/store.git', ['base'])
  const commit = (m: string) => git(path, 'commit', '-q', '--allow-empty', '-m', m)
  git(path, 'checkout', '-q', '-b', 'live')
  commit('fix: in a hurry (#9)')
  git(path, 'tag', '1.0')
  git(path, 'checkout', '-q', 'main')
  commit('one (#1)')
  commit('two')
  git(path, 'tag', '1.1')
  const { left } = createPodChange({ run: boot([]).run, gitlab: async () => undefined })
  const ahead = { commits: [{ title: 'two' }, { title: 'one (#1)', url: 'https://github.com/acme/store/pull/1' }], more: false }
  const behind = { commits: [{ title: 'fix: in a hurry (#9)', url: 'https://github.com/acme/store/pull/9' }], more: false }
  expect(await left('r.io/store:1.1', 'other.io/store:1.0')).toEqual({ project: 'store', ahead, behind })
  expect(await left('store:1.0', 'store:1.1')).toEqual({ project: 'store', ahead: behind, behind: ahead })
  expect(await left('store:1.0', 'store:v1.0')).toEqual({ project: 'store', ahead: { commits: [], more: false }, behind: { commits: [], more: false } })
  for (let i = 0; i < 21; i++) commit(`n${i}`)
  git(path, 'tag', '1.2')
  expect(await left('store:1.2', 'store:1.1')).toMatchObject({ ahead: { commits: { length: 20 }, more: true } })
  for (const [from, to] of [['store:1.1', 'store:9'], ['store:-x', 'store:1.1'], [7, 'store:1.1'], ['store:1.1', undefined]]) expect(await left(from, to)).toBe('nowhere')
  // The window's two, in their order.
  const on = new Map<string, (...a: unknown[]) => unknown>()
  servePodChange({ handle: (c: string, f: never) => void on.set(c, f) } as never, boot([]).run, async () => undefined)
  expect(await on.get('atril:pods:left')!({}, 'store:1.1', 'store:1.0')).toEqual({ project: 'store', ahead, behind })
  // A version is a whole tag, of 128 characters at most: git has these, and they are not asked for.
  const long = 'a'.repeat(128)
  git(path, 'tag', long, '1.1')
  git(path, 'tag', `${long}a`, '1.1')
  git(path, 'tag', '1.1+b', '1.1')
  git(path, 'update-ref', 'refs/tags/-1', '1.1')
  expect(await left(`store:${long}`, 'store:1.0')).toEqual({ project: 'store', ahead, behind })
  for (const bad of [`${long}a`, '1.1+b', '-1']) for (const [from, to] of [[bad, '1.0'], ['1.0', bad]]) expect(await left(`store:${from}`, `store:${to}`)).toBe('nowhere')
  // With either way unread, nothing is said of the other.
  for (const ways of [0, 1]) {
    let logs = 0
    const inner = boot([]).run
    const broken: Runner = async (cmd, args, o) => (args.includes('log') && logs++ === ways ? { code: 1, stdout: '', stderr: 'bad' } : inner(cmd, args, o))
    expect(await createPodChange({ run: broken, gitlab: async () => undefined }).left('store:1.1', 'store:1.0')).toBe('nowhere')
  }
  // Two projects with both versions, and it is not known which.
  project('copy', 'https://github.com/acme/store.git', ['base'])
  const copy = projects.at(-1)!.path
  git(copy, 'tag', '1.0')
  git(copy, 'tag', '1.1')
  git(copy, 'remote', 'set-url', 'origin', 'https://github.com/acme/store.git')
  expect(await left('store:1.1', 'store:1.0')).toBe('nowhere')
})

it('each change with its MR', async () => {
  const messages = ['base', 'Merge pull request #17 from acme/x\n\nThe days off', 'feat: totals (#18)', "Merge branch 'x' into 'main'\n\nThe price\n\nSee merge request acme/api!19", 'by hand, see #3', 'Merge branch y', 'undo Merge pull request #4\n\nNot it', 'feat (#5) again\n\nSee merge request acme/api!6 first\nand See merge request acme/api!7']
  const read = async (origin: string, site?: string) => {
    projects = []
    const { hashes } = project('p', origin, messages)
    const f = found(await boot([version(1, `api:${hashes[0]}`), version(2, `api:${hashes.at(-1)}`)], site ? { site } : {}).change())
    return f && f !== 'nowhere' ? f.commits.toReversed().map((c) => [c.title, c.url]) : f
  }
  const titles = ['The days off', 'feat: totals (#18)', 'The price', 'by hand, see #3', 'Merge branch y', 'undo Merge pull request #4', 'feat (#5) again']
  const none = titles.map((x) => [x, undefined])
  const hub = none.map((x, i) => (i < 2 ? [x[0], `https://github.com/acme/api/pull/${17 + i}`] : x))
  const lab = (site: string) => none.map((x, i) => (i === 2 ? [x[0], `${site}/acme/api/-/merge_requests/19`] : x))
  expect(await read('https://github.com/acme/api.git')).toEqual(hub)
  expect(await read('git@work:acme/api.git')).toEqual(hub)
  expect(await read('https://gitlab.com/acme/api.git')).toEqual(lab('https://gitlab.com'))
  expect(await read('https://gitlab.com/acme/api.git', 'https://git.acme.test')).toEqual(lab('https://gitlab.com'))
  expect(await read('git@git.acme.test:acme/api.git', 'https://git.acme.test')).toEqual(lab('https://git.acme.test'))
  expect(await read('git@git.acme.test:acme/api.git')).toEqual(none)
  expect(await read('')).toEqual(none)
})

it('a signed change keeps its title', async () => {
  const { path, hashes } = project('api', 'https://github.com/acme/api.git', ['one'])
  const raw = join(tmp(), 'commit')
  const [headers] = git(path, 'cat-file', 'commit', hashes[0]!).split('\n\n')
  writeFileSync(raw, `${headers}\nparent-of ${hashes[0]}\n`.replace(/^(tree .*)\n([^]*)parent-of (.*)\n$/, '$1\nparent $3\n$2') + 'gpgsig -----BEGIN PGP SIGNATURE-----\n \n x\n -----END PGP SIGNATURE-----\n\nfeat: signed (#5)\n')
  const signed = git(path, 'hash-object', '-t', 'commit', '-w', raw).trim()
  git(path, 'config', 'log.showSignature', 'true')
  const gpg = join(tmp(), 'gpg')
  writeFileSync(gpg, '#!/bin/sh\necho "gpg: Signature made today" >&2\nexit 1\n', { mode: 0o755 })
  git(path, 'config', 'gpg.program', gpg)
  expect(git(path, 'log', '-1', '--format=%s', signed).trim()).not.toBe('feat: signed (#5)')
  expect(found(await boot([version(1, `api:${hashes[0]}`), version(2, `api:${signed}`)]).change())).toMatchObject({ commits: [{ title: 'feat: signed (#5)', url: 'https://github.com/acme/api/pull/5' }] })
})

it('a version that is nowhere joins nothing', async () => {
  const { hashes, path } = project('api', '', ['one', 'two'])
  git(path, 'tag', '12345678', hashes[0]!)
  git(path, 'tag', 'abcdefab', hashes[1]!)
  const ask = async (from: string, to: string) => {
    const b = boot([version(1, `api${from}`), version(2, `api${to}`)])
    const f = found(await b.change())
    const refs = b.run.mock.calls.filter(([c]) => c === 'git').map(([, a]) => a.slice(2))
    expect(refs.flat().filter((a) => a.startsWith('-')).every((a) => ['--verify', '--quiet', '--first-parent', '--no-show-signature', '--max-count=21', '--format=%B%x00'].includes(a))).toBe(true)
    return { f, git: refs.length }
  }
  // Only digits, or only letters, is a name and no commit.
  expect((await ask(':12345678', ':abcdefab')).f).toMatchObject({ project: 'api' })
  for (const [from, to] of [[':1', ':2'], [':12345678', ':2'], [':1', ':abcdefab']] as const) expect((await ask(from, to)).f).toBe('nowhere')
  for (const bad of [':-x', ':.x', `:${'a'.repeat(129)}`, ':a b', '', ':a^b']) expect(await ask(bad, ':abcdefab')).toEqual({ f: 'nowhere', git: 0 })
  // Nor is it one for an image of another name; nor is a commit with something after it.
  const other = async (from: string, to: string) => found(await boot([version(1, `web:${from}`), version(2, `web:${to}`)]).change())
  const [a, b] = [short(hashes[0]!), short(hashes[1]!)]
  expect(await other(a, b)).toMatchObject({ project: 'api' })
  for (const [from, to] of [['12345678', b], [a, 'abcdefab'], [`${a}-rc`, b]] as const) expect(await other(from, to)).toBe('nowhere')
  // Only the `v` in front goes.
  git(path, 'tag', '1.0-re', hashes[0]!)
  expect((await ask(':1.0-rev', ':abcdefab')).f).toBe('nowhere')
  // In two projects, none; in one and a half, the whole one.
  const half = project('half', '', ['h'])
  git(half.path, 'fetch', '-q', path, hashes[0]!)
  const own = [`:${hashes[0]}`, `:${hashes[1]}`] as const
  expect((await ask(...own)).f).toMatchObject({ project: 'api' })
  git(half.path, 'fetch', '-q', path, 'main')
  expect((await ask(...own)).f).toBe('nowhere')
})

it('the task says what fell', async () => {
  const { hashes } = project('store', '', ['one', 'two'])
  const sets = [version(1, `api:${hashes[0]}`), version(2, `api:${hashes[1]}`)]
  const events = [{ message: 'pulled', lastTimestamp: at(1) }, { message: 'back-off', lastTimestamp: at(3) }]
  const told = await boot(sets, { events, log: ok('starting\nDB_PASSWORD=hush1 is wrong\n') }).brief('shop', 'pay', 'api-h2-x', 'Falta la clave token=hush2')
  expect(told).toEqual({
    project: 'store',
    text: `api-h2-x: Se reinicia sin parar\nshop · pay · ${at(2)}\napi: ${hashes[0]} → ${hashes[1]}\nFalta la clave token=<token>\n\nQué ha pasado\npulled\nback-off\n\nSus últimas líneas\nstarting\nDB_PASSWORD=<token> is wrong`
  })
  // The latest is what stays; the lines take what is left.
  const long = Array.from({ length: 40 }, (_, i) => `line ${i} ${'x'.repeat(90)}`)
  const cut = await boot(sets, { log: ok(long.join('\n')), events: Array.from({ length: 20 }, (_, i) => ({ message: `event ${i} ${'y'.repeat(90)}`, lastTimestamp: at(i) })) }).brief('shop', 'pay', 'api-h2-x', 'z'.repeat(5000))
  expect(cut.text.length).toBeLessThanOrEqual(2000)
  expect([/event 19 /.test(cut.text), /event 1 /.test(cut.text)]).toEqual([true, false])
  const lines = await boot(sets, { log: ok(long.join('\n')) }).brief('shop', 'pay', 'api-h2-x', undefined)
  expect([lines.text.length > 1800, lines.text.length <= 2000, lines.text.endsWith(long[39]!), lines.text.includes('line 1 '), lines.text.includes('Qué ha pasado')]).toEqual([true, true, true, false, false])
  // A line that is all of it is cut, and takes no other with it.
  const one = await boot(sets, { log: ok(`fatal\n${'x'.repeat(2500)}`), events: [{ message: 'first', lastTimestamp: at(1) }, { message: 'y'.repeat(900), lastTimestamp: at(2) }] }).brief('shop', 'pay', 'api-h2-x', undefined)
  expect(one.text.split('\n').slice(4)).toEqual(['Qué ha pasado', 'first', `${'y'.repeat(300)}…`, '', 'Sus últimas líneas', 'fatal', `${'x'.repeat(300)}…`])
  // The names are Atril's own words: only what others say is looked at for keys.
  const named = await boot([version(1, 'token-service:21.0'), version(2, 'token-service:22.0')]).brief('shop', 'pay', 'api-h2-x', undefined)
  expect(named.text).toContain('token-service: 21.0 → 22.0')
  // With nothing but the pod itself.
  const bare = await boot({ code: 1, stdout: '', stderr: 'forbidden' }, { log: { code: 1, stdout: '', stderr: 'no' } }).brief('shop', 'pay', 'api-h2-x', 7)
  expect(bare).toEqual({ text: `api-h2-x: Se reinicia sin parar\nshop · pay · ${at(2)}` })
  // What happened may not be had, and the lines are; and the other way round.
  const half = await boot(sets, { deaf: true, log: ok('only this') }).brief('shop', 'pay', 'api-h2-x', undefined)
  expect(half.text.split('\n').slice(4)).toEqual(['Sus últimas líneas', 'only this'])
  // Of what is not a Deployment there is nothing to compare; one that comes or goes has one side; nowhere is no project.
  expect((await boot(sets, { of: 'StatefulSet/api' }).brief('shop', 'pay', 'api-h2-x', undefined)).text).toBe(bare.text)
  const beside = { containers: [{ name: 'app', image: 'api:1' }, { name: 'side', image: 'proxy:3' }] }
  const comes = await boot([version(1, 'old:1', { spec: { containers: [{ name: 'gone', image: 'old:1' }, { name: 'app', image: 'api:1' }] } }), version(2, '', { spec: beside })]).brief('shop', 'pay', 'api-h2-x', undefined)
  expect(comes.text.split('\n').slice(2).toSorted()).toEqual(['old: 1 → —', 'proxy: — → 3'])
  expect(Object.keys(await boot([version(1, 'api:1'), version(2, 'api:2')]).brief('shop', 'pay', 'api-h2-x', undefined))).toEqual(['text'])
  // Full to the last character; one more and its first line goes. A line of all it may have is whole.
  const room = 2000 - bare.text.length - '\n\nSus últimas líneas'.length
  const rows = ['f'.repeat(room % 200 + 99), ...Array.from({ length: Math.floor(room / 200) - 1 }, () => 'l'.repeat(199)), 'e'.repeat(99)]
  const full = async (first: string) => (await boot({ code: 1, stdout: '', stderr: 'no' }, { log: ok([first, ...rows.slice(1)].join('\n')) }).brief('shop', 'pay', 'api-h2-x', undefined)).text
  const whole = await full(rows[0]!)
  expect([whole.length, whole.includes(rows[0]!)]).toEqual([2000, true])
  expect(await full(`${rows[0]!}f`)).not.toContain('f'.repeat(99))
  const edge = await boot({ code: 1, stdout: '', stderr: 'no' }, { log: ok('x'.repeat(300)) }).brief('shop', 'pay', 'api-h2-x', undefined)
  expect(edge.text.endsWith(`\n${'x'.repeat(300)}`)).toBe(true)
  const { run } = boot(sets)
  const shut: Runner = async (cmd, args, o) => (args[1] === 'pods' ? { code: 1, stdout: '', stderr: 'forbidden' } : run(cmd, args, o))
  await expect(createPodChange({ run: shut, gitlab: async () => undefined }).brief('shop', 'pay', 'api-h2-x', '')).rejects.toThrow('No he podido leer el pod.')
  await expect(boot(sets).brief('shop', 'pay', 'gone', '')).rejects.toThrow('No he podido leer el pod.')
  for (const bad of ['-x', 7]) await expect(boot(sets).brief('shop', 'pay', bad, '')).rejects.toThrow('not a pod')
})

it('the window asks both', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const { run } = boot([version(1, 'api:1')])
  servePodChange({ handle: (c: string, f: never) => void on.set(c, f) } as never, run, async () => undefined)
  expect(await on.get('atril:pods:change')!({}, 'shop', 'pay', 'Deployment/api')).toEqual({ alone: true })
  expect(await on.get('atril:pods:left')!({}, 'api:1', 'api:2')).toBe('nowhere')
  expect(await on.get('atril:pods:brief')!({}, 'shop', 'pay', 'api-h2-x', 'why')).toEqual({ text: `api-h2-x: Se reinicia sin parar\nshop · pay · ${at(2)}\nwhy` })
})
