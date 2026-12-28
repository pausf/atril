import { useEffect, useRef, useState } from 'react'
import type { ContextReading } from '../../preload/api'
import { contextLevel } from '../context'
import { useT } from '../ui'
import { Icon } from './Icon'

/** W1475, W1708: compacting, out of the way until it is needed; each window's stylesheet draws it. */
export function CompactIcon({ reading, working, busy, onCompact }: { reading: ContextReading | null | undefined; working: boolean; /** While main answers. */ busy: boolean; onCompact: () => void }) {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  const icon = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const name = reading ? t('Compact the conversation, {n} % full', { n: reading.percent }) : t('Compact the conversation')
  useEffect(() => {
    if (!busy) setOpen(false)
  }, [busy])
  useEffect(() => {
    if (!open) return
    // Not `mousedown`: a finger on what is no button gives none on an iPhone.
    const onDown = (e: PointerEvent): void => {
      if (!root.current!.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <div
      className="ctx-ask"
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (!open || e.key !== 'Escape') return
        // It would also leave the focus mode.
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
        icon.current!.focus()
      }}
    >
      <button ref={icon} type="button" className={contextLevel(reading) ? 'ctx-icon near' : 'ctx-icon'} aria-expanded={open} aria-label={name} title={name} onClick={() => setOpen(!open)}>
        <Icon name="compact" size={16} />
      </button>
      {open && (
        <div className="ctx-tip">
          {reading && <span>{t('{n} % full', { n: reading.percent })}</span>}
          <button
            type="button"
            title={t('Summarises the conversation so it goes on with room to spare')}
            disabled={working || busy}
            onClick={() => {
              // Disabled it would hear no Escape.
              icon.current!.focus()
              onCompact()
            }}
          >
            {busy ? t('Compacting…') : t('Compact')}
          </button>
          {working && <small>{t('when its turn ends')}</small>}
        </div>
      )}
    </div>
  )
}
