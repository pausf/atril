/** W1938: `STRIPE_SECRET_KEY`: two parts or more, one of them the word of a key. */
const NAME = /[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+/
const WORD = /(?:^|_)(?:KEY|TOKEN|SECRET|PASSWORD)(?:_|$)/
export const isKeyName = (name: string): boolean => name.length <= 64 && new RegExp(`^${NAME.source}$`).test(name) && WORD.test(name)

/** What gives the key inside a command, without it being in the command. */
export const readKey = (name: string): string => `$(security find-generic-password -s atril-${name} -w)`

const ASKS = /\?|(?<!\p{L})(?:needs?|missing|give|set|provide|paste|necesit[oa]|falta|dame|pásame|pon|define)(?!\p{L})/iu // i18n-ignore: what the agent may write

/** W1938: the first key a text of the agent asks for. */
export function keyAsked(text: string): string | undefined {
  // Also one inside a list or a quote, and one that never closes.
  const lines = text.replace(/^[ \t>*+-]*(`{3,}|~{3,})[^]*?(?:^[ \t>]*\1|$(?![^]))/gm, '').split(/\n|(?<=[.!?])\s/)
  for (const line of lines) {
    if (!ASKS.test(line)) continue
    const name = line.match(new RegExp(`(?<![\\w-])${NAME.source}(?![\\w-])`, 'g'))?.find(isKeyName)
    if (name) return name
  }
}

const KNOWN: [begins: string, name: string][] = [
  ['sk-ant-', 'ANTHROPIC_API_KEY'],
  ['[sr]k_(?:live|test)_', 'STRIPE_SECRET_KEY'],
  ['gh[pos]_|github_pat_', 'GITHUB_TOKEN'],
  ['glpat-', 'GITLAB_TOKEN'],
  ['xox[bp]-', 'SLACK_TOKEN'],
  ['AIza', 'GOOGLE_API_KEY'],
  ['AKIA', 'AWS_ACCESS_KEY_ID']
]
const SHAPE = new RegExp(`(?<![\\w-])(?:${KNOWN.map(([begins]) => `(${begins})`).join('|')})[\\w-]{16,}`)

/** W1941: the first key in what is being written, and the name its service gives it. */
export function keyIn(text: string): { secret: string; name: string } | undefined {
  const m = SHAPE.exec(text)
  return m ? { secret: m[0], name: KNOWN[m.slice(1).findIndex(Boolean)]![1] } : undefined
}
