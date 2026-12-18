import { useEffect, useRef, useState } from 'react'
import type { ToolReport } from '../../preload/api'
import { useT } from '../ui'
import { Problem } from './Problem'

export function DoctorChip({ problems, openRequest = 0, onRecheck }: { problems: ToolReport[]; openRequest?: number; onRecheck?: () => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  /** Per tool: 'running' or main's error text; cleared by each recheck, which hands in new problems. */
  const [installs, setInstalls] = useState<Record<string, string>>({})
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => setInstalls({}), [problems])
  useEffect(() => {
    if (openRequest > 0) setOpen(true)
  }, [openRequest])
  useEffect(() => void window.atril.snapshotView().then((v) => v === 'doctor' && setOpen(true)), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDown = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    // W1159: «Instalar» leaves for Terminal; the list should not wait over the panel for the person's return.
    const onBlur = (): void => setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('blur', onBlur)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('blur', onBlur)
    }
  }, [open])

  if (problems.length === 0) return null

  const copy = (cmd: string): void => {
    void navigator.clipboard?.writeText(cmd).then(() => setCopied(cmd))
  }

  const install = (tool: string): void => {
    setInstalls((s) => ({ ...s, [tool]: 'running' }))
    void window.atril.installTool(tool).then((r) => setInstalls((s) => ({ ...s, [tool]: 'error' in r ? r.error : 'running' })))
  }

  return (
    <span className="doctor-chip" ref={root} data-tour="doctor">
      <button className="chip bad" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        {problems.length === 1 ? t('{n} tool to install', { n: 1 }) : t('{n} tools to install', { n: problems.length })}
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label={t('Missing tools')}>
          {problems.map((p) =>
            p.tool === 'doctor' ? (
              // W659: the doctor itself failed: nothing to install, only to check again.
              <Problem key={p.tool} what={p.problem ?? ''} cant={t("I don't know which tools you are missing.")} fix={t('Check again')} onFix={onRecheck} detail={p.detail ?? ''} />
            ) : (
              <div className="doctor-item" key={p.tool}>
                <b>{p.tool}</b>
                <span className="doctor-problem">{p.problem}</span>
                {p.install && (
                  <span className="doctor-cmd">
                    <code>{p.install}</code>
                    <button className="btn" onClick={() => copy(p.install)}>
                      {copied === p.install ? t('Copied') : t('Copy')}
                    </button>
                    {installs[p.tool] !== 'running' && (
                      <button className="btn p" onClick={() => install(p.tool)}>
                        {t('Install')}
                      </button>
                    )}
                  </span>
                )}
                {installs[p.tool] === 'running' && <span className="doctor-problem">{t('Installing in Terminal…')}</span>}
                {installs[p.tool] !== undefined && installs[p.tool] !== 'running' && <span className="doctor-error" role="alert">{installs[p.tool]}</span>}
              </div>
            )
          )}
        </div>
      )}
    </span>
  )
}
