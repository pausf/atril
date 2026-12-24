import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AgentState, BackList, BackResult, ChatMessage } from '../../preload/api'
import { useT } from '../ui'

const NOTHING: BackList = { at: [], undo: null }
const NEAR_MS = 10_000
const FILES = 8

/** W1538: which of the person's messages each checkpoint belongs to: the closest in time, as nothing else joins them. */
export function backTo(messages: ChatMessage[], at: number[]): ReadonlyMap<string, number> {
  const mine = messages.filter((m) => m.kind === 'person' && m.asked === undefined).map((m) => ({ id: m.id, at: Date.parse(m.at) }))
  const out = new Map<string, number>()
  for (const ms of at) {
    const far = (m: { at: number }): number => Math.abs(m.at - ms)
    const [near] = mine.filter((m) => far(m) <= NEAR_MS).sort((a, b) => far(a) - far(b))
    if (near) out.set(near.id, ms)
  }
  return out
}

/** W1538: asked for each time the agent comes to rest; nothing while it works. */
export function useBack(id: string, state: AgentState | undefined): [BackList, () => void] {
  const [list, setList] = useState(NOTHING)
  const asked = useRef(0)
  const ask = useCallback((): void => {
    const n = ++asked.current
    void window.atril.back.list(id).then(
      (l) => n === asked.current && setList(l),
      () => undefined
    )
  }, [id])
  useEffect(() => {
    if (state !== 'working') return ask()
    asked.current++
    setList(NOTHING)
  }, [state, ask])
  return [list, ask]
}

/** W1541: git's own words, for whoever wants them. */
function Detail({ of }: { of: string | undefined }) {
  const t = useT()
  return (
    of && (
      <details>
        <summary>{t('Show detail')}</summary>
        <code>{of}</code>
      </details>
    )
  )
}

/** W1539–W1541: what would change, and then the change. */
export function GoBack({ id, to, onMoved }: { id: string; to: number; onMoved: () => void }) {
  const t = useT()
  const [seen, setSeen] = useState<BackResult | null>(null)
  const [busy, setBusy] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const open = seen !== null
  const was = useRef(open)
  useEffect(() => {
    if (open !== was.current) (open ? panel : button).current?.focus()
    was.current = open
  }, [open])
  const ask = (act: Promise<BackResult>, then: (r: BackResult) => void): void => {
    setBusy(true)
    void act
      .catch((e: unknown): BackResult => ({ error: t('Git could not move the files, and none has changed.'), detail: String(e) }))
      .then(then)
      .finally(() => setBusy(false))
  }
  const look = (): void => ask(window.atril.back.look(id, String(to)), setSeen)
  const go = (as: string): void =>
    ask(window.atril.back.go(id, String(to), as), (r) => {
      setSeen('error' in r ? r : null)
      onMoved()
    })
  if (!seen)
    return (
      <div className="ch-back">
        <button type="button" ref={button} aria-disabled={busy} onClick={() => !busy && look()}>
          {t('Go back to here')}
        </button>
      </div>
    )
  const files = 'files' in seen ? seen.files : []
  const how = { gone: t('is removed'), changed: t('changes@@file'), back: t('comes back') }
  const button_ = (label: string, onClick: () => void, main = false): ReactNode => (
    <button type="button" className={main ? 'btn p' : 'btn'} aria-disabled={busy} onClick={() => !busy && onClick()}>
      {label}
    </button>
  )
  return (
    <div
      className="ch-back open"
      ref={panel}
      tabIndex={-1}
      role="group"
      aria-label={t('Go back to here')}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || busy) return
        e.stopPropagation()
        setSeen(null)
      }}
    >
      {'error' in seen ? (
        <>
          <p role="alert">{seen.error}</p>
          <Detail of={seen.detail} />
        </>
      ) : files.length === 0 ? (
        <p>{t('The files are already like this.')}</p>
      ) : (
        <>
          <p>{files.length === 1 ? t('1 file goes back to how it was here. The commits stay.') : t('{n} files go back to how they were here. The commits stay.', { n: files.length })}</p>
          <ul>
            {files.slice(0, FILES).map((f) => (
              <li key={f.path}>
                <code title={f.path}>
                  <bdi>{f.path}</bdi>
                </code>
                <span>{how[f.how]}</span>
              </li>
            ))}
          </ul>
          {files.length > FILES && <p className="m">{t('and {n} more', { n: files.length - FILES })}</p>}
        </>
      )}
      <div className="ch-back-foot">
        {button_(files.length > 0 || 'error' in seen ? t('Cancel') : t('Close'), () => setSeen(null))}
        {'error' in seen ? button_(t('Try again'), look) : files.length > 0 && button_(t('Go back@@files'), () => go(seen.seen), true)}
      </div>
    </div>
  )
}

/** W1540: what a move left behind, until the next message or until the person settles for it. */
export function Moved({ id, undo, onMoved, onGone }: { id: string; undo: string; onMoved: () => void; /** It goes away under whoever pressed it. */ onGone: () => void }) {
  const t = useT()
  const [error, setError] = useState<{ error: string; detail?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const act = async (what: () => Promise<{ error: string; detail?: string } | null>): Promise<void> => {
    if (busy) return
    setBusy(true)
    const why = await what().catch((e: unknown) => ({ error: t('Git could not move the files, and none has changed.'), detail: String(e) }))
    setBusy(false)
    setError(why)
    if (why === null) onGone()
    onMoved()
  }
  const back = async (): Promise<{ error: string; detail?: string } | null> => {
    const seen = await window.atril.back.look(id, undo)
    const r = 'error' in seen ? seen : await window.atril.back.go(id, undo, seen.seen)
    return 'error' in r ? r : null
  }
  return (
    <div className="ch-moved" role="status">
      <span>
        {error?.error ?? t('The files are as they were in an earlier message.')}
        <Detail of={error?.detail} />
      </span>
      <button type="button" className="btn" aria-disabled={busy} onClick={() => void act(back)}>
        {t('Undo')}
      </button>
      <button type="button" className="btn" aria-disabled={busy} onClick={() => void act(() => window.atril.back.settle(id).then(() => null))}>
        {t('Leave them like this')}
      </button>
    </div>
  )
}
