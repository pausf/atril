import type { IpcMain } from 'electron'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import type { CodeChange, WorkFile } from '../preload/api'
import { listChanges } from './flow/changes'
import { quietly } from './flow/quiet'
import { parseDiff } from './forge/page'
import type { Runner } from './run'

const MAX = 1024 * 1024
/** Whatever the person's git is told to do with a diff, this one is plain text of one shape. */
const DIFF = ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', '--unified=1000000']

export interface CodeOf {
  path: string
  base: string
}

/** W1493: the changed files, each with when it was written, for the panel to follow the newest. */
export const workCode = ({ path, base }: CodeOf, run: Runner): Promise<CodeChange[]> =>
  quietly(path, `code:${base}`, run, async () =>
    Promise.all(
      (await listChanges(path, base, run))
        .filter((f) => !f.path.startsWith('.agents/'))
        .map(async (f) => {
          const at = f.status === 'D' ? undefined : (await lstat(join(path, f.path)).catch(() => null))?.mtimeMs
          return { ...f, ...(at !== undefined && { at }) }
        })
    )
  )

/** W1494: where the file is, if git lists it in the work's folder; `gone` when nothing is there; null for anything else. */
async function placed(root: string, file: string, run: Runner): Promise<string | 'gone' | null> {
  const [top, real] = await Promise.all([realpath(root), realpath(join(root, file)).catch((e: NodeJS.ErrnoException) => (e.code === 'ENOENT' || e.code === 'ENOTDIR' ? 'gone' : null))])
  if (real === 'gone' || real === null) return real
  // A link, or a folder that became one, leads elsewhere.
  if (real !== join(top, file) || !(await lstat(real)).isFile()) return null
  const listed = await run('git', ['--literal-pathspecs', '-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', file])
  return listed.code === 0 && listed.stdout.split('\0').includes(file) ? real : null
}

export async function workFile({ path, base }: CodeOf, file: string, run: Runner): Promise<WorkFile | null> {
  const at = await placed(path, file, run)
  if (at === null) return null
  if (at !== 'gone' && (await lstat(at)).size > MAX) return { path: file, lines: [], cut: true }
  const git = async (...args: string[]): Promise<string> => (await run('git', ['--literal-pathspecs', '-C', path, ...args])).stdout
  // A deleted folder's name would give the diff of every file in it.
  if (at === 'gone' && !/^\d+ blob /.test(await git('ls-tree', '-z', base, '--', file))) return null
  const diff = await git(...DIFF, base, '--', file)
  if (/^Binary files /m.test(diff.split('\n@@ ')[0]!)) return { path: file, lines: [], binary: true }
  // Only one file was asked for, so its name in the diff, which git writes in more than one way, does not matter.
  const now = parseDiff(diff, MAX)[0]
  if (now?.cut) return { path: file, lines: [], cut: true }
  if (now?.lines.length || at === 'gone') return { path: file, lines: now?.lines ?? [] }
  const bytes = await readFile(at)
  if (bytes.subarray(0, 8000).includes(0)) return { path: file, lines: [], binary: true }
  const rows = bytes.toString('utf8').split('\n')
  if (rows.at(-1) === '') rows.pop()
  // git says nothing of a file it does not track yet: all of it is new.
  const tracked = (await git('ls-files', '-z', '--cached', '--', file)) !== ''
  return { path: file, lines: rows.map((text, i) => (tracked ? { kind: 'context', old: i + 1, new: i + 1, text } : { kind: 'added', new: i + 1, text })) }
}

/** W1495: `open -t` is the Mac's text editor: it never runs what it opens. */
export async function editFile(work: CodeOf, file: string, run: Runner): Promise<boolean> {
  const at = await placed(work.path, file, run)
  if (at === null || at === 'gone') return false
  return (await run('open', ['-t', at])).code === 0
}

export function serveCode(ipc: Pick<IpcMain, 'handle'>, find: (id: string) => Promise<CodeOf | null>, run: Runner): void {
  const on = <T>(name: string, none: T, act: (work: CodeOf, file: string) => Promise<T>): void =>
    ipc.handle(`atril:code:${name}`, async (_e, id: unknown, file: unknown) => {
      const work = typeof id === 'string' ? await find(id) : null
      return work ? act(work, typeof file === 'string' ? file : '') : none
    })
  on<CodeChange[]>('list', [], (work) => workCode(work, run))
  on<WorkFile | null>('file', null, async (work, file) => (file ? workFile(work, file, run) : null))
  on('edit', false, async (work, file) => file !== '' && editFile(work, file, run))
}
