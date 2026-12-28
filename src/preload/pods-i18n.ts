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

/** P22: the title and the words of a `pod` notice, from what it keeps. */
export function podNews(t: T, name: string, vars: Record<string, string | number | null> = {}): { title: string; body: string } {
  const [cluster, ns, reason] = [vars['cluster'], vars['ns'], vars['reason']].map((v) => String(v ?? '')) as [string, string, string]
  if (vars['trouble']) return { title: t('{cluster} is not being watched', { cluster }), body: podsTrouble(t, vars['trouble'] as PodsTrouble, cluster) }
  if (vars['stuck']) return { title: t('{name} does not finish deploying', { name }), body: `${ns} · ${cluster}` }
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
