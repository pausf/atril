import type { Effort, Model } from '../../preload/api'
import { modelTitle, VERSIONS, type Family } from '../../preload/models'
// Not ui.tsx's T: main's tests read these options, and main's tsconfig has no JSX.
type T = (es: string) => string

const versions = (f: Family): { value: Model; label: string }[] => VERSIONS[f].map((value) => ({ value, label: modelTitle(value) }))

/** W1875: each family, that is its latest, and then its versions. */
export const modelOptions = (t: T): ReadonlyArray<{ value: Model; label: string }> => [
  { value: 'default', label: t('Default (your Claude Code)') },
  { value: 'opus', label: t('Opus · the most capable') },
  ...versions('opus'),
  { value: 'sonnet', label: t('Sonnet · balanced') },
  ...versions('sonnet'),
  { value: 'haiku', label: t('Haiku · fast and cheap') },
  ...versions('haiku')
]

export const effortOptions = (t: T): ReadonlyArray<{ value: Effort; label: string }> => [
  { value: 'default', label: t('Default') },
  { value: 'low', label: t('Low@@masc') },
  { value: 'medium', label: t('Medium@@masc') },
  { value: 'high', label: t('High@@masc') },
  { value: 'xhigh', label: t('Extra@@effort') },
  { value: 'max', label: t('Maximum@@effort') }
]
