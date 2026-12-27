import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { FileChange } from '../../preload/api'
import type { PhoneFile, PhoneWork } from '../../preload/phone'
import { gapsOf } from '../mr/range'
import { useT } from '../ui'
import { Back } from './Back'
import { Code } from './Code'
import { MacContext, whyNot } from './mac'
import { Look } from './Mrs'
import { useStill } from './screen'

/** What the Mac says to that, asked for when it comes on screen, when it is asked again and when `with_` is another. */
export function useRead<R>(op: string, args: string[], with_?: unknown): { got: R | null; failed: object | null; busy: boolean; read: () => void } {
  const { ask } = useContext(MacContext)
  const [{ got, failed }, setSeen] = useState<{ got: R | null; failed: object | null }>({ got: null, failed: null })
  const [busy, setBusy] = useState(false)
  const key = JSON.stringify(args)
  const read = useCallback((): void => {
    setBusy(true)
    void ask<R>(op, ...(JSON.parse(key) as string[])).then((r) => {
      setBusy(false)
      setSeen((was) => ('ok' in r ? { got: r.ok, failed: null } : { ...was, failed: r }))
    })
  }, [ask, op, key])
  useEffect(read, [read, with_])
  return { got, failed, busy, read }
}

export function Failed({ why, onAgain }: { why: string; onAgain: () => void }) {
  const t = useT()
  return (
    <div role="alert" className="ph-failed">
      <p>{why}</p>
      <button type="button" className="ph-b" onClick={onAgain}>
        {t('Try again')}
      </button>
    </div>
  )
}

/** PH40: what a work has changed. */
export function Changes({ work: { id, title }, lost }: { work: PhoneWork; lost: ReactNode }) {
  const t = useT()
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const { got, failed, busy, read } = useRead<FileChange[]>('changes', [id])
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{t('Changes')}</h1>
          <p>{title}</p>
        </div>
        <Look busy={busy} onLook={read} />
      </header>
      <main ref={box} onClickCapture={still}>
        {lost}
        {failed && <Failed why={whyNot(t, failed, t('Your Mac did not answer. Try again.'))} onAgain={read} />}
        {!got && busy && <p className="ph-none">{t('Reading…')}</p>}
        {got?.length === 0 && <p className="ph-none">{t('No changes yet')}</p>}
        {got?.map((f) => (
          <File key={f.path} work={id} f={f} />
        ))}
      </main>
    </div>
  )
}

function File({ work, f }: { work: string; f: FileChange }) {
  const { path, status, added, removed } = f
  const t = useT()
  const [open, setOpen] = useState(false)
  const cut = path.lastIndexOf('/') + 1
  return (
    <article className="ph-work ph-file">
      <h3>
        <button type="button" className="ph-open" aria-expanded={open} onClick={() => setOpen(!open)}>
          {path.slice(cut)}
          {cut > 0 && <small>{path.slice(0, cut)}</small>}
        </button>
        <small>{[status === 'A' && t('new@@file'), status === 'D' && t('deleted@@file'), `+${added} −${removed}`].filter(Boolean).join(' · ')}</small>
      </h3>
      {open && <Lines work={work} f={f} />}
    </article>
  )
}

/** Listed again, it may have changed since: `f` is another. */
function Lines({ work, f }: { work: string; f: FileChange }) {
  const t = useT()
  const { got, failed, read } = useRead<PhoneFile>('file', [work, f.path], f)
  if (failed) return <Failed why={whyNot(t, failed, t('Your Mac did not answer. Try again.'))} onAgain={read} />
  if (!got) return <p>{t('Reading…')}</p>
  if ('gone' in got) return <p>{t('It is not a file that can be read here, or it is not there any more.')}</p>
  if (got.binary) return <p>{t('It is not text: there is nothing to read.')}</p>
  if (got.cut) return <p>{t('It is over 1 MB: look at it on your Mac.')}</p>
  return got.lines.length > 0 ? <Code lines={got.lines} gaps={gapsOf(got.lines)} /> : <p>{t('No line of it has changed.')}</p>
}
