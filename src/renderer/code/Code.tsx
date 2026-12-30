import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import type { CodeChange, MrPageLine, WorkFile } from '../../preload/api'
import { Icon } from '../components/Icon'
import { Problem, rejection } from '../components/Problem'
import { useT, useWide, type T } from '../ui'
import { AskBar, AskBox, Kept, unsent } from './AskBox'
import { change, follow, point, useAsks } from './asks'

const NEAR = 3
export const SIGN = { added: '+', removed: '−', context: '' } as const

/** What the person, or a name in the conversation, chose to see. `n` tells apart two asks for the same line. */
export interface Pick {
  n: number
  file: string
  line?: number
}

type Part = MrPageLine | { hidden: MrPageLine[] }
/** W1496: the lines away from any change, folded when there are enough of them to be worth a button. */
export function folded(lines: MrPageLine[]): Part[] {
  const near = new Set<number>()
  lines.forEach((l, i) => {
    if (l.kind !== 'context') for (let k = i - NEAR; k <= i + NEAR; k++) near.add(k)
  })
  const out: Part[] = []
  for (let i = 0; i < lines.length; ) {
    const from = i
    while (i < lines.length && !near.has(i)) i++
    const far = lines.slice(from, i)
    out.push(...(far.length > NEAR ? [{ hidden: far }] : far))
    if (i < lines.length) out.push(lines[i++]!)
  }
  return out
}

/** Why there is no code to show of a file that was read. */
export const unread = (t: T, file: WorkFile | null): string | null =>
  file === null ? t('This file cannot be shown here: it is a link, or it is no longer there.')
  : file.binary ? t('It is not text: there is nothing to read.')
  : file.cut ? t('It is over 1 MB: open it in the editor.')
  : file.lines.length === 0 ? t('It is empty.')
  : null

const Row = memo(function Row({ l, here, on, first }: { l: MrPageLine; here: boolean; /** Pointed at. */ on: boolean; first: boolean }) {
  const t = useT()
  return (
    <div className={`code-l ${l.kind}${here ? ' here' : ''}${on ? ' on' : ''}`} data-line={l.new}>
      {l.new === undefined ? (
        <span />
      ) : (
        // One stop for Tab; the arrows go from line to line.
        <button type="button" data-ask={l.new} tabIndex={first ? 0 : -1} aria-label={t('Ask for something about line {n}', { n: l.new })} title={t('Ask for something about line {n}', { n: l.new })}>
          +
        </button>
      )}
      <i>{l.new ?? l.old}</i>
      <u>{SIGN[l.kind]}</u>
      <span>{l.text}</span>
    </div>
  )
})

interface Props {
  workspaceId: string
  files: CodeChange[] | null
  /** The agent is at it now. */
  working: boolean
  pick: Pick | null
  onPick: (file: string) => void
  /** W1702: it already has the centre. */
  inTab?: boolean
}

