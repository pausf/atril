import type { RepoView, WorkspaceView } from '../preload/api'
import { modelTitle } from '../preload/models'
import type { T } from './ui'

/** W1451: what the person asked for; works without a title keep their branch. */
export const nameOf = (w: WorkspaceView): string => w.title ?? w.branch

/** For the tooltip: a cut name whole, and its branch. */
export const fullName = (w: WorkspaceView): string => (w.title ? `${w.title} · ${w.branch}` : w.branch)

/** How it was started, when it is not the usual way. */
export const waysOf = (t: T, w: WorkspaceView): string[] =>
  [w.mode === 'review' && !w.talk && t('Review@@noun'), w.model && w.model !== 'default' && modelTitle(w.model), w.auto === true && t('Auto@@short')].filter((x) => typeof x === 'string' && x !== '') as string[]

/** A repo Atril knows, or one only a work still names (`repo` unset). */
export interface Project {
  id: string
  repo?: RepoView
  works: WorkspaceView[]
}

/** W1452: every repo in its file's order, then the ones only works name; merged works belong to «Finished». */
export function projectsOf(repos: RepoView[], workspaces: WorkspaceView[]): Project[] {
  const live = workspaces.filter((w) => !w.merged)
  const ids = new Set([...repos.map((r) => r.id), ...live.map((w) => w.repoId)])
  return [...ids].map((id) => ({ id, repo: repos.find((r) => r.id === id), works: live.filter((w) => w.repoId === id) }))
}

/** W224, W562: the one order the sidebar, ⌘1–9 and «Todos» share; merged works last. */
export const inOrder = (repos: RepoView[], workspaces: WorkspaceView[]): WorkspaceView[] => [
  ...projectsOf(repos, workspaces).flatMap((p) => p.works),
  ...workspaces.filter((w) => w.merged)
]
