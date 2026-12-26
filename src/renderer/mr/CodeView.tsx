import { Fragment, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ForgeId, MrDraft, MrPageFile, MrPageLine, MrThread } from '../../preload/api'
import { useT } from '../ui'
import { FileList } from './FileList'
import { gapsOf, type Pick } from './range'

const NAME: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }

/** Where M47 puts each thread and draft: after a line, under a file's header, above the files, or in Conversación. */
export interface Placed {
  /** `${path}\n${index of the line}` → what follows that line. */
  onLine: Map<string, { threads: MrThread[]; drafts: MrDraft[] }>
  onFile: Map<string, MrThread[]>
  top: MrDraft[]
  /** Conversación: the threads with a note when their line left the diff, and the drafts that cannot sit on a line. */
  talk: Array<{ th: MrThread; gone: boolean }>
  talkDrafts: MrDraft[]
}

const key = (path: string, i: number): string => `${path}\n${i}`

export function place(files: MrPageFile[], threads: MrThread[], drafts: MrDraft[]): Placed {
  const out: Placed = { onLine: new Map(), onFile: new Map(), top: [], talk: [], talkDrafts: [] }
  const byPath = new Map(files.map((f) => [f.path, f]))
  const at = (path: string) => {
    const k = out.onLine.get(path) ?? { threads: [], drafts: [] }
    out.onLine.set(path, k)
    return k
  }
  const find = (f: MrPageFile, line: number, side: 'old' | 'new'): number => f.lines.findIndex((l) => (side === 'old' ? l.kind !== 'added' && l.old === line : l.kind !== 'removed' && l.new === line))
  for (const th of threads) {
    const f = th.file ? (byPath.get(th.file) ?? files.find((x) => x.oldPath === th.file)) : undefined
    if (!th.file || !f) {
      out.talk.push({ th, gone: false })
      continue
    }
    // A cut or unsent file shows no lines, yet its line is still in the MR: the thread stays with the file.
    if (th.line === undefined || f.cut || f.tooLarge) {
      out.onFile.set(f.path, [...(out.onFile.get(f.path) ?? []), th])
      continue
    }
    const i = th.outdated ? -1 : find(f, th.line, th.side === 'old' ? 'old' : 'new')
    if (i < 0) out.talk.push({ th, gone: true })
    else at(key(f.path, i)).threads.push(th)
  }
  for (const d of drafts) {
    if (d.line === undefined) {
      out.top.push(d)
      continue
    }
    const f = d.file ? byPath.get(d.file) : undefined
    const i = f && !f.cut && !f.tooLarge ? find(f, d.line, 'new') : -1
    if (i < 0) out.talkDrafts.push(d)
    else at(key(f!.path, i)).drafts.push(d)
  }
  return out
}

const SIGN: Record<MrPageLine['kind'], string> = { added: '+', removed: '−', context: ' ' }

/** What a person does with the lines and the files (M75, M80). */
export interface CodeActions {
  /** Absent when the page does not know which commit it shows. */
  onPick?: ((f: MrPageFile, i: number, more: boolean, el: HTMLElement) => void) | undefined
  pick: Pick | null
  /** The box of the pick, and what was said of the last one: under its last line. */
  box: ReactNode
  told: { path: string; i: number; text: string } | null
  seen: (f: MrPageFile) => boolean
  onSeen: (f: MrPageFile, seen: boolean) => void
}

