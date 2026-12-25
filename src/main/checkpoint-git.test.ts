import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { checkpoint as keep, checkpoints, goBack } from '../../resources/checkpoint.mjs'
import { run, type Runner, type RunResult } from './run'
import { cleanTmp, git, tmp } from './test-helpers'

/** Its own five seconds are for a person waiting; here a busy Mac is no failure. */
const checkpoint = (path: string, by: Runner, now: number, ms = 30_000): ReturnType<typeof keep> => keep(path, by, now, ms)

let repo: string
let temp: string
const put = (file: string, text = `${file}\n`): void => {
  mkdirSync(dirname(join(repo, file)), { recursive: true })
  writeFileSync(join(repo, file), text)
}
const read = (file: string): string => readFileSync(join(repo, file), 'utf8')
/** Looks, then goes with what it saw. */
const move = async (name: string, by: Runner = run) => {
  const seen = await goBack(repo, by, name)
  return 'seen' in seen ? goBack(repo, by, name, seen.seen) : seen
}
const failed = (stderr: string, code = 128): RunResult => ({ code, stdout: '', stderr })

beforeEach(() => {
  repo = tmp()
  temp = tmp()
  vi.stubEnv('TMPDIR', temp)
  git(repo, 'init', '-q', '-b', 'main')
  put('.gitignore', '*.env\n')
  put('a.txt', 'one\n')
  git(repo, 'add', '-A')
  git(repo, 'commit', '-qm', 'init')
})
afterEach(() => {
  // Whatever was done, and however it ended.
  expect(readdirSync(temp)).toEqual([])
  vi.unstubAllEnvs()
  cleanTmp()
})

it("none of the repo's hooks runs, going or coming back", async () => {
  for (const hook of ['post-index-change', 'reference-transaction', 'post-checkout']) {
    put(`.git/hooks/${hook}`, `#!/bin/sh\necho ${hook} >> "${repo}/.git/ran"\n`)
    chmodSync(join(repo, '.git/hooks', hook), 0o755)
  }
  await checkpoint(repo, run, 1)
  put('a.txt', 'two\n')
  expect(await move('1')).toMatchObject({ files: [{ path: 'a.txt' }] })
  expect(existsSync(join(repo, '.git/ran'))).toBe(false)
})

it('with no time left git is not even asked, and what it says is told', async () => {
  const asked: Runner = vi.fn(run)
  const now = vi.spyOn(Date, 'now').mockReturnValue(5)
  await expect(checkpoint(repo, asked, 1, 0)).rejects.toThrow('git took too long')
  now.mockRestore()
  expect(asked).not.toHaveBeenCalled()
  await expect(checkpoints(repo, async () => failed('fatal: no\n'))).rejects.toThrow(/^fatal: no$/)
  await expect(checkpoints(repo, async () => failed('', 3))).rejects.toThrow('git for-each-ref: 3')
})

it('a folder with no index yet is kept, and one whose index cannot be read is not', async () => {
  const index = join(repo, '.git/index')
  chmodSync(index, 0)
  await expect(checkpoint(repo, run, 1)).rejects.toThrow('EACCES')
  rmSync(index)
  await checkpoint(repo, run, 2)
  expect(git(repo, 'ls-tree', '-r', '--name-only', 'refs/worktree/atril/2').split('\n')).toEqual(['.gitignore', 'a.txt', ''])
})

it('what can be undone is what came after the last message, newest first', async () => {
  const tree = git(repo, 'rev-parse', 'HEAD^{tree}').trim()
  for (const name of ['5', 'undo-5', 'undo-10', 'undo-20', 'undo-4']) git(repo, 'update-ref', `refs/worktree/atril/${name}`, tree)
  expect(await checkpoints(repo, run)).toEqual({ at: [5], undo: ['undo-20', 'undo-10'] })
})

