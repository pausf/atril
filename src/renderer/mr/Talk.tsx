import type { ReactNode } from 'react'
import type { MrEvent, MrItem, MrThread } from '../../preload/api'
import { Markdown } from '../chat/Markdown'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { Comment, Person } from './Comment'
import { Happened, joined } from './Happened'
import type { OnReact } from './Reactions'

type Entry = { at: string } & ({ node: ReactNode } | { event: MrEvent })

/** M62: the conversation as the forge shows it: why, everything said in order, and what is still open. */
export function Talk({ m, about, threads, events, cut, thread, openOnly, setOpenOnly, onQuote, onReact, children }: { m: MrItem; about: { body: string; at: string } | undefined; threads: MrThread[]; events: MrEvent[]; cut: string | undefined; thread: (th: MrThread) => ReactNode; openOnly: boolean; setOpenOnly: (v: boolean) => void; onQuote: (body: string) => void; onReact: OnReact; children: ReactNode }) {
  const t = useT()
  const open = threads.filter((th) => th.resolved === false)
  const hasStates = threads.some((th) => th.resolved !== undefined)
  // Each general comment is an entry of its own, among the threads by its date.
  const filtered = openOnly && hasStates
  const said = (filtered ? open : threads).flatMap<Entry>((th) =>
      th.id !== 'general'
        ? [{ at: th.comments[0]?.at ?? '', node: thread(th) }]
        : th.comments.map((c, i) => ({
            at: c.at,
            node: (
              <article key={`c-${c.id}`} className="mr-thread" aria-label={c.author}>
                <Comment c={c} author={m.author} onQuote={() => onQuote(c.body)} onReact={onReact} />
                {th.yourTurn && i === th.comments.length - 1 && <span className="tag your-turn">{t('Your turn to reply')}</span>}
              </article>
            )
          }))
    )
  const entries: Entry[] = []
  for (const x of [...said, ...(filtered ? [] : events).map((event) => ({ at: event.at, event }))].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const last = entries.at(-1)
    const one = last && 'event' in last && 'event' in x ? joined(last.event, x.event) : undefined
    if (one) entries.splice(-1, 1, { at: one.at, event: one })
    else entries.push(x)
  }
  return (
    <>
      {about && (
        <section className="mr-about" aria-label={t('Description')}>
          <p className="mr-said">
            <Person name={m.author} />
            <span className="who">{m.author}</span>
            {about.at && <span className="age">{t('opened it {ago}', { ago: ago(t, Date.parse(about.at) / 1000, Date.now()) })}</span>}
          </p>
          {about.body.trim() ? <Markdown text={about.body} plain /> : <p className="f-note">{t('No description.')}</p>}
        </section>
      )}
      {hasStates && (
        <div className="mr-only" role="group" aria-label={t('Which threads')}>
          <button type="button" aria-pressed={!openOnly} onClick={() => setOpenOnly(false)}>
            {t('All@@neuter')}
          </button>
          <button type="button" aria-pressed={openOnly} onClick={() => setOpenOnly(true)}>
            {t('Unresolved {n}', { n: open.length })}
          </button>
        </div>
      )}
      {entries.map((e) => ('event' in e ? <Happened key={`e-${e.event.id}`} e={e.event} /> : e.node))}
      {cut && !filtered && <p className="f-note">{cut}</p>}
      {children}
    </>
  )
}
