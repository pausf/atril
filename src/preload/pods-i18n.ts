import type { Notice, Pod, PodsAsked, PodsTrouble } from './api'

type T = (text: string, vars?: Record<string, string | number>) => string

/** How a pod is, in words: the «Pods» screen and the notice of a fall say the same. */
export function podState(t: T, { state, reason }: Pick<Pod, 'state' | 'reason'>): string {
  if (state === 'well') return t('Well@@pod')
  if (state === 'finished') return t('Finished@@pod')
  if (state === 'leaving') return t('Closing@@pod')
  const known: Record<string, string> = {
    CrashLoopBackOff: t('It restarts over and over'),
    ImagePullBackOff: t('It cannot get its image'),
    ErrImagePull: t('It cannot get its image'),
    CreateContainerConfigError: t('Some setting is missing'),
    OOMKilled: t('It ran out of memory'),
    Error: t('It ended with an error'),
    Evicted: t('Its machine threw it out'),
    Unschedulable: t('No machine has room for it')
  }
  return known[reason] ?? (reason || (state === 'down' ? t('It does not get ready') : t('Starting@@pod')))
}

/** P7. */
export function podsTrouble(t: T, trouble: PodsTrouble, cluster: string): string {
  return ({
    'no-kubectl': t('kubectl is not on this Mac.'),
    'no-cluster': t('kubectl has no cluster yet.'),
    'signed-out': t('Your session in {cluster} has ended.', { cluster }),
    silent: t('{cluster} does not answer.', { cluster }),
    'not-allowed': t('Your user may not see the pods of {cluster}.', { cluster }),
    other: t('{cluster} could not be read.', { cluster })
  })[trouble]
}

/** P94: what is ahead of what is watched, by what its notice keeps. */
function aheadNews(t: T, name: string, vars: Record<string, string | number | null>, lang: string): [title: string, how: string] {
  const [what, which] = String(vars['ahead']).split(' ') as [string, string]
  if (what === 'memory') return [t('{name} will run out of memory', { name }), t('In about {n} min', { n: Number(vars['minutes']) })]
  if (what === 'late') return [t('{name} has not run', { name }), t('It was due on {when}', { when: new Date(String(vars['due'])).toLocaleString(lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }) })]
  if (what === 'disk') return [t('The disk of {name} is almost full', { name }), t('{which} at {n} %', { which, n: Number(vars['full']) })]
  const days = Number(vars['days'])
  if (days < 0) return [t('The certificate of {host} has ended', { host: which }), name]
  return [t('The certificate of {host} is about to end', { host: which }), `${name} · ${days === 0 ? t('Today@@ends') : days === 1 ? t('In 1 day') : t('In {n} days', { n: days })}`]
}

/** P22: the title and the words of a `pod` notice, from what it keeps. */
export function podNews(t: T, name: string, vars: Record<string, string | number | null> = {}, lang = 'es-ES'): { title: string; body: string } {
  const [cluster, ns, reason] = [vars['cluster'], vars['ns'], vars['reason']].map((v) => String(v ?? '')) as [string, string, string]
  if (vars['trouble']) return { title: t('{cluster} is not being watched', { cluster }), body: podsTrouble(t, vars['trouble'] as PodsTrouble, cluster) }
  if (vars['stuck']) return { title: t('{name} does not finish deploying', { name }), body: `${ns} · ${cluster}` }
  if (vars['ahead']) {
    const [title, how] = aheadNews(t, name, vars, lang)
    return { title, body: [how, ns, cluster].join(' · ') }
  }
  return { title: t('{name} is down', { name }), body: [podState(t, { state: 'down', reason }), ns, cluster].join(' · ') }
}

/** The name of what is watched, without its kind. */
export function nameOf(of: string): string {
  return of.slice(of.indexOf('/') + 1)
}

/** P29: where a `pod` notice leads. */
export function podTarget({ vars = {} }: Pick<Notice, 'vars'>): { kind: 'pod' } & PodsAsked {
  return {
    kind: 'pod',
    cluster: String(vars['cluster']),
    ...(vars['of'] && { ns: String(vars['ns']), of: String(vars['of']) })
  }
}
