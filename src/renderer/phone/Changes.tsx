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

/** What the Mac says to that, asked for when it comes on screen and when it is asked again. */
function useRead<R>(op: string, ...args: string[]): { got: R | null; failed: object | null; busy: boolean; read: () => void } {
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
  useEffect(read, [read])
  return { got, failed, busy, read }
}

function Failed({ why, onAgain }: { why: object; onAgain: () => void }) {
  const t = useT()
  return (
    <div role="alert" className="ph-failed">
      <p>{whyNot(t, why, t('Your Mac did not answer. Try again.'))}</p>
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
  const { got, failed, busy, read } = useRead<FileChange[]>('changes', id)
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
        {failed && <Failed why={failed} onAgain={read} />}
        {!got && busy && <p className="ph-none">{t('Reading…')}</p>}
        {got?.length === 0 && <p className="ph-none">{t('No changes yet')}</p>}
        {got?.map((f) => (
          <File key={f.path} work={id} f={f} />
        ))}
      </main>
    </div>
  )
}

function File({ work, f: { path, status, added, removed } }: { work: string; f: FileChange }) {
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
      {open && <Lines work={work} path={path} />}
    </article>
  )
}

function Lines({ work, path }: { work: string; path: string }) {
  const t = useT()
  const { got, failed, read } = useRead<PhoneFile>('file', work, path)
  if (failed) return <Failed why={failed} onAgain={read} />
  if (!got) return <p>{t('Reading…')}</p>
  if ('gone' in got) return <p>{t('It is not there any more.')}</p>
  if (got.binary) return <p>{t('It is not text: there is nothing to read.')}</p>
  if (got.cut) return <p>{t('It is over 1 MB: look at it on your Mac.')}</p>
  return got.lines.length > 0 ? <Code lines={got.lines} gaps={gapsOf(got.lines)} /> : <p>{t('No line of it has changed.')}</p>
}
