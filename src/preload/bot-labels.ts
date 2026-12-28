import type { Bots } from './api'
import ICONS_DATA from './bot-icons.json'

/** BT23: what a bot takes care of, in Atril: some words and one of the icons. */
export interface BotLabel {
  label: string
  icon: string
}
/** What the person chose of it; the rest is worked out. */
export type OwnLabel = Partial<BotLabel>
type T = (text: string) => string

/** The most characters a label has. */
export const LABEL_MOST = 24
/** `words`: how what it is for is known, in both languages, by how each begins. */
export const ICONS: readonly { id: string; words: string; draw: string }[] = ICONS_DATA

export const iconNames = (t: T): Record<string, string> => ({
  'git-pull-request': t('MR'),
  'git-branch': t('Branches'),
  'git-merge': t('Conflicts'),
  'check-check': t('CI'),
  'flask-conical': t('Tests@@role'),
  bug: t('Errors'),
  shield: t('Security'),
  package: t('Dependencies'),
  'key-round': t('Permissions'),
  rocket: t('Deploys'),
  container: t('Pods'),
  server: t('Servers'),
  cloud: t('Cloud'),
  database: t('Database'),
  activity: t('Performance'),
  'chart-line': t('Metrics'),
  gauge: t('Usage'),
  network: t('Network'),
  globe: t('Web'),
  search: t('SEO'),
  code: t('Code'),
  terminal: t('Scripts'),
  webhook: t('API'),
  smartphone: t('Mobile'),
  accessibility: t('Accessibility'),
  palette: t('Design'),
  image: t('Images'),
  video: t('Video'),
  languages: t('Translations'),
  'file-text': t('Documents'),
  'pen-line': t('Writing@@role'),
  'book-open': t('Learning'),
  'list-checks': t('Jira'),
  kanban: t('Board'),
  calendar: t('Meetings'),
  clock: t('Daily'),
  newspaper: t('Summary'),
  bell: t('Alerts'),
  mail: t('Mail'),
  'message-circle': t('Messages'),
  phone: t('Support'),
  'life-buoy': t('Incidents'),
  'shopping-cart': t('Cart'),
  'credit-card': t('Payments'),
  receipt: t('Invoices'),
  truck: t('Shipping'),
  store: t('Shop'),
  percent: t('Offers'),
  coins: t('Costs'),
  users: t('Customers'),
  star: t('Opinions'),
  megaphone: t('Marketing'),
  pill: t('Pharmacy'),
  scale: t('Legal'),
  eye: t('Watching'),
  'trash-2': t('Clean-up'),
  archive: t('Backups'),
  'refresh-cw': t('Updates'),
  layers: t('Architecture'),
  plug: t('Integrations'),
  lightbulb: t('Ideas'),
  target: t('Goals'),
  'map-pin': t('Places'),
  heart: t('Team health'),
  coffee: t('Breaks'),
  sparkles: t('AI'),
  bot: t('Other')
})

const flat = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** How many words of a text are of an icon. A short one is only itself: «ci» is not in «cita». */
function hits(words: string, text: string): number {
  const all = words.split(' ').filter(Boolean)
  return flat(text).split(/[^a-z0-9]+/).filter((s) => all.some((w) => (w.length < 4 ? s === w || s === `${w}s` : s.startsWith(w)))).length
}
/** They say how it is done more than what it is about: «tell me each day if a payment fails» is about payments. */
const weight = (id: string): number => (['bell', 'eye', 'clock', 'newspaper', 'lightbulb'].includes(id) ? 1 : 3)

/** The icon whose words are said the most; none when none is. */
export function iconFor(text: string): string | undefined {
  let best: string | undefined
  let most = 0
  for (const { id, words } of ICONS) {
    const n = hits(words, text) * weight(id)
    if (n > most) [best, most] = [id, n]
  }
  return best
}

/** BT23: every icon, those that a text is about first. */
export const byText = (text: string): string[] => ICONS.map((i) => ({ id: i.id, off: hits(i.words, text) === 0 })).sort((a, b) => Number(a.off) - Number(b.off)).map((i) => i.id)

/** BT23: those with a word that begins like that, in either language. */
export function searched(t: T, said: string): string[] {
  const q = flat(said).trim()
  const names = iconNames(t)
  return ICONS.filter(({ id, words }) => flat(names[id]!).includes(q) || words.split(' ').some((w) => w.startsWith(q))).map((i) => i.id)
}

/** What it is about by its words; nothing when none matches. */
export function labelFor(t: T, text: string): BotLabel | undefined {
  const icon = iconFor(text)
  return icon ? { label: iconNames(t)[icon]!, icon } : undefined
}

/** What the person chose, then what Claude said, then the words that match. */
export function filled(t: T, own: OwnLabel, guess: BotLabel | undefined, text: string): BotLabel {
  const rest = guess ?? labelFor(t, text)
  // An icon by itself says what it is.
  return { label: own.label ?? rest?.label ?? (own.icon ? iconNames(t)[own.icon]! : ''), icon: own.icon ?? rest?.icon ?? 'bot' }
}

/** Only a label that fits and an icon there is; without one, that of its words. An empty label is one too: it has neither. */
export function toLabel(raw: unknown): BotLabel | undefined {
  const { label, icon } = Object(raw) as Record<string, unknown>
  if (typeof label !== 'string') return undefined
  const words = label.replace(/\s+/g, ' ').trim()
  const id = icon === undefined ? (iconFor(words) ?? 'bot') : ICONS.find((i) => i.id === icon)?.id
  return id && words.length <= LABEL_MOST ? { label: words, icon: id } : undefined
}

/** BT25: whether a new one can be asked for: there is an OpenBot, or one already waits. */
export const canMake = (data: Bots): boolean => data.state !== 'missing' || !!data.installed || !!data.next
