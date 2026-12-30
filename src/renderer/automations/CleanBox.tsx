import { useState } from 'react'
import type { AutomationRun } from '../../preload/api'
import { rejection } from '../components/Problem'
import { sizeText } from '../../preload/size'
import { useLocale, useT } from '../ui'

/** AU33: what a clean found, to delete what is ticked. */
export function CleanBox({ run, wait, onFail }: { run: AutomationRun; /** Something is being deleted, from here or not. */ wait: boolean; onFail: (failed: { error: string; detail: string } | null) => void }) {
  const t = useT()
  const locale = useLocale()
  const lines = run.clean!
  // Emulators do not come back by themselves.
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set(lines.map((l) => l.id).filter((id) => !/^(android|simulator):/.test(id))))
  const [busy, setBusy] = useState(false)
  const sum = lines.reduce((all, l) => all + (ticked.has(l.id) ? (l.size ?? 0) : 0), 0)
  const all = lines.reduce((sum, l) => sum + (l.size ?? 0), 0)
  const erase = (): void => {
    setBusy(true)
    onFail(null)
    void window.atril.automations
      .clean(run.id, lines.map((l) => l.id).filter((id) => ticked.has(id)))
      .then(
        (r) => 'error' in r && onFail({ error: r.error, detail: '' }),
        (e: unknown) => onFail({ error: t('I could not delete what was found.'), detail: rejection(e) })
      )
      .finally(() => setBusy(false))
  }
  return (
    <div className="auto-clean" role="group" aria-label={t('What it can delete')}>
      {all > 0 && <h3>{t('You can free {size}', { size: sizeText(all, locale) })}</h3>}
      <p>{t('Nothing has been deleted yet.')}</p>
      <ul className="auto-list">
        {lines.map((l) => (
          <li key={l.id}>
            <label>
              <input
                type="checkbox"
                checked={ticked.has(l.id)}
                disabled={busy || wait}
                onChange={() =>
                  setTicked((was) => {
                    const next = new Set(was)
                    if (!next.delete(l.id)) next.add(l.id)
                    return next
                  })
                }
              />
              <span>{l.text}</span>
              <span>{l.size === undefined ? t('known once deleted') : sizeText(l.size, locale)}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" className="btn p" disabled={busy || wait || ticked.size === 0} onClick={erase}>
        {sum > 0 ? t('Delete {size}', { size: sizeText(sum, locale) }) : t('Delete')}
      </button>
    </div>
  )
}
