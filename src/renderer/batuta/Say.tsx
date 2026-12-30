import { useEffect, useRef, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react'
import type { ActivityLine, AgentState, AgentWait, SubagentEntry } from '../../preload/api'
import { isStopped, stateOf } from '../agents'
import { tellAnswered } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { nameOf, type Project } from '../projects'
import { useT } from '../ui'
import { asks, keyOf, labelOf, sessionsOf, whom, type Session } from './whom'

const UNDO_MS = 4500
const ALL = '*'

/** What the box keeps while the person is elsewhere: what is written, for whom, and what did not arrive. */
export interface Saying {
  text: string
  /** The project chosen, or `ALL`. */
  picked: string | null
  /** The session pressed. */
  forced: string | null
  /** W1812: whom the box said for this text with its last letter, by project. */
  aimed?: Record<string, string>
  /** W1836: what «Leave it for last» wrote, and for which work. */
  left?: { id: string; messages: string[] }
  failed: Failure[]
}
export const SILENT: Saying = { text: '', picked: null, forced: null, failed: [] }

interface Failure {
  id: string
  text: string
  missed: { session: Session; why: string; ended?: true }[]
}
interface Message {
  text: string
  to: Session[]
  out: string[]
  /** W1814: what there was before it was sent. */
  back: (was: Saying) => Saying
}

interface Props {
  /** Those with nobody working too: their name may be written. */
  projects: Project[]
  states: Record<string, AgentState>
  subs: Record<string, SubagentEntry[]>
  latest: Record<string, ActivityLine>
  said: Saying
  onSaid: Dispatch<SetStateAction<Saying>>
  /** A project pressed by its name; a new object each press. */
  pressed: { id: string } | null
  onAim: (ids: string[]) => void
  onSent: (ids: string[]) => void
  /** W1836: the works that can be written to, joined by commas. */
  onWritable: (ids: string) => void
}

/** W1813-W1816: one line, to the session it is about. */
export function Say({ projects, states, subs, latest, said, onSaid, pressed, onAim, onSent, onWritable }: Props) {
  const t = useT()
  const box = useRef<HTMLTextAreaElement>(null)
  const works = projects.flatMap((p) => p.works)
  const waits = useWaits(works.filter((w) => stateOf(states, w) === 'needs-you').map((w) => w.id), latest)
  const branches = useBranches(subs, said.text !== '')
  const of = (p: Project): Session[] => sessionsOf(p, states, waits, subs, branches)
  const open = projects.filter((p) => of(p).length > 0)
  const newest = (p: Project): number => Math.max(0, ...p.works.map((w) => latest[w.id]?.at ?? 0))
  const writable = open.flatMap(of).flatMap((s) => (s.sub ? [] : [s.work.id])).join()
  useEffect(() => onWritable(writable), [writable, onWritable])
  const first = [...(open.length ? open : projects)].sort((a, b) => newest(b) - newest(a))[0]

  const { picked, forced } = said
  const chosen = picked === null || picked === ALL ? undefined : (projects.find((p) => p.id === picked) ?? { id: picked, works: [] })
  // With something written, one that nobody works in any more keeps it: it is not for another.
  const project = picked === ALL ? undefined : chosen?.works.length || said.text ? (chosen ?? first) : first
  const all = picked === ALL
  const sessions = project ? of(project) : []
  const kept = sessions.find((s) => keyOf(s) === forced)
  const owner = project?.works.find((w) => forced === w.id || forced?.startsWith(`${w.id}/`))
  // Whether it asks, or whether its subagent runs, may not have been read yet: nothing goes to another meanwhile.
  const unread = owner && !kept && !isStopped(states, owner) && ((stateOf(states, owner) === 'needs-you' && waits[owner.id] === undefined) || (forced !== owner.id && !subs[owner.id]))
  // Once it cannot be written to, the press is forgotten: it does not come back with it.
  const gone = forced !== null && !kept && !unread
  useEffect(() => {
    if (gone) onSaid((was) => ({ ...was, forced: null }))
  }, [gone])
  const session = unread ? undefined : kept ?? whom(said.text, sessions, latest, said.aimed?.[project?.id ?? ALL])
  const to = all ? open.flatMap((p) => whom(said.text, of(p), latest, said.aimed?.[p.id]) ?? []) : session ? [session] : []
  const out = all ? projects.filter((p) => p.works.length > 0 && !open.includes(p)).map((p) => p.id) : []
  const whomTo = (m: { to: Session[]; out: string[] }): string => [m.to.map(labelOf).join(', '), ...(m.out.length ? [t('Left out: {names}', { names: m.out.join(', ') })] : [])].join('. ')

  const aimed = to.map((s) => s.work.repoId).join()
  useEffect(() => onAim(aimed ? aimed.split(',') : []), [aimed, onAim])

  const [choosing, setChoosing] = useState(false)
  const choose = (id: string): void => {
    onSaid((was) => ({ ...was, picked: id, forced: null }))
    setChoosing(false)
    box.current!.focus()
  }
  useEffect(() => {
    if (pressed) choose(pressed.id)
  }, [pressed])

  const why = (p: Project): string => (p.works.every((w) => isStopped(states, w)) ? t('Nobody is working here now') : t('It is waiting for your answer'))

  // A message leaves from a timer, or with this box already gone: it reads what there is then.
  const now = useRef<{ states: Record<string, AgentState>; waits: Record<string, AgentWait | null> }>(null)
  now.current = { states, waits }
  const [pending, setPending] = useState<Message | null>(null)
  const due = useRef<{ m: Message; timer: ReturnType<typeof setTimeout> } | null>(null)

  /** `closing`: the window goes away, so nothing can be waited for. */
  const deliver = async (m: Message, closing: boolean): Promise<void> => {
    const tried = await Promise.all(
      m.to.map(async (s) => {
        const { states, waits } = now.current!
        const id = s.work.id
        try {
          if (isStopped(states, s.work)) return { session: s, why: t('Nobody is working here now') }
          const wait = closing ? (stateOf(states, s.work) === 'needs-you' ? waits[id] : null) : await window.atril.status.wait(id)
          if (asks(wait)) return { session: s, why: t('It is waiting for your answer') }
          const r = await (s.sub ? window.atril.status.tell(id, s.sub.id, m.text) : window.atril.status.compose(id, m.text))
          if ('error' in r) return { session: s, why: r.error, ended: r.ended }
          tellAnswered(id)
          return { session: s }
        } catch {
          return { session: s, why: t('Atril could not do it. Try again.') }
        }
      })
    )
    onSent(tried.filter((r) => r.why === undefined).map((r) => r.session.work.repoId))
    const missed = tried.flatMap((r) => (r.why === undefined ? [] : [{ session: r.session, why: r.why, ended: r.ended }]))
    if (missed.length) onSaid((was) => ({ ...was, failed: [...was.failed, { id: crypto.randomUUID(), text: m.text, missed }] }))
  }

  const take = (): Message | null => {
    const d = due.current
    if (!d) return null
    clearTimeout(d.timer)
    due.current = null
    setPending(null)
    return d.m
  }
  const leave = (closing = false): void => {
    const m = take()
    if (m) void deliver(m, closing)
  }
  const queue = (m: Message): void => {
    leave()
    setPending(m)
    due.current = { m, timer: setTimeout(() => leaveNow.current(), UNDO_MS) }
  }
  const leaveNow = useRef(leave)
  leaveNow.current = leave
  useEffect(() => {
    const bye = (): void => leaveNow.current(true)
    window.addEventListener('pagehide', bye)
    return () => {
      window.removeEventListener('pagehide', bye)
      leaveNow.current()
    }
  }, [])

  const undo = (): void => {
    const m = take()
    if (m) onSaid(m.back)
  }

  const [refused, setRefused] = useState(false)
  const send = (): void => {
    // A leading «@shop» chose the project: the agent would read it as a file.
    const text = (project ? said.text.replace(/^\s*@([\w.-]+)/, (all, name: string) => (project.id.toLowerCase().startsWith(name.toLowerCase()) ? '' : all)) : said.text).trim()
    if (!text || !to.length) return
    if (/^[/!]/.test(text)) return setRefused(true)
    const before = { picked: project?.id ?? ALL, forced, aimed: Object.fromEntries(to.map((s) => [s.work.repoId, keyOf(s)])) }
    queue({ text, to, out, back: (was) => ({ ...was, ...before, text: was.text ? `${said.text}\n${was.text}` : said.text }) })
    onSaid((was) => ({ ...was, text: '', forced: null, aimed: undefined }))
  }

  const type = (text: string, caret: number): void => {
    setRefused(false)
    const at = /(?:^|\s)@([\w.-]+)$/.exec(text.slice(0, caret))
    const name = at ? at[1]!.toLowerCase() : undefined
    const starts = (p: Project): boolean => p.id.toLowerCase().startsWith(name!)
    const named = name ? (projects.find((p) => p.id.toLowerCase() === name) ?? open.find(starts) ?? projects.find(starts)) : undefined
    const aimed = Object.fromEntries(open.map((p) => [p.id, keyOf((p === project && kept) || whom(text, of(p), latest, said.aimed?.[p.id])!)]))
    // From the first letter on, the activity of others no longer moves it.
    onSaid((was) => ({ ...was, text, picked: named?.id ?? picked ?? project?.id ?? null, aimed: text ? aimed : undefined }))
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    send()
  }

  const drop = (id: string, at?: number): void =>
    onSaid((was) => ({ ...was, failed: was.failed.flatMap((f) => (f.id !== id ? [f] : at === undefined || f.missed.length < 2 ? [] : [{ ...f, missed: f.missed.filter((_, i) => i !== at) }])) }))
  /** `f`, the card it comes from, the `n`th. */
  const again = (f: Failure, n: number, to: Session[]): void => queue({ text: f.text, to, out: [], back: (was) => ({ ...was, failed: was.failed.filter((x) => x.id !== f.id).toSpliced(n, 0, f) }) })

  return (
    <>
      {said.failed.map((f, n) => (
        <div className="bt-failed" key={f.id} role="group" aria-label={t('Not delivered')}>
          <ul>
            {f.missed.map((m, i) => (
              <li key={keyOf(m.session)}>
                <span>{`${labelOf(m.session)}: ${m.why}`}</span>
                {m.ended && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      drop(f.id, i)
                      again(f, n, [{ work: m.session.work }])
                    }}
                  >
                    {t('Give it to {work}', { work: nameOf(m.session.work) })}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <blockquote>{f.text}</blockquote>
          <button
            type="button"
            className="btn p"
            onClick={() => {
              drop(f.id)
              again(f, n, f.missed.map((m) => m.session))
            }}
          >
            {t('Try again')}
          </button>
          <button type="button" className="btn" onClick={() => drop(f.id)}>
            {t('Discard')}
          </button>
        </div>
      ))}
      {pending && (
        <p className="bt-pending" role="status">
          <span>{t('To {whom}', { whom: whomTo(pending) })}</span>
          <button type="button" className="btn" onClick={undo}>
            {t('Undo')}
          </button>
        </p>
      )}
      {refused && (
        <p className="bt-refused" role="alert">
          {t('Those go in its conversation.')}
        </p>
      )}
      <form
        className="say"
        data-thread="box"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea ref={box} rows={1} aria-label={t('Write to your agents')} placeholder={t('Write to your agents')} value={said.text} onChange={(e) => type(e.target.value, e.target.selectionStart)} onKeyDown={onKey} />
        <div className="say-under">
          <div
            className="bt-choose"
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setChoosing(false)}
            onKeyDown={(e) => e.key === 'Escape' && setChoosing(false)}
          >
            <button type="button" className="bt-project" aria-haspopup="menu" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)}>
              {project ? `@${project.id}` : t('All the projects')}
            </button>
            {choosing && (
              <div className="bt-menu" role="menu">
                {projects.map((p) => (
                  <button key={p.id} type="button" role="menuitemradio" aria-checked={p.id === project?.id} disabled={!open.includes(p)} onClick={() => choose(p.id)}>
                    {p.id}
                    {!open.includes(p) && <small>{why(p)}</small>}
                  </button>
                ))}
                <button type="button" role="menuitemradio" aria-checked={all} onClick={() => choose(ALL)}>
                  {t('All the projects')}
                </button>
              </div>
            )}
          </div>
          {all ? (
            <p className="bt-aim">{to.length > 0 && `${t('Goes to')} ${whomTo({ to, out })}`}</p>
          ) : sessions.length > 0 ? (
            <div className="bt-to" role="group" aria-label={t('Goes to')}>
              {sessions.map((s) => (
                <button key={keyOf(s)} type="button" aria-pressed={s === session} onClick={() => onSaid((was) => ({ ...was, picked: s.work.repoId, forced: keyOf(s) }))}>
                  {labelOf(s)}
                </button>
              ))}
            </div>
          ) : (
            <p className="bt-aim">{project && why(project)}</p>
          )}
          <button type="submit" className="send" aria-label={t('Send')} title={`${t('Send')} ↩`} disabled={!said.text.trim() || to.length === 0}>
            <Icon name="send" size={16} />
          </button>
        </div>
      </form>
    </>
  )
}

