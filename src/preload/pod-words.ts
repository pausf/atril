import type { Pod, PodsTrouble } from './api'

type T = (text: string, vars?: Record<string, string | number>) => string

/** P3, P4: how a pod is, in words. */
export function podText(t: T, { state, reason }: Pick<Pod, 'state' | 'reason'>): string {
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

/** P7: what happens, in a line. */
export function troubleText(t: T, trouble: PodsTrouble, cluster: string): string {
  return {
    'no-kubectl': t('kubectl is not on this Mac.'),
    'no-cluster': t('kubectl has no cluster yet.'),
    'signed-out': t('Your session in {cluster} has ended.', { cluster }),
    silent: t('{cluster} does not answer.', { cluster }),
    'not-allowed': t('Your user may not see the pods of {cluster}.', { cluster }),
    other: t('{cluster} could not be read.', { cluster })
  }[trouble]
}
