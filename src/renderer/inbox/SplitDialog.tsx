import { useContext, useEffect, useRef, useState } from 'react'
import type { JiraIssue, SplitCreated, SplitError, SplitPiece, SplitProposal } from '../../preload/api'
import { SPLIT, splitProblems, type SplitProblem } from '../../preload/split'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { NavigationContext } from '../settings/navigation'
import { useT, type T } from '../ui'

/** A piece once Jira has it carries its key, and is not edited any more. */
type Piece = SplitPiece & { key?: string }

function words(t: T, { kind, at }: SplitProblem): string[] {
  const each = (say: (n: number) => string): string[] => at.map((i) => say(i + 1))
  switch (kind) {
    case 'loose':
      return [at.length === 1 ? t('1 criterion unassigned') : t('{n} criteria unassigned', { n: at.length })]
    case 'empty':
      return each((n) => t('Sub-task {n} has no criteria', { n }))
    case 'untitled':
      return each((n) => t('Sub-task {n} has no title', { n }))
    case 'same':
      return each((n) => t("Sub-task {n} repeats another's title", { n }))
    case 'few':
      return [t('At least two sub-tasks are needed')]
    // «twice»: a criterion only moves here, so it is never in two.
    default:
      return []
  }
}

interface Props {
  issue: JiraIssue
  onClose: () => void
  /** «Empezar» on a task that is one piece. */
  onStart: () => void
  /** Something was created: Tasks has new rows. */
  onCreated: () => void
}