it('the first move can be undone also when the files of now are those of a message', async () => {
  await checkpoint(repo, run, 1)
  put('a.txt', 'two\n')
  await checkpoint(repo, run, 2)
  await move('1')
  expect(read('a.txt')).toBe('one\n')
  const { undo } = await checkpoints(repo, run)
  expect(undo).toHaveLength(1)
  await move(undo[0]!)
  expect(read('a.txt')).toBe('two\n')
})

it('what cannot be looked into is in the way, as what git ignores inside a folder is', async () => {
  put('sub/deep.txt')
  put('far/in/deep.txt')
  put('gone.txt')
  await checkpoint(repo, run, 1)
  rmSync(join(repo, 'gone.txt'))
  put('gone.txt/in/mine.env', 'mine\n')
  expect(await goBack(repo, run, '1')).toEqual({ why: 'way', file: 'gone.txt' })
  rmSync(join(repo, 'gone.txt'), { recursive: true })
  const closed = async (dir: string) => {
    chmodSync(join(repo, dir), 0)
    const r = await goBack(repo, run, '1')
    chmodSync(join(repo, dir), 0o755)
    return r
  }
  expect(await closed('sub')).toEqual({ why: 'way', file: 'sub/deep.txt' })
  expect(await closed('far')).toEqual({ why: 'way', file: 'far/in' })
})

it('a file added in spite of being ignored comes back alone, whatever its name', async () => {
  put(':!x.env')
  git(repo, 'add', '-f', ':(literal):!x.env')
  await checkpoint(repo, run, 1)
  rmSync(join(repo, ':!x.env'))
  git(repo, 'rm', '-q', '--cached', ':(literal):!x.env')
  put('xy.env')
  await move('1')
  expect(git(repo, 'ls-files').split('\n')).toEqual(['.gitignore', ':!x.env', 'a.txt', ''])
})

it('what was staged is let go, though git is busy for a moment, and a git that stays busy is no failure', async () => {
  let resets = 0
  let refuse = 0
  const codes: number[] = []
  const busy: Runner = async (cmd, args, opts) => {
    const r = args.includes('reset') && resets++ < refuse ? failed('index.lock') : await run(cmd, args, opts)
    if (!args.includes('check-ignore')) codes.push(r.code)
    return r
  }
  const staged = async (message: number): Promise<string> => {
    await checkpoint(repo, run, message)
    put('a.txt', `${message}\n`)
    git(repo, 'add', '-A')
    resets = 0
    expect(await move(String(message), busy)).toMatchObject({ files: [{ path: 'a.txt' }] })
    expect(read('a.txt')).toBe('one\n')
    return git(repo, 'diff', '--cached', '--name-only').trim()
  }
  expect(await staged(1)).toBe('')
  expect([resets, codes.every((c) => c === 0)]).toEqual([1, true])
  refuse = 1
  expect(await staged(2)).toBe('')
  refuse = 9
  expect(await staged(3)).toBe('a.txt')
})

it('git failing before it moves anything is a failure, and leaves nothing to undo', async () => {
  await checkpoint(repo, run, 1)
  put('a.txt', 'two\n')
  const no: Runner = async (cmd, args, opts) => (args.includes('read-tree') ? failed('no') : run(cmd, args, opts))
  expect(await move('1', no)).toEqual({ why: 'failed', detail: 'no' })
  expect((await checkpoints(repo, run)).undo).toEqual([])
  expect(read('a.txt')).toBe('two\n')
})

it('what git ignored then is spared, and a git that cannot say what it ignores moves nothing', async () => {
  await checkpoint(repo, run, 1)
  put('mine.env', 'mine\n')
  put(':!mine.env', 'mine\n')
  put('.gitignore', '')
  const broken: Runner = async (cmd, args, opts) => (args.includes('check-ignore') ? failed('no rules') : run(cmd, args, opts))
  await expect(goBack(repo, broken, '1')).rejects.toThrow('no rules')
  expect(await move('1')).toMatchObject({ files: [{ path: '.gitignore', how: 'changed' }] })
  expect([read('mine.env'), read(':!mine.env')]).toEqual(['mine\n', 'mine\n'])
})
