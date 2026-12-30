import type { PodRollout } from '../../preload/api'
import { ago } from '../flow/ActivityFeed'
import { useT, type T } from '../ui'

/** P77: how a deployment goes, in words. */
export function rolloutSays(t: T, { state, total, updated, silent, since }: PodRollout, now: number): string {
  const when = ago(t, Date.parse(since) / 1000, now)
  if (state === 'done') return `${t('Deployed')} · ${when}`
  return [
    ...(state === 'stuck' ? [t('Stuck'), when] : state === 'paused' ? [t('Paused@@deployment')] : []),
    t('{n} of {total} with the new version', { n: updated, total }),
    ...(silent === 1 ? [t('1 does not answer yet')] : silent > 1 ? [t('{n} do not answer yet', { n: silent })] : [])
  ].join(' · ')
}

/** P77: what is being deployed in a namespace, over its pods; `onOpen` is missing for one that has none (P78). */
export function Rollouts({ of, onOpen }: { of: PodRollout[]; onOpen: (r: PodRollout) => (() => void) | undefined }) {
  const t = useT()
  const now = Date.now()
  return (
    <div role="group" aria-label={t('Deployments')} className="rollouts">
      {of.map((r) => {
        const open = onOpen(r)
        const inside = (
          <>
            <b>{r.name}</b>
            <span>{rolloutSays(t, r, now)}</span>
            {r.state !== 'done' && (
              <span className="rollout-bar" aria-hidden="true">
                <i style={{ width: `${r.total ? (100 * r.updated) / r.total : 100}%` }} />
              </span>
            )}
          </>
        )
        return open ? (
          <button key={r.name} type="button" className={`rollout ${r.state}`} onClick={open}>
            {inside}
          </button>
        ) : (
          <div key={r.name} className={`rollout ${r.state}`}>
            {inside}
          </div>
        )
      })}
    </div>
  )
}
