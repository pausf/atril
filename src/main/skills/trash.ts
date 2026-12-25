import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, cp, lstat, mkdir, readdir, readFile, readlink, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { SkillCopied, SkillFileRef, SkillItem, SkillsList, SkillTrashed } from '../../preload/api'
import { t } from '../lang'
import { atrilHome, claudeDir } from '../paths'
import { locate } from './edit'
import { listSkills, type RepoList } from './read'

const MAX_BYTES = 50 * 1024 * 1024
// A link to a folder above it never ends: the count stops what the bytes do not.
const MAX_ENTRIES = 5000
const kept = (): string => join(atrilHome(), 'deleted')
const there = (path: string): Promise<boolean> => lstat(path).then(() => true, () => false)

/** What an item is on disk: a skill's folder, a command's file. */
const rootOf = (i: SkillItem): string => (i.kind === 'skill' ? dirname(i.path) : i.path)

type Entry = { rel: string; dir: boolean }
/** Everything under `root`, folders first; rejects past the cap. `follow` reads what a link points to. */
async function walk(root: string, follow: boolean): Promise<Entry[]> {
  const out: Entry[] = []
  let bytes = 0
  const visit = async (rel: string): Promise<void> => {
    const s = await (follow ? stat : lstat)(join(root, rel))
    if (follow && !s.isDirectory() && !s.isFile()) throw new Error(t('{file} is not a file that can be copied.', { file: join(root, rel) }))
    bytes += s.isDirectory() ? 0 : s.size
    out.push({ rel, dir: s.isDirectory() })
    if (bytes > MAX_BYTES || out.length > MAX_ENTRIES) throw new Error(t('It is over 50 MB, or has too many files.'))
    if (s.isDirectory()) for (const name of await readdir(join(root, rel))) await visit(join(rel, name))
  }
  await visit('')
  return out
}

/** Beside the folder Claude Code reads, never in it: what a quit leaves half made is not a skill. */
const aside = (path: string): string => join(dirname(dirname(path)), `.${randomUUID()}`)
/** Moves `temp` to `path`, never over something that got there first. */
async function place(temp: string, path: string): Promise<void> {
  const s = await lstat(temp)
  if (s.isDirectory()) return rename(temp, path)
  if (s.isSymbolicLink()) await symlink(await readlink(temp), path)
  else await copyFile(temp, path, constants.COPYFILE_EXCL)
  await rm(temp)
}

/** K50: the header's `name:` becomes `name`; every other byte stays. The closing line is left out: indented, it would read as more of the name. */
const renamed = (text: string, name: string): string =>
  text.replace(/^[^\S\r\n]*---[^\S\r\n]*\r?\n[\s\S]*?(?=\n[^\S\r\n]*---)/, (head) => head.replace(/^name:[^\r\n]*(?:\r?\n[ \t][^\r\n]*)*/m, `name: ${name}`))

/** K48/K50: deleting to the Mac's Trash with a copy to come back from, and copies of any item. */
export function createBin({ trash, repos, libretto }: { trash: (path: string) => Promise<void>; repos: () => Promise<RepoList>; libretto: string }) {
  let last: { undo: string; path: string; repoId: string | undefined } | null = null
  let queue: Promise<unknown> = Promise.resolve()
  // One at a time: two deletes at once would each drop the other's copy.
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job)
    queue = next.catch(() => undefined)
    return next
  }
  const empty = async (): Promise<void> => {
    last = null
    await rm(kept(), { recursive: true }).catch(() => undefined)
  }

  /** The copy to come back from, or undefined when it is too big or cannot be made. */
  async function keep(path: string): Promise<string | undefined> {
    const undo = randomUUID()
    try {
      await walk(path, false)
      await mkdir(kept(), { recursive: true })
      await cp(path, join(kept(), undo), { recursive: true, verbatimSymlinks: true })
      return undo
    } catch {
      await empty()
      return undefined
    }
  }

  return {
    empty: () => inTurn(empty),

    trash: (ref: SkillFileRef): Promise<SkillTrashed> =>
      inTurn(async () => {
        const path = rootOf(await locate(ref, repos, libretto))
        await empty()
        const undo = await keep(path)
        try {
          await trash(path)
        } catch (e) {
          await empty()
          throw e
        }
        if (undo) last = { undo, path, repoId: ref.repoId }
        return { list: await listSkills(ref.repoId, repos, libretto), ...(undo && { undo }) }
      }),

    untrash: (undo: string): Promise<SkillsList> =>
      inTurn(async () => {
        if (!last || last.undo !== undo) throw new Error(t('It can no longer be undone.'))
        const { path, repoId } = last
        if (await there(path)) throw new Error(t('There is already something in its place: {path}.', { path }))
        const temp = aside(path)
        try {
          await mkdir(dirname(path), { recursive: true })
          await cp(join(kept(), undo), temp, { recursive: true, verbatimSymlinks: true })
          await place(temp, path)
        } catch (e) {
          await rm(temp, { recursive: true, force: true })
          throw e
        }
        await empty()
        return listSkills(repoId, repos, libretto)
      }),

    copy: (ref: SkillFileRef): Promise<SkillCopied> =>
      inTurn(async () => {
        const repoId = typeof ref?.repoId === 'string' ? ref.repoId : undefined
        const { items } = await listSkills(repoId, repos, libretto)
        const item = items.find((i) => i.path === ref?.path)
        if (!item) throw new Error(t('That skill is not in your list: I leave it alone.'))
        if (item.broken) throw new Error(t('Its header is not understood: fix it before making a copy.'))
        const from = rootOf(item)
        const all = await walk(from, true)
        // 50: with `-copia-99` the name still fits in the 64 that Claude Code takes.
        const slug = basename(from, item.kind === 'command' ? '.md' : '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+/, '').slice(0, 50).replace(/-$/, '')
        const base = `${slug || 'skill'}-copia`
        let name = base
        for (let n = 2; (await there(join(claudeDir(), 'skills', name))) || (await there(join(claudeDir(), 'commands', `${name}.md`))); n++) name = `${base}-${n}`
        const to = item.kind === 'skill' ? join(claudeDir(), 'skills', name) : join(claudeDir(), 'commands', `${name}.md`)
        const temp = aside(to)
        try {
          await mkdir(dirname(to), { recursive: true })
          for (const e of all) await (e.dir ? mkdir(join(temp, e.rel)) : copyFile(join(from, e.rel), join(temp, e.rel)))
          const head = item.kind === 'skill' ? join(temp, 'SKILL.md') : temp
          const text = await readFile(head, 'utf8')
          const mine = renamed(text, name)
          if (mine !== text) {
            // Written anew, not over it: a read-only original gives a read-only copy.
            await rm(head)
            await writeFile(head, mine)
          }
          await place(temp, to)
        } catch (e) {
          await rm(temp, { recursive: true, force: true })
          throw e
        }
        return { list: await listSkills(repoId, repos, libretto), path: item.kind === 'skill' ? join(to, 'SKILL.md') : to }
      })
  }
}
