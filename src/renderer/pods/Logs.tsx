import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PodLine, PodLogs, PodsProblem } from '../../preload/api'
import { nameOf } from '../../preload/pods-i18n'
import { Problem, rejection } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { Trouble } from './Trouble'

const TIMES = [
  [15, '15 min'],
  [60, '1 h'],
  [360, '6 h']
] as const
const SHOWN = 500

/** The last ones, with the newest in sight. */
function Lines({ of, name, words }: { of: PodLine[]; name: string; words: string }) {
  const t = useT()
  const list = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    list.current!.scrollTop = list.current!.scrollHeight
  }, [of, words])
  const has = words ? of.filter((l) => l.text.toLowerCase().includes(words)) : of
  const marked = (text: string) => {
    if (!words) return text
    const at = text.toLowerCase().indexOf(words)
    return (
      <>
        {text.slice(0, at)}
        <mark>{text.slice(at, at + words.length)}</mark>
        {text.slice(at + words.length)}
      </>
    )
  }
  return (
    <>
      <p className="m" role="status">
        {has.length === 0 ? t('No line has that.') : has.length > SHOWN ? t('The last {n} of {total} lines', { n: SHOWN, total: has.length }) : has.length === 1 ? t('1 line') : t('{n} lines', { n: has.length })}
      </p>
      <ol ref={list} className="pod-said" tabIndex={0} aria-label={t('Its last lines')} hidden={has.length === 0}>
        {has.slice(-SHOWN).map((l, i) => (
          <li key={i}>
            <time>{new Date(l.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
            <b title={l.pod}>{l.pod.startsWith(`${name}-`) ? l.pod.slice(l.pod.lastIndexOf('-') + 1) : l.pod}</b>
            <span>{marked(l.text)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

function Faults({ of }: { of: PodLogs['groups'] }) {
  const t = useT()
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const now = Date.now()
  return (
    <ul className="pod-faults" aria-label={t('Errors')}>
      {of.map((g) => {
        // By when it began: the text is of the last one, and moves.
        const id = `${g.first} ${g.says}`
        const on = open.has(id)
        return (
          <li key={id}>
            <button type="button" aria-expanded={on} onClick={() => setOpen((o) => new Set(on ? [...o].filter((x) => x !== id) : [...o, id]))}>
              <b>{g.times === 1 ? t('1 time') : t('{n} times', { n: g.times })}</b>
              <span>{g.says}</span>
              <small>{[g.pods === 1 ? t('in 1 pod') : t('in {n} pods', { n: g.pods }), ago(t, Date.parse(g.last) / 1000, now)].join(' · ')}</small>
            </button>
            {on && <pre tabIndex={0}>{[g.text, ...g.trace].join('\n')}</pre>}
          </li>
        )
      })}
    </ul>
  )
}

/** P86: what all the pods of a service said, mounted for one. */
export function Logs({ cluster, ns, of, rise, onBack }: { cluster: string; ns: string; of: string; /** Under the cards of the dock: it comes to the top. */ rise: boolean; onBack: () => void }) {
  const t = useT()
  const name = nameOf(of)
  const [minutes, setMinutes] = useState(60)
  const [round, setRound] = useState(0)
  const [typed, setTyped] = useState('')
  const [asking, setAsking] = useState(true)
  const [got, setGot] = useState<{ minutes: number; r: PodLogs | PodsProblem } | null>(null)
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => box.current!.focus(), [])
  useEffect(() => {
    let live = true
    setAsking(true)
    void window.atril.pods
      .logs(cluster, ns, of, minutes)
      .catch((e: unknown): PodsProblem => ({ trouble: 'other', detail: rejection(e) }))
      .then((r) => {
        if (!live) return
        setAsking(false)
        setGot({ minutes, r })
      })
    return () => void (live = false)
  }, [cluster, ns, of, minutes, round])
  // The button that was pressed may go with what it answered: Escape is heard only from here.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) box.current!.focus()
  }, [got])
  const again = (): void => {
    if (!asking) setRound((n) => n + 1)
  }
  const top = useRef<HTMLElement>(null)
  useEffect(() => void (rise && top.current!.scrollIntoView({ block: 'start' })), [rise])
  const words = typed.trim() && typed.toLowerCase()
  const inside = (r: PodLogs) => {
    const less = r.read < r.pods
    return (
      <>
        {r.wrong.length > 0 ? (
          <Problem what={less ? t('{read} of {n} pods were read.', { read: r.read, n: r.pods }) : t('Something could not be read.')} detail={r.wrong.join('\n')} />
        ) : (
          less && <p className="m">{t('The {read} newest pods of {n} were read.', { read: r.read, n: r.pods })}</p>
        )}
        {r.more && <p className="m">{t('There were more lines than fit: these are the last ones.')}</p>}
        {r.lines.length === 0 ? (
          <p className="m">{r.pods === 0 ? t('It has no pods now.') : t('It has said nothing in this time.')}</p>
        ) : words ? (
          <Lines of={r.lines} name={name} words={words} />
        ) : r.groups.length > 0 ? (
          <>
            {r.kinds > r.groups.length && <p className="m">{t('There are {n} different errors: these are the ones that happen most.', { n: r.kinds })}</p>}
            <Faults of={r.groups} />
          </>
        ) : (
          <>
            <p>{t('No errors in this time.')}</p>
            <Lines of={r.lines} name={name} words="" />
          </>
        )}
      </>
    )
  }
  return (
    <aside ref={top} className="pod-logs" aria-label={t('Logs of {name}', { name })} onKeyDown={(e) => e.key === 'Escape' && onBack()}>
      <button type="button" className="linklike" onClick={onBack}>
        {t('Back')}
      </button>
      <h2>{name}</h2>
      <div className="pod-logs-ask">
        <div className="seg" role="group" aria-label={t('Since when')}>
          {TIMES.map(([n, says]) => (
            <button key={n} type="button" aria-pressed={n === minutes} onClick={() => setMinutes(n)}>
              {says}
            </button>
          ))}
        </div>
        <button type="button" className="btn" aria-disabled={asking} onClick={again}>
          {t('Read again')}
        </button>
      </div>
      <input ref={box} type="search" aria-label={t('Search in its lines')} placeholder={t('Search in its lines')} spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
      {got?.minutes !== minutes ? (
        <p className="m" role="status">
          {t('Reading…')}
        </p>
      ) : 'trouble' in got.r ? (
        <Trouble of={got.r} cluster={cluster} onAgain={again} />
      ) : (
        inside(got.r)
      )}
    </aside>
  )
}
