import { useEffect, useState } from 'react'
import type { QaPair } from '../../preload/api'
import { useT } from '../ui'

/** W1640: the screen where a criterion ends, by the run before and by this one, with a line to go from one to the other. */
export function Compare({ id, criterion, at }: { id: string; criterion: string; at: number }) {
  const t = useT()
  const [pair, setPair] = useState<QaPair | null>(null)
  const [line, setLine] = useState(50)
  useEffect(() => {
    let live = true
    void window.atril.qa.before(id, criterion).catch(() => undefined).then((p) => live && setPair(p ?? null))
    return () => {
      live = false
    }
  }, [id, criterion, at])
  if (!pair) return null
  const broken = (): void => setPair(null)
  return (
    <div className="qcmp">
      <img src={pair.now} alt="" onError={broken} />
      <img src={pair.before} alt="" onError={broken} style={{ clipPath: `inset(0 ${100 - line}% 0 0)` }} />
      <i style={{ left: `${line}%` }} aria-hidden="true" />
      <span aria-hidden="true">{t('Before')}</span>
      <span aria-hidden="true">{t('After')}</span>
      <input type="range" min={0} max={100} value={line} aria-label={t('Compare before and after')} onChange={(e) => setLine(Number(e.target.value))} />
    </div>
  )
}
