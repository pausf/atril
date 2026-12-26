import type { QaPlatform, QaTarget } from '../../preload/api'
import { useT } from '../ui'
import { platformLabel } from './kinds'

/** W1634: the phones tested along with the target. */
export function Also({ target, locked, onPick }: { target: QaTarget; locked: boolean; onPick: (platform: QaPlatform, on: boolean) => void }) {
  const t = useT()
  if (!target.others) return null
  const phones = target.others.filter((o) => o.on).length + (target.platform === 'chrome' ? 0 : 1)
  return (
    <fieldset className="qat-also" disabled={locked}>
      <legend>{t('Also on')}</legend>
      {target.others.map((o) => (
        <label key={o.platform}>
          <input type="checkbox" checked={o.on} onChange={() => onPick(o.platform, !o.on)} />
          {platformLabel(t, o.platform)}
        </label>
      ))}
      {phones > 1 && <span>{t('Two phones at once ask a lot of a 16 GB Mac.')}</span>}
    </fieldset>
  )
}
