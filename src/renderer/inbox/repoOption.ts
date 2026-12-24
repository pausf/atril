import type { RepoView } from '../../preload/api'
import type { T } from '../ui'

/** W1192: what a list of repos says of one that cannot be picked. */
export const repoOption = (t: T, r: RepoView): string =>
  r.health === 'missing' ? t('{id} · folder not found', { id: r.id }) : r.health === 'not-git' ? t('{id} · not a git repo', { id: r.id }) : r.id
