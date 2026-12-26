import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { WorkMedia } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useModalKeys } from '../flow/modalKeys'
import { filesIn } from '../../preload/words'
import { useT } from '../ui'

const NEWEST = 4
/** What one message may ask for: a list of a thousand names is not a gallery. */
const MAX_NAMES = 8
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

function Thumb({ of, src, name, onNear, onBroken, onOpen }: { of: string; src: string | undefined; name: string; onNear: (of: string) => void; onBroken: (of: string) => void; onOpen: () => void }) {
  const el = useNear<HTMLButtonElement>(useCallback(() => onNear(of), [of, onNear]))
  return (
    <button type="button" className="shot" ref={el} aria-label={name} title={name} aria-disabled={src === undefined} onClick={() => src !== undefined && onOpen()}>
      {src !== undefined && <img src={src} alt="" onError={() => onBroken(of)} />}
    </button>
  )
}

/** W1508: one capture, large, over everything. A button at its end keeps the focus: `disabled` would drop it, and Escape with it. */
export function Large({ srcs, at, onMove, onClose }: { srcs: (string | undefined)[]; at: number; onMove: (at: number) => void; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const name = t('Capture {n} of {total}', { n: at + 1, total: srcs.length })
  const go = (step: number): void => {
    if (at + step >= 0 && at + step < srcs.length) onMove(at + step)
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
        {srcs[at] === undefined ? <div className="shot-wait" /> : <img src={srcs[at]} alt={name} />}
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
  const broken = useCallback((of: string): void => answer(of, null), [answer])
  const asked = useRef(new Set<string>())
  const ask = useCallback(
    (of: string): void => {
      if (asked.current.has(of)) return
      asked.current.add(of)
      window.atril.chat.shot(workspaceId, of).then((s) => answer(of, s), () => answer(of, null))
    },
    [workspaceId, answer]
  )
  // The large view goes through all of them, also the ones not drawn yet.
  useEffect(() => {
    if (open !== null) ask(open)
  }, [open, ask])
  // A stretch that grew may have taken away the capture the dialog gives the focus back to.
  const was = useRef(open)
  useEffect(() => {
    if (was.current !== null && open === null && document.activeElement === document.body) strip.current?.querySelector<HTMLElement>('.shot')?.focus()
    was.current = open
  }, [open])
  // «N more» goes away under whoever pressed it: they go on at the first one it hid.
  useLayoutEffect(() => {
    if (all) strip.current?.querySelector('button')?.focus()
  }, [all])
  const good = refs.filter((r) => got[r] !== null)
  if (good.length === 0) return null
  const hidden = all ? 0 : Math.max(0, good.length - NEWEST)
  return (
    <div className="shots" ref={strip}>
      {hidden > 0 && (
        <button type="button" className="shots-more" onClick={() => setAll(true)}>
          {t('{n} more', { n: hidden })}
        </button>
      )}
      {good.slice(hidden).map((r) => (
        <Thumb key={r} of={r} src={got[r] ?? undefined} name={t('Capture {n} of {total}', { n: good.indexOf(r) + 1, total: good.length })} onNear={ask} onBroken={broken} onOpen={() => setOpen(r)} />
      ))}
      {open !== null && good.includes(open) && <Large srcs={good.map((r) => got[r] ?? undefined)} at={good.indexOf(open)} onMove={(i) => setOpen(good[i]!)} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** W1509: the files a message names, once main has said they are in the work and what they are. */
export function Named({ workspaceId, text }: { workspaceId: string; text: string }) {
  const names = useMemo(() => mediaNames(text), [text])
  return names.length === 0 ? null : <Files workspaceId={workspaceId} names={names} />
}

/** W1610: the files the person gave with a message; what cannot be shown goes by its name. */
export function GivenFiles({ workspaceId, text }: { workspaceId: string; text: string }) {
  const names = useMemo(() => filesIn(text).paths, [text])
  return names.length === 0 ? null : <Files workspaceId={workspaceId} names={names} given />
}

function Files({ workspaceId, names, given = false }: { workspaceId: string; names: string[]; given?: boolean }) {
  const t = useT()
  const [got, setGot] = useState<Record<string, WorkMedia | null>>({})
  const [open, setOpen] = useState<number | null>(null)
  const put = useCallback((name: string, m: WorkMedia | null): void => setGot((was) => ({ ...was, [name]: m })), [])
  // One after another: each may be 25 MB.
  const ask = useCallback((): void => {
    void (async () => {
      for (const name of names) put(name, await window.atril.chat.media(workspaceId, name).catch(() => null))
    })()
  }, [workspaceId, names, put])
  const el = useNear<HTMLDivElement>(ask)
  const shown = names.flatMap((name) => (got[name] ? [{ name, ...got[name] }] : []))
  const pictures = shown.flatMap((m) => ('src' in m && m.kind === 'image' ? [m] : []))
  return (
    <div className="shots" ref={el} hidden={!given && shown.length === 0 && Object.keys(got).length === names.length}>
      {shown.map((m) => {
        if ('big' in m) return <p key={m.name}>{t('{name} is over 25 MB: open it from its folder.', { name: m.name })}</p>
        if (m.kind === 'video') return <video key={m.name} src={m.src} controls preload="metadata" aria-label={m.name} onError={() => put(m.name, null)} />
        return (
          <button type="button" className="shot" key={m.name} aria-label={given ? t('Capture {n} of {total}', { n: names.indexOf(m.name) + 1, total: names.length }) : m.name} title={m.name} onClick={() => setOpen(pictures.findIndex((p) => p.name === m.name))}>
            <img src={m.src} alt="" onError={() => put(m.name, null)} />
          </button>
        )
      })}
      {given &&
        names
          .filter((name) => got[name] === null)
          .map((name) => (
            <span className="shots-name" key={name} title={name}>
              {name.slice(name.lastIndexOf('/') + 1)}
            </span>
          ))}
      {open !== null && pictures[open] && <Large srcs={pictures.map((m) => m.src)} at={open} onMove={setOpen} onClose={() => setOpen(null)} />}
    </div>
  )
}
