import type { RepoView } from '../preload/api'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addRepoByPath, detectMode, listRepos, registerRepo, relocateRepo, rememberRepo, removeRepo, setCarry, setOverride, suggestCarry } from './repos'
import { run, type Runner } from './run'

const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-repos-')))
  made.push(d)
  return d
}
const git = (cwd: string, ...args: string[]): void => {
  execFileSync('git', args, {
    cwd,
    stdio: 'ignore',
    env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
  })
}
const put = (root: string, rel: string): void => {
  mkdirSync(dirname(join(root, rel)), { recursive: true })
  writeFileSync(join(root, rel), 'x')
}
/**
 * Real repo with one commit; `ignore` goes into .gitignore and `files` are created on disk.
 * `tracked` files are committed: git --directory collapses a folder holding only ignored files
 * into one entry, so a fixture needs a tracked sibling to get the entry a real checkout prints.
 */
function makeRepo(ignore: string[], files: string[], tracked: string[] = []): string {
  const root = tmp()
  git(root, 'init', '-q')
  for (const t of ['a.txt', ...tracked]) put(root, t)
  writeFileSync(join(root, '.gitignore'), ignore.join('\n') + '\n')
  git(root, 'add', '.')
  git(root, 'commit', '-q', '-m', 'init')
  for (const f of files) put(root, f)
  return root
}

const NOISE = ['node_modules/', '.DS_Store', '*.log']
const NOISE_FILES = ['node_modules/x', '.DS_Store', 'debug.log']

