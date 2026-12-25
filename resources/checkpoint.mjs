// The files of a work as they were (W1537–W1541): git trees made with a throwaway index, used by the hook and by main.
// `run` is main's Runner, or the hook's own: (cmd, args, { env, timeoutMs }) => { code, stdout, stderr }.
import { copyFile, lstat, mkdir, mkdtemp, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import process from 'node:process'

/** `refs/worktree/` is each worktree's own: never a branch, and gone with its folder. */
const REFS = 'refs/worktree/atril/'
const KEEP = 100
/** None of the repo's hooks runs for this. */
const QUIET = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'submodule.recurse=false']
/** What git leaves while something is half done. */
const UNDERWAY = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'index.lock']

/** Git in `path`, by `end`; throws what it said when it fails. */
const gitIn = (path, run, end, env = process.env, input = undefined) => async (...args) => {
  const timeoutMs = end - Date.now()
  if (timeoutMs <= 0) throw new Error('git took too long')
  const r = await run('git', [...QUIET, '-C', path, ...args], { env, timeoutMs, input })
  // `check-ignore` answers 1 when it ignores none of them.
  if (r.code !== 0 && !(args[0] === 'check-ignore' && r.code === 1)) throw new Error(r.stderr.trim() || `git ${args[0]}: ${r.code}`)
  return r.stdout
}
const lines = (out) => out.split('\0').filter(Boolean)
const nul = (paths) => paths.map((p) => `${p}\0`).join('')
/** Which of `paths` git ignores; by `./`, as it would take a name that starts with `:` for an order. */
const ignoredOf = async (paths, gitWith) => lines(await gitWith(nul(paths.map((p) => `./${p}`)))('check-ignore', '--no-index', '-z', '--stdin')).map((p) => p.slice(2))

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
    return { tree: (await git('write-tree')).trim(), git, drop, index }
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
  const out = (await shot.git('diff-tree', '-r', '--no-renames', '--ignore-submodules=all', '--name-status', '-z', shot.tree, tree)).split('\0')
  const files = []
  for (let i = 0; i + 1 < out.length; i += 2) files.push({ path: out[i + 1], how: out[i] === 'A' ? 'back' : out[i] === 'D' ? 'gone' : 'changed' })
  // What is removed first: it is what the person would miss.
  const order = ['gone', 'changed', 'back']
  return files.sort((a, b) => order.indexOf(a.how) - order.indexOf(b.how))
}

/** Which of `paths` git ignores by the rules kept in `tree`, whatever those of now say. */
async function ignoredIn(path, run, tree, paths) {
  const end = Date.now() + ms
  const git = gitIn(path, run, end)
  const dir = await mkdtemp(join(tmpdir(), 'atril-rules-'))
  try {
    for (const f of lines(await git('ls-tree', '-r', '-z', '--name-only', tree))) {
      if (!/(^|\/)\.gitignore$/.test(f)) continue
      await mkdir(dirname(join(dir, f)), { recursive: true })
      await writeFile(join(dir, f), await git('cat-file', 'blob', `${tree}:${f}`))
    }
    const env = { ...process.env, GIT_DIR: (await git('rev-parse', '--absolute-git-dir')).trim(), GIT_WORK_TREE: dir }
    return await ignoredOf(paths, (names) => gitIn(dir, run, end, env, names))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Takes out of `shot` what git ignored in `tree`: it was not kept there, so its absence does not mean it was not there. */
async function spare(path, run, shot, tree) {
  const gone = (await changes(shot, tree)).flatMap((f) => (f.how === 'gone' ? [f.path] : []))
  const theirs = gone.length === 0 ? [] : await ignoredIn(path, run, tree, gone)
  if (theirs.length === 0) return
  await gitIn(path, run, Date.now() + ms, { ...process.env, GIT_INDEX_FILE: shot.index }, nul(theirs))('update-index', '--force-remove', '-z', '--stdin')
  shot.tree = (await shot.git('write-tree')).trim()
}

/** What `tree` has that git ignores was added by force: out of the index, git would stop seeing it. */
async function readd(path, run, tree) {
  const end = Date.now() + ms
  const added = lines(await gitIn(path, run, end)('diff-tree', '-r', '--no-renames', '--ignore-submodules=all', '--diff-filter=A', '--name-only', '-z', 'HEAD', tree))
  if (added.length === 0) return
  const forced = await ignoredOf(added, (names) => gitIn(path, run, end, process.env, names))
  if (forced.length > 0) await gitIn(path, run, end, { ...process.env, GIT_LITERAL_PATHSPECS: '1' }, nul(forced))('add', '-f', '--pathspec-from-file=-', '--pathspec-file-nul')
}

/** The first file git does not know that is where one has to come back: `read-tree` would write over it and say nothing. */
async function inTheWay(path, files) {
  const going = new Set(files.filter((f) => f.how === 'gone').map((f) => f.path.toLowerCase()))
  const folders = new Set()
  /** What stands where `file` goes: itself, or something other than a folder further up, such as a link. */
  const standing = async (file) => {
    for (let i = file.indexOf('/'); ; i = file.indexOf('/', i + 1)) {
      const part = i < 0 ? file : file.slice(0, i)
      if (folders.has(part)) continue
      // The same name in other letters, or a file whose place a folder takes: it goes first.
      if (going.has(part.toLowerCase())) return null
      const there = await lstat(join(path, part)).catch((e) => (e.code === 'ENOENT' ? null : e))
      if (i < 0 || !there?.isDirectory?.()) return there && { part, there }
      folders.add(part)
    }
  }
  for (const f of files) {
    if (f.how !== 'back') continue
    const { part, there } = (await standing(f.path)) ?? {}
    if (!there) continue
    if (part !== f.path) return part
    // A folder that empties makes room; anything else in it is git's to ignore and the person's to lose.
    const inside = there.isDirectory?.() ? await readdir(join(path, f.path), { recursive: true, withFileTypes: true }) : null
    if (inside?.every((e) => e.isDirectory() || going.has(relative(path, join(e.parentPath, e.name)).toLowerCase()))) continue
    return f.path
  }
  return null
}

/** Whether git got to any of `files`: to its new content, or no further than taking the old one away. */
async function touched(path, run, was, tree, files) {
  const after = await snapshot(path, run, ms)
  try {
    const now = new Map((await changes(after, was)).map((f) => [f.path, f.how]))
    // Someone else's write is what makes git refuse whole: that file is there, and is neither the old one nor the new.
    const left = new Set((await changes(after, tree)).map((f) => f.path))
    return files.some((f) => now.has(f.path) && (!left.has(f.path) || now.get(f.path) === 'back'))
  } finally {
    await after.drop()
  }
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
    await spare(path, run, shot, tree)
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
    } catch (e) {
      const detail = e.message
      // What was kept is dropped only once it is known that every file is still as it was.
      if (await touched(path, run, shot.tree, tree, files).catch(() => true)) return { why: 'half', detail }
      if (keeps) await git('update-ref', '-d', REFS + mine)
      return { why: 'failed', detail }
    }
    // What was staged is no longer what is in the folder: the agent's next commit must not carry it.
    // The files are already in place: another git holding the index for a moment does not make this a failure.
    await git('reset', '-q').catch(() => git('reset', '-q')).catch(() => undefined)
    await readd(path, run, tree).catch(() => undefined)
    if (name.startsWith(UNDO)) await git('update-ref', '-d', REFS + name)
    return { files, seen: shot.tree }
  } finally {
    await shot.drop()
  }
}
