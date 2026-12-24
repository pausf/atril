import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { CodeChange, MrPageLine, WorkFile } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useT, useWide } from '../ui'

const NEAR = 3
const SIGN = { added: '+', removed: '−', context: '' } as const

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

const Row = memo(function Row({ l, here, first }: { l: MrPageLine; here: boolean; first: boolean }) {
  const t = useT()
  return (
    <div className={`code-l ${l.kind}${here ? ' here' : ''}`} data-line={l.new}>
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
  /** W1503: starts a message about a line. */
  onSay: (text: string) => void
}

/** W1496: what the work has changed, line by line, beside its conversation. */
export function Code({ workspaceId, files, working, pick, onPick, onSay }: Props) {
  const t = useT()
  const wide = useWide()
  const [whole, setWhole] = useState(false)
  const [large, setLarge] = useState(false)
  const [got, setGot] = useState<{ path: string; file: WorkFile | null } | null>(null)
  const [opened, setOpened] = useState<string[]>([])
  const [refused, setRefused] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const last = files?.reduce<CodeChange | undefined>((a, f) => ((f.at ?? 0) > (a?.at ?? 0) ? f : a), undefined)
  const now = files?.find((f) => f.path === pick?.file) ?? last ?? files?.[0]
  const path = now?.path

  useEffect(() => {
    if (path === undefined) return
    let live = true
    const show = (file: WorkFile | null): void => {
      if (live) setGot({ path, file })
    }
    window.atril.code.file(workspaceId, path).then(show, () => show(null))
    return () => {
      live = false
    }
  }, [workspaceId, path, now?.at])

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
    box.current?.querySelector(`[data-line="${target.line}"]`)?.scrollIntoView({ block: 'center' })
  }, [whole, shown, target])

  // The button that unfolds goes away under whoever pressed it: they go on at the first line it hid.
  const unfold = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    box.current?.querySelector<HTMLElement>(`[data-ask="${unfold.current}"]`)?.focus()
  }, [opened])

  const lines = shown?.file?.lines
  const parts = useMemo((): Part[] => (whole ? (lines ?? []) : folded(lines ?? [])), [whole, lines])

  if (files === null) return null
  if (now === undefined)
    return (
      <div className="empty">
        <b>{t('No changes yet')}</b>
        <br />
        {t('You will see the code here as soon as the agent touches a file.')}
      </div>
    )

  const ask = (e: MouseEvent): void => {
    const line = (e.target as HTMLElement).closest<HTMLElement>('[data-ask]')?.dataset['ask']
    if (!line) return
    setLarge(false)
    onSay(`${now.path}:${line} `)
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
    void window.atril.code.edit(workspaceId, now.path).then((ok) => !ok && setRefused(now.path))
  }
  const unfoldAt = (id: string, line?: number): void => {
    unfold.current = line
    setOpened((was) => [...was, id])
  }
  let first = true
  const row = (l: MrPageLine) => {
    const stop = first && l.new !== undefined
    if (stop) first = false
    return <Row key={`${l.old ?? ''}.${l.new ?? ''}`} l={l} here={l.new !== undefined && l.new === target?.line} first={stop} />
  }
  const note =
    shown === null ? null
    : shown.file === null ? t('This file cannot be shown here: it is a link, or it is no longer there.')
    : shown.file.binary ? t('It is not text: there is nothing to read.')
    : shown.file.cut ? t('It is over 1 MB: open it in the editor.')
    : null
  const size = large ? t('Back to the chat') : t('See it large')
  return (
    <div className={large && wide ? 'code large' : 'code'}>
      <div className="code-head">
        <div className="code-files" role="group" aria-label={t('Changed files')}>
          {files.map((f) => (
            <button type="button" key={f.path} title={f.path} aria-pressed={f === now} onClick={() => onPick(f.path)}>
              {working && f === last && <em role="img" aria-label={t('Being written now')} title={t('Being written now')} />}
              {f.path.split('/').pop()}
              <small>
                {f.added > 0 && <span className="fa">+{f.added}</span>} {f.removed > 0 && <span className="fd">−{f.removed}</span>}
              </small>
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
          {wide && (
            <button type="button" className="btn icon" aria-label={size} title={size} onClick={() => setLarge(!large)}>
              <Icon name={large ? 'shrink' : 'enlarge'} size={16} />
            </button>
          )}
        </div>
        {refused === now.path && <p role="status">{t('I could not open it in the editor.')}</p>}
      </div>
      {note && <p className="empty">{note}</p>}
      {!note && shown && (
        <div className="code-box" key={now.path} ref={box} role="region" aria-label={t('Code of {file}', { file: now.path })} onClick={ask} onKeyDown={move}>
          {parts.map((p) => {
            if (!('hidden' in p)) return row(p)
            const id = `${now.path}:${p.hidden[0]!.old}`
            if (opened.includes(id)) return p.hidden.map(row)
            return (
              <button type="button" className="code-fold" key={id} onClick={() => unfoldAt(id, p.hidden[0]!.new)}>
                {t('{n} lines the same', { n: p.hidden.length })}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
