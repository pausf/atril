import type { IpcMain } from 'electron'
import type { JiraIssue, LinkCard, MrItem, MrLists } from '../preload/api'
import { t } from './lang'

const MOST = 6

/** What Atril has already read: a link in a message never makes it ask anywhere. */
export interface Known {
  mrs: MrLists | null
  issues: JiraIssue[]
  /** The sites the person connected. */
  jira: string | undefined
  gitlab: string | undefined
}

function stateOf(m: MrItem): Pick<LinkCard, 'state' | 'tone'> {
  if (m.conflict) return { state: t('In conflict'), tone: 'bad' }
  if (m.ci === 'fail') return { state: t('CI is failing'), tone: 'bad' }
  return m.mergeable ? { state: t('Ready to merge@@one'), tone: 'ok' } : {}
}

/** The forges do not tell capitals apart in a project's name; the address of the list is the one its screen knows. */
function mrCard(url: string, ref: string, { mrs }: Known): LinkCard {
  const m = mrs && [...mrs.mine, ...mrs.review, ...mrs.following].find((x) => x.url.toLowerCase() === url.toLowerCase())
  return { url: m?.url ?? url, kind: 'mr', ref, ...(m && { title: m.title, ...stateOf(m), here: true }) }
}

function figmaName(name: string): string | undefined {
  try {
    return decodeURIComponent(name).replaceAll('-', ' ').trim()
  } catch {
    // Not a name anybody could read.
  }
}

/** W1641: an address counts by its whole origin: one that only looks like it is none. */
function cardOf(text: string, known: Known): LinkCard | null {
  if (!URL.canParse(text)) return null
  const { origin, pathname, href } = new URL(text)
  const pull = origin === 'https://github.com' && /^\/([^/]+\/[^/]+)\/pull\/(\d+)(?=\/|$)/.exec(pathname)
  if (pull) return mrCard(origin + pull[0], `${pull[1]}#${pull[2]}`, known)
  const merge = [known.gitlab, 'https://gitlab.com'].includes(origin) && /^\/([^/]+(?:\/[^/]+)+)\/-\/merge_requests\/(\d+)(?=\/|$)/.exec(pathname)
  if (merge) return mrCard(origin + merge[0], `${merge[1]}!${merge[2]}`, known)
  const task = origin === known.jira && /^\/browse\/([A-Z][A-Z0-9_]*-\d+)(?=\/|$)/.exec(pathname)
  if (task) {
    const issue = known.issues.find((i) => i.key === task[1])
    return { url: origin + task[0], kind: 'task', ref: task[1]!, ...(issue && { title: issue.summary, state: issue.status }) }
  }
  const file = ['https://figma.com', 'https://www.figma.com'].includes(origin) && /^\/(?:design|file|board|proto|slides)\/[^/]+(?:\/([^/]*))?/.exec(pathname)
  if (!file) return null
  const title = figmaName(file[1] ?? '')
  return { url: href, kind: 'figma', ref: 'Figma', ...(title && { title }) }
}

export function cardsOf(urls: string[], known: Known, most = MOST): LinkCard[] {
  const cards = new Map<string, LinkCard>()
  for (const url of urls) {
    const card = cardOf(url, known)
    // Two files of Figma may differ only in capitals.
    const same = card?.kind === 'mr' ? card.url.toLowerCase() : card?.url
    if (card && !cards.has(same!)) cards.set(same!, card)
    if (cards.size === most) break
  }
  return [...cards.values()]
}

/** W1930: what a «#» can name: what Atril last read, in the order of its lists. */
export function namedOf(known: Known): LinkCard[] {
  const { mrs, issues, jira } = known
  const urls = [...(mrs ? [...mrs.mine, ...mrs.review, ...mrs.following].map((m) => m.url) : []), ...issues.map((i) => `${jira}/browse/${i.key}`)]
  return cardsOf(urls, known, Infinity)
}

export function serveLinks(ipc: Pick<IpcMain, 'handle'>, known: () => Promise<Known>): void {
  ipc.handle('atril:chat:links', async (_e, urls: unknown) => (Array.isArray(urls) ? cardsOf(urls.filter((u) => typeof u === 'string'), await known()) : []))
  ipc.handle('atril:chat:known', async () => namedOf(await known()))
}
