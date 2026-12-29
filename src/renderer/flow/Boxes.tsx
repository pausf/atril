import { useEffect, useId, useRef, useState } from 'react'
import type { BoxProof, FlowBox } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'
import { Branches } from './Branches'
import type { SubView } from './Subagents'
import { diffLines } from './DiffText'

/** F38: pending boxes shown before «+{n} más». */
const PENDING_SHOWN = 3

type Big = (index: number, file?: string) => void

/** One file's diff in a box's range, asked again when `version` moves; a failure shows only with nothing to keep (W1797). */
export function useBoxDiff(workspaceId: string, index: number, file: string | undefined, version: number): { diff: string | null; failed: string | undefined; retry: () => void } {
  const [shown, setShown] = useState<{ file: string; text: string | null; failed?: string } | null>(null)
  const [again, setAgain] = useState(0)
  // An answer is kept while it is for the same box and file, even if a newer tick has asked again: the poll must never starve a slow diff.
  const asked = useRef<string | null>(null)
  useEffect(() => {
    if (!file) return
    const key = `${workspaceId}\0${index}\0${file}`
    asked.current = key
    void window.atril.flow.boxDiff(workspaceId, index, file).then(
      (text) => asked.current === key && setShown({ file, text }),
      (e: unknown) => asked.current === key && setShown((was) => (was?.file === file && was.text !== null ? was : { file, text: null, failed: rejection(e) }))
    )
  }, [workspaceId, index, file, version, again])
  const now = shown && shown.file === file ? shown : null
  const retry = (): void => {
    setShown(null)
    setAgain((n) => n + 1)
  }
  return { diff: now?.text ?? null, failed: now?.failed, retry }
}

