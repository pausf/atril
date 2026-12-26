import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useModalKeys } from '../flow/modalKeys'
import { useT } from '../ui'

export interface Question {
  title: string
  sub?: string
  yes: string
}

/** M42, M79, M81: the in-app question before the forge is told something; focus starts on «Cancelar» and Escape cancels it alone (M43). */
export function Confirm({ title, sub, yes, busy, onYes, onNo }: Question & { busy: boolean; onYes: () => void; onNo: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const keys = useModalKeys(dialog, onNo)
  useEffect(() => cancel.current?.focus(), [])
  return (
    <div className="modal" onKeyDown={(e: KeyboardEvent) => void keys(e)}>
      <div className="dlg mr-confirm" role="dialog" aria-modal="true" aria-labelledby="mr-confirm-title" {...(sub && { 'aria-describedby': 'mr-confirm-sub' })} ref={dialog} tabIndex={-1}>
        <h3 id="mr-confirm-title">{title}</h3>
        {sub && <p id="mr-confirm-sub">{sub}</p>}
        <div className="mr-confirm-actions">
          <button ref={cancel} type="button" className="btn" onClick={onNo}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn p" disabled={busy} onClick={onYes}>
            {yes}
          </button>
        </div>
      </div>
    </div>
  )
}
