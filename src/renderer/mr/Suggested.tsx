import type { MrPageFile, MrThread } from '../../preload/api'
import { alreadyIn, rangeOf, type Change } from '../../preload/suggestion'
import { useT } from '../ui'

/** M78: a change proposed there can be placed: it hangs from a line that is still in the new code. */
export const takesChanges = (th: MrThread): boolean => !!th.file && th.line !== undefined && !th.outdated && !th.side && !th.mixed

/** The lines a change takes out, or null when the diff on screen does not have them all or already has the change. */
export function linesOut(change: Change, th: MrThread, file: MrPageFile | undefined): string[] | null {
  const range = rangeOf(change, { ...th, line: th.line! })
  const [from, to] = range
  const now = new Map((file?.lines ?? []).flatMap((l) => (l.new === undefined ? [] : [[l.new, l.text.replace(/\r$/, '')] as const])))
  const out = [...now].filter(([n]) => n >= from && n <= to).map(([, text]) => text)
  return out.length === to - from + 1 && !alreadyIn((n) => now.get(n), range, change.lines) ? out : null
}

/** M78, M79: a change proposed in a comment, in place of its fence. */
export function Suggested({ author, change, out, applied, onApply }: { author: string; change: Change; out: string[] | null; applied: boolean; onApply?: (() => void) | undefined }) {
  const t = useT()
  const row = (kind: 'added' | 'removed', sign: string) => (text: string, i: number) => (
    <div key={`${kind}${i}`} className={`mr-ln ${kind}`}>
      <span className="ln-c">{sign}</span>
      <code>{text}</code>
    </div>
  )
  return (
    <div className="mr-change" role="group" aria-label={t('Change {author} proposes', { author })}>
      <p>{t('Change {author} proposes', { author })}</p>
      <div className="mr-change-c">
        {out?.map(row('removed', '−'))}
        {change.lines.map(row('added', '+'))}
      </div>
      {change.lines.length === 0 && <p>{t('Remove these lines')}</p>}
      {applied ? (
        <span className="tag">{t('Applied@@change')}</span>
      ) : (
        onApply && (
          <button type="button" className="btn" onClick={onApply}>
            {t('Apply the change')}
          </button>
        )
      )}
    </div>
  )
}
