import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { FileChange } from '../../preload/api'
import type { PhoneFile, PhoneWork } from '../../preload/phone'
import { gapsOf } from '../mr/range'
import { useT } from '../ui'
import { Code } from './Code'
import { MacContext, whyNot } from './mac'
import { Note } from './Note'
import { useStill } from './screen'

/** What the Mac says to that, asked for when it comes on screen, when it is asked again and when `with_` is another. */
export interface Read<R> {
  got: R | null
  failed: object | null
  busy: boolean
  read: () => void
}
export function useRead<R>(op: string, args: string[], with_?: unknown): Read<R> {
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
export function Changes({ work, files: { got, failed, busy, read } }: { work: PhoneWork; files: Read<FileChange[]> }) {
  const t = useT()
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  return (
      <main ref={box} onClickCapture={still}>
        {failed && <Failed why={whyNot(t, failed, t('Your Mac did not answer. Try again.'))} onAgain={read} />}
        {!got && busy && <p className="ph-none">{t('Reading…')}</p>}
        {got?.length === 0 && <p className="ph-none">{t('No changes yet')}</p>}
        {got?.map((f) => (
          <File key={f.path} work={work} f={f} />
        ))}
      </main>
  )
}

function File({ work, f }: { work: PhoneWork; f: FileChange }) {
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
function Lines({ work, f }: { work: PhoneWork; f: FileChange }) {
  const t = useT()
  const [at, setAt] = useState<number | null>(null)
  const { got, failed, read } = useRead<PhoneFile>('file', [work.id, f.path], f)
  if (failed) return <Failed why={whyNot(t, failed, t('Your Mac did not answer. Try again.'))} onAgain={read} />
  if (!got) return <p>{t('Reading…')}</p>
  if ('gone' in got) return <p>{t('It is not a file that can be read here, or it is not there any more.')}</p>
  if (got.binary) return <p>{t('It is not text: there is nothing to read.')}</p>
  if (got.cut) return <p>{t('It is over 1 MB: look at it on your Mac.')}</p>
  const line = got.lines.find((l) => l.new === at)
  return got.lines.length > 0 ? <Code lines={got.lines} gaps={gapsOf(got.lines)} at={line} onLine={(n) => setAt(n === at ? null : n)} under={line && <Note key={at} work={work} path={f.path} line={line} />} /> : <p>{t('No line of it has changed.')}</p>
}
