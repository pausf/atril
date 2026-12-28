import { createContext, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import type { CodeChange } from '../../preload/api'
import type { Pick } from '../code/Code'
import { useT, type T } from '../ui'
import { Icon, type IconName } from './Icon'

/** What opens beside the conversation: where to find it, never the thing, so ten of them cost ten names. */
export type Opened =
  /** `of`: the message it belongs to: another one may name the same picture. */
  | { kind: 'picture'; of: string; from: 'shot' | 'media'; all: string[]; at: number }
  | { kind: 'video'; at: string }
  | { kind: 'code'; pick: Pick | null }
  | { kind: 'live' }

/** W1699: how the conversation opens something beside it; null where there are no tabs. */
export const OpenTab = createContext<((o: Opened) => void) | null>(null)

/** `seen`: what was in front, the last one now; '' is the chat or the terminal. */
export interface WorkTabs {
  tabs: Opened[]
  seen: string[]
}
export const NO_TABS: WorkTabs = { tabs: [], seen: [] }

export function keyOf(o: Opened): string {
  return o.kind === 'picture' ? `${o.from} ${o.of}` : o.kind === 'video' ? `video ${o.at}` : o.kind
}
export function bring(w: WorkTabs, key: string): WorkTabs {
  return { ...w, seen: [...w.seen.filter((k) => k !== key), key] }
}
/** The code with no file chosen is the one there, as it was left. */
export function add(w: WorkTabs, o: Opened): WorkTabs {
  const key = keyOf(o)
  const there = w.tabs.some((x) => keyOf(x) === key)
  return bring({ ...w, tabs: there ? w.tabs.map((x) => (keyOf(x) === key && !(o.kind === 'code' && !o.pick) ? o : x)) : [...w.tabs, o] }, key)
}
export const drop = (w: WorkTabs, key: string): WorkTabs => ({ tabs: w.tabs.filter((x) => keyOf(x) !== key), seen: w.seen.filter((k) => k !== key) })
export const frontOf = (w: WorkTabs): Opened | undefined => w.tabs.find((x) => keyOf(x) === w.seen.at(-1))

const ICONS: Record<Opened['kind'], IconName> = { picture: 'picture', video: 'play', code: 'skills', live: 'phone' }
const last = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
export function tabName(t: T, o: Opened): string {
  if (o.kind === 'picture') return o.from === 'shot' ? t('Capture') : last(o.all[o.at]!)
  if (o.kind === 'video') return last(o.at)
  if (o.kind === 'live') return t('Live')
  return o.pick ? last(o.pick.file) : t('Code')
}

/** W1706: what there is to open, asked for as it opens. */
function Plus({ id, files, onOpen }: { id: string; files: CodeChange[] | null; onOpen: (o: Opened) => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [live, setLive] = useState<boolean | null>(null)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    let here = true
    setLive(null)
    const got = (is: boolean): void => {
      if (here) setLive(is)
    }
    window.atril.qa.live(id).then((l) => got(l !== null), () => got(false))
    return () => {
      here = false
    }
  }, [open, id])
  const code = Boolean(files?.length)
  const items = [...(code ? [{ kind: 'code', pick: null } as const] : []), ...(live ? [{ kind: 'live' } as const] : [])]
  const button = (): HTMLElement => root.current!.querySelector('button')!
  const onKey = (e: KeyboardEvent): void => {
    if (!open) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      return button().focus()
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const all = [...root.current!.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    // From the button, down goes to the first and up to the last.
    const from = all.indexOf(document.activeElement as HTMLElement)
    all[from < 0 && step < 0 ? all.length - 1 : (from + step + all.length) % all.length]?.focus()
  }
  return (
    <div className="tab-plus" ref={root} onKeyDown={onKey} onBlur={(e) => e.currentTarget.contains(e.relatedTarget) || setOpen(false)}>
      <button type="button" className="ibtn" aria-label={t('Open something else')} title={t('Open something else')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="plus" size={14} />
      </button>
      {open && (
        <div className="tab-menu">
          <div role="menu" aria-label={t('Open something else')}>
            {items.map((o) => (
              <button
                key={o.kind}
                type="button"
                role="menuitem"
                tabIndex={-1}
                // A press takes the focus nowhere in some systems, and the menu would go before it.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false)
                  onOpen(o)
                }}
              >
                <Icon name={ICONS[o.kind]} size={14} />
                {tabName(t, o)}
              </button>
            ))}
          </div>
          <p role="status">{items.length > 0 ? '' : live === null ? t('Looking…') : t('Nothing to open yet')}</p>
        </div>
      )}
    </div>
  )
}

