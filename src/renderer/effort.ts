import type { Effort, Model, WorkspaceView } from '../preload/api'
import { modelTitle } from '../preload/models'
import type { T } from './ui'

export const modelName = (t: T, m: Model): string => (m === 'default' ? t('Default model') : modelTitle(m))
export const STOPS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']
export const PERMANENT = STOPS.length
/** W1529: name, what it is for, what it spends. Permanent is Atril's own: the highest, and it goes on by itself. */
export const levels = (t: T): readonly [string, string, string][] => [
  [t('Low@@effort'), t('Goes straight to it. For small, clear changes.'), t('Spends little')],
  [t('Medium@@effort'), t('Thinks just enough. For every day.'), t('Spends the usual')],
  [t('High@@effort'), t('Thinks before touching. For what has some substance.'), t('Spends a bit more')],
  [t('Extra@@effort'), t('Goes over it several times and checks itself. For the hard things.'), t('Spends quite a lot')],
  [t('Maximum@@effort'), t('Thinks all it needs. For what resists.'), t('Spends a lot and takes longer')],
  [t('Permanent@@effort'), t('Moves forward and does not stop until everything is done.'), t('Spends what it takes')]
]

type Runs = Pick<WorkspaceView, 'model' | 'effort' | 'permanent'>
/** Its place in the bar; null while it is Claude Code's own. */
export const stopOf = ({ effort, permanent }: Runs): number | null => (permanent !== undefined ? PERMANENT : effort && effort !== 'default' ? STOPS.indexOf(effort) : null)
/** W1528: the model and the level in a few words, only what was chosen. */
export function runsWords(t: T, runs: Runs): string {
  const stop = stopOf(runs)
  return [runs.model && runs.model !== 'default' && modelName(t, runs.model), stop !== null && levels(t)[stop]![0]].filter(Boolean).join(' · ') || t('Default@@effort')
}
