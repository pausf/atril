import { Fragment, useEffect, useRef, useState } from 'react'
import { useT } from '../ui'

/** K16/K52: the first time Atril writes to Claude Code's settings it says which files, keys and values. */
export type Change = { file: string; key: string; value: string }
export function SkillWriteDialog({ changes, onYes, onNo }: { changes: Change[]; onYes: (never: boolean) => void; onNo: () => void }) {
  const t = useT()
  const yes = useRef<HTMLButtonElement>(null)
  const [never, setNever] = useState(false)
  // The keyboard goes back to what was pressed.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    yes.current?.focus()
    return () => before?.focus()
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onNo()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onNo])
  return (
    <div className="skw-back">
      <div className="skw" role="dialog" aria-modal="true" aria-label={t('Atril is going to change your Claude Code settings')}>
        <h2>{t('Atril is going to change your Claude Code settings')}</h2>
        <dl>
          {changes.map(({ file, key, value }) => (
            <Fragment key={file}>
              <dt>{t('File')}</dt>
              <dd>
                <code>{file}</code>
              </dd>
              <dt>{t('Key')}</dt>
              <dd>
                <code>{key}</code>
              </dd>
              <dt>{t('Value')}</dt>
              <dd>
                <code>{value}</code>
              </dd>
            </Fragment>
          ))}
        </dl>
        <label>
          <input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} />
          {t('Do not ask again')}
        </label>
        <div className="skw-act">
          <button type="button" className="btn" onClick={onNo}>
            {t('Cancel')}
          </button>
          <button ref={yes} type="button" className="btn primary" onClick={() => onYes(never)}>
            {t('Change')}
          </button>
        </div>
      </div>
    </div>
  )
}
