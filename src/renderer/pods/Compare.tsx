import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PodCompare, PodLeft, PodSide, PodVersions } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'
import { CommitList } from './Changed'
import { Trouble } from './Trouble'

export interface Sides {
  from: PodSide
  to: PodSide
}
const NOBODY: PodSide = { cluster: '' }

/** P101: what there is between the two versions of a service, both ways. Mounted for one. */
function Left({ of: [from, to], name, onAgain }: { of: [string, string]; /** Where it would go up to. */ name: string; /** What was pressed goes: the focus has to be somewhere. */ onAgain: () => void }) {
  const t = useT()
  const [round, setRound] = useState(0)
  const [got, setGot] = useState<PodLeft | 'nowhere' | 'asking' | { why: string }>('asking')
  useEffect(() => {
    let live = true
    setGot('asking')
    void window.atril.pods
      .left(from, to)
      .catch((e: unknown) => ({ why: rejection(e) }))
      .then((g) => live && setGot(g))
    return () => void (live = false)
  }, [from, to, round])
  if (got === 'asking') return <p className="m">{t('Reading…')}</p>
  if (got === 'nowhere') return <p className="m">{t('There is not one project of this Mac, and only one, with both versions.')}</p>
  const again = (): void => {
    onAgain()
    setRound((n) => n + 1)
  }
  if ('why' in got) return <Problem what={t('What is left could not be read.')} fix={t('Try again')} onFix={again} detail={got.why} />
  const parts = [
    { says: t('Left to go up to {name}', { name }), of: got.ahead },
    { says: t('Only in {name}', { name }), of: got.behind }
  ].filter((p) => p.of.commits.length > 0)
  if (parts.length === 0) return <p className="m">{t('Both have the same changes.')}</p>
  return parts.map((p) => (
    <div key={p.says}>
      <h3>{p.says}</h3>
      <CommitList label={p.says} {...p.of} />
    </div>
  ))
}