let prevHome: string | undefined
beforeEach(() => {
  prevHome = process.env['ATRIL_HOME']
  process.env['ATRIL_HOME'] = tmp()
})
afterEach(() => {
  if (prevHome === undefined) delete process.env['ATRIL_HOME']
  else process.env['ATRIL_HOME'] = prevHome
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('repos', () => {
  it('chooses worktree when no signal', async () => {
    // Ignored folders such as build output or tool caches are not a signal: only files are.
    const root = makeRepo([...NOISE, 'out/', '.claude/'], [...NOISE_FILES, 'out/main.js', '.claude/x.json'])
    const d = await detectMode(root, run)
    expect(d.mode).toBe('worktree')
    expect(d.reason).toContain('ninguna señal')
  })

  it('an ignored file never chooses in-place', async () => {
    const root = makeRepo([...NOISE, 'web/config.local', '.env'], [...NOISE_FILES, 'web/config.local', '.env'], ['web/index.html'])
    const d = await detectMode(root, run)
    expect(d.mode).toBe('worktree')
    expect(d.reason).not.toContain('config.local')
  })

  it('a media file ignored by pattern leaves the repo in worktree', async () => {
    const root = makeRepo(['caso-*'], ['caso-1-stripe.gif'])
    const d = await detectMode(root, run)
    expect(d.mode).toBe('worktree')
    expect(d.reason).toBe('ninguna señal: cada trabajo en su propio worktree')
  })

  it('heavy dependencies still win beside an ignored file', async () => {
    const root = makeRepo([...NOISE, 'caso-*'], ['packages/a/node_modules/x', 'caso-1-stripe.gif'], ['packages/a/index.js'])
    const fakeDu: Runner = (cmd, args, opts) =>
      cmd === 'du'
        ? Promise.resolve({ code: 0, stdout: `${3 * 1024 * 1024}\t${args[args.length - 1]}\n`, stderr: '' })
        : run(cmd, args, opts)
    const d = await detectMode(root, fakeDu)
    expect(d.mode).toBe('in-place')
    expect(d.reason).toContain('node_modules y vendor pesan')
    expect(d.reason).not.toContain('caso-1')
  })

  it('chooses in-place when dependencies are heavy', async () => {
    const root = makeRepo(NOISE, ['packages/a/node_modules/x'], ['packages/a/index.js'])
    const calls: string[][] = []
    const fakeDu: Runner = (cmd, args, opts) => {
      if (cmd !== 'du') return run(cmd, args, opts)
      calls.push(args)
      return Promise.resolve({ code: 0, stdout: `${3 * 1024 * 1024}\t${args[args.length - 1]}\n`, stderr: '' })
    }
    const d = await detectMode(root, fakeDu)
    expect(calls).toHaveLength(1)
    expect(d.mode).toBe('in-place')
    expect(d.reason).toContain('node_modules y vendor pesan')
  })

  it('person override wins over detection', async () => {
    const root = makeRepo(NOISE, NOISE_FILES)
    const added = await registerRepo(root, run)
    if (!('repo' in added)) throw new Error('register failed')
    expect(added.repo.mode).toBe('worktree')

    await setOverride(added.repo.id, 'in-place')

    // a fresh call re-reads repos.json from disk, as a restart would
    const after = (await listRepos(run) as RepoView[])[0]!
    expect(after.mode).toBe('in-place')
    expect(after.reason).toBe('elegido por ti')
  })

  it('each repo says where its origin is, to be compared with an MR', async () => {
    const root = makeRepo(NOISE, [])
    await registerRepo(root, run, { id: 'shop' })
    const origin = async () => ((await listRepos(run)) as RepoView[])[0]!.origin
    expect(await origin()).toBeUndefined()
    execFileSync('git', ['-C', root, 'remote', 'add', 'origin', 'https://GitHub.com/Acme/Shop-Web.git'])
    expect(await origin()).toBe('github.com/acme/shop-web')
  })

  it('each repo says whether its folder is there and is git', async () => {
    const ok = makeRepo(NOISE, [])
    const gone = makeRepo(NOISE, [])
    const plain = makeRepo(NOISE, [])
    for (const [id, path] of [['ok', ok], ['gone', gone], ['plain', plain]] as const) await registerRepo(path, run, { id })
    rmSync(gone, { recursive: true, force: true })
    rmSync(join(plain, '.git'), { recursive: true, force: true })

    const health = async (runner: Runner) => Object.fromEntries((await listRepos(runner) as RepoView[]).map((r) => [r.id, r.health]))
    expect(await health(run)).toEqual({ ok: 'ok', gone: 'missing', plain: 'not-git' })

    // A git that cannot run says nothing about the folder (W156 says it when git is used).
    const xcode: Runner = (cmd, args, opts) =>
      cmd === 'git' ? Promise.resolve({ code: 1, stdout: '', stderr: 'xcode-select: note: No developer tools were found, requesting install.' }) : run(cmd, args, opts)
    expect(await health(xcode)).toEqual({ ok: 'ok', gone: 'missing', plain: 'ok' })
  })

  it('removing a repo forgets it and never touches the folder', async () => {
    const home = process.env['ATRIL_HOME']!
    const root = makeRepo(NOISE, [])
    const other = makeRepo(NOISE, [])
    await registerRepo(root, run, { id: 'shop' })
    await registerRepo(other, run, { id: 'cms' })
    git(root, 'branch', 'feat/keep')
    await rememberRepo('PF|', 'shop')
    const file = join(home, 'repos.json')

    // A work of that repo is open: nothing changes.
    const workspaces = join(home, 'workspaces.json')
    writeFileSync(workspaces, JSON.stringify({ workspaces: [{ id: 'w1', repoId: 'shop', path: '/x', branch: 'b', session: 's' }] }))
    const before = readFileSync(file, 'utf8')
    expect(await removeRepo('shop')).toEqual({ error: 'shop tiene trabajos abiertos: ciérralos antes.' })
    expect(readFileSync(file, 'utf8')).toBe(before)

    // workspaces.json damaged: W144's sentence, nothing changes.
    writeFileSync(workspaces, '{')
    const damaged = await removeRepo('shop')
    expect('error' in damaged && damaged.error).toBe('No puedo leer workspaces.json: está dañado. No abro ni cierro trabajos hasta que se arregle.')
    expect(readFileSync(file, 'utf8')).toBe(before)

    writeFileSync(workspaces, JSON.stringify({ workspaces: [] }))
    expect(await removeRepo('shop')).toEqual({ ok: true })
    expect((await listRepos(run) as RepoView[]).map((r) => r.id)).toEqual(['cms'])
    expect(existsSync(join(root, 'a.txt'))).toBe(true)
    expect(execFileSync('git', ['-C', root, 'branch', '--list', 'feat/keep'], { encoding: 'utf8' })).toContain('feat/keep')
    expect(JSON.parse(readFileSync(file, 'utf8')).jiraRepos).toEqual({ 'PF|': 'shop' })
  })

  it('a repo can be pointed at its new folder', async () => {
    const root = makeRepo(NOISE, [], ['sub/x.txt'])
    const other = makeRepo(NOISE, [])
    await registerRepo(root, run, { id: 'shop' })
    await registerRepo(other, run, { id: 'cms' })
    await setOverride('shop', 'in-place')
    const file = join(process.env['ATRIL_HOME']!, 'repos.json')
    const moved = join(tmp(), 'moved')
    renameSync(root, moved)

    // Cancelled, not git, or already another repo: nothing changes.
    const before = readFileSync(file, 'utf8')
    expect(await relocateRepo('shop', async () => null, run)).toBeNull()
    expect(await relocateRepo('shop', async () => tmp(), run)).toEqual({ error: 'Esa carpeta no es un repositorio git.' })
    expect(await relocateRepo('shop', async () => other, run)).toEqual({ error: 'Esa carpeta ya es el repo cms.' })
    expect(readFileSync(file, 'utf8')).toBe(before)

    // A folder inside the repo stores its top level; id and mode stay.
    expect(await relocateRepo('shop', async () => join(moved, 'sub'), run)).toEqual({ ok: true })
    const shop = (await listRepos(run) as RepoView[]).find((r) => r.id === 'shop')!
    expect(shop).toMatchObject({ id: 'shop', path: moved, override: 'in-place', health: 'ok' })
  })

  describe('adding by a typed path', () => {
    const reposFile = (): string => join(process.env['ATRIL_HOME']!, 'repos.json')
    const never: Runner = async () => {
      throw new Error('git must not run')
    }
    let prevUserHome: string | undefined
    let home: string
    beforeEach(() => {
      prevUserHome = process.env['HOME']
      home = tmp()
      process.env['HOME'] = home
    })
    afterEach(() => {
      if (prevUserHome === undefined) delete process.env['HOME']
      else process.env['HOME'] = prevUserHome
    })
    const initAt = (dir: string): string => {
      mkdirSync(dir, { recursive: true })
      git(dir, 'init', '-q')
      return dir
    }

    it('a typed path is trimmed, ~ expanded and anything not absolute refused', async () => {
      const root = initAt(join(home, 'code', 'shop'))
      const added = await addRepoByPath('  ~/code/shop  ', run)
      expect(root.startsWith(home)).toBe(true)
      expect(added).toMatchObject({ repo: { id: 'shop', path: root }, path: root })

      const before = readFileSync(reposFile(), 'utf8')
      for (const text of ['code/shop', './shop', '~shop/code', '~other', '  rel/x ']) {
        const clean = text.trim()
        expect(await addRepoByPath(text, never)).toEqual({ error: 'bad-path', what: `${clean} no es una ruta completa: empieza por / o por ~/.`, detail: clean, fix: 'pick' })
      }
      // A lone ~ is the home itself: it expands, and the home is no repo.
      const lone = await addRepoByPath('~', run)
      expect(lone).toMatchObject({ error: 'bad-path', what: `${home} no es un repositorio git.`, fix: 'pick' })
      expect(readFileSync(reposFile(), 'utf8')).toBe(before)
    })

    it('a typed path that is not a folder is refused before git and writes nothing', async () => {
      const file = join(home, 'notes.txt')
      writeFileSync(file, 'x')
      const missing = join(home, 'nope')
      for (const raw of [undefined, null, 42, {}, '', '   ', '/x\0y']) {
        expect(await addRepoByPath(raw, never)).toEqual({ error: 'bad-path', what: 'Escribe antes la ruta de una carpeta.', detail: '', fix: 'pick' })
      }
      expect(await addRepoByPath(missing, never)).toEqual({ error: 'bad-path', what: `No hay ninguna carpeta en ${missing}.`, detail: missing, fix: 'pick' })
      // A path that goes through a file has no folder either.
      const through = join(file, 'x')
      expect(await addRepoByPath(through, never)).toEqual({ error: 'bad-path', what: `No hay ninguna carpeta en ${through}.`, detail: through, fix: 'pick' })
      expect(await addRepoByPath(file, never)).toEqual({ error: 'bad-path', what: `${file} es un archivo, no una carpeta.`, detail: file, fix: 'pick' })
      expect(existsSync(reposFile())).toBe(false)
    })

    it('a typed folder git cannot read is refused with its own fix and writes nothing', async () => {
      const plain = join(home, 'plain')
      mkdirSync(plain)
      const refused = await addRepoByPath(plain, run)
      expect(refused).toMatchObject({ error: 'bad-path', what: `${plain} no es un repositorio git.`, fix: 'pick' })
      expect((refused as { detail: string }).detail).toContain('not a git repository')

      const failing = (code: number, stderr: string): Runner => async () => ({ code, stdout: '', stderr })
      const broken = await addRepoByPath(plain, failing(127, 'env: git: No such file or directory'))
      expect(broken).toEqual({ error: 'bad-path', what: 'git no funciona en este Mac.', detail: 'env: git: No such file or directory', fix: 'git' })
      const xcode = 'xcode-select: note: No developer tools were found, requesting install.'
      expect(await addRepoByPath(plain, failing(1, xcode))).toEqual({ error: 'bad-path', what: 'git no funciona en este Mac.', detail: xcode, fix: 'git' })
      const unsafe = 'fatal: detected dubious ownership in repository at /x'
      expect(await addRepoByPath(plain, failing(128, unsafe))).toEqual({ error: 'bad-path', what: `git no ha podido leer ${plain}.`, detail: unsafe, fix: 'pick' })
      expect(existsSync(reposFile())).toBe(false)
    })

    it('a typed path registers the git top level like the picker does', async () => {
      const root = makeRepo(NOISE, [], ['sub/x.txt'])
      const sub = join(root, 'sub')
      const added = await addRepoByPath(sub, run)
      expect(added).toMatchObject({ repo: { path: root, health: 'ok' }, path: sub })

      // The same top level again: that repo comes back and nothing is written.
      const before = readFileSync(reposFile(), 'utf8')
      expect(await addRepoByPath(root, run)).toMatchObject({ repo: { path: root }, path: root })
      expect(readFileSync(reposFile(), 'utf8')).toBe(before)

      // Another folder with the same name: registerRepo's own answers, with the resolved path.
      const first = initAt(join(tmp(), 'shop'))
      const second = initAt(join(tmp(), 'shop'))
      expect(await addRepoByPath(first, run)).toMatchObject({ repo: { id: 'shop' } })
      expect(await addRepoByPath(second, run)).toEqual({ error: 'id-taken', suggested: 'shop-2', path: second })
      const odd = initAt(join(tmp(), '___'))
      expect(await addRepoByPath(odd, run)).toEqual({ error: 'invalid-id', path: odd })
    })
  })

  describe('carried files', () => {
    const saved = (): unknown => JSON.parse(readFileSync(join(process.env['ATRIL_HOME']!, 'repos.json'), 'utf8')).repos[0]

    it('a carry list is saved only when every entry is a plain path inside the repo', async () => {
      const root = makeRepo(['.env'], ['.env'])
      const added = await registerRepo(root, run)
      if (!('repo' in added)) throw new Error('register failed')
      const id = added.repo.id

      expect(await setCarry(id, ['.env', 'web/config.local', '.env'])).toEqual({ ok: true })
      expect(saved()).toEqual({ id, path: root, carry: ['.env', 'web/config.local'] })
      expect(((await listRepos(run)) as RepoView[])[0]!.carry).toEqual(['.env', 'web/config.local'])

      const before = readFileSync(join(process.env['ATRIL_HOME']!, 'repos.json'), 'utf8')
      const bad: [unknown, string][] = [
        [['/etc/passwd'], '/etc/passwd no es la ruta de un archivo dentro del repo.'],
        [['~/.ssh/id_rsa'], '~/.ssh/id_rsa no es la ruta de un archivo dentro del repo.'],
        [['../outside'], '../outside no es la ruta de un archivo dentro del repo.'],
        [['web/../../x'], 'web/../../x no es la ruta de un archivo dentro del repo.'],
        [['./.env'], './.env no es la ruta de un archivo dentro del repo.'],
        [['web//x'], 'web//x no es la ruta de un archivo dentro del repo.'],
        [['web/'], 'web/ no es la ruta de un archivo dentro del repo.'],
        [[''], ' no es la ruta de un archivo dentro del repo.'],
        [['a\0b'], 'a\0b no es la ruta de un archivo dentro del repo.'],
        [['x'.repeat(301)], `${'x'.repeat(301)} no es la ruta de un archivo dentro del repo.`],
        [['.env', 42], '42 no es la ruta de un archivo dentro del repo.'],
        ['.env', '.env no es la ruta de un archivo dentro del repo.'],
        [Array.from({ length: 21 }, (_, n) => `f${n}`), 'Como mucho 20 archivos.']
      ]
      for (const [files, error] of bad) {
        expect(await setCarry(id, files)).toEqual({ error })
        expect(readFileSync(join(process.env['ATRIL_HOME']!, 'repos.json'), 'utf8')).toBe(before)
      }
      expect(await setCarry(id, ['x'.repeat(300)])).toEqual({ ok: true })
      expect(await setCarry('nope', ['.env'])).toEqual({ error: 'No hay ningún repo «nope»' })

      expect(await setCarry(id, [])).toEqual({ ok: true })
      expect(saved()).toEqual({ id, path: root })
    })

    it('the mode override and the carry list never erase each other', async () => {
      const root = makeRepo([], [])
      const added = await registerRepo(root, run)
      if (!('repo' in added)) throw new Error('register failed')
      const id = added.repo.id
      await setCarry(id, ['.env'])
      await setOverride(id, 'in-place')
      expect(saved()).toEqual({ id, path: root, override: 'in-place', carry: ['.env'] })
      await setCarry(id, ['.env', 'b'])
      expect(saved()).toEqual({ id, path: root, override: 'in-place', carry: ['.env', 'b'] })
      await setOverride(id, null)
      expect(saved()).toEqual({ id, path: root, carry: ['.env', 'b'] })
    })

    it('suggested carry files are ignored files outside dependency and build folders', async () => {
      const deps = ['node_modules', 'vendor', 'dist', 'build', 'out', 'target', 'coverage', '.next', '.nuxt', '.svelte-kit', '.venv', 'venv', '__pycache__', '.cache', '.turbo', '.gradle', 'Pods', 'DerivedData']
      // A tracked sibling in each folder keeps git from collapsing it into one `dir/` entry.
      const inDeps = deps.map((d) => `app/${d}/conf.local`)
      const root = makeRepo(
        ['.env', '*.local', '.DS_Store', 'secretdir/', 'odd name.txt'],
        ['.env', 'web/config.local', '.DS_Store', 'web/.DS_Store', 'secretdir/a', 'odd name.txt', ...inDeps],
        ['web/index.html', ...deps.map((d) => `app/${d}/keep.txt`)]
      )
      const added = await registerRepo(root, run)
      if (!('repo' in added)) throw new Error('register failed')
      expect(await suggestCarry(added.repo.id, run)).toEqual(['.env', 'odd name.txt', 'web/config.local'])

      const many = makeRepo(['*.local'], Array.from({ length: 25 }, (_, n) => `c${String(n).padStart(2, '0')}.local`))
      const second = await registerRepo(many, run, { id: 'many' })
      if (!('repo' in second)) throw new Error('register failed')
      const list = (await suggestCarry('many', run)) as string[]
      expect(list).toHaveLength(20)
      expect(list[0]).toBe('c00.local')

      const broken: Runner = async () => ({ code: 128, stdout: '', stderr: 'fatal: boom' })
      expect(await suggestCarry('many', broken)).toEqual({ error: 'git no ha podido listar los archivos ignorados de many.', detail: 'fatal: boom' })
      expect(await suggestCarry('nope', run)).toEqual({ error: 'No hay ningún repo «nope»', detail: '' })
    })
  })
})
