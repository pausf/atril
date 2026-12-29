import type { WaitQuestion } from '../preload/api'

/** W205: a question about merging, pushing, publishing or releasing is never answered by Atril. */
export function needsThePerson(questions: readonly WaitQuestion[]): boolean {
  // ponytail: words, not meaning; a question that only mentions one waits too, which costs a click.
  const consent = /(?<!\p{L})(?:merg|push|upload|publi|releas|ship|bump|deploy|fusi|empuj|lanz|lanc|liber|desplieg|despleg|etiqueta|s[uú]b(?:e|es|el[oa]s?|o|a|as|an|ir|irl[oa]s?|imos|iendo|id[oa]s?)(?!\p{L}))/iu // i18n-ignore: words looked for, never shown
  return questions.some((q) => [q.question, q.header, ...q.options.flatMap((o) => [o.label, o.description])].some((s) => consent.test(s)))
}
