import type { StageName } from '../../preload/api'
import type { IconName } from '../components/Icon'
import type { T } from '../ui'

export const stagesOf = (t: T): { name: Exclude<StageName, 'no-libretto'>; label: string; icon: IconName }[] => [
  { name: 'intake', label: t('Intake'), icon: 's-intake' },
  { name: 'spec', label: t('Spec'), icon: 's-spec' },
  { name: 'plan', label: t('Plan'), icon: 's-plan' },
  { name: 'build', label: t('Build'), icon: 's-build' },
  { name: 'done', label: t('Done'), icon: 's-done' },
  { name: 'landed', label: t('Landed'), icon: 's-landed' }
]
