import { useEffect, useRef, useState, type RefObject } from 'react'
import type { SubagentEntry, TeamMember } from '../../preload/api'
import { Icon } from '../components/Icon'
import { duration, type SubView } from '../flow/Subagents'
import { poll } from '../poll'
import { useLocale, useT } from '../ui'
import { Markdown } from './Markdown'

const POLL_MS = 2000
export const nameOf = (e: SubagentEntry): string => e.description || e.type

/** W1525: asked while somebody looks, and again while any runs; behind the large code, CSS hides `box`. `every`: how often, in ms. */
export function useTeam(view: Pick<SubView, 'workspaceId' | 'entries' | 'cut'>, on: boolean, box: RefObject<HTMLElement | null>, every = POLL_MS): Record<string, TeamMember> {
  const [team, setTeam] = useState<Record<string, TeamMember>>({})
  const id = view.workspaceId
  const list = view.entries.map((e) => `${e.id} ${e.endedAt}`).join()
  const running = !view.cut && view.entries.some((e) => e.endedAt === undefined)
  useEffect(() => {
    if (!on) return
    let live = true
    const read = (): void => void window.atril.subagents.team(id).then((all) => live && setTeam(Object.fromEntries(all.map((m) => [m.id, m]))), () => undefined)
    if (!document.hidden) read()
    // Coming back asks behind the large code too: one that ended meanwhile is asked by nothing else.
    const stop = poll((back) => (back || box.current!.checkVisibility?.() !== false) && read(), running ? every : undefined)
    return () => {
      live = false
      stop()
    }
  }, [on, id, list, running, every])
  return team
}

/** Its sign, in words. */
function How({ e, cut }: { e: SubagentEntry; cut: boolean }) {
  const t = useT()
  return <span className="sr-only">, {e.endedAt !== undefined ? t('finished@@subagent') : cut ? t('cut off') : t('working@@subagent')}</span>
}

/** W1524: only how it is; a face is for the bots. */
function Sign({ e, cut }: { e: SubagentEntry; cut: boolean }) {
  const how = e.endedAt !== undefined ? 'done' : cut ? 'stopped' : 'working'
  return (
    <span className={`tm-sign ${how}`} aria-hidden="true">
      <Icon name={how} size={18} className={how === 'working' ? 'spin' : undefined} />
    </span>
  )
}