/** W1496: what the work has changed, line by line, beside its conversation. */
export function Code({ workspaceId, files, working, pick, onPick, inTab = false }: Props) {
  const t = useT()
  const wide = useWide()
  const [whole, setWhole] = useState(false)
  const [large, setLarge] = useState(false)
  const [got, setGot] = useState<{ path: string; file: WorkFile | null; failed?: string } | null>(null)
  const [again, setAgain] = useState(0)
  const [opened, setOpened] = useState<string[]>([])
  const [refused, setRefused] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const last = files?.reduce<CodeChange | undefined>((a, f) => ((f.at ?? 0) > (a?.at ?? 0) ? f : a), undefined)
  const now = files?.find((f) => f.path === pick?.file) ?? last ?? files?.[0]
  const path = now?.path

  useEffect(() => {
    if (path === undefined) return
    let live = true
    window.atril.code.file(workspaceId, path).then(
      (file) => live && setGot({ path, file }),
      (e: unknown) => live && setGot({ path, file: null, failed: rejection(e) })
    )
    return () => {
      live = false
    }
  }, [workspaceId, path, now?.at, again])

  const shown = got !== null && got.path === path ? got : null
  const target = pick !== null && pick.file === path ? pick : null
  useEffect(() => {
    if (target?.line !== undefined) setWhole(true)
  }, [target])
  // Once per ask: the agent writing again must not move whoever reads.
  const seen = useRef(0)
  useEffect(() => {
    if (!whole || !shown?.file || target?.line === undefined || seen.current === target.n) return
    seen.current = target.n
    const row = box.current?.querySelector(`[data-line="${target.line}"]`)
    row?.scrollIntoView({ block: 'center' })
    // W1866: come to with its box open, it is to be written.
    if (row?.nextElementSibling?.matches('.ask-box')) row.nextElementSibling.querySelector('textarea')!.focus({ preventScroll: true })
  }, [whole, shown, target])

  // The button that unfolds goes away under whoever pressed it: they go on at the first line it hid.
  const unfold = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    box.current?.querySelector<HTMLElement>(`[data-ask="${unfold.current}"]`)?.focus()
  }, [opened])

  const lines = shown?.file?.lines
  const asks = useAsks(workspaceId)
  const { open, kept } = asks
  /** What is being dragged over, from the line it began at. */
  const [drag, setDrag] = useState<{ first: number; to: number } | null>(null)
  // The box takes the focus when a line is pointed at, not when the tab is come back to.
  const [aim, setAim] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (aim > 0) root.current!.querySelector<HTMLElement>('.ask-box textarea')!.focus()
  }, [aim])
  // The rows are drawn again when the agent writes the file, and the box with them: whoever was writing goes on.
  const writing = document.activeElement!.closest('.ask-box') ? (document.activeElement as HTMLTextAreaElement) : null
  const lost = (): boolean => document.activeElement === document.body
  useLayoutEffect(() => {
    const again = root.current?.querySelector<HTMLTextAreaElement>('.ask-box textarea')
    if (!lost() || !again || writing?.tagName !== 'TEXTAREA') return
    again.focus({ preventScroll: true })
    again.setSelectionRange(writing.selectionStart, writing.selectionEnd)
  })
  useLayoutEffect(() => {
    if (path && lines) follow(workspaceId, path, lines)
  }, [workspaceId, path, lines])
  // What was pressed goes away with its box or its request: the focus goes to the box that opens, or back to the line.
  const had = useRef(asks)
  useLayoutEffect(() => {
    const was = had.current
    had.current = asks
    if (!lost() || !root.current) return
    const find = (sel: string): HTMLElement | null => root.current!.querySelector<HTMLElement>(sel)
    if (open) return void (open.id !== was.open?.id && find('.ask-box textarea')!.focus())
    const gone = was.open ?? was.kept.find((a) => !kept.some((k) => k.id === a.id))
    if (gone) ((gone.path === path ? find(`[data-ask="${gone.to}"]`) : null) ?? find('.ask-bar summary') ?? find('[data-ask]'))?.focus({ preventScroll: true })
  }, [asks, open, kept, path])
  const at = (n: number, from: number): void => {
    point(workspaceId, path!, lines!, n, from)
    setAim((x) => x + 1)
  }
  const drop = useRef<() => void>(null!)
  drop.current = () => {
    setDrag(null)
    if (drag!.first !== drag!.to) at(drag!.to, drag!.first)
  }
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    const up = (): void => drop.current()
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [dragging])

  const parts = useMemo((): Part[] => (whole ? (lines ?? []) : folded(lines ?? [])), [whole, lines])

  if (files === null) return null
  const close = (): void => {
    if (open!.words.trim() && !window.confirm(t('You have an unsent request. Discard it?'))) return
    change(workspaceId, { open: null, problem: null })
  }
  const askBox = open && <AskBox key={open.id} work={workspaceId} asks={asks} ask={open} onClose={close} />
  const bar = <AskBar work={workspaceId} asks={asks} />
  if (now === undefined)
    return (
      <div className="code" ref={root}>
        <div className="empty">
          <b>{t('No changes yet')}</b>
          <br />
          {t('You will see the code here as soon as the agent touches a file.')}
        </div>
        {askBox}
        {bar}
      </div>
    )

  /** The line whose «+», number or sign was pressed; its text is to be read and selected. */
  const gutter = (e: MouseEvent): number | null => {
    const el = e.target as HTMLElement
    const n = el.closest<HTMLElement>('.code-l')?.dataset['line']
    return n === undefined || el.matches('.code-l > span') ? null : Number(n)
  }
  const press = (e: MouseEvent): void => {
    const n = gutter(e)
    if (n !== null) at(n, e.shiftKey && open?.path === now.path ? open.first : n)
  }
  const down = (e: PointerEvent): void => {
    const n = gutter(e)
    if (n !== null && !e.shiftKey) setDrag({ first: n, to: n })
  }
  const over = (e: PointerEvent): void => {
    const n = (e.target as HTMLElement).closest<HTMLElement>('.code-l')?.dataset['line']
    if (drag && n !== undefined) setDrag({ ...drag, to: Number(n) })
  }
  const move = (e: KeyboardEvent): void => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    const all = [...(box.current?.querySelectorAll<HTMLElement>('[data-ask]') ?? [])]
    const at = all.indexOf(e.target as HTMLElement)
    if (!step || at < 0) return
    e.preventDefault()
    all[at + step]?.focus()
  }
  const edit = (): void => {
    setRefused(null)
    void window.atril.code.edit(workspaceId, now.path).then(
      (ok) => !ok && setRefused(now.path),
      () => setRefused(now.path)
    )
  }
  const unfoldAt = (id: string, line?: number): void => {
    unfold.current = line
    setOpened((was) => [...was, id])
  }
  let first = true
  const here = open?.path === now.path ? open : null
  const mine = kept.filter((a) => a.path === now.path)
  const within = (l: MrPageLine, a: { from: number; to: number } | null): boolean => a !== null && l.new! >= a.from && l.new! <= a.to
  const marked = drag ? { from: Math.min(drag.first, drag.to), to: Math.max(drag.first, drag.to) } : here
  let placed = false
  const row = (l: MrPageLine) => {
    const stop = first && l.new !== undefined
    if (stop) first = false
    const boxed = l.new !== undefined && l.new === here?.to
    if (boxed) placed = true
    return (
      <Fragment key={`${l.old ?? ''}.${l.new ?? ''}`}>
        <Row l={l} here={l.new !== undefined && l.new === target?.line} on={within(l, marked)} first={stop} />
        {boxed && askBox}
        {mine.filter((a) => a.to === l.new).map((a) => <Kept key={a.id} work={workspaceId} asks={asks} ask={a} />)}
      </Fragment>
    )
  }
  const count = (f: CodeChange): number => kept.filter((a) => a.path === f.path).length
  const note = shown === null || shown.failed !== undefined ? null : unread(t, shown.file)
  const size = large ? t('Back to the chat') : t('See it large')
  return (
    <div className={large && wide ? 'code large' : 'code'} ref={root}>
      <div className="code-head">
        <div className="code-files" role="group" aria-label={t('Changed files')}>
          {files.map((f) => (
            <button type="button" key={f.path} title={f.path} aria-pressed={f === now} onClick={() => onPick(f.path)}>
              {working && f === last && <em role="img" aria-label={t('Being written now')} title={t('Being written now')} />}
              {f.path.split('/').pop()}
              <small>
                {f.added > 0 && <span className="fa">+{f.added}</span>} {f.removed > 0 && <span className="fd">−{f.removed}</span>}
              </small>
              {count(f) > 0 && <b title={unsent(t, count(f))}>{count(f)}</b>}
            </button>
          ))}
        </div>
        <code className="code-path">{now.path}</code>
        <div className="code-bar">
          <div className="seg" role="group" aria-label={t('What to show')}>
            <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)}>
              {t('Changes')}
            </button>
            <button type="button" aria-pressed={whole} onClick={() => setWhole(true)}>
              {t('Whole file')}
            </button>
          </div>
          {now.status !== 'D' && (
            <button type="button" className="btn" onClick={edit}>
              {t('Open in the editor')}
            </button>
          )}
          {wide && !inTab && (
            <button type="button" className="btn icon" aria-label={size} title={size} onClick={() => setLarge(!large)}>
              <Icon name={large ? 'shrink' : 'enlarge'} size={16} />
            </button>
          )}
        </div>
        {kept.length === 0 && !open && <p className="code-tip">{t('Something you do not like? Press + on its line, or drag over the numbers of several, and tell Claude.')}</p>}
        {refused === now.path && <p role="status">{t('I could not open it in the editor.')}</p>}
      </div>
      {note && <p className="empty">{note}</p>}
      {shown?.failed !== undefined && <Problem what={t('I could not read this file.')} fix={t('Try again')} onFix={() => setAgain((n) => n + 1)} detail={shown.failed} />}
      {!note && shown && (
        <div className={drag ? 'code-box dragging' : 'code-box'} key={now.path} ref={box} role="region" aria-label={t('Code of {file}', { file: now.path })} onClick={press} onPointerDown={down} onPointerOver={over} onKeyDown={move}>
          {parts.map((p) => {
            if (!('hidden' in p)) return row(p)
            const id = `${now.path}:${p.hidden[0]!.old}`
            if (opened.includes(id) || p.hidden.some((l) => within(l, here) || mine.some((a) => within(l, a)))) return p.hidden.map(row)
            return (
              <button type="button" className="code-fold" key={id} onClick={() => unfoldAt(id, p.hidden[0]!.new)}>
                {t('{n} lines the same', { n: p.hidden.length })}
              </button>
            )
          })}
        </div>
      )}
      {!placed && (here || !files.some((f) => f.path === open?.path)) && askBox}
      {bar}
    </div>
  )
}
