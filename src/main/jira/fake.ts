import type { InboxGroup, InboxResult, JiraIssue, WorkspaceRecord } from '../../preload/api'
import { inboxGroups } from './board'

// ponytail: dev-only, what ATRIL_SNAPSHOT_VIEW=tasks|tasks-board photographs without Jira.
const keyOf = (i: number): string => `${i % 6 === 5 ? 'OPS' : 'APP'}-${4800 + i}`

/** The first tasks in progress are those of the works there are. */
function fakeIssues(works: WorkspaceRecord[]): JiraIssue[] {
  const groups = ['todo', 'doing', 'review'] as const
  const status = { todo: 'Por empezar', doing: 'En curso', review: 'Code Review' } // i18n-ignore
  return Array.from({ length: 24 }, (_, i) => {
    const group = groups[i < 10 ? 0 : i < 18 ? 1 : 2]
    const work = works[i - 10]
    return {
      key: keyOf(i),
      summary: i % 3 === 0 ? 'Filtro de laboratorios en el listado de categoría con paginación y orden por precio' : 'Corregir el cálculo del envío', // i18n-ignore
      type: i % 4 === 1 ? 'Bug' : 'Story',
      status: status[group],
      statusId: String(i),
      project: keyOf(i).slice(0, 3),
      components: i % 5 === 1 ? ['cart'] : [],
      group,
      ...(work && { workspaceId: work.id, repoId: work.repoId })
    }
  })
}

// ponytail: dev-only fake board for ATRIL_SNAPSHOT_VIEW=tasks-board; status ids are the fake issue indexes.
function fakeBoardGroups(): InboxGroup[] {
  const cols: Array<[string, number, number]> = [['Backlog', 0, 4], ['To Do', 4, 10], ['In Progress', 10, 18], ['Code Review', 18, 21], ['Testing', 21, 23], ['Ready to Deploy', 23, 24]] // i18n-ignore
  return cols.map(([title, from, to], n) => ({ id: `col-${n}`, title, folded: false, keys: Array.from({ length: to - from }, (_, k) => keyOf(from + k)) }))
}

export async function fakeInbox(board: boolean, works: WorkspaceRecord[]): Promise<InboxResult> {
  const issues = fakeIssues(works)
  return board ? { issues, groups: fakeBoardGroups() } : { issues, ...(await inboxGroups({ site: '', email: '', token: '' }, null, issues)) }
}
