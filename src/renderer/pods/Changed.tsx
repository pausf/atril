import { useEffect, useRef, useState } from 'react'
import type { PodChange, PodCommits } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

const FIRST = 5

/** P62: changes of a project, each with its MR in the browser. */
export function CommitList({ label, commits, more }: { label: string } & Omit<PodCommits, 'project'>) {
  const t = useT()
  const [all, setAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  // The button goes: the focus stays with what it brought.
  const showAll = (): void => {
    list.current!.focus()
    setAll(true)
  }
  const rest = commits.length - FIRST
  return (
    <>
      <ul ref={list} aria-label={label} tabIndex={-1}>
        {commits.slice(0, all ? undefined : FIRST).map((c, i) => (
          <li key={i}>
            {c.url ? (
              <button type="button" className="linklike" onClick={() => void window.atril.chat.open(c.url!)}>
                {c.title}
              </button>
            ) : (
              c.title
            )}
          </li>
        ))}
        {all && more && <li>{t('and more')}</li>}
      </ul>
      {!all && rest > 0 && (
        <button type="button" className="linklike" onClick={showAll}>
          {t('{n} more', { n: rest })}
        </button>
      )}
    </>
  )
}

function Commits({ of }: { of: PodCommits | 'nowhere' }) {
  const t = useT()
  if (of === 'nowhere') return <p className="m">{t('This version is in none of the projects of this Mac.')}</p>
  if (of.commits.length === 0) return <p className="m">{t('The new version is not ahead of the old one in {project}.', { project: of.project })}</p>
  return <CommitList label={t('Changes in {project}', { project: of.project })} commits={of.commits} more={of.more} />
}

/** P58: what the last deployment changed. Asked once for each pod (P59). */
export function Changed({ cluster, ns, of }: { cluster: string; ns: string; of: string }) {
  const t = useT()
  const [round, setRound] = useState(0)
  const [got, setGot] = useState<PodChange | 'asking'>('asking')
  useEffect(() => {
    let live = true
    void window.atril.pods
      .change(cluster, ns, of, round > 0)
      .catch((e: unknown) => ({ why: rejection(e) }))
      .then((c) => live && setGot(c))
    return () => void (live = false)
  }, [cluster, ns, of, round])
  if (got === 'asking' || got === null) return null
  return (
    <div role="group" className="pod-change" aria-label={t('What changed')}>
      <h3>{t('What changed')}</h3>
      {'why' in got ? (
        <Problem what={t('What changed could not be read.')} fix={t('Check again')} onFix={() => setRound((n) => n + 1)} detail={got.why} />
      ) : 'alone' in got ? (
        <p className="m">{t('There is no earlier version to compare with.')}</p>
      ) : (
        <>
          <p className="m">{got.back ? t('It went back to an earlier version.') : t('Last deployment {when}', { when: ago(t, Date.parse(got.at) / 1000, Date.now()) })}</p>
          {got.images.map((i) => (
            <p key={`${i.name} ${i.from} ${i.to}`}>
              <b>{i.name}</b> {!i.from ? t('{version}, new', { version: i.to }) : !i.to ? t('{version}, taken out', { version: i.from }) : `${i.from} → ${i.to}`}
            </p>
          ))}
          {(got.other || got.images.length === 0) && <p>{!got.other ? t('It was restarted with nothing changed.') : got.images.length > 0 ? t('Its settings changed too.') : t('Its settings changed.')}</p>}
          {got.found && <Commits of={got.found} />}
        </>
      )}
    </div>
  )
}