interface Props {
  id: string
  tabs: WorkTabs
  chat: boolean
  /** The chat or the terminal comes to the front. */
  onBase: (chat: boolean) => void
  onBring: (key: string) => void
  onClose: (key: string) => void
  onOpen: (o: Opened) => void
  files: CodeChange[] | null
  /** Whether they are side by side; null where they do not fit. */
  beside: boolean | null
  onBeside: () => void
  list: RefObject<HTMLDivElement | null>
}

/** W1470, W1699: one pill with the chat, the terminal and what is open. */
export function Tabs({ id, tabs, chat, onBase, onBring, onClose, onOpen, files, beside, onBeside, list }: Props) {
  const t = useT()
  const front = frontOf(tabs)
  const frontKey = front && keyOf(front)
  const frontName = front && tabName(t, front)
  // More than fit: the one in front is brought into the pill, that scrolls by itself; also when the pill gets narrower.
  useEffect(() => {
    const el = list.current!
    const show = (): void => {
      const one = el.querySelector('[aria-selected="true"]')!
      const [on, room] = [(one.closest('.tab') ?? one).getBoundingClientRect(), el.getBoundingClientRect()]
      if (on.right > room.right) el.scrollLeft += on.right - room.right
      else if (on.left < room.left) el.scrollLeft -= room.left - on.left
    }
    show()
    if (!window.ResizeObserver) return
    const ro = new ResizeObserver(show)
    ro.observe(el)
    return () => ro.disconnect()
  }, [list, frontKey, frontName, chat])
  const onKey = (e: KeyboardEvent<HTMLElement>): void => {
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')]
    const at = all.indexOf(e.target as HTMLElement)
    if (at < 0) return
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: -1 }[e.key]
    const key = all[at]!.dataset['key']
    if (to !== undefined) all.at(to % all.length)!.focus()
    else if (e.key === 'Delete' && key) onClose(key)
    else return
    e.preventDefault()
  }
  const base = (is: boolean, name: string, icon: IconName) => {
    const on = !front && chat === is
    return (
      <button type="button" role="tab" aria-selected={on} aria-controls={on ? 'tab-talk' : undefined} tabIndex={on ? 0 : -1} onClick={() => onBase(is)}>
        <Icon name={icon} size={14} />
        {name}
      </button>
    )
  }
  return (
    <div className="tabs-row">
      <div className="tab-pill">
        <div className="tab-pill-list" role="tablist" aria-label={t('See the work as')} ref={list} onKeyDown={onKey}>
          {base(true, t('Chat'), 'chat')}
          {base(false, t('Terminal@@view'), 'work')}
          {tabs.tabs.map((o) => {
            const key = keyOf(o)
            const name = tabName(t, o)
            const on = key === frontKey
            return (
              <span key={key} role="presentation" className="tab" onAuxClick={(e) => e.button === 1 && onClose(key)}>
                <button type="button" role="tab" data-key={key} aria-selected={on} aria-controls={on ? 'tab-in' : undefined} aria-keyshortcuts="Delete" tabIndex={on ? 0 : -1} title={o.kind === 'code' ? o.pick?.file : name} onClick={() => onBring(key)}>
                  <Icon name={ICONS[o.kind]} size={14} />
                  <span>{name}</span>
                </button>
                {/* Delete closes it from the keyboard; the mouse leaves the focus where it was. */}
                <button type="button" className="tab-x" tabIndex={-1} aria-label={t('Close {name}', { name })} title={t('Close {name}', { name })} onMouseDown={(e) => e.preventDefault()} onClick={() => onClose(key)}>
                  <Icon name="close" size={12} />
                </button>
              </span>
            )
          })}
        </div>
        <Plus id={id} files={files} onOpen={onOpen} />
      </div>
      {front && beside !== null && (
        <button type="button" className="btn tabs-beside" aria-pressed={beside} onClick={onBeside}>
          {t('Side by side')}
        </button>
      )}
    </div>
  )
}
