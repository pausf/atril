import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { redraw, take, takeOut, type Item } from '../given'
import { useT } from '../ui'
import { Draw } from './Draw'
import { Icon } from './Icon'

/** W1605: what goes with the message, over its words. */
export function Given({ work, files, onGone }: { work: string; files: Item[]; onGone: () => void }) {
  const t = useT()
  const [drawing, setDrawing] = useState<Item | null>(null)
  if (files.length === 0) return null
  return (
    <>
    <ul className="given" aria-label={t('Files in the message')}>
      {files.map((f) => (
        <li key={f.id} title={f.name}>
          {f.src ? <img src={f.src} alt={f.name} /> : <span>{f.name}</span>}
          {/* A GIF would lose its movement. */}
          {f.path && f.src && !f.src.startsWith('data:image/gif') && (
            <button type="button" className="draw-on" aria-label={t('Draw on {name}', { name: f.name })} title={t('Draw on it')} onClick={() => setDrawing(f)}>
              <Icon name="again" size={13} />
            </button>
          )}
          <button
            type="button"
            aria-label={t('Remove {name}', { name: f.name })}
            onClick={() => {
              takeOut(work, f.id)
              onGone()
            }}
          >
            <Icon name="close" size={12} />
          </button>
        </li>
      ))}
    </ul>
    {drawing && (
      <Draw
        src={drawing.src!}
        name={drawing.name}
        onClose={(drawn) => {
          // Nothing behind a modal dialog takes the focus while it is there.
          flushSync(() => setDrawing(null))
          if (drawn) void redraw(work, drawing, drawn, t)
          onGone()
        }}
      />
    )}
    </>
  )
}

export function AddFiles({ work, disabled }: { work: string; disabled: boolean }) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className="add-files" aria-label={t('Add files')} title={t('Add files')} disabled={disabled} onClick={() => input.current!.click()}>
        <Icon name="plus" size={16} />
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          take(work, [...e.target.files!], t)
          // The same file can be picked again.
          e.target.value = ''
        }}
      />
    </>
  )
}
