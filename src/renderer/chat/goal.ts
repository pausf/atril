import type { ChatMessage } from '../../preload/api'

const ENDS = /^(clear|stop|off|reset|none|cancel)$/i

/** W1934: what the person asked the agent not to leave; null when they said something else since, undefined when nothing here tells. */
export function goalOf(messages: ChatMessage[]): string | null | undefined {
  for (const m of messages.toReversed()) {
    if (m.kind !== 'person' || m.asked !== undefined) continue
    if (!m.command) return null
    const [, name, words] = /^\/(\S+)\s*([^]*)$/.exec(m.text) ?? []
    if (name === 'clear') return null
    if (name === 'goal' && words) return ENDS.test(words) ? null : words
  }
  return undefined
}
