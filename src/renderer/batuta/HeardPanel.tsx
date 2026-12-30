import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ActivityLine, AgentState, SubagentEntry, WorkspaceView } from '../../preload/api'
import { stateOf } from '../agents'
import { Icon } from '../components/Icon'
import { fullName, nameOf } from '../projects'
import { useLocale, useT } from '../ui'
import { heard, type Told } from './heard'
import type { FaceColour } from '../../preload/bot-faces'

const NEAR = 40

/** What heard() joins, read only while the panel is there. `ready`: every work of the start has answered or failed. */
export function useHeard(works: string[], subs: Record<string, SubagentEntry[]>) {
  const [lines, setLines] = useState<Record<string, ActivityLine[]>>({})
  const [team, setTeam] = useState<Record<string, Record<string, string>>>({})
  const [first] = useState(works)
  const [ready, setReady] = useState(false)
  const asked = useRef(new Set<string>())
  const pushed = useRef(new Set<string>())
  const ended = (id: string): string => (subs[id] ?? []).filter((e) => e.endedAt !== undefined).map((e) => e.id).join()
  const teamOf = useRef<Record<string, string>>({})
  const key = works.join()
  const endedKey = works.map(ended).join(';')

  useEffect(
    () =>
      window.atril.activity.onChange((id, l) => {
        pushed.current.add(id)
        setLines((all) => ({ ...all, [id]: l }))
      }),
    []
  )
  useEffect(() => {
    for (const id of works) {
      if (asked.current.has(id)) continue
      asked.current.add(id)
      // A push that arrived meanwhile is newer than the answer.
      const answer = (l: ActivityLine[]): void => {
        if (!pushed.current.has(id)) setLines((all) => ({ ...all, [id]: l }))
      }
      void window.atril.activity.get(id).then(answer, () => answer([]))
    }
  }, [key])
  useEffect(() => {
    for (const id of works) {
      const now = ended(id)
      if (now === (teamOf.current[id] ?? '')) continue
      teamOf.current[id] = now
      if (!now) continue
      // Only the answer to the last question counts.
      const last = (): boolean => teamOf.current[id] === now
      void window.atril.subagents.team(id).then(
        (all) => last() && setTeam((was) => ({ ...was, [id]: Object.fromEntries(all.map((m) => [m.id, m.said])) })),
        () => last() && setTeam((was) => ({ ...was, [id]: was[id] ?? {} }))
      )
    }
  }, [endedKey])
  if (!ready && first.every((id) => !works.includes(id) || (lines[id] && (!ended(id) || team[id])))) setReady(true)
  return { lines, team, ready }
}

// Without the green, too close to the teal; the ones nearest to what asks and what fails go last.
const COLOURS: FaceColour[] = ['violet', 'teal', 'pink', 'blue', 'brown', 'orange', 'red']

interface Props {
  /** Every project of Atril, in its order: a colour goes with a project whatever is on screen. */
  order: string[]
  works: WorkspaceView[]
  states: Record<string, AgentState>
  subs: Record<string, SubagentEntry[]>
  onOpen: (id: string) => void
  onClose: () => void
}

/** What tells a line from the others: with its place instead, one more would have them all announced again. */
const keyOf = (l: Told): string => `${l.work} ${l.sub?.id} ${l.kind} ${l.at} ${l.text}`

/** W1841–W1843: one conversation with what matters of all the works. */
export function Heard({ order, works, states, subs, onOpen, onClose }: Props) {
  const t = useT()
  const locale = useLocale()
  const ids = works.map((w) => w.id)
  const { lines, team, ready } = useHeard(ids, subs)
  const all = ready ? heard(ids, lines, subs, team, t) : []
  const log = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  const times = new Map<string, number>()
  const keys = all.map((l) => {
    const key = keyOf(l)
    const n = (times.get(key) ?? 0) + 1
    times.set(key, n)
    return `${key} ${n}`
  })
  const newest = keys.at(-1)
  // Quiet until what was there is on screen: only what comes later is told aloud.
  const [quiet, setQuiet] = useState(true)
  useEffect(() => setQuiet(!ready), [ready])
  useLayoutEffect(() => {
    if (atEnd.current) log.current!.scrollTop = log.current!.scrollHeight
  }, [newest])
  // The last thing each work that waits for the person said itself.
  const waiting = new Map<Told, 'failed' | 'question'>()
  for (const w of works) {
    const own = stateOf(states, w) === 'needs-you' && all.findLast((l) => l.work === w.id && !l.sub && l.kind !== 'prompt')
    if (own) waiting.set(own, own.kind === 'fail' || own.kind === 'stuck' ? 'failed' : 'question')
  }
  const today = new Date().toDateString()
  const when = (at: number): string => {
    const date = new Date(at * 1000)
    return date.toLocaleString(locale, { ...(date.toDateString() !== today && { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' })
  }
  const from = (w: WorkspaceView) => (
    <button type="button" className="bt-from" title={fullName(w)} onClick={() => onOpen(w.id)}>
      {nameOf(w)}
    </button>
  )
  const many = new Set(works.map((w) => w.repoId)).size > 1
  const [before, after] = t('to {work}', { work: '{work}' }).split('{work}')
  return (
    <section className="bot-talk" aria-label={t('What matters')}>
      <header>
        <h2>{t('What matters')}</h2>
        <button type="button" className="btn" onClick={onClose}>
          {t('Close')}
        </button>
      </header>
      <div
        className="bot-said"
        role="log"
        aria-live={quiet ? 'off' : 'polite'}
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR
        }}
      >
        {ready && all.length === 0 && <p className="empty">{t('Nobody has said anything yet')}</p>}
        {all.map((l, i) => {
          const w = works.find((x) => x.id === l.work)!
          const mine = l.kind === 'prompt'
          return (
            <article key={keys[i]} className={mine ? 'bt-heard-line mine' : 'bt-heard-line'} data-kind={waiting.get(l)}>
              <header>
                {many && (
                  <span className={`bt-place face-${COLOURS[order.indexOf(w.repoId) % COLOURS.length]}`} title={w.repoId}>
                    {w.repoId}
                  </span>
                )}
                {l.sub && (
                  <span className="bt-who">
                    <Icon name="spark" size={14} />
                    <span className="sr-only">{t('Subagent@@icon')} </span>
                    <b title={l.sub.name}>{l.sub.name}</b>
                  </span>
                )}
                {mine ? (
                  <span>
                    {before}
                    {from(w)}
                    {after}
                  </span>
                ) : (
                  from(w)
                )}
                <time>{when(l.at)}</time>
              </header>
              <p className="bt-said" title={l.text}>
                {l.text}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
