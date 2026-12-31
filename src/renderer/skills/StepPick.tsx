import type { SkillItem } from '../../preload/api'
import type { SkillPlace } from '../../preload/skill-steps'
import { useT } from '../ui'
import { placeOf, steps } from './steps'

/** K60: the step a skill helps in, chosen by hand; `null` leaves it to Atril. */
export function StepPick({ item, chosen, label, onPick }: { item: SkillItem; chosen: SkillPlace | null | undefined; label: string; onPick: (place: SkillPlace | null) => void }) {
  const t = useT()
  return (
    <select aria-label={label} value={placeOf(item, chosen)} onChange={(e) => onPick((e.target.value || null) as SkillPlace | null)}>
      {steps(t).map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
      <option value="all">{t('In every step')}</option>
      {chosen && <option value="">{t('The one Atril chose')}</option>}
    </select>
  )
}
