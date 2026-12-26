import { useT, type T } from '../ui'
import type { Criticality as Level } from './groups'

export const levelName = (t: T): Record<Level, string> => ({ critical: t('Critical'), high: t('High@@risk'), medium: t('Medium@@risk'), low: t('Low@@risk') })

export function Criticality({ level }: { level: Level | undefined }) {
  const t = useT()
  return <span className={`tag crit ${level ?? 'unknown'}`}>{level ? levelName(t)[level] : t('Not scored')}</span>
}
