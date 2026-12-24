import { useRef, useState } from 'react'
import type { StateProblem } from '../../preload/api'
import { useModalKeys } from '../flow/modalKeys'
import { AddRepo } from '../settings/AddRepo'
import { useT } from '../ui'
import { fixLabel, Problem } from './Problem'

/** W1458: a folder becomes a project without a trip to Settings. */
export function OpenProject({ onClose, onOpened }: { onClose: () => void; onOpened: (id: string) => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const [problem, setProblem] = useState<StateProblem | null>(null)
  return (
    <div className="modal" onKeyDown={keys}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="open-project-title" tabIndex={-1} ref={dialog}>
        <h3 id="open-project-title">{t('Open project')}</h3>
        <p>{t('The folder of a git repo. Its tasks will hang from it in the sidebar.')}</p>
        {problem ? (
          <Problem
            what={problem.error}
            cant={t('Atril leaves the file alone: fix it or move it away and come back here.')}
            fix={fixLabel(t, problem.fix)}
            onFix={() => void window.atril.revealState(problem.file)}
            detail={problem.detail}
          />
        ) : (
          <AddRepo onAdded={onOpened} onProblem={setProblem} />
        )}
        <div className="acts">
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
