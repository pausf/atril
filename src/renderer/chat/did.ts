import type { ChatStep } from '../../preload/api'
import type { IconName } from '../components/Icon'
import type { T } from '../ui'

const KINDS: { icon: IconName; of: RegExp; say: (t: T, n: number) => string }[] = [
  { icon: 'a-read', of: /^(Read|NotebookRead)$/, say: (t, n) => (n === 1 ? t('read 1 file') : t('read {n} files', { n })) },
  { icon: 'a-edit', of: /^(Edit|Write|MultiEdit|NotebookEdit)$/, say: (t, n) => (n === 1 ? t('1 edit') : t('{n} edits', { n })) },
  { icon: 'a-run', of: /^(Bash|BashOutput|KillShell)$/, say: (t, n) => (n === 1 ? t('1 command') : t('{n} commands', { n })) },
  { icon: 'a-search', of: /^(Grep|Glob|LS|ToolSearch)$/, say: (t, n) => (n === 1 ? t('1 search') : t('{n} searches', { n })) },
  { icon: 'link', of: /^(WebFetch|WebSearch)$/, say: (t, n) => (n === 1 ? t('1 web lookup') : t('{n} web lookups', { n })) },
  { icon: 'a-agent', of: /^(Task|Agent)$/, say: (t, n) => (n === 1 ? t('1 subagent') : t('{n} subagents', { n })) },
  { icon: 'a-tool', of: /./, say: (t, n) => (n === 1 ? t('1 more step') : t('{n} more steps', { n })) }
]

/** What a stretch of tools did, counted by kind in the order of KINDS. */
export function countOf(t: T, steps: ChatStep[]): { icon: IconName; n: number; words: string }[] {
  const counts = KINDS.map(() => 0)
  for (const s of steps) counts[KINDS.findIndex((k) => k.of.test(s.name))]! += 1
  return KINDS.flatMap((k, i) => (counts[i] === 0 ? [] : [{ icon: k.icon, n: counts[i]!, words: k.say(t, counts[i]!) }]))
}
/** W1467: the commands, which have their console, apart from the rest. */
export const apart = (steps: ChatStep[]): { ran: ChatStep[]; rest: ChatStep[] } => ({ ran: steps.filter((s) => s.command !== undefined), rest: steps.filter((s) => s.command === undefined) })
export function didLabel(t: T, steps: ChatStep[]): string {
  const said = countOf(t, steps).map((c) => c.words).join(' · ')
  return said.charAt(0).toUpperCase() + said.slice(1)
}
