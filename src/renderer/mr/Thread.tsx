import { useEffect, useRef, useState } from 'react'
import type { MrActResult, MrPageFile, MrThread } from '../../preload/api'
import type { Change } from '../../preload/suggestion'
import { fixLabel } from '../components/Problem'
import { useT } from '../ui'
import { Comment } from './Comment'
import type { OnReact } from './Reactions'
import { linesOut, Suggested, takesChanges } from './Suggested'

export interface ReplyState {
  text: string
  /** «Contestar» was pressed. */
  open?: boolean
  /** Another number takes the focus to the box; none leaves it where it is. */
  focus?: number
  sending?: boolean
  /** Claude is writing in the box (M64). */
  writing?: boolean
  /** What was typed before Claude wrote over it, and what Claude wrote. */
  mine?: string
  written?: string
  error?: string
  /** M61: the branch it was sent to, or that there is no agent to send it to. */
  sentTo?: string
  alone?: boolean
  /** M79: the branch its change was applied in, or why it was not. */
  applied?: string
  refused?: Exclude<MrActResult, { done: true }> | undefined
}

/** What a person can do in a box, shared by the threads and the one at the end. */
export interface BoxActions {
  onType: (text: string) => void
  onSend: () => void
  onSuggest: () => void
  onMine: () => void
}
export interface ThreadActions extends BoxActions {
  onOpen: () => void
  onResolve: (resolved: boolean) => void
  /** Only in Mías, on a thread with a file. */
  onFix?: (() => void) | undefined
  /** M34's way to an agent, when main found none. */
  onWork?: (() => void) | undefined
  onQuote: (body: string) => void
  onReact: OnReact
  /** M79: only in Mías, with a head on screen. */
  onApply?: ((comment: string, nth: number, change: Change) => void) | undefined
  /** The one button of a refusal. */
  onRefused: () => void
}

/** M64, M65: the text, who writes it and the press that sends it. */
export function Box({ label, send, write, state, on }: { label: string; send: string; write: string; state: ReplyState; on: BoxActions }) {
  const t = useT()
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (state.focus) box.current?.focus()
  }, [state.focus])
  const busy = !!(state.sending || state.writing)
  return (
    <div className="mr-box">
      <textarea ref={box} aria-label={label} placeholder={label} rows={state.text ? 4 : 2} value={state.text} disabled={!!state.writing} readOnly={!!state.sending} onChange={(e) => on.onType(e.target.value)} />
      <div className="mr-acts">
        <button type="button" className="btn p" onClick={on.onSend} disabled={!state.text.trim() || busy}>
          {send}
        </button>
        <button type="button" className="btn" onClick={on.onSuggest} disabled={busy}>
          {state.writing ? t('Writing…') : write}
        </button>
        {state.mine !== undefined && !state.writing && (
          <button type="button" className="linklike" onClick={on.onMine}>
            {t('Back to mine')}
          </button>
        )}
      </div>
    </div>
  )
}

/** M21, M64, M67, M68: one thread, its comments oldest first, and what can be done with it. `onLine`: it sits under the line it points at, so the forge's copy of that line is not repeated. */
export function Thread({ th, author, file, forge, note, onLine, state, on }: { th: MrThread; author: string; file?: MrPageFile | undefined; forge: string; note?: string | undefined; onLine?: boolean; state: ReplyState; on: ThreadActions }) {
  const t = useT()
  const [unfolded, setUnfolded] = useState(false)
  // Resolving folds it, wherever it was.
  useEffect(() => setUnfolded(false), [th.resolved])
  const place = th.line === undefined ? (th.file ?? t('General')) : `${th.file}:${th.line}`
  const folded = th.resolved === true && !unfolded && !state.text
  const refused = state.refused && (
    <p className="mr-score-error" role="alert">
      {state.refused.error}{' '}
      <button type="button" className="btn" onClick={on.onRefused}>
        {fixLabel(t, state.refused.fix, forge)}
      </button>
    </p>
  )
  const failed = state.error && (
    <p className="mr-score-error" role="alert">
      {state.error}{' '}
      {state.alone && on.onWork && (
        <button type="button" className="btn" onClick={on.onWork}>
          {t('Continue in Atril')}
        </button>
      )}
    </p>
  )
  return (
    <article className={`mr-thread${th.yourTurn ? ' you' : ''}${folded ? ' folded' : ''}`} aria-labelledby={`th-${th.id}`}>
      <h4 id={`th-${th.id}`}>
        {th.resolved ? (
          <button type="button" className="mr-fold" aria-expanded={!folded} onClick={() => setUnfolded(folded)}>
            <span>{place}</span> <small>{th.comments[0]?.author}</small>
          </button>
        ) : (
          <span>{place}</span>
        )}
        {th.resolved !== undefined && <span className={`tag${th.resolved ? '' : ' open'}`}>{th.resolved ? t('Resolved') : t('Unresolved')}</span>}
        {th.yourTurn && <span className="tag your-turn">{t('Your turn to reply')}</span>}
      </h4>
      {folded ? (
        failed
      ) : (
        <>
          {note && <p className="f-note">{note}</p>}
          {th.code && !onLine && <pre className="mr-code">{th.code}</pre>}
          {th.comments.map((c) => (
            <Comment
              key={c.id}
              c={c}
              author={author}
              onQuote={() => on.onQuote(c.body)}
              onReact={on.onReact}
              change={
                takesChanges(th)
                  ? (change, nth, of) => {
                      const applied = c.changes?.[nth] === 'applied'
                      // GitLab counts them itself: when it counts otherwise, which one it would apply is not known.
                      const open = th.forge === 'github' || (c.changes?.length === of && c.changes[nth] === 'open')
                      const out = open ? linesOut(change, th, file) : null
                      return <Suggested author={c.author} change={change} out={out} applied={applied} onApply={on.onApply && out ? () => on.onApply!(c.id, nth, change) : undefined} />
                    }
                  : undefined
              }
            />
          ))}
          {(state.open || state.text || state.writing) && <Box label={t('Reply')} send={t('Send')} write={t('Let the AI write it')} state={state} on={on} />}
          {failed}
          {refused}
          {state.applied && (
            <p className="f-note" role="status">
              {t('Applied in {branch}. If you have the work open, bring the commit in.', { branch: state.applied })}
            </p>
          )}
          <div className="mr-acts">
            {!(state.open || state.text || state.writing) && (
              <>
                <button type="button" className="btn" onClick={on.onOpen}>
                  {t('Reply@@verb')}
                </button>
                <button type="button" className="btn" onClick={on.onSuggest}>
                  {t('Let the AI reply')}
                </button>
              </>
            )}
            {on.onFix && (
              <button type="button" className="btn" onClick={on.onFix} disabled={!!state.sending}>
                {t('Let the AI fix it')}
              </button>
            )}
            {th.resolved !== undefined && (
              <button type="button" className="linklike" onClick={() => on.onResolve(!th.resolved)} disabled={!!state.sending}>
                {th.resolved ? t('Reopen@@again') : t('Resolve')}
              </button>
            )}
            {state.sentTo && <span role="status">{t('Sent to {branch}', { branch: state.sentTo })}</span>}
          </div>
        </>
      )}
    </article>
  )
}
