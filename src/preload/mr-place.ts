import type { MrItem } from './api'

/** M84: of the MRs on that branch in the project that `origin` names, the one updated last. */
export const mrOn = (mrs: MrItem[] | undefined, branch: string, origin: string | undefined): MrItem | undefined =>
  mrs?.filter((m) => m.branch === branch && `${new URL(m.url).hostname}/${m.project}`.toLowerCase() === origin).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
