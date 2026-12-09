import { useEffect, useState, type FormEvent } from 'react'
import type { FlowStage } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useT } from '../ui'
import { assumedOf, correction, type Assumed } from './assumed'

const keyOf = (change: string, question: string): string => `${change}\n${question}`

/** W851–W853: the change's «(assumed)» answers not yet reviewed, each with «Vale» and «Corregir». */
export function AssumedDecisions({ workspaceId, flow, stopped }: { workspaceId: string; flow: FlowStage | null | undefined; stopped: boolean }) {
  const t = useT()
  const [read, setRead] = useState<{ change: string; items: Assumed[] } | null>(null)
  const [ok, setOk] = useState<Set<string>>(new Set())
  const [wide, setWide] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  // `flow` is a fresh object on every watcher event, so a Decision log rewrite reads again.
  useEffect(() => {
    let live = true
    void Promise.all([window.atril.flow.docs(workspaceId), window.atril.ui.get()]).then(([docs, ui]) => {
      if (!live) return
      const proposal = docs?.files.find((f) => f.name === 'proposal.md')
      setRead(docs && proposal ? { change: docs.change, items: assumedOf(proposal.text) } : null)
      setOk((had) => new Set([...had, ...Object.keys(ui.assumedOk ?? {})]))
    })
    return () => {
      live = false
    }
  }, [workspaceId, flow])

  if (!read) return null
  const left = read.items.filter((d) => !ok.has(keyOf(read.change, d.question)))
  if (left.length === 0 && !sent) return null

  const reviewed = (question: string): void => {
    const key = keyOf(read.change, question)
    setOk((had) => new Set(had).add(key))
    void window.atril.ui.set({ assumedOk: { [key]: true } }).catch(() => undefined)
  }
  const press = (): void => {
    setSent(false)
    setFailed(null)
  }
  const send = (question: string): void => {
    const answer = text.trim()
    if (!answer || busy) return
    setBusy(true)
    setFailed(null)
    void window.atril.status.compose(workspaceId, correction(question, answer)).then((r) => {
      setBusy(false)
      if ('error' in r) return setFailed(r.error)
      reviewed(question)
      setOpen(null)
      setText('')
      setSent(true)
    })
  }

  return (
    <section className="fassumed" aria-label={t('Assumed decisions')}>
      {left.length > 0 && <p className="fa-title">{left.length === 1 ? t('1 assumed decision') : t('{n} assumed decisions', { n: left.length })}</p>}
      <ul>
        {left.map((d) => {
          const isWide = wide.has(d.question)
          const editing = open === d.question
          const submit = (e: FormEvent): void => {
            e.preventDefault()
            send(d.question)
          }
          return (
            <li key={d.question}>
              <div className="fa-row">
                <button
                  type="button"
                  className={isWide ? 'fa-line wide' : 'fa-line'}
                  aria-expanded={isWide}
                  title={`${d.question} → ${d.answer}`}
                  onClick={() => setWide((w) => (w.delete(d.question) ? new Set(w) : new Set(w).add(d.question)))}
                >
                  {`${d.question} → ${d.answer}`}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    press()
                    reviewed(d.question)
                  }}
                >
                  {t('Looks right')}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={stopped}
                  onClick={() => {
                    press()
                    setOpen(d.question)
                    setText('')
                  }}
                >
                  {t('Correct it')}
                </button>
              </div>
              {editing && (
                <form className="fa-fix" onSubmit={submit}>
                  <input
                    aria-label={t('Your answer')}
                    value={text}
                    autoFocus
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Escape') return
                      e.preventDefault()
                      setOpen(null)
                      setFailed(null)
                    }}
                  />
                  <button type="submit" className="btn p" disabled={!text.trim() || busy}>
                    {t('Send')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setOpen(null)
                      setFailed(null)
                    }}
                  >
                    {t('Cancel')}
                  </button>
                  {failed && <Problem what={failed} cant={t('Claude has not received your correction.')} fix={t('Retry')} onFix={() => send(d.question)} detail="" />}
                </form>
              )}
            </li>
          )
        })}
      </ul>
      {sent && (
        <p className="fa-sent" role="status">
          {t('Sent to the agent')}
        </p>
      )}
    </section>
  )
}
