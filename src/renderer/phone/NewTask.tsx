import { useContext, useEffect, useRef, useState } from 'react'
import type { PhoneProject, PhoneStarted } from '../../preload/phone'
import { useT } from '../ui'
import { Back } from './Back'
import { MacContext, whyNot } from './mac'
import { useDraft, useGoing } from './screen'

/** PH20: a task for a project; `latest`, that of the work that moved last. */
export function NewTask({ latest, onStarted }: { latest: string; onStarted: (work: string) => void }) {
  const t = useT()
  const { ask, lost } = useContext(MacContext)
  const [text, setText] = useDraft('new task')
  const [project, setProject] = useDraft('project', latest)
  const [projects, setProjects] = useState<PhoneProject[] | null>(null)
  const [failed, setFailed] = useState<{ why: string; own: boolean } | null>(null)
  const [busy, going] = useGoing('new task')
  /** Who left while it was starting is not brought to it. */
  const here = useRef<boolean>(undefined)
  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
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
  // The only one there is needs no picking; one that is gone is not picked.
  const into = usable.find((p) => p.id === project)?.id ?? (usable.length === 1 ? usable[0]!.id : '')
  const start = async (own: boolean): Promise<void> => {
    setFailed(null)
    const r = await going(() => ask<PhoneStarted>('start', own, into, text.trim()))
    const got = 'ok' in r ? r.ok : r
    if ('work' in got) {
      setText('')
      setProject(into)
      if (here.current) onStarted(got.work)
    } else setFailed({ why: whyNot(t, got, t('Your Mac did not answer: look at the works before you start it again.')), own: 'own' in got && got.own === true })
  }
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{t('New task')}</h1>
        </div>
      </header>
      {lost()}
      <main>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void start(false)
          }}
        >
          <label className="ph-f">
            {t('What needs doing?')}
            <textarea rows={6} maxLength={2000} value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
          </label>
          <label className="ph-f">
            {t('Project')}
            <select value={into} disabled={busy || !usable.length} onChange={(e) => setProject(e.target.value)}>
              {!into && <option value="">{projects ? t('Pick a project') : t('Reading…')}</option>}
              {usable.map((p) => (
                <option key={p.id}>{p.id}</option>
              ))}
            </select>
          </label>
          {projects && !usable.length && <p>{t('There are no projects: open one in Atril, on your Mac.')}</p>}
          <button type="submit" className="ph-b main" disabled={busy || !text.trim() || !into}>
            {busy ? t('Starting…') : t('Start')}
          </button>
        </form>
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
      </main>
    </div>
  )
}
