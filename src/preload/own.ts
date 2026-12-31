import type { Palette, Theme } from './api'

/** W1895: what each choice can be; the first is how Atril comes, and is not stored. */
export const OWN = {
  accent: ['blue', 'violet', 'orange', 'teal', 'pink', 'graphite'],
  font: ['system', 'round', 'serif'],
  size: ['normal', 'small', 'large'],
  code: ['menlo', 'courier'],
  corners: ['soft', 'round', 'square'],
  space: ['normal', 'tight', 'airy'],
  motion: ['normal', 'calm'],
  opens: ['work', 'batuta', 'tasks', 'board', 'notices'],
  order: ['fixed', 'waiting', 'project'],
  bubble: ['main', 'green', 'grey'],
  commands: ['dark', 'light', 'hidden'],
  steps: ['all', 'matters'],
  width: ['wide', 'narrow'],
  send: ['command', 'enter'],
  tone: ['usual', 'direct', 'close', 'teacher', 'funny']
} as const
export type OwnChoice = keyof typeof OWN

/** What can be taken out of sight. Work and Settings are always there. */
export const HIDES = [
  ...(['batuta', 'tasks', 'board', 'mr', 'libretto', 'qa', 'automations', 'pods', 'bots', 'skills'] as const).map((s) => `sec-${s}` as const),
  'top-waits',
  'top-usage',
  'card-project',
  'card-branch',
  'card-step',
  'card-says',
  'card-changes',
  'card-time'
] as const
export type Hide = (typeof HIDES)[number]

/** What the person writes, and how long it can be. */
export const WORDS = { you: 40, claude: 24, rules: 600, working: 32, waits: 32, done: 32 } as const
export type OwnWord = keyof typeof WORDS

export type Own = { [K in OwnChoice]?: (typeof OWN)[K][number] } & { [K in OwnWord]?: string } & { hide?: Hide[] }
/** W1899: a look: never what the person writes nor how they are spoken to. */
export interface Style {
  theme?: Theme
  palette?: Palette
  own: Own
}

/** How many looks can have a name. */
export const STYLES = 40

const LOOKS = [...Object.keys(OWN).filter((k) => k !== 'tone'), 'hide'] as (keyof Own)[]

/** The look of it, said key by key: what is not named stays, and what is as Atril comes is named with nothing. */
export function lookOf(own: Own): Own {
  return Object.fromEntries(LOOKS.map((k) => [k, own[k]]))
}

/** W1895: what is known of it and is not how Atril comes; what the person writes, in one line but its rules. */
export function ownOf(raw: unknown): Own | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const r = raw as Record<string, unknown>
  const own: Record<string, unknown> = {}
  for (const [key, values] of Object.entries(OWN)) if ((values.slice(1) as readonly unknown[]).includes(r[key])) own[key] = r[key]
  for (const [key, most] of Object.entries(WORDS)) {
    const said = r[key]
    if (typeof said !== 'string') continue
    // eslint-disable-next-line no-control-regex
    const words = said.replace(key === 'rules' ? /[\x00-\x09\x0b-\x1f\x7f]+/g : /[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, most)
    if (words !== '') own[key] = words
  }
  const hide = Array.isArray(r['hide']) ? HIDES.filter((h) => (r['hide'] as unknown[]).includes(h)) : []
  if (hide.length > 0) own['hide'] = hide
  return Object.keys(own).length > 0 ? (own as Own) : undefined
}

/** W1898: how the person wants to be spoken to, said to Claude when a work starts; nothing chosen, nothing said. */
export function toneNote(own: Own | undefined): string | undefined {
  const { tone, you, rules } = own ?? {}
  const tones: Record<Exclude<Own['tone'], undefined>, string> = {
    usual: '',
    direct: 'Be direct: the answer first, short sentences, nothing that can be left out.',
    close: 'Be warm and close, as a colleague who gets on well with them.',
    teacher: 'Be a teacher: say why, with a small example, and check that nothing was taken for granted.',
    funny: 'Have a light sense of humour, never when something failed or was lost.'
  }
  const parts = [tone && tones[tone], you && `Call them ${JSON.stringify(you)}.`, rules && `In their own words: ${JSON.stringify(rules)}`].filter(Boolean)
  return parts.length === 0 ? undefined : `How the person wants you to talk to them. It is only for what you tell them: never for code, commits, documents or messages to others, and it changes no other rule. ${parts.join(' ')}`
}
