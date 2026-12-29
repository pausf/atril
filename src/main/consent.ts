import type { WaitQuestion } from '../preload/api'

// ponytail: words, not meaning; a question that only mentions one waits too, which costs a click.
const CONSENT = /(?<!\p{L})(?:merg|push|upload|publi[shcq]|releas|ship|bump|deploy|fusi[oó]n|empuj|lanz|lanc[eé]|liber|despli?eg|etiqueta|s[uú]b(?:e|es|el[oa]s?|o|a|as|an|ir|irl[oa]s?|imos|iendo|id[oa]s?)(?!\p{L}))/iu // i18n-ignore: words looked for, never shown

/** W205: a question about merging, pushing, publishing or releasing is never answered by Atril. */
export function needsThePerson(questions: readonly WaitQuestion[]): boolean {
  return questions.some((q) => [q.question, q.header, ...q.options.flatMap((o) => [o.label, o.description])].some((s) => CONSENT.test(s)))
}