/** What each work that needs the person waits for; asked again with each new line of it. */
function useWaits(ids: string[], latest: Record<string, ActivityLine>): Record<string, AgentWait | null> {
  const [waits, setWaits] = useState<Record<string, AgentWait | null>>({})
  const key = ids.map((id) => `${id}:${latest[id]?.at}`).join()
  useEffect(() => {
    let live = true
    const asked = key ? key.split(',').map((k) => k.slice(0, k.lastIndexOf(':'))) : []
    // What one waited for before it went on is not what it waits for now.
    setWaits((was) => Object.fromEntries(Object.entries(was).filter(([id]) => asked.includes(id))))
    for (const id of asked) void window.atril.status.wait(id).then((w) => live && setWaits((was) => ({ ...was, [id]: w })), () => undefined)
    return () => {
      live = false
    }
  }, [key])
  return waits
}

/** The branch of each running subagent, read once there is something to match it with. */
function useBranches(subs: Record<string, SubagentEntry[]>, on: boolean): Record<string, string> {
  const [branches, setBranches] = useState<Record<string, string>>({})
  const running = Object.entries(subs).flatMap(([id, list]) => list.filter((e) => e.endedAt === undefined).map((e) => `${id}/${e.id}`))
  const key = running.join()
  useEffect(() => {
    if (!on || !key) return
    let live = true
    for (const id of new Set(key.split(',').map((k) => k.slice(0, k.lastIndexOf('/')))))
      void window.atril.subagents.team(id).then(
        (all) => live && setBranches((was) => ({ ...was, ...Object.fromEntries(all.flatMap((m) => (m.branch ? [[`${id}/${m.id}`, m.branch]] : []))) })),
        () => undefined
      )
    return () => {
      live = false
    }
  }, [key, on])
  return branches
}
