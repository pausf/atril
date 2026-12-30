/** W1875: the versions of each, newest first. ponytail: by hand; ask Claude Code for its list the day it gives one. */
export const VERSIONS = {
  opus: ['claude-opus-5-6', 'claude-opus-5-5', 'claude-opus-5', 'claude-opus-4-8'],
  sonnet: ['claude-sonnet-5-6', 'claude-sonnet-5-5', 'claude-sonnet-5'],
  haiku: ['claude-haiku-5-5', 'claude-haiku-4-5']
} as const

export type Family = keyof typeof VERSIONS
/** A family alone is always its latest version. */
export type Model = 'default' | Family | (typeof VERSIONS)[Family][number]

export const MODELS: readonly Model[] = ['default', 'opus', ...VERSIONS.opus, 'sonnet', ...VERSIONS.sonnet, 'haiku', ...VERSIONS.haiku]

export const familyOf = (m: Model): 'default' | Family => (m.startsWith('claude-') ? m.split('-')[1] : m) as 'default' | Family

/** «Opus», «Opus 5.6». */
export function modelTitle(m: Exclude<Model, 'default'>): string {
  const [family, ...version] = m.replace('claude-', '').split('-')
  return [family![0]!.toUpperCase() + family!.slice(1), version.join('.')].filter(Boolean).join(' ')
}
