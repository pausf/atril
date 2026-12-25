import { chmodSync, mkdirSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { CodeChange, WorkFile } from '../preload/api'
import { editFile, serveCode, workCode, workFile } from './code'
import { run, type Runner } from './run'
import { cleanTmp, git, tmp } from './test-helpers'
import { codeOf } from './workspaces'

afterEach(cleanTmp)

const put = (root: string, file: string, text: string | Buffer): void => writeFileSync(join(root, file), text)
function repo() {
  const path = tmp()
  git(path, 'init', '-q')
  mkdirSync(join(path, 'sub'))
  put(path, 'a.txt', 'uno\ndos\ntres\n')
  put(path, 'same.txt', 'igual\nsiempre')
  put(path, 'gone.txt', 'adiós\n')
  put(path, 'sub/x.txt', 'x\n')
  put(path, 'sub/y.txt', 'y\n')
  put(path, '.gitignore', '*.log\n')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'base')
  return { path, base: git(path, 'rev-parse', 'HEAD').trim() }
}
/** Runs for real, except the editor, and remembers what it ran. */
function spied(code = 0) {
  const calls: string[][] = []
  const runner: Runner = async (cmd, args, opts) => {
    calls.push([cmd, ...args])
    return cmd === 'open' ? { code, stdout: '', stderr: '' } : run(cmd, args, opts)
  }
  return { runner, calls, opened: () => calls.filter((c) => c[0] === 'open') }
}

