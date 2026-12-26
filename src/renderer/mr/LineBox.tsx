import { useEffect, useRef } from 'react'
import { useT } from '../ui'
import type { ReplyState } from './Thread'

/** M75–M77: the words about the lines pointed at, and who they are for. */
export function LineBox({ at, state, onType, onSend, onFix, onWork, onClose }: { at: string; state: ReplyState; onType: (text: string) => void; onSend: () => void; onFix?: (() => void) | undefined; onWork?: (() => void) | undefined; onClose: () => void }) {
  const t = useT()
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => void (state.focus && box.current!.focus()), [state.focus])
  const label = t('Comment on {at}', { at })
  const off = !state.text.trim() || !!state.sending
  return (
    <div className="mr-box mr-onl">
      <textarea ref={box} aria-label={label} placeholder={label} rows={3} value={state.text} readOnly={!!state.sending} onChange={(e) => onType(e.target.value)} />
      <div className="mr-acts">
        {onFix && (
          <button type="button" className="btn p" onClick={onFix} disabled={off}>
            {t('Let the AI do it')}
          </button>
        )}
        <button type="button" className={onFix ? 'btn' : 'btn p'} onClick={onSend} disabled={off}>
          {t('Comment')}
        </button>
        <button type="button" className="linklike" onClick={onClose} disabled={!!state.sending}>
          {t('Cancel')}
        </button>
      </div>
      {state.error && (
        <p className="mr-score-error" role="alert">
          {state.error}{' '}
          {state.alone && onWork && (
            <button type="button" className="btn" onClick={onWork}>
              {t('Continue in Atril')}
            </button>
          )}
        </p>
      )}
    </div>
  )
}