/** I39, I40: Claude proposes a split, the person edits it, and only then it goes to Jira. */
export function SplitDialog({ issue: { key }, onClose, onStart, onCreated }: Props) {
  const t = useT()
  const nav = useContext(NavigationContext)
  const box = useRef<HTMLDivElement>(null)
  const [proposal, setProposal] = useState<SplitProposal | null>(null)
  const [criteria, setCriteria] = useState<string[]>([])
  const [pieces, setPieces] = useState<Piece[]>([])
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<SplitError | null>(null)
  const [order, setOrder] = useState<Pick<SplitCreated, 'unordered' | 'unsaved'>>({})

  const ask = async (): Promise<void> => {
    setFailed(null)
    const r = await window.atril.split.propose(key).catch((e: unknown): SplitError => ({ error: t('Claude failed.'), detail: rejection(e), fix: 'retry' }))
    if ('error' in r) return setFailed(r)
    setProposal(r)
    setCriteria(r.criteria)
    setPieces(r.pieces)
  }
  useEffect(() => void ask(), [])

  const made = pieces.filter((p) => p.key).length
  const close = (): void => {
    if (busy) return
    if (made > 0) onCreated()
    onClose()
  }
  const keys = useModalKeys(box, close)

  const create = async (): Promise<void> => {
    setBusy(true)
    // The pressed button is disabled now: without this the keyboard is left outside the dialog.
    box.current!.focus()
    setFailed(null)
    const r: SplitCreated = await window.atril.split
      .create(key, criteria, pieces.map(({ title, criteria: own, onTop }, i) => ({ title, criteria: own, onTop: i > 0 && onTop !== false })))
      .catch((e: unknown) => ({ created: [], error: t('I could not create the sub-tasks.'), detail: rejection(e) }))
    setBusy(false)
    setOrder({ unordered: r.unordered, unsaved: r.unsaved })
    setPieces((now) => now.map((p, i) => ({ ...p, key: r.created.find((c) => c.piece === i)?.key ?? p.key })))
    if (r.error !== undefined) setFailed({ error: r.error, detail: r.detail, fix: r.fix })
  }

  const edit = (at: number, change: Partial<Piece>): void => setPieces(pieces.map((p, i) => (i === at ? { ...p, ...change } : p)))
  /** To piece `to`, or to no piece when it is -1. */
  const move = (c: number, to: number): void =>
    setPieces(pieces.map((p, i) => ({ ...p, criteria: [...p.criteria.filter((x) => x !== c), ...(i === to ? [c] : [])] })))
  const addCriterion = (): void => {
    const text = extra.trim()
    if (!text || criteria.length >= SPLIT.criteria) return
    setCriteria([...criteria, text])
    setExtra('')
  }

  const problems = splitProblems(criteria, pieces)
  const loose = problems.find((p) => p.kind === 'loose')?.at ?? []
  const nameOf = (p: Piece, i: number): string => p.title.trim() || t('Sub-task {n}', { n: i + 1 })
  const row = (c: number, from: number) => (
    <li key={c}>
      <span>{criteria[c]}</span>
      {!pieces[from]?.key && (
        <select value="" disabled={busy} aria-label={t('Move “{text}” to…', { text: criteria[c]! })} onChange={(e) => move(c, Number(e.target.value))}>
          <option value="" disabled>
            {t('Move to…')}
          </option>
          {pieces.map((p, i) => i !== from && !p.key && <option key={i} value={i}>{nameOf(p, i)}</option>)}
          {from >= 0 && <option value={-1}>{t('Unassigned')}</option>}
        </select>
      )}
    </li>
  )
  const list = (proposal?.existing ?? []).map((s) => `${s.key} ${s.title}`).join(', ')
  const several = !!proposal?.pieces.length
  const finished = made === pieces.length && problems.length === 0
  const rest = pieces.length - made

  return (
    <div className="modal" onKeyDown={keys}>
      <div className="dlg split" role="dialog" aria-modal="true" aria-labelledby="split-title" ref={box} tabIndex={-1}>
        <h3 id="split-title">{t('Split {key}', { key })}</h3>
        {proposal ? <p>{proposal.title}</p> : !failed && <p role="status">{t('Claude is reading the task…')}</p>}
        {proposal && (
          <>
            {proposal.existing.length > 0 && (
              <p className="note">
                {proposal.existing.length === 1 ? t('It already has 1 sub-task: {list}', { list }) : t('It already has {n} sub-tasks: {list}', { n: proposal.existing.length, list })}
              </p>
            )}
            {proposal.cut && <p className="note">{t('The task is very long: Claude only read the start.')}</p>}
            {!several && <h4>{t('It is one piece')}</h4>}
            <p className="why">{proposal.why}</p>
            {!several && <ul>{criteria.map((c, i) => <li key={i}>{c}</li>)}</ul>}
          </>
        )}
        {several && (
          <>
            {pieces.map((p, i) => (
              <fieldset key={i} aria-label={t('Sub-task {n}', { n: i + 1 })}>
                <div className="sp-h">
                  {p.key ? (
                    <>
                      <b>{p.title}</b> <span className="tag">{p.key}</span>
                    </>
                  ) : (
                    <>
                      <input value={p.title} maxLength={SPLIT.title} disabled={busy} aria-label={t('Title of sub-task {n}', { n: i + 1 })} onChange={(e) => edit(i, { title: e.target.value })} />
                      <button type="button" className="linklike" disabled={busy} aria-label={t('Remove sub-task {n}', { n: i + 1 })} onClick={() => setPieces(pieces.filter((_, j) => j !== i))}>
                        {t('Remove')}
                      </button>
                    </>
                  )}
                </div>
                <ul>{p.criteria.map((c) => row(c, i))}</ul>
                {i > 0 && (
                  <label className="why-inline">
                    <input type="checkbox" aria-describedby="split-stack" checked={p.onTop !== false} disabled={busy || !!p.key} onChange={(e) => edit(i, { onTop: e.target.checked })} /> {t('Builds on the one before')}
                  </label>
                )}
              </fieldset>
            ))}
            {pieces.length > 1 && (
              <p className="why-inline" id="split-stack">
                {t('The ticked ones start from the branch of the one before, without waiting for its merge.')}
              </p>
            )}
            {loose.length > 0 && (
              <fieldset className="loose" aria-label={t('Unassigned')}>
                <div className="sp-h">
                  <b>{t('Unassigned')}</b>
                </div>
                <ul>{loose.map((c) => row(c, -1))}</ul>
              </fieldset>
            )}
            {!finished && (
              <div className="sp-add">
                <input
                  value={extra}
                  maxLength={SPLIT.criterion}
                  disabled={busy}
                  aria-label={t('A criterion is missing')}
                  placeholder={t('A criterion is missing')}
                  onChange={(e) => setExtra(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addCriterion()}
                />
                <button type="button" className="btn" disabled={busy || !extra.trim() || criteria.length >= SPLIT.criteria} onClick={addCriterion}>
                  {t('Add criterion')}
                </button>
                <button type="button" className="btn" disabled={busy || pieces.length >= SPLIT.pieces} onClick={() => setPieces([...pieces, { title: '', criteria: [] }])}>
                  {t('Add sub-task')}
                </button>
              </div>
            )}
          </>
        )}
        {failed && (
          <Problem
            what={failed.error}
            // A request that timed out may have arrived: only what Jira answered is known.
            cant={proposal ? t('Jira has confirmed {n} of {total} sub-tasks.', { n: made, total: pieces.length }) : t('I created nothing in Jira.')}
            // Once there is a split, its own button below tries again.
            fix={proposal && failed.fix === 'retry' ? undefined : fixLabel(t, failed.fix)}
            onFix={() => {
              if (failed.fix !== 'settings') return void ask()
              // Tasks goes with the dialog, and asks Jira again when it is back.
              ;(nav.openJiraSettings ?? nav.openSettings)()
            }}
            detail={failed.detail ?? ''}
          />
        )}
        {order.unordered && (
          <p className="note" role="alert">
            {t("Jira's order is not right in: {keys}.", { keys: order.unordered.join(', ') })}
          </p>
        )}
        {order.unsaved && (
          <p className="note" role="alert">
            {t("Atril couldn't keep the order of these sub-tasks.")}
          </p>
        )}
        {several && problems.length > 0 && <p className="note">{problems.flatMap((p) => words(t, p)).join(' · ')}</p>}
        <div className="btns">
          {finished ? (
            <button type="button" className="btn p" onClick={close}>
              {t('All set')}
            </button>
          ) : (
            <>
              <button type="button" className="btn" disabled={busy} onClick={close}>
                {made > 0 ? t('Close') : t('Cancel')}
              </button>
              {several && (
                <button type="button" className="btn p" disabled={busy || problems.length > 0} onClick={() => void create()}>
                  {rest === 1 ? t('Create 1 sub-task in Jira') : t('Create {n} sub-tasks in Jira', { n: rest })}
                </button>
              )}
              {proposal && !several && (
                <button type="button" className="btn p" onClick={onStart}>
                  {t('Start {key}', { key })}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