/** The files of a box's range and the diff of the chosen one, as text. `version` asks the diff again (the live box). */
function BoxCode({ workspaceId, box, version, onBig }: { workspaceId: string; box: FlowBox; version: number; onBig: Big }) {
  const t = useT()
  const files = box.files ?? []
  const [pick, setPick] = useState<string | null>(null)
  const file = files.find((f) => f.path === pick)?.path ?? files[0]?.path
  const { diff, failed, retry } = useBoxDiff(workspaceId, box.index, file, version)

  if (files.length === 0) return <p className="fx-m">{t('No code changes.')}</p>
  return (
    <>
      <ul className="fchanges">
        {files.map((f) => {
          const slash = f.path.lastIndexOf('/')
          const total = f.added + f.removed || 1
          return (
            <li key={f.path}>
              <button type="button" className={f.path === file ? 'on' : undefined} aria-pressed={f.path === file} onClick={() => setPick(f.path)} title={f.path}>
                <span className={`fst ${f.status}`}>{f.status}</span>
                <span className="fpath">
                  <span className="fdir">{f.path.slice(0, slash + 1)}</span>
                  <b>{f.path.slice(slash + 1)}</b>
                </span>
                <span className="fnum">
                  <span className="fa">+{f.added}</span> <span className="fd">−{f.removed}</span>
                </span>
                <span className="fbar" aria-hidden="true">
                  <i className="fa" style={{ width: `${(f.added / total) * 100}%` }} />
                  <i className="fd" style={{ width: `${(f.removed / total) * 100}%` }} />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="fx-mh">
        <span className="fx-m">{file?.split('/').pop()}</span>
        <button type="button" className="lnk" title={t('Enlarge (⌘⇧E)')} onClick={() => onBig(box.index, file)}>
          <span aria-hidden="true">⤢ </span>
          {t('Enlarge')}
        </button>
      </div>
      {failed !== undefined && <Problem what={t('I could not read this diff.')} cant={t("You can't see here what this box changed.")} fix={t('Try again')} onFix={retry} detail={failed} />}
      {failed === undefined && (
        <div className="fx-mini">
          <pre className="hl diffview fx-diff" tabIndex={0} aria-label={t('Diff of {file}', { file: file! })}>
            {diff === null ? t('Loading…') : diff === '' ? t('This file has no changes any more.') : diffLines(diff)}
          </pre>
        </div>
      )}
    </>
  )
}

/** F53: what proved the box, in the document's words; two lines each until the box is opened. */
function Proof({ proof, open }: { proof: BoxProof; open: boolean }) {
  const t = useT()
  const lines = [t('Proof: {text}', { text: proof.evidence })]
  if (proof.mutation) lines.push(t('Mutation: {text}', { text: proof.mutation }))
  return lines.map((l) => (
    <p key={l} className={open ? 'fx-ev' : 'fx-ev cut'} title={open ? undefined : l}>
      {l}
    </p>
  ))
}

function ClosedBox({ workspaceId, box, onBig }: { workspaceId: string; box: FlowBox; onBig: Big }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const body = useId()
  return (
    <li className="fx-bx d">
      <button type="button" className="fx-bt" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">✓ </span>
        {box.text}
        <span className="sr-only"> {t('done')}</span>
        {box.commit && <small className="fx-m"> {box.commit}</small>}
      </button>
      {box.proof && <Proof proof={box.proof} open={open} />}
      <div id={body} hidden={!open}>
        {open && <BoxCode workspaceId={workspaceId} box={box} version={0} onBig={onBig} />}
      </div>
    </li>
  )
}

/** The criteria the current box closes: each id hovers (title) and presses to show its text under the line. */
function Closes({ closes }: { closes: NonNullable<FlowBox['closes']> }) {
  const t = useT()
  const [shown, setShown] = useState<string | null>(null)
  const note = closes.find((c) => c.id === shown)?.text
  return (
    <>
      <p className="fx-cl">
        {t('Closes')}{' '}
        {closes.map((c, i) => (
          <span key={c.id}>
            {i > 0 && ', '}
            {c.text === undefined ? (
              c.id
            ) : (
              <button type="button" className="lnk" title={c.text} aria-expanded={shown === c.id} onClick={() => setShown(shown === c.id ? null : c.id)}>
                {c.id}
              </button>
            )}
          </span>
        ))}
      </p>
      {note && <p className="fx-cn">{note}</p>}
    </>
  )
}

/** F38: the checklist as a timeline; each box brings the code that closed it, the current one the code being written. */
export function Boxes({ workspaceId, boxes, tick, onBig, subs, onSub }: { workspaceId: string; boxes: FlowBox[]; tick: number; onBig: Big; subs: SubView | null; onSub: (id: string) => void }) {
  const t = useT()
  const pending = boxes.filter((b) => b.state === 'pending')
  const hidden = pending.length - PENDING_SHOWN
  const shownPending = new Set(pending.slice(0, PENDING_SHOWN).map((b) => b.index))
  const done = boxes.filter((b) => b.state === 'closed').length
  const [doneOpen, setDoneOpen] = useState(false)
  return (
    <ol className="fx-tl" aria-label={t('Checklist boxes')} data-tour="flow-checklist">
      {done > 0 && (
        <li className="fx-done">
          <button type="button" aria-expanded={doneOpen} onClick={() => setDoneOpen(!doneOpen)}>
            {done === 1 ? t('✓ 1 box done') : t('✓ {n} boxes done', { n: done })}
          </button>
        </li>
      )}
      {boxes.map((b) => {
        if (b.state === 'closed') return doneOpen ? <ClosedBox key={b.index} workspaceId={workspaceId} box={b} onBig={onBig} /> : null
        if (b.state === 'current')
          return (
            <li className="fx-bx c" key={b.index}>
              <span className="fx-bt">
                {b.text}
                <span className="sr-only"> {t('now')}</span>
              </span>
              {b.closes && <Closes key={b.index} closes={b.closes} />}
              {subs && <Branches view={subs} onOpen={onSub} />}
              <BoxCode workspaceId={workspaceId} box={b} version={tick} onBig={onBig} />
            </li>
          )
        return shownPending.has(b.index) ? (
          <li className="fx-bx p" key={b.index}>
            <span className="fx-bt">
              {b.text}
              <span className="sr-only"> {t('pending')}</span>
            </span>
          </li>
        ) : null
      })}
      {hidden > 0 && <li className="fx-fold">{t('+{n} more', { n: hidden })}</li>}
    </ol>
  )
}