/** P99–P101: two environments side by side, in the place of the list of pods. */
export function Compare({ names, cluster, kept, onKept, onBack }: { names: string[]; cluster: string; kept: Sides | undefined; onKept: (sides: Sides) => void; onBack: () => void }) {
  const t = useT()
  const [sides, setSides] = useState<Sides>(() => {
    const there = (s: PodSide | undefined, or: PodSide): PodSide => (s && names.includes(s.cluster) ? s : or)
    return { from: there(kept?.from, { cluster }), to: there(kept?.to, NOBODY) }
  })
  const [spaces, setSpaces] = useState<Record<string, string[]>>({})
  const [round, setRound] = useState(0)
  const [got, setGot] = useState<{ of: string; answer: PodCompare | { why: string } } | null>(null)
  const [asking, setAsking] = useState(false)
  const [open, setOpen] = useState('')
  const [all, setAll] = useState(false)
  const second = useRef<HTMLSelectElement>(null)
  const opened = useRef<HTMLButtonElement>(null)
  const { from, to } = sides
  const of = JSON.stringify([from.cluster, from.ns, to.cluster, to.ns])
  const both = from.cluster !== '' && to.cluster !== ''
  useEffect(() => second.current!.focus(), [])
  useEffect(() => {
    if (!both) return
    let live = true
    setAsking(true)
    void window.atril.pods
      .compare(from, to)
      .catch((e: unknown) => ({ why: rejection(e) }))
      .then((answer) => {
        if (!live) return
        setAsking(false)
        setGot({ of, answer })
        if ('rows' in answer) setSpaces((s) => ({ ...s, [from.cluster]: answer.spaces[0], [to.cluster]: answer.spaces[1] }))
      })
    return () => void (live = false)
  }, [of, round])
  // The button that was pressed may go with what it answered: Escape is heard only from here.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) second.current!.focus()
  }, [got])
  const choose = (next: Sides): void => {
    setSides(next)
    setOpen('')
    onKept(next)
  }
  const again = (): void => {
    if (!asking) setRound((n) => n + 1)
  }
  const nameOf = ({ cluster, ns }: PodSide): string => [cluster, ns].filter(Boolean).join(' · ')
  const choice = (which: 'from' | 'to', says: string) => {
    const { cluster, ns = '' } = sides[which]
    const put = (side: PodSide): void => choose({ ...sides, [which]: side })
    const its = [...new Set([...(spaces[cluster] ?? []), ...(ns ? [ns] : [])])].sort()
    return (
      <div role="group" aria-label={says}>
        <span aria-hidden="true">{says}</span>
        <select ref={which === 'to' ? second : undefined} aria-label={t('Cluster')} value={cluster} onChange={(e) => put({ cluster: e.target.value })}>
          {!cluster && <option value="">{t('Choose a cluster')}</option>}
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select aria-label={t('Namespace')} value={ns} disabled={!cluster} onChange={(e) => put({ cluster, ...(e.target.value && { ns: e.target.value }) })}>
          <option value="">{t('All')}</option>
          {its.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
    )
  }

  const table = (rows: PodVersions[], only: [boolean, boolean]) => {
    const here = (r: PodVersions): boolean => r.ns[0] !== '' && r.ns[1] !== ''
    const apart = [...rows.filter((r) => !r.same && here(r)), ...rows.filter((r) => !here(r))]
    const same = rows.filter((r) => r.same)
    const row = (r: PodVersions) => {
      const id = `${r.name} ${r.ns.join(' ')}`
      const where = from.ns && to.ns ? '' : [...new Set(r.ns.filter(Boolean))].join(' → ')
      // Alone and called as the service, its name says nothing.
      const alone = r.images.length === 1 && r.images[0]!.name === r.name
      const version = (side: 0 | 1) => (
        <td className={r.ns[side] ? undefined : 'm'}>
          {!r.ns[side]
            ? only[side] ? t('It cannot be seen from here') : t('It is not there')
            : r.images.map((i) => (
                <span key={i.name}>
                  {!alone && <small>{`${i.name} `}</small>}
                  {(side ? i.to : i.from) || '—'}
                </span>
              ))}
        </td>
      )
      return (
        <Fragment key={id}>
          <tr>
            <th scope="row">
              {r.ask ? (
                <button ref={open === id ? opened : undefined} type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>
                  {r.name}
                </button>
              ) : (
                <b>{r.name}</b>
              )}
              {where && <small>{where}</small>}
            </th>
            {version(0)}
            {version(1)}
          </tr>
          {r.ask && open === id && (
            <tr>
              <td colSpan={3} className="pod-change">
                <Left of={r.ask} name={nameOf(to)} onAgain={() => opened.current!.focus()} />
              </td>
            </tr>
          )}
        </Fragment>
      )
    }
    return (
      <>
        {[...new Set([from, to].filter((s, i) => only[i] && !s.ns).map((s) => s.cluster))].map((cluster) => (
          <p key={cluster} className="m">{t('In {cluster} your user only sees its own namespace.', { cluster })}</p>
        ))}
        {rows.length === 0 ? (
          <p className="m">{t('There are no services to compare here.')}</p>
        ) : (
          <>
            {apart.length === 0 && <p role="status">{t('All the services have the same version.')}</p>}
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('Service')}</th>
                  <th scope="col">{nameOf(from)}</th>
                  <th scope="col">{nameOf(to)}</th>
                </tr>
              </thead>
              <tbody>
                {apart.map(row)}
                {same.length > 0 && (
                  <tr>
                    <td colSpan={3}>
                      <button type="button" className="m" aria-expanded={all} onClick={() => setAll(!all)}>
                        {same.length === 1 ? t('1 service with the same version') : t('{n} services with the same version', { n: same.length })}
                      </button>
                    </td>
                  </tr>
                )}
                {all && same.map(row)}
              </tbody>
            </table>
          </>
        )}
      </>
    )
  }

  const inside = () => {
    if (!both) return <p className="m">{t('Choose the two environments.')}</p>
    if (got?.of !== of) return <p className="m" role="status">{t('Reading…')}</p>
    const { answer } = got
    if ('why' in answer) return <Problem what={t('They could not be compared.')} fix={t('Check again')} onFix={again} detail={answer.why} />
    if ('trouble' in answer) {
      const { side, way, ...rest } = answer
      const its = side ? to.cluster : from.cluster
      // P100: nothing here comes back by itself.
      return <Trouble key={its} of={{ ...rest, ...(way && { way: 'press' as const }) }} cluster={its} onAgain={again} />
    }
    if (nameOf(from) === nameOf(to)) return <p className="m">{t('Choose two different environments.')}</p>
    return table(answer.rows, answer.only)
  }
  return (
    <div className="pods-compare" onKeyDown={(e) => e.key === 'Escape' && onBack()}>
      <button type="button" className="linklike" onClick={onBack}>
        {t('Back')}
      </button>
      <div className="pods-sides">
        {choice('from', t('From@@environment'))}
        <button type="button" className="ibtn" aria-label={t('Swap them')} title={t('Swap them')} onClick={() => choose({ from: to, to: from })}>
          ⇄
        </button>
        {choice('to', t('To@@environment'))}
        {both && (
          <button type="button" className="btn" aria-disabled={asking} onClick={again}>
            {t('Look again')}
          </button>
        )}
      </div>
      {inside()}
    </div>
  )
}
