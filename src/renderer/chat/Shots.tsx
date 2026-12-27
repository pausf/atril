import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { WorkMedia } from '../../preload/api'
import { Icon } from '../components/Icon'
import { OpenTab } from '../components/Tabs'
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

/** One step among the pictures of a group, that stops at its ends. */
export const turning = (at: number, total: number, onMove: (at: number) => void) => (step: number): void => {
  if (at + step >= 0 && at + step < total) onMove(at + step)
}

/** W1508: one capture of its group, large. A button at its end keeps the focus: `disabled` would drop it, and the keys with it. */
export function LargePicture({ src, at, total, onMove, onBroken, children }: { /** Null, it cannot be read. */ src: string | null | undefined; at: number; total: number; onMove: (at: number) => void; onBroken?: () => void; children?: ReactNode }) {
  const t = useT()
  const name = t('Capture {n} of {total}', { n: at + 1, total })
  const go = turning(at, total, onMove)
  return (
    <>
      <header>
        <span aria-live="polite">{name}</span>
        {total > 1 && (
          <>
            <button type="button" className="ibtn" aria-label={t('Previous')} aria-disabled={at === 0} onClick={() => go(-1)}>
              ‹
            </button>
            <button type="button" className="ibtn" aria-label={t('Next')} aria-disabled={at === total - 1} onClick={() => go(1)}>
              ›
            </button>
          </>
        )}
        {children}
      </header>
      {src === undefined ? <div className="shot-wait" /> : src === null ? <p className="empty">{t('It can no longer be read.')}</p> : <img src={src} alt={name} onError={onBroken} />}
    </>
  )
}

/** The same over everything, where there are no tabs to open it in. */
export function Large({ srcs, at, onMove, onClose }: { srcs: (string | undefined)[]; at: number; onMove: (at: number) => void; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const go = turning(at, srcs.length, onMove)
  return createPortal(
    <div className="modal shot-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="shot-big"
        role="dialog"
        aria-modal="true"
        aria-label={t('Capture {n} of {total}', { n: at + 1, total: srcs.length })}
        ref={dialog}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') go(-1)
          else if (e.key === 'ArrowRight') go(1)
          else keys(e)
        }}
      >
        <LargePicture src={srcs[at]} at={at} total={srcs.length} onMove={onMove}>
          <button type="button" className="ibtn" aria-label={t('Close')} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </LargePicture>
      </div>
    </div>,
    document.body
  )
}

/** W1507: the pictures of one message, asked for as they come near the screen. */
export function Shots({ workspaceId, message, refs }: { workspaceId: string; message: string; refs: string[] }) {
  const t = useT()
  const [got, setGot] = useState<Record<string, string | null>>({})
  const [all, setAll] = useState(false)
  const open = useContext(OpenTab)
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
        <Thumb key={r} of={r} src={got[r] ?? undefined} name={t('Capture {n} of {total}', { n: good.indexOf(r) + 1, total: good.length })} onNear={ask} onBroken={broken} onOpen={() => open?.({ kind: 'picture', of: message, from: 'shot', all: good, at: good.indexOf(r) })} />
      ))}
    </div>
  )
}

/** W1509: the files a message names, once main has said they are in the work and what they are. */
export function Named({ workspaceId, message, text }: { workspaceId: string; message: string; text: string }) {
  const names = useMemo(() => mediaNames(text), [text])
  return names.length === 0 ? null : <Files workspaceId={workspaceId} message={message} names={names} />
}

/** W1610: the files the person gave with a message; what cannot be shown goes by its name. */
export function GivenFiles({ workspaceId, message, text }: { workspaceId: string; message: string; text: string }) {
  const names = useMemo(() => filesIn(text).paths, [text])
  return names.length === 0 ? null : <Files workspaceId={workspaceId} message={message} names={names} given />
}

function Files({ workspaceId, message, names, given = false }: { workspaceId: string; message: string; names: string[]; given?: boolean }) {
  const t = useT()
  const [got, setGot] = useState<Record<string, WorkMedia | null>>({})
  const open = useContext(OpenTab)
  const put = useCallback((name: string, m: WorkMedia | null): void => setGot((was) => ({ ...was, [name]: m })), [])
  // One after another: each may be 25 MB.
  const ask = useCallback((): void => {
    void (async () => {
      for (const name of names) put(name, await window.atril.chat.media(workspaceId, name).catch(() => null))
    })()
  }, [workspaceId, names, put])
  const el = useNear<HTMLDivElement>(ask)
  const shown = names.flatMap((name) => (got[name] ? [{ name, ...got[name] }] : []))
  const pictures = shown.flatMap((m) => ('src' in m && m.kind === 'image' ? [m.name] : []))
  return (
    <div className="shots" ref={el} hidden={!given && shown.length === 0 && Object.keys(got).length === names.length}>
      {shown.map((m) => {
        if ('big' in m) return <p key={m.name}>{t('{name} is over 25 MB: open it from its folder.', { name: m.name })}</p>
        if (m.kind === 'video')
          return (
            <div className="shots-video" key={m.name}>
              <video src={m.src} controls preload="metadata" aria-label={m.name} onError={() => put(m.name, null)} />
              {open && (
                <button
                  type="button"
                  className="btn"
                  onClick={(e) => {
                    e.currentTarget.parentElement!.querySelector('video')!.pause()
                    open({ kind: 'video', at: m.name })
                  }}
                >
                  {t('Open large')}
                </button>
              )}
            </div>
          )
        return (
          <button type="button" className="shot" key={m.name} aria-label={given ? t('Capture {n} of {total}', { n: names.indexOf(m.name) + 1, total: names.length }) : m.name} title={m.name} onClick={() => open?.({ kind: 'picture', of: message, from: 'media', all: pictures, at: pictures.indexOf(m.name) })}>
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
    </div>
  )
}
