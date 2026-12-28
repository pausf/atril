import { useEffect, useState } from 'react'
import type { DictationId } from '../../preload/api'
import { Coming } from '../dictation/Coming'
import { isComing, sizeOf, useModels } from '../dictation/models'
import { useT } from '../ui'

/** DC11: the models that write down what is said. */
export function Dictation({ onChosen }: { onChosen: (name: string | null) => void }) {
  const t = useT()
  const state = useModels()
  const [asking, setAsking] = useState<DictationId | null>(null)
  const [using, setUsing] = useState(false)
  const chosen = state && (state.models.find((m) => m.id === state.chosen)?.name ?? null)
  useEffect(() => {
    if (state) onChosen(chosen)
  }, [state, chosen, onChosen])
  const busy = state?.models.some(isComing)
  const remove = async (id: DictationId): Promise<void> => {
    setAsking(null)
    setUsing((await window.atril.dictation.remove(id)).refused === 'using')
  }

  return (
    <section className="scard" aria-labelledby="dict-h">
      <h3 id="dict-h">{t('Dictation')}</h3>
      <p className="hint2">{t('What you say to the microphone is written down on this Mac, by the model you choose. The sound goes nowhere else and is not kept.')}</p>
      <ul className="dict-list">
        {state?.models.map((m) => (
          <li key={m.id} aria-labelledby={`dict-${m.id}`}>
            <div>
              <b id={`dict-${m.id}`}>{m.name}</b>
              <small>{m.good}</small>
              {m.by && <small>{m.by}</small>}
            </div>
            <small>{sizeOf(m, t)}</small>
            {asking === m.id ? (
              <span className="dict-act" key="asking">
                <span>{t('Delete {name}? It can be downloaded again.', { name: m.name })}</span>
                <button type="button" className="btn" autoFocus onClick={() => setAsking(null)}>
                  {t('Cancel')}
                </button>
                <button type="button" className="btn p" onClick={() => void remove(m.id)}>
                  {t('Delete')}
                </button>
              </span>
            ) : m.state === 'here' ? (
              <span className="dict-act">
                {state.chosen === m.id ? (
                  <span className="dict-has">{t('✓ In use')}</span>
                ) : (
                  <button type="button" className="btn" onClick={() => void window.atril.dictation.use(m.id)}>
                    {t('Use')}
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setAsking(m.id)}>
                  {t('Delete')}
                </button>
              </span>
            ) : (
              m.state === 'missing' && (
                <button type="button" className="btn" disabled={busy} onClick={() => void window.atril.dictation.download(m.id, false)}>
                  {t('Download')}
                </button>
              )
            )}
            <Coming model={m} />
          </li>
        ))}
      </ul>
      {using && <p className="hint2" role="status">{t('It is writing down what you have just said: delete it in a moment.')}</p>}
    </section>
  )
}
