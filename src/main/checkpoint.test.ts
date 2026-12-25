import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { checkpoint as keep, checkpoints, goBack } from '../../resources/checkpoint.mjs'
import type { BackList, BackResult, WorkspaceView } from '../preload/api'
import { home, hookCommand, kill, open, runHooks, say, setHook, SLEEP, until, useStatus } from '../../test/status-harness'
import { run, type Runner } from './run'
import { git } from './test-helpers'

/** Its own five seconds are for a person waiting; here a busy Mac is no failure. */
const checkpoint = (path: string, by: Runner, now: number, ms = 30_000): ReturnType<typeof keep> => keep(path, by, now, ms)

useStatus()

const put = (ws: { path: string }, file: string, text: string): void => {
  mkdirSync(join(ws.path, file, '..'), { recursive: true })
  writeFileSync(join(ws.path, file), text)
}
const read = (ws: { path: string }, file: string): string | null => (existsSync(join(ws.path, file)) ? readFileSync(join(ws.path, file), 'utf8') : null)
const refs = (ws: { path: string }): string[] => git(ws.path, 'for-each-ref', '--format=%(refname:lstrip=3)', 'refs/worktree/atril/').split('\n').filter(Boolean)
const status = (ws: { path: string }): string => git(ws.path, 'status', '--porcelain')

/** A work whose repo has something of each kind, with its agent at its prompt. */
async function work(argv = SLEEP): Promise<WorkspaceView> {
  const ws = await open(argv)
  put(ws, '.gitignore', '*.env\n')
  put(ws, 'gone.txt', 'gone\n')
  put(ws, 'sub/deep.txt', 'deep\n')
  git(ws.path, 'add', '-A')
  git(ws.path, 'commit', '-qm', 'files')
  setHook(ws.session, 'done')
  return ws
}
/** What an agent does in a turn: a commit, something staged, something not, and files gone and new. */
function turn(ws: WorkspaceView): void {
  put(ws, 'a.txt', 'agent\n')
  git(ws.path, 'commit', '-qam', 'agent')
  rmSync(join(ws.path, 'sub'), { recursive: true })
  rmSync(join(ws.path, 'gone.txt'))
  put(ws, 'new/file.txt', 'new\n')
  git(ws.path, 'add', 'new/file.txt')
  put(ws, 'mine.txt', 'agent over mine\n')
}
async function api(by: Runner = run) {
  const { serveBack } = await import('./checkpoint')
  const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
  serveBack({ handle: (name, fn) => void handlers.set(name, fn as never) }, by)
  const call = (name: string, ...args: unknown[]) => handlers.get(`atril:back:${name}`)!(null, ...args)
  const look = (id: unknown, to: unknown) => call('look', id, to) as Promise<BackResult>
  const go = (id: unknown, to: unknown, seen?: unknown) => call('go', id, to, seen) as Promise<BackResult>
  return {
    look,
    go,
    list: (id: unknown) => call('list', id) as Promise<BackList>,
    settle: (id: unknown) => call('settle', id),
    /** As the window does: looks, then goes with what it saw. */
    move: async (id: unknown, to: unknown) => {
      const seen = await look(id, to)
      return 'error' in seen ? seen : go(id, to, seen.seen)
    }
  }
}