function File({ f, forge, placed, thread, draft, on, folded, onFold }: { f: MrPageFile; forge: ForgeId; placed: Placed; thread: (th: MrThread, onLine: boolean) => ReactNode; draft: (d: MrDraft) => ReactNode; on: CodeActions; folded: boolean; onFold: (folded: boolean) => void }) {
  const t = useT()
  const [stop, setStop] = useState<number | null>(null)
  const gaps = gapsOf(f.lines)
  const first = f.lines.findIndex((l) => l.new !== undefined)
  const pick = on.pick?.path === f.path ? on.pick : null
  const told = on.told?.path === f.path ? on.told : null
  const unsettled = (ths: MrThread[] = []): MrThread[] => (folded ? ths.filter((x) => x.resolved !== true) : ths)
  const step = (e: KeyboardEvent<HTMLElement>): void => {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!by) return
    e.preventDefault()
    const all = [...e.currentTarget.closest('.mr-lines')!.querySelectorAll<HTMLElement>('button.ln-n')]
    all[all.indexOf(e.currentTarget) + by]?.focus()
  }
  return (
    <section className="mr-file" aria-label={f.path}>
      <h3 className="mr-file-h">
        {f.lines.length > 0 ? (
          <button type="button" className="mr-fold" aria-expanded={!folded} onClick={() => onFold(!folded)}>
            {f.path}
          </button>
        ) : (
          <span tabIndex={-1}>{f.path}</span>
        )}
        <span className="mr-file-n">{`+${f.added} −${f.removed}`}</span>
        {f.lines.length > 0 && (
          <label className="mr-seen">
            <input type="checkbox" checked={on.seen(f)} onChange={(e) => on.onSeen(f, e.target.checked)} />
            {t('Seen')}
          </label>
        )}
      </h3>
      {unsettled(placed.onFile.get(f.path)).map((th) => thread(th, false))}
      {f.cut && <p className="f-note mr-file-note">{t('Too large to show here: open it in {forge}', { forge: NAME[forge] })}</p>}
      {f.tooLarge && <p className="f-note mr-file-note">{t('GitLab does not send this file: it is too large')}</p>}
      {f.lines.length > 0 && (
        <div className="mr-lines">
          {f.lines.map((l, i) => {
            const here = placed.onLine.get(key(f.path, i))
            return (
              <Fragment key={i}>
                {!folded && (
                  <div className={`mr-ln ${l.kind}${gaps.has(i) ? ' gap' : ''}${pick && i >= pick.a && i <= pick.b ? ' on' : ''}`}>
                    <span className="ln-o">{l.old ?? ''}</span>
                    {on.onPick && l.new !== undefined ? (
                      <button type="button" className="ln-n" aria-label={t('Comment on line {n}', { n: l.new })} tabIndex={i === (stop ?? first) ? 0 : -1} onFocus={() => setStop(i)} onKeyDown={step} onClick={(e) => on.onPick!(f, i, e.shiftKey, e.currentTarget)}>
                        {l.new}
                      </button>
                    ) : (
                      <span className="ln-n">{l.new ?? ''}</span>
                    )}
                    <span className="ln-c">{SIGN[l.kind]}</span>
                    <code>{l.text}</code>
                  </div>
                )}
                {unsettled(here?.threads).map((th) => thread(th, !folded))}
                {here?.drafts.map(draft)}
                {pick?.b === i && on.box}
                {told?.i === i && (
                  <p className="f-note mr-onl" role="status">
                    {told.text}
                  </p>
                )}
              </Fragment>
            )
          })}
        </div>
      )}
    </section>
  )
}

/** M47, M80: the list of files, then each with its lines, both numbers and the sign; what M47 places after a line goes right after it. */
export function CodeView({ forge, files, placed, thread, draft, on }: { forge: ForgeId; files: MrPageFile[]; placed: Placed; thread: (th: MrThread, onLine: boolean) => ReactNode; draft: (d: MrDraft) => ReactNode; on: CodeActions }) {
  // What the person folded or unfolded by its name; «Visto» decides the rest.
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  const all = useRef<HTMLDivElement>(null)
  const fold = (f: MrPageFile, folded: boolean): void => setFolds((x) => ({ ...x, [f.path]: folded }))
  return (
    <div ref={all} className="mr-code-view">
      {files.length > 0 && (
        <FileList
          files={files}
          open={(f) => [...(placed.onFile.get(f.path) ?? []), ...f.lines.flatMap((_, i) => placed.onLine.get(key(f.path, i))?.threads ?? [])].filter((x) => x.resolved === false).length}
          seen={on.seen}
          onGo={(f) => {
            fold(f, false)
            all.current!.querySelectorAll<HTMLElement>('.mr-file-h > :first-child')[files.indexOf(f)]!.focus()
          }}
        />
      )}
      {files.map((f) => (
        <File
          key={f.path}
          {...{ f, forge, placed, thread, draft }}
          on={{
            ...on,
            onSeen: (x, seen) => {
              fold(x, seen)
              on.onSeen(x, seen)
            }
          }}
          folded={folds[f.path] ?? on.seen(f)}
          onFold={(folded) => fold(f, folded)}
        />
      ))}
    </div>
  )
}
