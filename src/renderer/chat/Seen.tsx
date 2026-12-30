import { useContext, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react'
import type { CodeChange, MrPageLine, WorkFile } from '../../preload/api'
import { point } from '../code/asks'
import { folded, SIGN, unread } from '../code/Code'
import { CodeLinks } from '../code/useCode'
import { Problem, rejection } from '../components/Problem'
import { useLocale, useT, useUi, type T } from '../ui'

const FEW = 6
const DAY = 86_400_000

/** W1598: who speaks from here on; `at` that is no time tells none. */
export function Who({ at }: { at: number }) {
  const locale = useLocale()
  const { own } = useUi()
  return (
    <p className="ch-who">
      <i aria-hidden="true" />
      <b>{own.claude ?? 'Claude'}</b>
      {!Number.isNaN(at) && <time>{new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>}
    </p>
  )
}

/** W1599 */
export function Day({ day }: { day: number }) {
  const t = useT()
  const locale = useLocale()
  const now = new Date()
  // By rounding: a day in which the clock changes is not 24 hours long.
  const ago = Math.round((new Date(now).setHours(0, 0, 0, 0) - day) / DAY)
  const year = new Date(day).getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }
  return <p className="ch-day">{ago === 0 ? t('Today@@day') : ago === 1 ? t('Yesterday') : new Date(day).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', ...year })}</p>
}

/** W1865: where in the file its changes are, from top to bottom. */
export function placesOf(lines: MrPageLine[]): { from: number; long: number; kind: 'added' | 'removed' }[] {
  const out: { from: number; long: number; kind: 'added' | 'removed' }[] = []
  lines.forEach(({ kind }, i) => {
    if (kind === 'context') return
    if (lines[i - 1]?.kind === kind) out.at(-1)!.long++
    else out.push({ from: i, long: 1, kind })
  })
  return out.map((p) => ({ ...p, from: (p.from * 100) / lines.length, long: (p.long * 100) / lines.length }))
}

function FileRow({ work, f, summary }: { work: string; f: CodeChange; summary?: Ref<HTMLElement> }) {
  const t = useT()
  const { open } = useContext(CodeLinks)
  const [shown, setShown] = useState(false)
  const [got, setGot] = useState<{ file: WorkFile | null; failed?: string } | null>(null)
  const [again, setAgain] = useState(0)
  const row = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (!shown) return
    let live = true
    window.atril.code.file(work, f.path).then(
      (file) => live && setGot({ file }),
      (e: unknown) => live && setGot({ file: null, failed: rejection(e) })
    )
    return () => {
      live = false
    }
  }, [work, f.path, f.at, shown, again])

  const cut = f.path.lastIndexOf('/')
  const folder = f.path.slice(0, Math.max(cut, 0))
  const lines = got?.file?.lines ?? []
  const why = got && got.failed === undefined ? unread(t, got.file) : null
  // «Try again» goes away under whoever pressed it.
  const retry = (): void => {
    row.current!.querySelector('summary')!.focus()
    setAgain((n) => n + 1)
  }
  const ask = (n: number): void => {
    point(work, f.path, lines, n, n)
    open(f.path, n)
  }
  return (
    <li>
      <details ref={row} onToggle={(e) => setShown(e.currentTarget.open)}>
        <summary ref={summary} title={t('What the branch has changed in {file}', { file: f.path })}>
          <b>{f.path.slice(cut + 1)}</b>
          {(folder || f.status !== 'M') && (
            <small>
              {folder && <bdi>{folder}</bdi>}
              {f.status === 'A' && <em>{t('new')}</em>}
              {f.status === 'D' && <em>{t('deleted@@file')}</em>}
            </small>
          )}
          {shown && lines.length > 0 && (
            <s aria-hidden="true">
              {placesOf(lines).map((p) => (
                <i key={p.from} className={p.kind} style={{ left: `${p.from}%`, width: `${p.long}%` }} />
              ))}
            </s>
          )}
          <Counts added={f.added} removed={f.removed} />
        </summary>
        {why && <p className="ch-none">{why}</p>}
        {got?.failed !== undefined && <Problem what={t('I could not read this file.')} fix={t('Try again')} onFix={retry} detail={got.failed} />}
        {lines.length > 0 && (
          <div className="ch-diff" role="region" tabIndex={0} aria-label={t('What the branch has changed in {file}', { file: f.path })}>
            {folded(lines).map((p, i) =>
              'hidden' in p ? (
                <p key={i}>{t('{n} lines the same', { n: p.hidden.length })}</p>
              ) : (
                <div key={i} className={`code-l ${p.kind}`}>
                  {p.new === undefined ? (
                    <i>{p.old}</i>
                  ) : (
                    // Not a stop for Tab each: with the keyboard, «Open file» leads to the same lines.
                    <button type="button" tabIndex={-1} aria-label={t('Ask for something about line {n}', { n: p.new })} title={t('Ask for something about line {n}', { n: p.new })} onClick={() => ask(p.new!)}>
                      {p.new}
                    </button>
                  )}
                  <u>{SIGN[p.kind]}</u>
                  <span>{p.text}</span>
                </div>
              )
            )}
          </div>
        )}
      </details>
      <button type="button" className="btn" aria-label={t('Open file {file}', { file: f.path })} onClick={() => open(f.path)}>
        {t('Open file')}
      </button>
    </li>
  )
}

function Counts({ added, removed }: { added: number; removed: number }) {
  return (
    <span className="ch-n">
      {added > 0 && <ins>+{added}</ins>}
      {removed > 0 && <del>−{removed}</del>}
    </span>
  )
}

/** W1600: what a turn changed, each file with its code a press away. */
export function Files({ work, files }: { work: string; files: CodeChange[] }) {
  const t = useT()
  const [all, setAll] = useState(false)
  const first = useRef<HTMLElement>(null)
  // «More» goes away under whoever pressed it.
  useLayoutEffect(() => {
    if (all) first.current!.focus({ preventScroll: true })
  }, [all])
  const rest = files.length - FEW
  const sum = (of: 'added' | 'removed'): number => files.reduce((n, f) => n + f[of], 0)
  return (
    <section className="ch-changed" aria-label={t('Changed files')}>
      <header>
        <b>{files.length === 1 ? t('1 changed file') : t('{n} changed files', { n: files.length })}</b>
        {files.length > 1 && <Counts added={sum('added')} removed={sum('removed')} />}
      </header>
      <ul>
        {(all ? files : files.slice(0, FEW)).map((f, i) => (
          <FileRow key={f.path} work={work} f={f} summary={i === FEW ? first : undefined} />
        ))}
      </ul>
      {!all && rest > 0 && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          {t('{n} more', { n: rest })}
        </button>
      )}
    </section>
  )
}

/** W1490: how a turn went, in a few figures; what is zero is not told. */
export function figures(t: T, { ms, files, steps }: { ms: number; files: number; steps: number }): string {
  const minutes = Math.floor(ms / 60_000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const time = !(minutes > 0) ? '' : h === 0 ? t('{n} min', { n: m }) : m === 0 ? t('{h} h', { h }) : t('{h} h {m} min', { h, m })
  return [time, files > 0 && (files === 1 ? t('1 file') : t('{n} files', { n: files })), steps > 0 && (steps === 1 ? t('1 step') : t('{n} steps', { n: steps }))].filter(Boolean).join(' · ')
}
