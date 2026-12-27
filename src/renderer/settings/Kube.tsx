import { useCallback, useEffect, useState } from 'react'
import type { Clusters, KubeState } from '../../preload/api'
import { podsTrouble } from '../../preload/pods-i18n'
import { Problem, rejection } from '../components/Problem'
import { Trouble } from '../pods/Trouble'
import { useT, useUi } from '../ui'

const AGAIN_MS = 5000
const MOST_MS = 120_000

/** P47–P49: the clusters of kubectl, how each one is, and the way in to one whose session has ended. */
export function Kube({ shown, onCount }: { /** It is the section on screen. */ shown: boolean; onCount: (n: number) => void }) {
  const t = useT()
  const { ui, setPodsCluster } = useUi()
  const [all, setAll] = useState<Clusters | null>(null)
  const [states, setStates] = useState<Record<string, KubeState | 'asking'>>({})
  const [refused, setRefused] = useState('')
  /** Signing in to, since when. */
  const [waiting, setWaiting] = useState<Record<string, number>>({})

  const check = useCallback(async (name: string, pressed: boolean): Promise<void> => {
    const got = await window.atril.pods.check(name, pressed).catch((e: unknown): KubeState => ({ trouble: 'other', detail: rejection(e) }))
    setStates((s) => ({ ...s, [name]: got }))
    if (got === 'in') setWaiting((w) => Object.fromEntries(Object.entries(w).filter(([n]) => n !== name)))
  }, [])
  const read = useCallback(async (): Promise<void> => {
    const c = await window.atril.pods.clusters().catch((e: unknown): Clusters => ({ trouble: 'other', detail: rejection(e) }))
    setAll(c)
    onCount('names' in c ? c.names.length : 0)
  }, [onCount])
  useEffect(() => void read(), [read])

  const names = all && 'names' in all ? all.names : []
  const list = names.join('\n')
  const [looked, setLooked] = useState('')
  useEffect(() => {
    if (!shown || !list || looked === list) return
    setLooked(list)
    for (const name of list.split('\n')) void check(name, false)
  }, [shown, list, looked, check])

  // P49.
  useEffect(() => {
    const timer = shown && Object.keys(waiting).length > 0 && setInterval(() => {
      if (document.hidden) return
      for (const [name, at] of Object.entries(waiting)) if (Date.now() - at < MOST_MS) void check(name, false)
    }, AGAIN_MS)
    return () => void (timer && clearInterval(timer))
  }, [shown, waiting, check])

  const press = (name: string): void => {
    setStates((s) => ({ ...s, [name]: 'asking' }))
    void check(name, true)
  }
  const signIn = (name: string, back: boolean): void => {
    setRefused('')
    void window.atril.pods.signIn(name).then(
      () => setWaiting((w) => ({ ...w, [name]: back ? Date.now() : 0 })),
      (e: unknown) => setRefused(rejection(e))
    )
  }
  const chosen = names.find((n) => n === ui?.podsCluster) ?? (all && 'names' in all ? all.current : null)
  return (
    <section className="scard kube" aria-labelledby="kube-h">
      <h3 id="kube-h">Kubernetes</h3>
      <p className="hint2">{t('The clusters of your kubectl. You sign in in the Terminal: Atril keeps no password.')}</p>
      {all && 'trouble' in all && <Trouble of={all} cluster="" onAgain={() => void read()} />}
      {refused && <Problem what={t('The sign-in could not be opened.')} detail={refused} />}
      <ul>
        {names.map((name) => {
          const state = states[name] ?? 'asking'
          const wrong = typeof state === 'object' ? state : null
          const says =
            state === 'in'
              ? t('Connected@@cluster')
              : state === 'asking'
                ? t('Checking…')
                : state === 'unasked'
                  ? t('Not checked')
                  : wrong!.way && name in waiting
                    ? wrong!.way === 'back'
                      ? t('Finish in the Terminal: it comes back by itself.')
                      : t('Finish in the Terminal, and then check again.')
                    : podsTrouble(t, wrong!.trouble, name)
          return (
            <li key={name} className={typeof state === 'object' ? 'bad' : state}>
              <i aria-hidden="true" />
              <b>{name}</b>
              <span role="status" title={wrong?.detail || undefined}>
                {says}
              </span>
              {names.length > 1 &&
                (name === chosen ? (
                  <span className="tag">{t('In Pods')}</span>
                ) : (
                  <button type="button" className="btn" aria-label={t('See {name} in Pods', { name })} onClick={() => setPodsCluster(name)}>
                    {t('See in Pods')}
                  </button>
                ))}
              {wrong?.way && (
                <button type="button" className="btn p" aria-label={t('Sign in to {name}', { name })} onClick={() => signIn(name, wrong.way === 'back')}>
                  {t('Sign in')}
                </button>
              )}
              {(wrong || state === 'unasked') && (
                <button type="button" className="btn" aria-label={t('Check {name}', { name })} onClick={() => press(name)}>
                  {t('Check@@cluster')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