const useShort = (): ((n: number) => string) => {
  const locale = useLocale()
  return (n) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
const useTime = (view: SubView): ((e: SubagentEntry) => string) => {
  const t = useT()
  return (e) => (e.endedAt === undefined && view.cut ? t('cut off') : duration(t, (e.endedAt ?? view.now / 1000) - e.startedAt))
}

/** Its first line without the marks of a heading, a list or bold. */
export const plain = (said: string): string | undefined =>
  said
    .split('\n')
    .map((l) => l.replace(/^\s*(#+|>|[-*+]|\d+[.)]) /, '').replace(/\*\*|`/g, '').trim())
    .find(Boolean)

/** W1523, W1524: who is working for the agent, where they were called. */
export function TeamCard({ view, on, onOpen }: { view: SubView; on: boolean; onOpen: (id: string) => void }) {
  const t = useT()
  const short = useShort()
  const time = useTime(view)
  const box = useRef<HTMLElement>(null)
  const team = useTeam(view, on, box)
  const { entries, cut } = view
  const left = entries.filter((e) => e.endedAt === undefined).length
  const total = entries.reduce((n, e) => n + (team[e.id]?.tokens ?? 0), 0)
  const title =
    left === 0
      ? entries.length === 1
        ? t('The subagent has finished')
        : t('The subagents have finished')
      : cut
        ? t('Subagents cut off')
        : left === 1
          ? t('1 subagent working')
          : t('{n} subagents at once', { n: left })
  const line = (e: SubagentEntry): string => {
    const m = team[e.id]
    if (e.endedAt !== undefined) return plain(m?.said ?? '') ?? t('It has finished')
    if (cut) return t('cut off')
    const last = m?.steps.at(-1)
    return last ? `${last.name} ${last.arg}`.trim() : t('Thinking…')
  }
  return (
    <section ref={box} className="team" aria-label={title}>
      <header>
        <b>{title}</b>
        {total > 0 && <span>{t('{n} tokens', { n: short(total) })}</span>}
      </header>
      <ul>
        {entries.map((e) => {
          const now = line(e)
          const branch = team[e.id]?.branch
          return (
            <li key={e.id}>
              <button type="button" className="tm-row" onClick={() => onOpen(e.id)}>
                <Sign e={e} cut={cut} />
                <span className="tm-body">
                  <span className="tm-name">
                    <b>{nameOf(e)}</b>
                    <How e={e} cut={cut} />
                    {e.description && <small>{e.type}</small>}
                  </span>
                  <span className="tm-now" key={now} title={now}>
                    {now}
                  </span>
                </span>
                <span className="tm-num">
                  <b>{time(e)}</b>
                  {branch && (
                    <span className="tm-branch" title={branch}>
                      <Icon name="worktree" size={13} />
                      <span className="sr-only">{t('Branch')} </span>
                      <span>{branch}</span>
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** W1526: one subagent told whole, in the right panel. */
export function TeamTab({ view, on, chosen, onChoose, ask, onAsked }: { view: SubView; on: boolean; chosen: string | undefined; onChoose: (id: string) => void; /** W1527: the one that takes the focus, once. */ ask: string | null; onAsked: () => void }) {
  const t = useT()
  const short = useShort()
  const time = useTime(view)
  const box = useRef<HTMLDivElement>(null)
  const team = useTeam(view, on, box)
  const { entries, cut } = view
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({})
  useEffect(() => {
    if (ask === null) return
    buttons.current[ask]?.focus()
    onAsked()
  }, [ask])
  const newest = [...entries].sort((a, b) => b.startedAt - a.startedAt)
  const e = entries.find((x) => x.id === chosen) ?? newest.find((x) => x.endedAt === undefined) ?? newest[0]!
  // Kept while it is listed: whoever reads one is not moved when it ends.
  useEffect(() => onChoose(e.id), [e.id])
  const m = team[e.id]
  const over = e.endedAt !== undefined || cut
  const said = e.endedAt !== undefined && m?.said
  return (
    <div ref={box} className="tm-tab">
      <div className="tm-pick" role="group" aria-label={t('Choose a subagent')}>
        {entries.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === e.id}
            title={nameOf(x)}
            ref={(el) => {
              buttons.current[x.id] = el
            }}
            onClick={() => onChoose(x.id)}
          >
            <Sign e={x} cut={cut} />
            <span>{nameOf(x)}</span>
            <How e={x} cut={cut} />
          </button>
        ))}
      </div>
      {m?.ask && (
        <>
          <h3>{t('It was asked')}</h3>
          <div className="tm-ask">{m.ask}</div>
        </>
      )}
      {!!m?.steps.length && (
        <>
          <h3>{over ? t('What it has done') : t('What it is doing')}</h3>
          <ol className="tm-steps">
            {m.steps.map((s, i) => (
              <li key={i} className={s.failed ? 'bad' : !over && i === m.steps.length - 1 ? 'now' : undefined}>
                <b>{s.name}</b> <code>{s.arg}</code>
                {s.failed && <span className="bad"> {t('failed@@step')}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
      {said && (
        <>
          <h3>{t('It answered')}</h3>
          <Markdown text={said} />
        </>
      )}
      {m && !m.ask && !m.steps.length && !said && <p className="empty">{over ? t('No log for this subagent') : t('It has done nothing yet')}</p>}
      <h3>{t('Details@@subagent')}</h3>
      <dl className="tm-kv">
        <dt>{t('Type@@subagent')}</dt>
        <dd>{e.type}</dd>
        {m?.model && (
          <>
            <dt>{t('Model@@subagent')}</dt>
            <dd>{m.model}</dd>
          </>
        )}
        <dt>{t('Time@@subagent')}</dt>
        <dd>{time(e)}</dd>
        {!!m?.tokens && (
          <>
            <dt>{t('Tokens@@subagent')}</dt>
            <dd>{short(m.tokens)}</dd>
          </>
        )}
        {m?.branch && (
          <>
            <dt>{t('Branch')}</dt>
            <dd>{m.branch}</dd>
          </>
        )}
      </dl>
    </div>
  )
}
