type T = (text: string, vars?: Record<string, string | number>) => string

/** W1688: the stored line of a turn that Claude ended, which asks nothing. */
export const claudeFailed = (text: string | undefined): boolean => text?.startsWith('Se ha parado') === true

/**
 * S27: the hook (resources/summarise.mjs) writes its lines in Spanish. This turns Atril's own
 * prefix into the current language and keeps the rest — paths, commands, Claude's words — as
 * `{detail}`. A line with no known prefix comes back untouched. One literal t() per prefix (S16).
 */
export function localiseActivity(text: string, t: T): string {
  if (text === 'Claude te necesita') return t('Claude needs you')
  if (text === 'Claude ha terminado') return t('Claude has finished')
  if (text === 'Se ha parado: has llegado al límite de Claude') return t("It has stopped: you have reached Claude's limit") // i18n-ignore: matches the hook's Spanish, shown through t()
  if (text === 'Se ha parado: Claude necesita que vuelvas a iniciar sesión') return t('It has stopped: Claude needs you to sign in again') // i18n-ignore: matches the hook's Spanish, shown through t()
  if (text === 'Se ha parado por un error') return t('It has stopped because of an error')
  if (text === 'Sigue: le quedan casillas abiertas') return t('Keeps going: boxes still open')
  if (text === 'Esperando a un subagente') return t('Waiting for a subagent')
  if (text === 'Bloqueado: la MR no lleva sus evidencias') return t('Blocked: the MR lacks its evidence') // i18n-ignore: matches the hook's Spanish, shown through t()
  if (text === 'Bloqueado: la MR no lleva vídeo de prueba') return t('Blocked: the MR has no proof video') // i18n-ignore: matches the hook's Spanish, shown through t()
  if (text === 'Bloqueado: borraría un cambio sin commit') return t('Blocked: it would delete an uncommitted change') // i18n-ignore: matches the hook's Spanish, shown through t()
  if (text === 'Esperando a una shell en segundo plano') return t('Waiting for a background shell')
  // W203: lines written before the hook told Claude Code's English messages in Atril's words.
  const tool = /^Te pregunta: Claude needs your permission to use (.+)$/.exec(text) // i18n-ignore: matches Claude Code's English, never shown
  if (tool) return t('Asks you: may it use {detail}?', { detail: tool[1]! })
  if (text.startsWith('Te pregunta: Claude needs your permission')) return t('Asks you: may it go on?')
  if (text.startsWith('Te pregunta: Claude is waiting for your input')) return t('Claude needs you')
  const failed = /^✗ ([\s\S]*) falló$/.exec(text) // i18n-ignore: matches the hook's Spanish, never shown
  if (failed) return t('✗ {detail} failed', { detail: failed[1]! })
  const after = (prefix: string): string | null => (text.startsWith(prefix) ? text.slice(prefix.length) : null)
  let d: string | null
  if ((d = after('Se ha parado por un error: ')) !== null) return t('It has stopped because of an error: {detail}', { detail: d })
  if ((d = after('Lanzando un subagente: ')) !== null) return t('Launching a subagent: {detail}', { detail: d })
  if ((d = after('Le has escrito: ')) !== null) return t('You wrote: {detail}', { detail: d })
  if ((d = after('Te pregunta: ')) !== null) return t('Asks you: {detail}', { detail: d })
  if ((d = after('Decidió: ')) !== null) return t('Decided: {detail}', { detail: d }) // i18n-ignore: matches main's line, shown through t()
  if ((d = after('Atascado en ')) !== null) return t('Stuck on {detail}', { detail: d })
  if ((d = after('Claude dice: ')) !== null) return t('Claude says: {detail}', { detail: d })
  if ((d = after('Le dice a otro agente: ')) !== null) return t('Tells another agent: {detail}', { detail: d })
  if ((d = after('Escribiendo ')) !== null) return t('Writing {detail}', { detail: d })
  if ((d = after('Ejecutando ')) !== null) return t('Running {detail}', { detail: d })
  if ((d = after('Editando ')) !== null) return t('Editing {detail}', { detail: d })
  if ((d = after('Leyendo ')) !== null) return t('Reading {detail}', { detail: d })
  if ((d = after('Buscando ')) !== null) return t('Searching {detail}', { detail: d })
  return text
}

/** W1907, W1908: what a work is at. No hook tells that a question was answered: its line stays the newest while it goes on. */
export function workLine(text: string, working: boolean, t: T): string {
  if (working && (text === 'Claude te necesita' || text.startsWith('Te pregunta: '))) return t('Working')
  const said = localiseActivity(text, t)
  return /^(Claude dice|Te pregunta|Le has escrito): /.test(text) ? said.replace(/\*\*|`/g, '') : said // i18n-ignore: matches the hook's Spanish, never shown
}
