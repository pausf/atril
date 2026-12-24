// The files of a work as they were (W1537–W1541): git trees made with a throwaway index, used by the hook and by main.
// `run` is main's Runner, or the hook's own: (cmd, args, { env, timeoutMs }) => { code, stdout, stderr }.
import { copyFile, lstat, mkdtemp, readdir, rm, stat, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'

/** `refs/worktree/` is each worktree's own: never a branch, and gone with its folder. */
const REFS = 'refs/worktree/atril/'
const KEEP = 100
/** None of the repo's hooks runs for this. */
const QUIET = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false']
/** What git leaves while something is half done. */
const UNDERWAY = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'index.lock']

/** Git in `path`, by `end`; throws what it said when it fails. */
const gitIn = (path, run, end, env = process.env) => async (...args) => {
  const timeoutMs = end - Date.now()
  if (timeoutMs <= 0) throw new Error('git took too long')
  const r = await run('git', [...QUIET, '-C', path, ...args], { env, timeoutMs })
  if (r.code !== 0) throw new Error(r.stderr.trim() || `git ${args[0]}: ${r.code}`)
  return r.stdout
}

/** The folder's files as a tree, and git over the index that matches it; `drop` when done. */
export async function snapshot(path, run, ms) {
  const end = Date.now() + ms
  const dir = await mkdtemp(join(tmpdir(), 'atril-index-'))
  const drop = () => rm(dir, { recursive: true, force: true })
  try {
    const index = join(dir, 'index')
    // The person's index is only read; what it knows of each file spares reading the unchanged ones.
    const own = resolve(path, (await gitIn(path, run, end)('rev-parse', '--git-path', 'index')).trim())
    try {
      const { mtimeMs } = await stat(own)
      await copyFile(own, index)
      // A file as new as the index is read again; a copy with today's time would hide a change made in that same moment.
      await utimes(index, new Date(), new Date(Math.floor(mtimeMs / 1000) * 1000))
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
    const git = gitIn(path, run, end, { ...process.env, GIT_INDEX_FILE: index })
    await git('add', '-A')
    return { tree: (await git('write-tree')).trim(), git, drop }
  } catch (e) {
    await drop()
    throw e
  }
}

const UNDO = 'undo-'
/** Every name kept, with its tree. */
const kept = async (git) => (await git('for-each-ref', '--format=%(objectname) %(refname)', REFS)).split('\n').flatMap((l) => (l ? [{ tree: l.slice(0, l.indexOf(' ')), name: l.slice(l.indexOf(REFS) + REFS.length) }] : []))
const at = (name) => Number(name.replace(UNDO, ''))
const isUndo = (r) => r.name.startsWith(UNDO)

/** W1537: names a tree; past the ceiling, the oldest of its kind go. */
async function keep(git, tree, name) {
  await git('update-ref', REFS + name, tree)
  const kind = (await kept(git)).filter((r) => isUndo(r) === isUndo({ name })).sort((a, b) => at(b.name) - at(a.name))
  for (const old of kind.slice(KEEP)) await git('update-ref', '-d', REFS + old.name)
}

/** W1537: what the hook does with each message. */
export async function checkpoint(path, run, now, ms = 5000) {
  const end = Date.now() + ms
  const shot = await snapshot(path, run, ms)
  try {
    await keep(gitIn(path, run, end), shot.tree, String(now))
  } finally {
    await shot.drop()
  }
}

const ms = 60_000
/** When each message left a checkpoint, and what a move left to undo since the last one, newest first. */
export async function checkpoints(path, run) {
  const all = await kept(gitIn(path, run, Date.now() + ms))
  const said = all.filter((r) => !isUndo(r)).map((r) => at(r.name))
  const last = Math.max(0, ...said)
  const undo = all.filter((r) => isUndo(r) && at(r.name) > last).map((r) => r.name)
  return { at: said, undo: undo.sort((a, b) => at(b) - at(a)) }
}

/** W1540: the person keeps the files as they are now. */
export async function settle(path, run) {
  const git = gitIn(path, run, Date.now() + ms)
  for (const r of await kept(git)) if (isUndo(r)) await git('update-ref', '-d', REFS + r.name)
}

/** What has to change for the files of `shot` to be those of `tree`. */
async function changes(shot, tree) {
  const out = (await shot.git('diff-tree', '-r', '--no-renames', '--name-status', '-z', shot.tree, tree)).split('\0')
  const files = []
  for (let i = 0; i + 1 < out.length; i += 2) files.push({ path: out[i + 1], how: out[i] === 'A' ? 'back' : out[i] === 'D' ? 'gone' : 'changed' })
  // What is removed first: it is what the person would miss.
  const order = ['gone', 'changed', 'back']
  return files.sort((a, b) => order.indexOf(a.how) - order.indexOf(b.how))
}

/** The first file git does not know that is where one has to come back: `read-tree` would write over it and say nothing. */
async function inTheWay(path, files) {
  const going = new Set(files.filter((f) => f.how === 'gone').map((f) => f.path.toLowerCase()))
  for (const f of files) {
    if (f.how !== 'back') continue
    const lower = f.path.toLowerCase()
    // The same name in other letters, or a file whose place a folder takes: it goes first.
    if (going.has(lower) || [...going].some((g) => lower.startsWith(`${g}/`))) continue
    const there = await lstat(join(path, f.path)).catch((e) => (e.code === 'ENOENT' ? null : e))
    if (!there) continue
    // A folder that empties makes room; anything else in it is git's to ignore and the person's to lose.
    const inside = there.isDirectory?.() ? await readdir(join(path, f.path), { recursive: true, withFileTypes: true }) : null
    if (inside?.every((e) => e.isDirectory() || going.has(relative(path, join(e.parentPath, e.name)).toLowerCase()))) continue
    return f.path
  }
  return null
}

/**
 * W1539–W1541: what going back to `name` would do; with `seen` (the files of now, as the preview gave them) it does it.
 * `why`: 'none' no such checkpoint, 'git' something half done, 'way' a file git ignores would be lost, 'moved' the files
 * are no longer those of the preview, 'failed' git could not and nothing changed, 'half' it could not go through.
 */
export async function goBack(path, run, name, seen) {
  const git = gitIn(path, run, Date.now() + ms)
  const all = await kept(git)
  const tree = all.find((r) => r.name === name)?.tree
  if (!tree) return { why: 'none' }
  const marks = (await git('rev-parse', ...UNDERWAY.flatMap((m) => ['--git-path', m]))).trim().split('\n')
  for (const m of marks) if (await lstat(resolve(path, m)).catch(() => null)) return { why: 'git' }
  const shot = await snapshot(path, run, ms)
  try {
    const files = await changes(shot, tree)
    const way = await inTheWay(path, files)
    if (way) return { why: 'way', file: way }
    if (seen === undefined) return { files, seen: shot.tree }
    if (seen !== shot.tree) return { why: 'moved' }
    // The first move keeps what there was; a later one only what no name holds yet.
    const { undo } = await checkpoints(path, run)
    const mine = `${UNDO}${Date.now()}`
    const keeps = undo.length === 0 || !all.some((r) => r.tree === shot.tree)
    if (keeps) await keep(git, shot.tree, mine)
    try {
      // It looks at every file before it moves any, and fails whole when one is not as in the snapshot.
      await shot.git('read-tree', '-m', '-u', shot.tree, tree)
    } catch {
      const after = await snapshot(path, run, ms)
      // Refused whole because someone wrote a file, or cut short: only the second leaves files already as in `tree`.
      const left = new Set((await changes(after, tree)).map((f) => f.path))
      await after.drop()
      if (files.some((f) => !left.has(f.path))) return { why: 'half' }
      if (keeps) await git('update-ref', '-d', REFS + mine)
      return { why: 'failed' }
    }
    // What was staged is no longer what is in the folder: the agent's next commit must not carry it.
    // The files are already in place: another git holding the index for a moment does not make this a failure.
    await git('reset', '-q').catch(() => git('reset', '-q')).catch(() => undefined)
    if (name.startsWith(UNDO)) await git('update-ref', '-d', REFS + name)
    return { files, seen: shot.tree }
  } finally {
    await shot.drop()
  }
}
