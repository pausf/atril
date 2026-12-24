import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { WorkMedia } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useModalKeys } from '../flow/modalKeys'
import { useT } from '../ui'

const NEWEST = 4
/** What one message may ask for: a list of a thousand names is not a gallery. */
const MAX_NAMES = 20
const MEDIA = /\.(png|jpe?g|gif|webp|mp4|mov|webm)$/i

/** W1509: the files of a picture or a video a message names, in inline code or as a Markdown image. */
export function mediaNames(text: string): string[] {
  const prose = text.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(^ {0,3}\1[`~]*\s*$|$(?![\s\S]))/gm, '')
  const names = [...prose.matchAll(/`([^`\n]{1,1000})`|!\[[^\]\n]{0,300}\]\(([^)\s]{1,1000})\)/g)].map((m) => (m[1] ?? m[2]!).trim())
  return [...new Set(names.filter((n) => MEDIA.test(n) && !/^[a-z][a-z\d+.-]*:/i.test(n)))].slice(0, MAX_NAMES)
}

/** Calls `near` once, when the element is close to being seen. */
function useNear<T extends HTMLElement>(near: () => void) {
  const el = useRef<T>(null)
  useEffect(() => {
    const io = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return
      io.disconnect()
      near()
    }, { rootMargin: '400px' })
    io.observe(el.current!)
    return () => io.disconnect()
  }, [near])
  return el
}

function Thumb({ workspaceId, of, src, name, onAnswer, onOpen }: { workspaceId: string; of: string; src: string | undefined; name: string; onAnswer: (of: string, src: string | null) => void; onOpen: () => void }) {
  const ask = useCallback((): void => {
    window.atril.chat.shot(workspaceId, of).then((s) => onAnswer(of, s), () => onAnswer(of, null))
  }, [workspaceId, of, onAnswer])
  const el = useNear<HTMLButtonElement>(ask)
  return (
    <button type="button" className="shot" ref={el} aria-label={name} title={name} aria-disabled={src === undefined} onClick={() => src !== undefined && onOpen()}>
      {src !== undefined && <img src={src} alt="" onError={() => onAnswer(of, null)} />}
    </button>
  )
}

/** W1508: one capture, large, over everything. A button at its end keeps the focus: `disabled` would drop it, and Escape with it. */
function Large({ srcs, at, onMove, onClose }: { srcs: string[]; at: number; onMove: (at: number) => void; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const name = t('Capture {n} of {total}', { n: at + 1, total: srcs.length })
  const go = (step: number): void => {
    if (srcs[at + step] !== undefined) onMove(at + step)
  }
  return createPortal(
    <div className="modal shot-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="shot-big"
        role="dialog"
        aria-modal="true"
        aria-label={name}
        ref={dialog}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') go(-1)
          else if (e.key === 'ArrowRight') go(1)
          else keys(e)
        }}
      >
        <header>
          <span aria-live="polite">{name}</span>
          {srcs.length > 1 && (
            <>
              <button type="button" className="ibtn" aria-label={t('Previous')} aria-disabled={at === 0} onClick={() => go(-1)}>
                ‹
              </button>
              <button type="button" className="ibtn" aria-label={t('Next')} aria-disabled={at === srcs.length - 1} onClick={() => go(1)}>
                ›
              </button>
            </>
          )}
          <button type="button" className="ibtn" aria-label={t('Close')} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </header>
        <img src={srcs[at]} alt={name} />
      </div>
    </div>,
    document.body
  )
}

/** W1507: the pictures of one message, asked for as they come near the screen. */
export function Shots({ workspaceId, refs }: { workspaceId: string; refs: string[] }) {
  const t = useT()
  const [got, setGot] = useState<Record<string, string | null>>({})
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const strip = useRef<HTMLDivElement>(null)
  const answer = useCallback((of: string, src: string | null): void => setGot((was) => ({ ...was, [of]: src })), [])
  // «N more» goes away under whoever pressed it: they go on at the first one it hid.
  useLayoutEffect(() => {
    if (all) strip.current?.querySelector('button')?.focus()
  }, [all])
  const good = refs.filter((r) => got[r] !== null)
  if (good.length === 0) return null
  const hidden = all ? 0 : Math.max(0, good.length - NEWEST)
  const large = good.filter((r) => got[r] !== undefined)
  return (
    <div className="shots" ref={strip}>
      {hidden > 0 && (
        <button type="button" className="shots-more" onClick={() => setAll(true)}>
          {t('{n} more', { n: hidden })}
        </button>
      )}
      {good.slice(hidden).map((r) => (
        <Thumb key={r} workspaceId={workspaceId} of={r} src={got[r] ?? undefined} name={t('Capture {n} of {total}', { n: good.indexOf(r) + 1, total: good.length })} onAnswer={answer} onOpen={() => setOpen(r)} />
      ))}
      {open !== null && large.includes(open) && <Large srcs={large.map((r) => got[r]!)} at={large.indexOf(open)} onMove={(i) => setOpen(large[i]!)} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** W1509: the files a message names, once main has said they are in the work and what they are. */
export function Named({ workspaceId, text }: { workspaceId: string; text: string }) {
  const names = useMemo(() => mediaNames(text), [text])
  return names.length === 0 ? null : <Files workspaceId={workspaceId} names={names} />
}

function Files({ workspaceId, names }: { workspaceId: string; names: string[] }) {
  const t = useT()
  const [got, setGot] = useState<Record<string, WorkMedia | null>>({})
  const [open, setOpen] = useState<number | null>(null)
  const ask = useCallback((): void => {
    for (const name of names) {
      const show = (m: WorkMedia | null): void => setGot((was) => ({ ...was, [name]: m }))
      window.atril.chat.media(workspaceId, name).then(show, () => show(null))
    }
  }, [workspaceId, names])
  const el = useNear<HTMLDivElement>(ask)
  const shown = names.flatMap((name) => (got[name] ? [{ name, ...got[name] }] : []))
  const pictures = shown.flatMap((m) => ('src' in m && m.kind === 'image' ? [m] : []))
  return (
    <div className="shots" ref={el} hidden={shown.length === 0 && Object.keys(got).length === names.length}>
      {shown.map((m) => {
        if ('big' in m) return <p key={m.name}>{t('{name} is over 25 MB: open it from its folder.', { name: m.name })}</p>
        if (m.kind === 'video') return <video key={m.name} src={m.src} controls preload="metadata" aria-label={m.name} />
        return (
          <button type="button" className="shot" key={m.name} aria-label={m.name} title={m.name} onClick={() => setOpen(pictures.findIndex((p) => p.name === m.name))}>
            <img src={m.src} alt="" />
          </button>
        )
      })}
      {open !== null && <Large srcs={pictures.map((m) => m.src)} at={open} onMove={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}
