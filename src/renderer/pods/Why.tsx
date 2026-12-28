import type { PodWhy } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useT } from '../ui'

/** P37: why a pod is down, as Claude sees it; `got` is missing until somebody asks. */
export function Why({ got, down, onAsk }: { got: PodWhy | 'asking' | undefined; down: boolean; onAsk: () => void }) {
  const t = useT()
  return (
    <div className="pod-why" role="group" aria-label={t('Why, as Claude sees it')} aria-busy={got === 'asking'}>
      {got === 'asking' ? (
        <p className="m" role="status">
          {t('Claude is reading its last lines…')}
        </p>
      ) : !got ? (
        <>
          <button type="button" className="btn" onClick={onAsk}>
            {t('Have Claude look into why')}
          </button>
          <p className="m">{t('Its last lines are sent to Claude, without what looks like a key.')}</p>
        </>
      ) : 'error' in got ? (
        <Problem what={got.error} fix={t('Try again')} onFix={onAsk} detail={got.detail} />
      ) : (
        <>
          <h3>{t('Why, as Claude sees it')}</h3>
          <p>{got.looks}</p>
          <p>
            <b>{t('Look first at')}</b> {got.first}
          </p>
          {down && (
            <button type="button" className="btn" onClick={onAsk}>
              {t('Look again')}
            </button>
          )}
        </>
      )}
    </div>
  )
}
