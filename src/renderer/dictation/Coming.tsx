import type { DictationModel } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useT } from '../ui'
import { howMuch, isComing, whyNot } from './models'

/** DC7, DC11: a model on its way, or why it did not come. */
export function Coming({ model: m }: { model: DictationModel }) {
  const t = useT()
  const cancel = (): void => void window.atril.dictation.cancel()
  if (isComing(m)) {
    const title = m.state === 'preparing' ? m.name : t('Downloading {name}', { name: m.name })
    return (
      <div className="dict-coming" role="group" aria-label={title}>
        <b>{title}</b>
        <progress max={m.size} value={m.state === 'preparing' ? m.size : m.have} />
        <small>{howMuch(m, t)}</small>
        {m.state === 'coming' && (
          <button type="button" className="btn" onClick={cancel}>
            {t('Cancel')}
          </button>
        )}
      </div>
    )
  }
  if (!m.failed) return null
  const again = m.failed.why !== 'cancelled'
  return <Problem what={whyNot(m, t)} fix={again ? t('Try again') : undefined} onFix={() => void window.atril.dictation.download(m.id, false)} detail={again ? m.failed.detail : ''} onClose={cancel} />
}