describe('checkpoints', () => {
  it('a message keeps the files as they were and touches nothing', async () => {
    const gate = (n: number): string => `while [ ! -f "$ATRIL_HOME/go${n}" ]; do sleep 0.02; done; ${hookCommand('UserPromptSubmit')} </dev/null >"$ATRIL_HOME/out${n}"; touch "$ATRIL_HOME/end${n}"`
    const ws = await work(['sh', '-c', [1, 2, 3].map(gate).join('; ') + '; sleep 300'])
    const fire = async (n: number): Promise<string> => {
      writeFileSync(join(home, `go${n}`), '')
      await until(() => existsSync(join(home, `end${n}`)))
      return readFileSync(join(home, `out${n}`), 'utf8')
    }
    put(ws, 'a.txt', 'staged\n')
    git(ws.path, 'add', 'a.txt')
    put(ws, 'a.txt', 'staged, then changed\n')
    put(ws, 'mine.txt', 'mine\n')
    put(ws, 'local.env', 'KEY=1\n')
    // None of the repo's own hooks runs.
    const hooks = git(ws.path, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim()
    for (const h of ['reference-transaction', 'post-index-change']) {
      writeFileSync(join(hooks, 'hooks', h), `#!/bin/sh\ntouch '${join(home, 'ran')}'\n`)
      chmodSync(join(hooks, 'hooks', h), 0o755)
    }
    const index = readFileSync(git(ws.path, 'rev-parse', '--path-format=absolute', '--git-path', 'index').trim())
    const before = [git(ws.path, 'rev-parse', 'HEAD'), git(ws.path, 'branch', '-a'), git(ws.path, 'stash', 'list')]
    const from = Date.now()
    expect(await fire(1)).toBe('')
    expect(existsSync(join(home, 'ran'))).toBe(false)
    expect(readFileSync(git(ws.path, 'rev-parse', '--path-format=absolute', '--git-path', 'index').trim())).toEqual(index)
    expect([git(ws.path, 'rev-parse', 'HEAD'), git(ws.path, 'branch', '-a'), git(ws.path, 'stash', 'list')]).toEqual(before)
    expect(status(ws)).toBe('MM a.txt\n?? mine.txt\n')

    const [name] = refs(ws)
    expect(refs(ws)).toHaveLength(1)
    expect(Number(name)).toBeGreaterThanOrEqual(from)
    expect(Number(name)).toBeLessThanOrEqual(Date.now())
    const kept = (file: string): string => git(ws.path, 'show', `refs/worktree/atril/${name}:${file}`)
    expect([kept('a.txt'), kept('mine.txt'), kept('sub/deep.txt')]).toEqual(['staged, then changed\n', 'mine\n', 'deep\n'])
    expect(() => kept('local.env')).toThrow()
    // The work's own: the repo and its other folders do not see it.
    expect(git(join(hooks, '..'), 'for-each-ref')).not.toContain('atril/')

    // A folder of the person's: nothing.
    const file = join(home, 'workspaces.json')
    const records = readFileSync(file, 'utf8')
    writeFileSync(file, records.replaceAll('"worktree"', '"in-place"'))
    await fire(2)
    expect(refs(ws)).toHaveLength(1)
    // Git failing costs the checkpoint and nothing else.
    writeFileSync(file, records.replaceAll(ws.path, join(home, 'nowhere')))
    setHook(ws.session, 'done')
    await fire(3)
    expect(JSON.parse(readFileSync(join(home, 'state', `${ws.session}.json`), 'utf8'))).toMatchObject({ state: 'working' })
    expect(refs(ws)).toHaveLength(1)
  }, 60_000)

  it('the oldest go past a hundred, and none is left by a git that takes too long', async () => {
    const ws = await work()
    const tree = git(ws.path, 'rev-parse', 'HEAD^{tree}').trim()
    // All at once: a git per ref takes a minute on a busy Mac.
    execFileSync('git', ['update-ref', '--stdin'], { cwd: ws.path, input: Array.from({ length: 101 }, (_, i) => `create refs/worktree/atril/${i + 1} ${tree}\n`).join('') })
    git(ws.path, 'update-ref', 'refs/worktree/atril/undo-5', 'HEAD^{tree}')
    await checkpoint(ws.path, run, 1000)
    const { at: left, undo } = await checkpoints(ws.path, run)
    // One from before the last message is no longer offered.
    expect(undo).toEqual([])
    expect(left).toHaveLength(100)
    expect([Math.min(...left), Math.max(...left)]).toEqual([3, 1000])
    expect(refs(ws)).toContain('undo-5')

    const given: (number | undefined)[] = []
    const slow: Runner = async (cmd, args, opts) => {
      given.push(opts?.timeoutMs)
      late += 60
      return run(cmd, args, opts)
    }
    // Each command takes 60 ms of the clock.
    const start = Date.now()
    let late = 0
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => start + late)
    await expect(checkpoint(ws.path, slow, 2000, 100)).rejects.toThrow()
    clock.mockRestore()
    expect(given.every((ms) => ms !== undefined && ms > 0 && ms <= 100)).toBe(true)
    expect(refs(ws)).not.toContain('2000')
  }, 60_000)

  it('the preview names each file and what will happen to it', async () => {
    const ws = await work()
    put(ws, 'mine.txt', 'mine\n')
    await checkpoint(ws.path, run, 1000)
    const back = await api()
    expect(await back.list(ws.id)).toEqual({ at: [1000], undo: null })
    const now = await back.look(ws.id, '1000')
    expect(now).toEqual({ files: [], seen: expect.stringMatching(/^[0-9a-f]{40}$/) })
    // With nothing to move, the agent has nothing to be told.
    expect(await back.go(ws.id, '1000', 'seen' in now && now.seen)).toEqual(now)
    expect(existsSync(join(home, 'moved', ws.session))).toBe(false)
    await back.settle(ws.id)
    turn(ws)
    const before = status(ws)
    expect(await back.look(ws.id, '1000')).toEqual({
      files: [
        { path: 'new/file.txt', how: 'gone' },
        { path: 'a.txt', how: 'changed' },
        { path: 'mine.txt', how: 'changed' },
        { path: 'gone.txt', how: 'back' },
        { path: 'sub/deep.txt', how: 'back' }
      ],
      seen: expect.any(String)
    })
    expect(status(ws)).toBe(before)
    expect(refs(ws)).toEqual(['1000'])
    expect(existsSync(join(home, 'moved'))).toBe(false)
  }, 60_000)

  it('going back leaves the files as they were and can be undone', async () => {
    const ws = await work()
    put(ws, 'mine.txt', 'mine\n')
    put(ws, 'local.env', 'KEY=1\n')
    await checkpoint(ws.path, run, 1000)
    turn(ws)
    put(ws, 'local.env', 'KEY=2\n')
    const head = git(ws.path, 'log', '--oneline')
    const all = (): (string | null)[] => ['a.txt', 'gone.txt', 'mine.txt', 'new/file.txt', 'sub/deep.txt', 'local.env'].map((f) => read(ws, f))
    const agents = all()
    const back = await api()
    expect(await back.move(ws.id, '1000')).toMatchObject({ files: { length: 5 } })
    expect(all()).toEqual(['x', 'gone\n', 'mine\n', null, 'deep\n', 'KEY=2\n'])
    expect(existsSync(join(ws.path, 'new'))).toBe(false)
    // The branch goes on where it was, and nothing waits in the index for the next commit.
    expect(git(ws.path, 'log', '--oneline')).toBe(head)
    expect(git(ws.path, 'diff', '--cached', '--name-only')).toBe('')
    expect(status(ws)).toBe(' M a.txt\n?? mine.txt\n')
    // The one made by going back is for undoing, not for a message, and undoing spends it.
    const listed = await back.list(ws.id)
    expect(listed).toEqual({ at: [1000], undo: expect.stringMatching(/^undo-\d+$/) })
    expect(await back.move(ws.id, listed.undo)).toMatchObject({ files: { length: 5 } })
    expect(all()).toEqual(agents)
    expect(await back.list(ws.id)).toEqual({ at: [1000], undo: null })

    // What the person did after going back is kept as well: undoing goes back over both.
    await back.move(ws.id, '1000')
    const first = (await back.list(ws.id)).undo
    put(ws, 'a.txt', 'by hand\n')
    // Each is named by its moment.
    const then = Date.now()
    await until(() => Date.now() > then)
    await back.move(ws.id, first)
    expect(all()).toEqual(agents)
    await back.move(ws.id, (await back.list(ws.id)).undo)
    expect(read(ws, 'a.txt')).toBe('by hand\n')

    // With the files gone back the folder can look clean: closing the work would take the only copy.
    const { removeWorkspace } = await import('./workspaces')
    await back.settle(ws.id)
    git(ws.path, 'reset', '-q', '--hard')
    git(ws.path, 'clean', '-qfd')
    await checkpoint(ws.path, run, 2000)
    put(ws, 'only.txt', 'here\n')
    await back.move(ws.id, '2000')
    expect(status(ws)).toBe('')
    expect(await removeWorkspace(ws.id, run)).toEqual({ error: 'feat/x ha vuelto a unos ficheros anteriores y lo que tenía después solo se guarda aquí. Pulsa antes «Deshacer» o «Dejarlos así» en su chat.' })
    await back.settle(ws.id)
    expect(await back.list(ws.id)).toEqual({ at: [1000, 2000], undo: null })
    expect(await removeWorkspace(ws.id, run)).toEqual({ ok: true })
  }, 60_000)

  it('what could lose something is refused and changes nothing', async () => {
    const ws = await work()
    put(ws, 'keep/data.db', 'old\n')
    await checkpoint(ws.path, run, 1000)
    rmSync(join(ws.path, 'keep'), { recursive: true })
    turn(ws)
    const back = await api()
    const same = async (to: unknown, error: string, id: unknown = ws.id): Promise<void> => {
      const was = [status(ws), refs(ws)]
      for (const act of [back.look, back.go]) expect(await act(id, to, 'x')).toEqual({ error })
      expect([status(ws), refs(ws)]).toEqual(was)
      expect(existsSync(join(home, 'moved', ws.session))).toBe(false)
    }
    const NONE = 'Ya no se guarda cómo estaban los ficheros en ese momento.'
    const BUSY = 'El agente está trabajando en estos ficheros: vuelve atrás cuando pare.'
    for (const to of ['999', '../heads/main', '1000^', 'undo-', '', undefined]) await same(to, NONE)
    await same('1000', NONE, 'nobody')
    expect([await back.list('nobody'), await back.settle('nobody')]).toEqual([{ at: [], undo: null }, undefined])
    // Git answering nothing at all: none is offered, and it says so with git's words.
    const mute = await api(async (cmd, args, opts) => (args.includes('for-each-ref') ? { code: 128, stdout: '', stderr: 'fatal: broken' } : run(cmd, args, opts)))
    const FAILED = 'Git no ha podido mover los ficheros y ninguno ha cambiado.'
    expect(await mute.list(ws.id)).toEqual({ at: [], undo: null })
    expect(await mute.look(ws.id, '1000')).toEqual({ error: FAILED, detail: 'Error: fatal: broken' })

    // A file git ignores where one has to come back, or where its folder was.
    put(ws, '.git-info', '')
    rmSync(join(ws.path, '.git-info'))
    const exclude = git(ws.path, 'rev-parse', '--path-format=absolute', '--git-path', 'info/exclude').trim()
    mkdirSync(join(exclude, '..'), { recursive: true })
    writeFileSync(exclude, 'keep\nkeep/\n')
    const WAY = '«keep/data.db» está en medio y git lo ignora, así que se perdería. Muévelo antes a otro sitio.'
    put(ws, 'keep/data.db', 'precious\n')
    await same('1000', WAY)
    expect(read(ws, 'keep/data.db')).toBe('precious\n')
    rmSync(join(ws.path, 'keep'), { recursive: true })
    put(ws, 'keep', 'precious\n')
    await same('1000', WAY.replace('/data.db', ''))
    expect(read(ws, 'keep')).toBe('precious\n')
    rmSync(join(ws.path, 'keep'))

    // The agent, in each way of not resting.
    const states: [string, () => void][] = [
      ['working', () => setHook(ws.session, 'working')],
      ['a permission', () => say(ws.session, 'needs-you', 'Te pregunta: Claude needs your permission to use Bash')],
      ['a question with options', () => writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify({ state: 'needs-you', at: 1, kind: 'question', questions: [{ question: '¿?', header: '', options: [{ label: 'a', description: '' }], multiSelect: false }] }))],
      ['a shell of its own', () => writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify({ state: 'done', at: 1, waiting: 'shell' }))]
    ]
    for (const [, set] of states) {
      set()
      await same('1000', BUSY)
      expect(await back.list(ws.id)).toEqual({ at: [], undo: null })
    }
    setHook(ws.session, 'done')
    mkdirSync(join(home, 'subagents'), { recursive: true })
    const subs = (endedAt?: number) => writeFileSync(join(home, 'subagents', `${ws.session}.json`), JSON.stringify({ entries: [{ id: 's', type: 'x', startedAt: 1, ...(endedAt && { endedAt }) }] }))
    subs()
    await same('1000', BUSY)
    subs(2)

    // Git with something half done.
    const HALF = 'Git tiene algo a medias en esta carpeta, como un merge o un rebase. Termínalo antes, o pídeselo al agente.'
    for (const mark of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'index.lock']) {
      const at = git(ws.path, 'rev-parse', '--path-format=absolute', '--git-path', mark).trim()
      if (mark.startsWith('rebase')) mkdirSync(at)
      else writeFileSync(at, mark === 'index.lock' ? '' : git(ws.path, 'rev-parse', 'HEAD'))
      for (const act of [back.look, back.go]) expect(await act(ws.id, '1000', 'x'), mark).toEqual({ error: HALF })
      rmSync(at, { recursive: true })
    }

    // The files are not those of the preview: with one more, the person would lose it unseen.
    const seen = await back.look(ws.id, '1000')
    if ('error' in seen) throw new Error(seen.error)
    put(ws, 'later.txt', 'later\n')
    for (const was of [seen.seen, '', undefined]) expect(await back.go(ws.id, '1000', was)).toEqual({ error: 'Algún fichero ha cambiado desde que lo miraste. No se ha movido nada: míralo otra vez.' })
    expect([read(ws, 'later.txt'), read(ws, 'a.txt')]).toEqual(['later\n', 'agent\n'])
    rmSync(join(ws.path, 'later.txt'))

    // Or change while they are being moved: none is, and nothing is left to undo.
    const racing: Runner = (cmd, args, opts) => {
      if (args.includes('read-tree')) put(ws, 'mine.txt', 'just now, and longer\n')
      return run(cmd, args, opts)
    }
    expect(await (await api(racing)).go(ws.id, '1000', seen.seen)).toEqual({ error: FAILED, detail: expect.stringContaining('mine.txt') })
    expect(existsSync(join(home, 'moved', ws.session))).toBe(false)
    expect(refs(ws)).toEqual(['1000'])
    expect([read(ws, 'mine.txt'), read(ws, 'a.txt'), read(ws, 'gone.txt')]).toEqual(['just now, and longer\n', 'agent\n', null])
    expect(git(ws.path, 'diff', '--cached', '--name-only')).toBe('new/file.txt\n')

    // A question in prose is the agent at its prompt; so is a stopped one.
    writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify({ state: 'needs-you', at: 1, kind: 'question', questions: [{ question: '¿Sigo?', header: '', options: [], multiSelect: false }] }))
    expect((await back.list(ws.id)).at).toEqual([1000])
    setHook(ws.session, 'working')
    mkdirSync(join(home, 'paused'), { recursive: true })
    writeFileSync(join(home, 'paused', ws.session), '1')
    expect((await back.list(ws.id)).at).toEqual([1000])
    rmSync(join(home, 'paused', ws.session))
    setHook(ws.session, 'working')
    kill(ws)
    await until(() => back.list(ws.id), (l) => l.at.length > 0)
    expect(await back.move(ws.id, '1000')).toHaveProperty('files')
    expect(read(ws, 'keep/data.db')).toBe('old\n')
  }, 90_000)

  it('a folder whose place a file took comes back, and so does a name in other letters', async () => {
    const ws = await work()
    put(ws, 'Name.txt', 'one\n')
    await checkpoint(ws.path, run, 1000)
    rmSync(join(ws.path, 'sub'), { recursive: true })
    put(ws, 'sub', 'a file now\n')
    rmSync(join(ws.path, 'Name.txt'))
    put(ws, 'name.txt', 'two\n')
    const back = await api()
    expect(await back.move(ws.id, '1000')).toHaveProperty('files')
    expect([read(ws, 'sub/deep.txt'), read(ws, 'Name.txt')]).toEqual(['deep\n', 'one\n'])
    // The other way about, with something in the folder that git ignores: that one is not lost.
    const { undo } = await back.list(ws.id)
    put(ws, 'sub/own.env', 'KEY\n')
    expect(await back.move(ws.id, undo)).toEqual({ error: '«sub» está en medio y git lo ignora, así que se perdería. Muévelo antes a otro sitio.' })
    expect(read(ws, 'sub/own.env')).toBe('KEY\n')
    rmSync(join(ws.path, 'sub/own.env'))
    expect(await back.move(ws.id, undo)).toHaveProperty('files')
    expect([read(ws, 'sub'), read(ws, 'name.txt')]).toEqual(['a file now\n', 'two\n'])
  }, 60_000)

  it('what git ignored in either moment is neither moved nor lost', async () => {
    const ws = await work()
    // Kept with the agent's own rules: one it stops ignoring, some it starts to, and one it added in spite of them.
    put(ws, 'seen.env', 'KEY\n')
    put(ws, 'forced.env', 'first\n')
    git(ws.path, 'add', '-f', 'forced.env')
    await checkpoint(ws.path, run, 1000)
    put(ws, '.gitignore', 'node_modules/\nñ é.log\nforced.env\n')
    put(ws, 'node_modules/x/i.js', 'lib\n')
    put(ws, 'ñ é.log', 'log\n')
    put(ws, 'forced.env', 'second\n')
    put(ws, 'a.txt', 'agent\n')
    const back = await api()
    const all = (): (string | null)[] => ['seen.env', 'node_modules/x/i.js', 'ñ é.log', 'forced.env', 'a.txt'].map((f) => read(ws, f))
    expect(await back.move(ws.id, '1000')).toMatchObject({ files: [{ path: '.gitignore' }, { path: 'a.txt' }, { path: 'forced.env', how: 'changed' }] })
    expect(all()).toEqual(['KEY\n', 'lib\n', 'log\n', 'first\n', 'x'])
    expect(await back.move(ws.id, (await back.list(ws.id)).undo)).toMatchObject({ files: { length: 3 } })
    expect(all()).toEqual(['KEY\n', 'lib\n', 'log\n', 'second\n', 'agent\n'])

    // A link git ignores, where a folder has to come back: nothing goes through it nor over it.
    const other = join(home, 'elsewhere')
    mkdirSync(other)
    rmSync(join(ws.path, 'sub'), { recursive: true })
    symlinkSync(other, join(ws.path, 'sub'))
    put(ws, '.gitignore', 'sub\n*.env\n*.log\nnode_modules/\n')
    expect(await back.move(ws.id, '1000')).toEqual({ error: '«sub» está en medio y git lo ignora, así que se perdería. Muévelo antes a otro sitio.' })
    expect([lstatSync(join(ws.path, 'sub')).isSymbolicLink(), readdirSync(other)]).toEqual([true, []])
  }, 60_000)

  it('a file git took away and could not write again is kept', async () => {
    const ws = await work()
    put(ws, '.gitattributes', '*.bin filter=x\n')
    git(ws.path, 'config', 'filter.x.clean', 'cat')
    git(ws.path, 'config', 'filter.x.smudge', 'false')
    git(ws.path, 'config', 'filter.x.required', 'true')
    put(ws, 'f.bin', 'old\n')
    await checkpoint(ws.path, run, 1000)
    put(ws, 'f.bin', 'mine\n')
    const back = await api()
    const HALF = { detail: expect.stringContaining('f.bin'), error: 'Git se ha parado a medias y solo han vuelto algunos ficheros. «Deshacer» los deja todos como estaban.' }
    expect(await back.move(ws.id, '1000')).toEqual(HALF)
    const { undo } = await back.list(ws.id)
    expect(git(ws.path, 'show', `refs/worktree/atril/${undo}:f.bin`)).toBe('mine\n')
    expect(existsSync(join(home, 'moved', ws.session))).toBe(true)
    git(ws.path, 'config', 'filter.x.smudge', 'cat')
    expect(await back.move(ws.id, undo)).toHaveProperty('files')
    expect(read(ws, 'f.bin')).toBe('mine\n')

    // Not even known whether something moved: it is not said that nothing did.
    const seen = await back.look(ws.id, '1000')
    let broken = false
    const failing: Runner = async (cmd, args, opts) => {
      broken ||= args.includes('read-tree')
      return broken ? { code: 1, stdout: '', stderr: 'No space left on device' } : run(cmd, args, opts)
    }
    expect(await goBack(ws.path, failing, '1000', 'seen' in seen ? seen.seen : '')).toEqual({ why: 'half', detail: expect.stringMatching(/no space/i) })
    expect((await back.list(ws.id)).undo).not.toBeNull()
  }, 60_000)

  it('while the files move nobody speaks to the agent, and while someone does they do not move', async () => {
    const ws = await work()
    const free = await open(SLEEP, 'feat/free')
    setHook(free.session, 'done')
    const { composeAgent, whileAtRest } = await import('./status')
    let release = (): void => undefined
    const slow = whileAtRest(ws, run, () => new Promise<string>((ok) => (release = () => ok('moved'))))
    const back = await api()
    expect(await back.look(ws.id, '1000')).toEqual({ error: 'Los ficheros ya se están moviendo: espera un momento.' })
    const typed: string[][] = []
    const spy: Runner = (cmd, args, opts) => {
      if (args.includes(ws.paneId) && args.some((x) => x === 'paste-buffer' || x === 'send-keys')) typed.push(args)
      return run(cmd, args, opts)
    }
    const words = composeAgent(ws.id, 'hola', spy)
    // The same words to another work, asked after, get there: these would be on their way too.
    expect(await composeAgent(free.id, 'hola', run)).toEqual({ ok: true })
    expect(typed).toEqual([])
    const BUSY = { error: 'El agente está trabajando en estos ficheros: vuelve atrás cuando pare.' }
    release()
    expect(await slow).toBe('moved')
    // Typed, or being typed: its hook has not said so yet.
    expect(await back.look(ws.id, '1000')).toEqual(BUSY)
    expect(await words).toEqual({ ok: true })
    expect(typed.length).toBeGreaterThan(0)
    expect(await back.look(ws.id, '1000')).toEqual(BUSY)
    const later = Date.now() + 5_100
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => later)
    expect(await back.look(ws.id, '1000')).toEqual({ error: 'Ya no se guarda cómo estaban los ficheros en ese momento.' })
    clock.mockRestore()
  }, 60_000)

  it('it is at rest only when nothing of its own can write, nor words are on their way', async () => {
    const ws = await work()
    const { atRest, composeAgent, whileAtRest } = await import('./status')
    const file = (of: object): void => writeFileSync(join(home, 'state', `${ws.session}.json`), JSON.stringify(of))
    const question = (options: object[]) => ({ question: '¿?', header: '', options, multiSelect: false })
    const rest = () => atRest(ws, run, true)
    mkdirSync(join(home, 'subagents'), { recursive: true })
    mkdirSync(join(home, 'paused'), { recursive: true })
    const subs = join(home, 'subagents', `${ws.session}.json`)
    const paused = join(home, 'paused', ws.session)

    // Stopped, whatever its last hook said.
    setHook(ws.session, 'working')
    expect([await rest(), await atRest({ ...ws, alive: false }, run)]).toEqual([false, true])
    // One question of several with options is one to choose in; and an old question is none.
    file({ state: 'needs-you', at: 1, kind: 'question', questions: [question([]), question([{ label: 'a', description: '' }])] })
    expect(await rest()).toBe(false)
    file({ state: 'working', at: 1, kind: 'question', questions: [question([])] })
    expect(await rest()).toBe(false)
    // Paused, with a subagent that goes on; a list nobody can read is no subagent.
    writeFileSync(paused, '1')
    writeFileSync(subs, JSON.stringify({ entries: [{ id: 's', type: 'x', startedAt: 1 }] }))
    expect(await rest()).toBe(false)
    writeFileSync(subs, 'not json')
    expect(await rest()).toBe(true)
    rmSync(paused)

    // Typed while it worked: its next turn starts by itself, up to 5 s after this one ends.
    const start = Math.floor(Date.now() / 1000) * 1000
    let now = start
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now)
    const ended = (at: number): void => file({ state: 'done', at: at / 1000 })
    ended(now)
    expect(await rest()).toBe(true)
    setHook(ws.session, 'working')
    expect(await composeAgent(ws.id, 'uno', run)).toEqual({ ok: true })
    ended(start - 60_000)
    now = start + 5_000
    expect([await rest(), await atRest(ws, run)]).toEqual([false, true])
    now = start + 5_001
    expect(await rest()).toBe(true)
    ended(start + 10_000)
    now = start + 14_999
    expect(await rest()).toBe(false)
    now = start + 15_000
    expect(await rest()).toBe(true)

    // Two messages on their way: one arriving is not both.
    ended(start - 60_000)
    const go: (() => void)[] = []
    const slow: Runner = async (cmd, args, opts) => {
      if (args.includes('paste-buffer')) await new Promise<void>((ok) => go.push(ok))
      return run(cmd, args, opts)
    }
    const words = [composeAgent(ws.id, 'dos', slow), composeAgent(ws.id, 'tres', slow)]
    await until(() => go.length === 2)
    now = start + 60_000
    go[0]!()
    await Promise.race(words)
    expect(await whileAtRest(ws, run, async () => 'moved')).toBe('busy')
    go[1]!()
    await Promise.all(words)
    expect(await whileAtRest(ws, run, async () => 'moved')).toBe('moved')
    clock.mockRestore()
  }, 60_000)

  it('a change of the same size in the same moment is seen', async () => {
    const ws = await work()
    const index = git(ws.path, 'rev-parse', '--path-format=absolute', '--git-path', 'index').trim()
    const when = new Date(Math.floor(Date.now() / 1000) * 1000 - 60_000)
    put(ws, 'a.txt', 'one')
    utimesSync(join(ws.path, 'a.txt'), when, when)
    git(ws.path, 'add', 'a.txt')
    utimesSync(index, when, when)
    writeFileSync(join(ws.path, 'a.txt'), 'two')
    utimesSync(join(ws.path, 'a.txt'), when, when)
    expect(statSync(join(ws.path, 'a.txt')).mtimeMs).toBe(statSync(index).mtimeMs)
    await checkpoint(ws.path, run, 1000)
    expect(git(ws.path, 'show', 'refs/worktree/atril/1000:a.txt')).toBe('two')
  }, 60_000)

  it('a move cut short says so and can be undone', async () => {
    const ws = await work()
    await checkpoint(ws.path, run, 1000)
    turn(ws)
    const seen = await goBack(ws.path, run, '1000')
    if (!('seen' in seen)) throw new Error(seen.why)
    const cut: Runner = async (cmd, args, opts) => {
      if (!args.includes('read-tree')) return run(cmd, args, opts)
      put(ws, 'gone.txt', 'gone\n')
      return { code: 1, stdout: '', stderr: 'no space' }
    }
    expect(await goBack(ws.path, cut, '1000', seen.seen)).toEqual({ why: 'half', detail: expect.stringMatching(/no space/i) })
    const { undo } = await checkpoints(ws.path, run)
    expect(undo).toHaveLength(1)
    const again = await goBack(ws.path, run, undo[0]!)
    if (!('seen' in again)) throw new Error(again.why)
    expect(again.files).toEqual([{ path: 'gone.txt', how: 'gone' }])
  }, 60_000)

  it('the agent hears of it once with the next message', async () => {
    const [first] = runHooks('PreToolUse', 'UserPromptSubmit', 'UserPromptSubmit').slice(2)
    let i = 0
    const ws = await work(['sh', '-c', `while [ ! -f "$ATRIL_HOME/go" ]; do sleep 0.02; done; ${first!.replaceAll('</dev/null', () => `</dev/null >"$ATRIL_HOME/out${++i}"`).replace('; sleep 300', '; touch "$ATRIL_HOME/end"; sleep 300')}`])
    await checkpoint(ws.path, run, 1000)
    turn(ws)
    expect(await (await api()).move(ws.id, '1000')).toHaveProperty('files')
    writeFileSync(join(home, 'go'), '')
    await until(() => existsSync(join(home, 'end')))
    const [tool, one, two] = [1, 2, 3].map((k) => readFileSync(join(home, `out${k}`), 'utf8'))
    expect([tool, two]).toEqual(['', ''])
    const said = JSON.parse(one!) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } }
    expect(said.hookSpecificOutput.hookEventName).toBe('UserPromptSubmit')
    expect(said.hookSpecificOutput.additionalContext).toMatch(/read each file again before you edit it/)
  }, 60_000)
})
