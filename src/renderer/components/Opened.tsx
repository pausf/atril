import { useEffect, useState } from 'react'
import type { CodeChange } from '../../preload/api'
import { BoxTakes } from '../chat/Again'
import { LiveCard, useLive } from '../chat/Live'
import { LargePicture, turning } from '../chat/Shots'
import { Code } from '../code/Code'
import { useT } from '../ui'
import { keyOf, tabName, type Opened as Tab } from './Tabs'

/** A picture or a video of the work; undefined until it is known, null when it cannot be read. */
function useMedia(id: string, from: 'shot' | 'media', name: string): [string | null | undefined, () => void] {
  const [got, setGot] = useState<{ name: string; src: string | null }>()
  useEffect(() => {
    let live = true
    const put = (src: string | null): void => {
      if (live) setGot({ name, src })
    }
    const asked = from === 'shot' ? window.atril.chat.shot(id, name) : window.atril.chat.media(id, name).then((m) => (m && 'src' in m ? m.src : null))
    asked.then(put, () => put(null))
    return () => {
      live = false
    }
  }, [id, from, name])
  return [got?.name === name ? got.src : undefined, () => setGot({ name, src: null })]
}

function Picture({ id, o, onChange }: { id: string; o: Tab & { kind: 'picture' }; onChange: (o: Tab) => void }) {
  const [src, broken] = useMedia(id, o.from, o.all[o.at]!)
  return <LargePicture src={src} at={o.at} total={o.all.length} onMove={(at) => onChange({ ...o, at })} onBroken={broken} />
}

function Video({ id, name }: { id: string; name: string }) {
  const t = useT()
  const [src, broken] = useMedia(id, 'media', name)
  if (src === null) return <p className="empty">{t('It can no longer be read.')}</p>
  return src === undefined ? <div className="shot-wait" /> : <video src={src} controls aria-label={name} onError={broken} />
}

function LiveTab({ id, shown, onPointed }: { id: string; shown: boolean; onPointed: () => void }) {
  const t = useT()
  const live = useLive(id, shown)
  if (live.live) return <LiveCard id={id} {...live} live={live.live} onPointed={onPointed} />
  return <p className="empty">{live.known ? t('There is no test to see now.') : t('Looking…')}</p>
}

interface Props {
  id: string
  o: Tab
  files: CodeChange[] | null
  working: boolean
  takes: boolean
  /** Whether the work is on screen: behind another one nothing is asked. */
  shown: boolean
  onChange: (o: Tab) => void
  onClose: () => void
  /** W1703: the conversation is needed in sight, for the box in it. */
  onPointed: () => void
}

/** What is in front, beside the conversation or instead of it. */
export function Opened({ id, o, files, working, takes, shown, onChange, onClose, onPointed }: Props) {
  const t = useT()
  return (
    <div
      className={`tab-in ${o.kind}`}
      id="tab-in"
      role="tabpanel"
      aria-label={tabName(t, o)}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (o.kind !== 'picture') return
        const go = turning(o.at, o.all.length, (at) => onChange({ ...o, at }))
        if (e.key === 'ArrowLeft') go(-1)
        else if (e.key === 'ArrowRight') go(1)
        else if (e.key === 'Escape') onClose()
      }}
    >
      {o.kind === 'picture' ? (
        <Picture key={keyOf(o)} id={id} o={o} onChange={onChange} />
      ) : o.kind === 'video' ? (
        <Video key={o.at} id={id} name={o.at} />
      ) : o.kind === 'code' ? (
        // One number per file is enough to tell two picks apart: a line is only given by the conversation.
        <Code workspaceId={id} files={files} working={working} pick={o.pick} onPick={(file) => onChange({ kind: 'code', pick: { n: (o.pick?.n ?? 0) + 1, file } })} inTab />
      ) : (
        <BoxTakes.Provider value={takes}>
          <LiveTab id={id} shown={shown} onPointed={onPointed} />
        </BoxTakes.Provider>
      )}
    </div>
  )
}
