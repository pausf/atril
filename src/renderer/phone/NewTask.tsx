import { useContext, useEffect, useRef, useState } from 'react'
import type { PhoneProject, PhoneStarted } from '../../preload/phone'
import { Icon } from '../components/Icon'
import { useT } from '../ui'
import { MacContext, whyNot } from './mac'
import { useDraft, useGoing } from './screen'
import { goesAlone } from '../inbox/ModePicker'

/** PH20: a task for a project, from below and over what was on screen; `latest`, that of the work that moved last. */
export function NewTask({ latest, onSearch, onStarted }: { latest: string; onSearch: () => void; onStarted: (work: string) => void }) {
  const t = useT()
  const { ask, lost } = useContext(MacContext)
  const [text, setText] = useDraft('new task')
  const [picked, pick] = useDraft('project')
  /** As it was when this opened: another work that moves does not change it under the finger. */
  const first = useRef('')
  first.current ||= latest
  const [projects, setProjects] = useState<PhoneProject[] | null>(null)
  const [failed, setFailed] = useState<{ why: string; own: boolean } | null>(null)
  const [busy, going] = useGoing('new task')
  const box = useRef<HTMLDialogElement>(null)
  /** Who left while it was starting is not brought to it. */
  const here = useRef<boolean>(undefined)
  useEffect(() => {
    here.current = true
    box.current!.showModal()
    return () => {
      here.current = false
      // An iPhone gives the focus to nothing that is pressed: the browser would not know where to return it.
      document.querySelector<HTMLElement>('.ph-new')?.focus()
    }
  }, [])
  const read = (): void => {
    setFailed(null)
    void ask<PhoneProject[] | { error: string }>('projects').then((r) => {
      if ('ok' in r && Array.isArray(r.ok)) return setProjects(r.ok)
      const got = 'ok' in r ? r.ok : r
      setFailed({ why: whyNot(t, got, t('Your Mac did not answer. Try again.')), own: false })
    })
  }
  useEffect(read, [])
  const usable = (projects ?? []).filter((p) => p.ok)
  const named = (id: string): PhoneProject | undefined => usable.find((p) => p.id === id)
  // The only one there is needs no picking; one that is gone is not picked.
  const into = named(picked) ?? named(first.current) ?? (usable.length === 1 ? usable[0] : undefined)
  const chosen = useRef<HTMLButtonElement>(null)
  useEffect(() => void chosen.current?.scrollIntoView({ block: 'nearest' }), [into?.id])
  const start = async (own: boolean): Promise<void> => {
    setFailed(null)
    const r = await going(() => ask<PhoneStarted>('start', own, into!.id, text.trim()))
    const got = 'ok' in r ? r.ok : r
    if ('work' in got) {
      setText('')
      pick('')
      if (here.current) onStarted(got.work)
    } else setFailed({ why: whyNot(t, got, t('Your Mac did not answer: look at the works before you start it again.')), own: 'own' in got && got.own === true })
  }
  const shut = (): void => box.current!.close()
  return (
    // Whatever closes it, Escape and Android's own gesture too, is one step back.
    <dialog ref={box} className="ph-over" aria-label={t('New task')} onClose={() => history.back()} onClick={(e) => e.target === e.currentTarget && shut()}>
      <form
        className="ph-sheet"
        onSubmit={(e) => {
          e.preventDefault()
          void start(false)
        }}
      >
        {lost()}
        <h2 id="new-task">{t('What needs doing?')}</h2>
        <textarea rows={4} maxLength={2000} aria-labelledby="new-task" value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
        <h3 id="new-task-in">{t('In which project')}</h3>
        <div className="ph-chips" role="group" aria-labelledby="new-task-in">
          {usable.map((p) => (
            <button key={p.id} type="button" ref={p === into ? chosen : undefined} aria-pressed={p === into} disabled={busy} onClick={() => pick(p.id)}>
              {p.id}
            </button>
          ))}
          <button type="button" disabled={busy} onClick={onSearch}>
            <Icon name="find" size={17} />
            {t('Look for another repo')}
          </button>
        </div>
        {!projects && !failed && <p>{t('Reading…')}</p>}
        {projects && !usable.length && <p>{t('There are no projects: open one in Atril, on your Mac.')}</p>}
        {into?.own && <p>{t('It is done apart: it does not touch what you have half done.')}</p>}
        <p className="ph-hint">{goesAlone(t)}</p>
        {failed && (
          <div role="alert" className="ph-failed">
            <p>{failed.why}</p>
            {failed.own ? (
              <button type="button" className="ph-b" onClick={() => void start(true)}>
                {t('In its own folder')}
              </button>
            ) : (
              !projects && (
                <button type="button" className="ph-b" onClick={read}>
                  {t('Try again')}
                </button>
              )
            )}
          </div>
        )}
        <button type="submit" className="ph-b main" disabled={busy || !text.trim() || !into}>
          {busy ? t('Starting…') : t('Start')}
        </button>
        <button type="button" className="ph-b plain" onClick={shut}>
          {t('Cancel')}
        </button>
      </form>
    </dialog>
  )
}
