import type { AgentState, ChatSaid, JiraIssue, MrLists, Palette, Theme, WorkspaceView } from '../../preload/api'
import { stateOf } from '../agents'
import { nameOf } from '../projects'
import { translate, type LangChoice } from '../../preload/i18n'
import type { ConnectionId } from '../settings/Settings'
import type { Screen } from '../components/Rail'

export type ItemKind = 'screen' | 'action' | 'workspace' | 'mr' | 'task' | 'message'

export interface PaletteItem {
  id: string
  kind: ItemKind
  label: string
  run: () => void
  /** Hidden text the query also matches: the label in both languages (W741). */
  search?: string
  /** Workspaces only: drawn beside the label as the sidebar writes it (W744). */
  state?: AgentState
  merged?: boolean
  /** W1666: what was said in a work; the label is the work's. */
  said?: ChatSaid
}

export const MAX_SHOWN = 50

export interface PaletteSources {
  t: Say
  workspaces: WorkspaceView[]
  states: Record<string, AgentState>
  mrs: MrLists | null
  issues: JiraIssue[]
  go: (s: Screen) => void
  openWorkspace: (id: string) => void
  openMr: (url: string) => void
  startTask: (issue: JiraIssue) => void
  newWork: () => void
  newTask: () => void
  refreshMrs: () => void
  markAllRead: () => void
  tutorial: () => void
  setTheme: (theme: Theme) => void
  setPalette: (palette: Palette) => void
  setLanguage: (language: LangChoice) => void
  connect: (card: ConnectionId) => void
  /** W1802: it is the design chosen. */
  batuta?: boolean
  /** W1901: set only in the dock, where Libretto is two halves. */
  lessons?: () => void
  /** W1043: set only while the selected work's flow names a change. */
  copyReport?: () => void
}

type Say = (key: string, vars?: Record<string, string>) => string
/** A label as a function of the translator, so the same text is said in the window's language and, for search, in both. */
type Say1 = (t: Say) => string
/** A text in English and in Spanish, whichever language the window speaks. */
const both: Say = (key, vars) => (['en', 'es'] as const).map((l) => translate(l, key, vars)).join(' ')
const STATE_KEYS: Record<AgentState, string> = { working: 'working', 'needs-you': 'needs you', done: 'done@@state', paused: 'paused', stopped: 'stopped', idle: 'waiting@@state' }

/** Screens, actions, workspaces, MRs, tasks: every item runs the handler its own control runs (W57). */
export function paletteItems(s: PaletteSources): PaletteItem[] {
  const { t } = s
  const screens: [Screen, Say1][] = [
    ['work', (t) => t('Work')],
    ...(s.batuta ? [['batuta', (t: Say) => t('Batuta')] as [Screen, Say1]] : []),
    ['tasks', (t) => t('Tasks')],
    ['board', (t) => t('Board')],
    ['mr', (t) => t('MR')],
    ['libretto', s.lessons ? (t) => t('Queued ideas') : (t) => t('Libretto')],
    ['qa', (t) => t('QA')],
    ['notices', (t) => t('Notices')],
    ['automations', (t) => t('Automations')],
    ['pods', (t) => t('Pods')],
    ['bots', (t) => t('Bots')],
    ['skills', (t) => t('Skills')],
    ['settings', (t) => t('Settings')]
  ]
  const actions: [string, Say1, () => void][] = [
    ...(s.lessons ? [['lessons', (t: Say) => t('Lessons'), s.lessons] as [string, Say1, () => void]] : []),
    ['new-work', (t) => t('New work'), s.newWork],
    ['new-task', (t) => t('New task'), s.newTask],
    ['refresh-mrs', (t) => t('Refresh MRs'), s.refreshMrs],
    ['mark-read', (t) => t('Mark notices read'), s.markAllRead],
    ['tutorial', (t) => t('Tutorial'), s.tutorial],
    ['theme-light', (t) => t('Light theme'), () => s.setTheme('light')],
    ['theme-dark', (t) => t('Dark theme'), () => s.setTheme('dark')],
    ['theme-auto', (t) => t('Auto theme'), () => s.setTheme('auto')],
    ['palette-original', (t) => t('Original palette'), () => s.setPalette('original')],
    ['palette-graphite', (t) => t('Graphite palette'), () => s.setPalette('graphite')],
    ['lang-es', (t) => t('Language: {name}', { name: 'Español' }), () => s.setLanguage('es')], // i18n-ignore
    ['lang-en', (t) => t('Language: {name}', { name: 'English' }), () => s.setLanguage('en')],
    ['lang-system', (t) => t('Language: {name}', { name: t('System') }), () => s.setLanguage('system')],
    ['connect-jira', (t) => t('Connect Jira@@action'), () => s.connect('jira')],
    ['connect-github', (t) => t('Connect GitHub'), () => s.connect('github')],
    ['connect-gitlab', (t) => t('Connect GitLab'), () => s.connect('gitlab')],
    ...(s.copyReport ? [['copy-report', (t: Say) => t('Copy report'), s.copyReport] as [string, Say1, () => void]] : [])
  ]
  // Stable: only a work that needs you moves, to the front of the works (W745).
  const works = [...s.workspaces].sort((a, b) => Number(s.states[b.id] === 'needs-you') - Number(s.states[a.id] === 'needs-you'))
  const r = s.mrs
  // The same MR can sit in Mías and Sigo at once.
  const mrs = r ? [...new Map([...r.mine, ...r.review, ...r.following].map((m) => [m.url, m])).values()] : []
  return [
    ...screens.map(([id, say]): PaletteItem => ({ id: `screen:${id}`, kind: 'screen', label: say(t), search: say(both), run: () => s.go(id) })),
    ...actions.map(([id, say, run]): PaletteItem => ({ id: `action:${id}`, kind: 'action', label: say(t), search: say(both), run })),
    ...works.map((w): PaletteItem => {
      const state = stateOf(s.states, w)
      return { id: `ws:${w.id}`, kind: 'workspace', label: `${nameOf(w)} · ${w.repoId}`, search: `${w.branch} ${both(w.merged ? 'Merged' : STATE_KEYS[state])}`, state, merged: w.merged, run: () => s.openWorkspace(w.id) }
    }),
    ...mrs.map((m): PaletteItem => ({ id: `mr:${m.url}`, kind: 'mr', label: `${m.title} · ${m.project}`, run: () => s.openMr(m.url) })),
    ...s.issues.map((i): PaletteItem => ({ id: `task:${i.key}`, kind: 'task', label: `${i.key} ${i.summary}`, run: () => s.startTask(i) }))
  ]
}

/** W1666: what was said, each with its work's own name; one whose work is not in the list is left out. */
export function saidItems(items: PaletteItem[], said: ChatSaid[], go: (m: ChatSaid) => void): PaletteItem[] {
  return said.flatMap((m): PaletteItem[] => {
    const work = items.find((i) => i.id === `ws:${m.work}`)
    return work ? [{ id: `said:${m.work}:${m.id}`, kind: 'message', label: work.label, said: m, run: () => go(m) }] : []
  })
}

export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Every typed word must appear in the label, ignoring case and accents; at most 50 kept. */
export function filterItems(items: PaletteItem[], query: string): PaletteItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return items.filter((i) => words.every((w) => fold(`${i.label} ${i.search ?? ''}`).includes(w))).slice(0, MAX_SHOWN)
}
