import type { IpcMain } from 'electron'
import type { InboxResult, PlaceResult, StartIssue, StateProblem } from '../../preload/api'
import { t } from '../lang'
import { readRepos, rememberedRepos, rememberRepo } from '../repos'
import { orProblem } from '../state'

export const KEY_RE = /^[A-Z][A-Z0-9]+-[0-9]+$/
export const BAD_KEY = (key: string): string => t('“{key}” is not a valid Jira key (for example PF-123)', { key })

/** A task's own choice hangs from its key; its group's, from the Jira project and the first component. A key has no `|`. */
const groupOf = ({ key, components }: StartIssue): string => `${key.slice(0, key.lastIndexOf('-'))}|${components[0] ?? ''}`

/** I41: where each task goes, as it is written now. */
async function chosen(): Promise<(issue: StartIssue) => string | undefined> {
  const ids = new Set((await readRepos()).map((r) => r.id))
  const kept = await rememberedRepos()
  return (issue) => [kept[issue.key], kept[groupOf(issue)]].find((id) => id !== undefined && ids.has(id))
}

export const projectOf = async (issue: StartIssue): Promise<string | undefined> => (await chosen())(issue)

export async function withProjects(result: InboxResult): Promise<InboxResult> {
  if (!('issues' in result)) return result
  // A damaged repos.json is told where repos are listed; the tasks are still the person's.
  const goes = await chosen().catch(() => () => undefined)
  return {
    ...result,
    issues: result.issues.map(({ repoId, ...i }) => {
      const to = i.workspaceId ? repoId : goes(i)
      return { ...i, ...(to !== undefined && { repoId: to }) }
    })
  }
}

let writing: Promise<unknown> = Promise.resolve()

/** I42: null when it is written, or was already so. One after another: each reads what the one before wrote. */
export function place(issue: StartIssue, repoId: string): Promise<{ error: string } | StateProblem | null> {
  const write = async (): Promise<{ error: string } | null> => {
    if (!KEY_RE.test(issue.key)) return { error: BAD_KEY(issue.key) }
    if (!(await readRepos()).some((r) => r.id === repoId)) return { error: t('There is no repo “{id}”', { id: repoId }) }
    const now = await projectOf(issue)
    if (now !== repoId) await rememberRepo(now === undefined ? groupOf(issue) : issue.key, repoId)
    return null
  }
  const mine = writing.then(() => orProblem(write))
  writing = mine.catch(() => undefined)
  return mine
}

export function servePlaces(ipc: Pick<IpcMain, 'handle'>, read: () => Promise<InboxResult>, changed: (list: InboxResult) => void): void {
  let last: InboxResult | null = null
  const tell = async (result: InboxResult): Promise<InboxResult> => {
    last = await withProjects(result)
    changed(last)
    return last
  }
  ipc.handle('atril:jira:inbox', async () => tell(await read()))
  ipc.handle('atril:jira:place', async (_e, issue: StartIssue, repoId: string): Promise<PlaceResult> => (await place(issue, repoId)) ?? { list: await tell(last ?? (await read())) })
}
