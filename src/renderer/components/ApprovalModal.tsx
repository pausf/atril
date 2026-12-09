import { useEffect, useRef, useState } from 'react'
import { DocEditor } from '../flow/DocEditor'
import { headings } from '../flow/highlight'
import { useModalKeys } from '../flow/modalKeys'
import { useT } from '../ui'

const SHOWN = /^(Outcomes|Verification criteria|Approach|Checklist)\b/

/** W872: the proposal's Outcomes, criteria, approach and checklist, in file order; the whole file when it has none of them. */
export function approvalText(proposal: string): string {
  const h2 = headings(proposal).filter((h) => h.level === 2)
  const parts = h2.flatMap((h, i) => (SHOWN.test(h.title) ? [proposal.slice(h.offset, h2[i + 1]?.offset ?? proposal.length)] : []))
  return parts.length > 0 ? parts.join('') : proposal
}

interface Props {
  workspaceId: string
  question: string
  onApprove: () => void
  onEdit: () => void
  onHalt: () => void
  onClose: () => void
}

/** W872–W873: the flow's stop before code as one modal; the card answers, this only asks it to. */
export function ApprovalModal({ workspaceId, question, onApprove, onEdit, onHalt, onClose }: Props) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const [text, setText] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    void window.atril.flow.docs(workspaceId).then((d) => {
      const proposal = d?.files.find((f) => f.name === 'proposal.md')
      // A change in the old layout has no proposal.md: its documents whole.
      const old = d?.files.map((f) => f.text).join('\n') ?? ''
      if (live) setText(proposal ? approvalText(proposal.text) : old || null)
    })
    return () => {
      live = false
    }
  }, [workspaceId])
  const keys = useModalKeys(dialog, onClose)

  return (
    <div className="modal" onKeyDown={(e) => void keys(e)}>
      <div className="dlg edmodal approval" role="dialog" aria-modal="true" aria-labelledby="approval-title" ref={dialog} tabIndex={-1}>
        <div className="edhead">
          <h3 id="approval-title">{t('Review and approve')}</h3>
          <span className="sp" />
          <button type="button" className="btn" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
        <p className="approval-q">{question}</p>
        {text === null ? (
          <div className="empty">{t('This work has no Libretto documents yet.')}</div>
        ) : (
          text !== undefined && <DocEditor text={text} readOnly onChange={() => undefined} cursor={null} />
        )}
        <div className="edstatus">
          <button type="button" className="btn p" onClick={onApprove}>
            {t('Go ahead')}
          </button>
          <button type="button" className="btn" onClick={onEdit}>
            {t('Change the document')}
          </button>
          <span className="sp" />
          <button type="button" className="btn" onClick={onHalt}>
            {t('Stop')}
          </button>
        </div>
      </div>
    </div>
  )
}
