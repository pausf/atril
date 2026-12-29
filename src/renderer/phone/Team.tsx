import { useCallback, useRef, useState } from 'react'
import type { PhoneMember, PhoneWork } from '../../preload/phone'
import { Markdown } from '../chat/Markdown'
import { plain } from '../chat/Team'
import { Icon } from '../components/Icon'
import { duration } from '../flow/Subagents'
import { useT } from '../ui'
import { Failed } from './Changes'
import { useFollowed, whyNot } from './mac'
import { useStill } from './screen'

/** PH55: who works in it, and at what. */
export function Team({ work: { id, alive } }: { work: PhoneWork }) {
  const t = useT()
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const [got, setGot] = useState<PhoneMember[] | null>(null)
  const [failed, setFailed] = useState<object | null>(null)
  const read = useFollowed<PhoneMember[]>('team', [id], useCallback((r) => ('ok' in r ? setGot(r.ok) : setFailed(r)), []))
  return (
    <main ref={box} onClickCapture={still}>
      {!got && (failed ? <Failed why={whyNot(t, failed, t('Your Mac did not answer. Try again.'))} onAgain={read} /> : <p className="ph-none">{t('Reading…')}</p>)}
      {got?.length === 0 && <p className="ph-none">{t('No subagent has worked here yet.')}</p>}
      {got && got.length > 0 && (
        <section className="ph-list" aria-label={t('Subagents')}>
          {got.map((m) => (
            <Member key={m.id} m={m} cut={!alive} />
          ))}
        </section>
      )}
    </main>
  )
}

function Member({ m: { type, startedAt, endedAt, ask, prompt, steps, count, said, branch }, cut }: { m: PhoneMember; cut: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const last = steps.at(-1)
  const at = endedAt ? plain(said) : last && `${last.name} ${last.arg}`.trim()
  const asked = ask || plain(prompt)
  const how = endedAt ? 'done' : cut ? 'stopped' : 'working'
  return (
    <article className="ph-work">
      <h3>
        <i className={`ph-sign ${how}`} aria-hidden="true">
          <Icon name={how} size={18} />
        </i>
        <button type="button" className="ph-open" aria-expanded={open} onClick={() => setOpen(!open)}>
          {type}
        </button>
        <small>{how !== 'stopped' && duration(t, (endedAt ?? Date.now() / 1000) - startedAt)}</small>
      </h3>
      <p>{asked}</p>
      {at && <p className="ph-of ph-line">{at}</p>}
      <p className="ph-of">{[how === 'done' ? t('has finished') : how === 'stopped' ? t('cut off') : t('working'), count > 0 && (count === 1 ? t('1 step') : t('{n} steps', { n: count }))].filter(Boolean).join(' · ')}</p>
      {branch && (
        <p className="ph-branch">
          <Icon name="worktree" size={14} />
          <span className="ph-only">{t('Branch')} </span>
          <span className="ph-line">{branch}</span>
        </p>
      )}
      {open && (
        <div className="ph-all">
          {prompt && prompt !== asked && <p className="ph-prompt">{prompt}</p>}
          {steps.length > 0 && (
            <ol>
              {steps.map((s, n) => (
                <li key={n} className={s.failed ? 'ph-bad' : undefined}>
                  <b>{s.name}</b> {s.arg}
                  {s.failed && <span> {t('failed@@step')}</span>}
                </li>
              ))}
            </ol>
          )}
          {said && <Markdown text={said} />}
        </div>
      )}
    </article>
  )
}