describe('the code of a work', () => {
  it("a work's changed files and when each was written", async () => {
    const work = repo()
    put(work.path, 'a.txt', 'uno\nDOS\ntres\n')
    put(work.path, 'new.ts', 'a\nb\n')
    git(work.path, 'rm', '-q', 'gone.txt')
    mkdirSync(join(work.path, '.agents'))
    put(work.path, '.agents/p.md', 'p\n')
    utimesSync(join(work.path, 'a.txt'), 2000, 2000)
    utimesSync(join(work.path, 'new.ts'), 1000, 1000)

    const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
    serveCode({ handle: (name, fn) => void handlers.set(name, fn as never) }, async (id) => {
      if (typeof id !== 'string') throw new Error('not an id')
      return id === 'w1' ? work : null
    }, run)
    const ask = (name: string, ...args: unknown[]): Promise<unknown> => handlers.get(`atril:code:${name}`)!(null, ...args)
    expect(await ask('list', 'w1')).toStrictEqual([
      { path: 'a.txt', status: 'M', added: 1, removed: 1, at: 2_000_000 },
      { path: 'gone.txt', status: 'D', added: 0, removed: 1 },
      { path: 'new.ts', status: 'A', added: 2, removed: 0, at: 1_000_000 }
    ] satisfies CodeChange[])
    // Nothing for a work main does not know, nor for a request that is not one.
    for (const id of ['w2', undefined, 7]) {
      expect(await ask('list', id)).toEqual([])
      expect(await ask('file', id, 'a.txt')).toBeNull()
      expect(await ask('edit', id, 'a.txt')).toBe(false)
    }
    expect(((await ask('file', 'w1', 'a.txt')) as WorkFile).lines).toHaveLength(4)
    for (const file of [undefined, '', 7]) {
      expect(await ask('file', 'w1', file)).toBeNull()
      expect(await ask('edit', 'w1', file)).toBe(false)
    }
    // Another base is another list.
    git(work.path, 'add', 'a.txt')
    git(work.path, 'commit', '-q', '-m', 'DOS')
    const names = async (base: string): Promise<string[]> => (await workCode({ ...work, base }, run)).map((f) => f.path)
    expect([await names(work.base), await names('HEAD')]).toEqual([['a.txt', 'gone.txt', 'new.ts'], ['new.ts']])

    process.env['ATRIL_HOME'] = tmp()
    process.env['ATRIL_TMUX_SOCKET'] = 'atril-code-test'
    put(process.env['ATRIL_HOME'], 'workspaces.json', JSON.stringify({ workspaces: [{ id: 'w1', repoId: 'shop', branch: 'main', mode: 'in-place', path: work.path, baseCommit: work.base, agent: 'claude', session: 'atril-w1', paneId: '%1', createdAt: 1 }] }))
    expect([await codeOf('w1'), await codeOf('w2')]).toEqual([work, null])
    delete process.env['ATRIL_HOME']
    delete process.env['ATRIL_TMUX_SOCKET']
  })

  it('one file is read whole with its changes', async () => {
    const work = repo()
    put(work.path, 'a.txt', 'uno\nDOS\ntres\n')
    expect(await workFile(work, 'a.txt', run)).toEqual({
      path: 'a.txt',
      lines: [
        { kind: 'context', old: 1, new: 1, text: 'uno' },
        { kind: 'removed', old: 2, text: 'dos' },
        { kind: 'added', new: 2, text: 'DOS' },
        { kind: 'context', old: 3, new: 3, text: 'tres' }
      ]
    })
    // Unchanged, with no newline at its end.
    expect(await workFile(work, 'same.txt', run)).toEqual({ path: 'same.txt', lines: [{ kind: 'context', old: 1, new: 1, text: 'igual' }, { kind: 'context', old: 2, new: 2, text: 'siempre' }] })
    put(work.path, 'new.ts', 'a\nb\n')
    expect(await workFile(work, 'new.ts', run)).toEqual({ path: 'new.ts', lines: [{ kind: 'added', new: 1, text: 'a' }, { kind: 'added', new: 2, text: 'b' }] })
    // Deleted, told to git or not.
    const gone: WorkFile = { path: 'gone.txt', lines: [{ kind: 'removed', old: 1, text: 'adiós' }] }
    rmSync(join(work.path, 'gone.txt'))
    expect(await workFile(work, 'gone.txt', run)).toEqual(gone)
    git(work.path, 'rm', '-q', 'gone.txt')
    expect(await workFile(work, 'gone.txt', run)).toEqual(gone)

    put(work.path, 'pic', Buffer.from([1, 0, 2]))
    expect(await workFile(work, 'pic', run)).toEqual({ path: 'pic', lines: [], binary: true })
    git(work.path, 'add', 'pic')
    expect(await workFile(work, 'pic', run)).toEqual({ path: 'pic', lines: [], binary: true })
    const line = 'x'.repeat(1023) + '\n'
    put(work.path, 'fits.txt', line.repeat(1024))
    expect((await workFile(work, 'fits.txt', run))?.lines).toHaveLength(1024)
    put(work.path, 'big.txt', line.repeat(1024) + 'x')
    expect(await workFile(work, 'big.txt', run)).toEqual({ path: 'big.txt', lines: [], cut: true })
    // Under it alone, over it with what it lost.
    put(work.path, 'a.txt', line.repeat(700))
    git(work.path, 'add', 'a.txt')
    git(work.path, 'commit', '-q', '-m', 'long')
    const later = { ...work, base: git(work.path, 'rev-parse', 'HEAD').trim() }
    put(work.path, 'a.txt', line.replaceAll('x', 'y').repeat(700))
    expect(await workFile(later, 'a.txt', run)).toEqual({ path: 'a.txt', lines: [], cut: true })

    // A diff program of the person's is not run.
    put(work.path, 'spy.sh', '#!/bin/sh\ntouch ran\n')
    chmodSync(join(work.path, 'spy.sh'), 0o755)
    git(work.path, 'config', 'diff.external', join(work.path, 'spy.sh'))
    git(work.path, 'config', 'diff.noprefix', 'true')
    git(work.path, 'config', 'diff.spy.textconv', join(work.path, 'spy.sh'))
    put(work.path, '.gitattributes', '*.txt diff=spy\n')
    put(work.path, 'same.txt', 'otro\n')
    expect((await workFile(work, 'same.txt', run))?.lines).toHaveLength(3)
    expect(await workFile(work, 'ran', run)).toBeNull()

    // Names git writes in its own way, and the same file with other permissions.
    const odd = ['diseño.ts', 'mi archivo.ts', 'con "comillas".ts', 'dise\u006e\u0303o.ts']
    for (const name of odd) put(work.path, name, 'antes\n')
    put(work.path, 'run.sh', 'igual\n')
    put(work.path, 'empty', '')
    git(work.path, 'add', '.')
    git(work.path, 'commit', '-q', '-m', 'names')
    const named = { ...work, base: git(work.path, 'rev-parse', 'HEAD').trim() }
    for (const name of odd) put(work.path, name, 'ahora\n')
    for (const f of await workCode(named, run)) expect((await workFile(named, f.path, run))?.lines.map((l) => l.kind), f.path).toEqual(['removed', 'added'])
    chmodSync(join(work.path, 'run.sh'), 0o755)
    expect(await workFile(named, 'run.sh', run)).toEqual({ path: 'run.sh', lines: [{ kind: 'context', old: 1, new: 1, text: 'igual' }] })
    expect(await workFile(named, 'empty', run)).toEqual({ path: 'empty', lines: [] })
    // A text that says it is binary is a text.
    put(work.path, 'run.sh', 'igual\nBinary files a and b differ\n')
    expect((await workFile(named, 'run.sh', run))?.lines).toHaveLength(2)

    // Deleted: a binary one, an empty one, and one whose name says «Binary files».
    put(work.path, 'pic', Buffer.from([1, 0, 2]))
    put(work.path, 'Binary files .txt', 'antes\n')
    git(work.path, 'add', '-f', '.')
    git(work.path, 'commit', '-q', '-m', 'pic')
    const last = { ...work, base: git(work.path, 'rev-parse', 'HEAD').trim() }
    for (const name of ['pic', 'empty', 'Binary files .txt']) rmSync(join(work.path, name))
    expect(await workFile(last, 'pic', run)).toEqual({ path: 'pic', lines: [], binary: true })
    expect(await workFile(last, 'empty', run)).toEqual({ path: 'empty', lines: [] })
    expect((await workFile(last, 'Binary files .txt', run))?.lines).toHaveLength(1)
  })

  it('a path git does not list is never read', async () => {
    const work = repo()
    const out = tmp()
    put(out, 'x.txt', 'de fuera\n')
    put(out, 'z.txt', 'de fuera\n')
    put(work.path, 'k.log', 'clave\n')
    symlinkSync(join(out, 'x.txt'), join(work.path, 'link.txt'))
    git(work.path, 'add', 'link.txt')
    const none = async (file: string): Promise<void> => {
      const { runner, calls } = spied()
      expect(await workFile(work, file, runner), file).toBeNull()
      expect(await editFile(work, file, runner), file).toBe(false)
      expect(calls.some((c) => c[0] === 'open')).toBe(false)
    }
    for (const file of ['k.log', 'link.txt', 'sub', '.', join(out, 'x.txt'), '../x', 'sub/../a.txt', '.git/config', 'nada.txt', 'a.txt/b', '*.txt']) await none(file)
    // Its folder becomes a link to another place: what git remembers of it may show, what is there never.
    renameSync(join(work.path, 'sub'), join(work.path, 'old'))
    symlinkSync(out, join(work.path, 'sub'))
    await none('sub/x.txt')
    await none('sub/z.txt')
    expect(JSON.stringify(await workFile(work, 'sub/y.txt', run))).not.toContain('de fuera')
    // The name of a deleted folder is not a file.
    rmSync(join(work.path, 'sub'))
    await none('sub')
    // A file where the folder was: what it held is deleted. A link to itself is no deletion.
    put(work.path, 'sub', 'ya no es carpeta\n')
    expect((await workFile(work, 'sub/x.txt', run))?.lines).toEqual([{ kind: 'removed', old: 1, text: 'x' }])
    rmSync(join(work.path, 'a.txt'))
    symlinkSync('a.txt', join(work.path, 'a.txt'))
    await none('a.txt')
  })

  it('the editor opens only what the tab can show', async () => {
    const work = repo()
    const { runner, opened } = spied()
    expect(await editFile(work, 'a.txt', runner)).toBe(true)
    expect(opened()).toEqual([['open', '-t', expect.stringMatching(/^\/.*\/a\.txt$/)]])
    rmSync(join(work.path, 'gone.txt'))
    expect(await editFile(work, 'gone.txt', runner)).toBe(false)
    expect(opened()).toHaveLength(1)
    expect(await editFile(work, 'a.txt', spied(1).runner)).toBe(false)
  })
})
