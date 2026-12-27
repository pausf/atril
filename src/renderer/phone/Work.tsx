import { useContext, useState } from 'react'
import type { FileChange } from '../../preload/api'
import type { PhoneAnswer, PhoneWork } from '../../preload/phone'
import { Icon } from '../components/Icon'
import { stateWords } from '../components/StateLabel'
import { useT } from '../ui'
import { Back } from './Back'
import { Changes, useRead } from './Changes'
import { MacContext, refusal } from './mac'
import { Look } from './Mrs'
import { useGoing, type Side } from './screen'
import { partsWords, stageWords } from './Step'
import { Talk } from './Talk'
import { Team } from './Team'

/** PH54: an open work, and its three sides. */
export function Work({ work, side, onSide }: { work: PhoneWork; side: Side | undefined; onSide: (side?: Side) => void }) {
  const t = useT()
  const { ask, look, lost } = useContext(MacContext)
  const { id, title, project, state, step, subs } = work
  const files = useRead<FileChange[]>('changes', [id], side === 'changes')
  const [failed, setFailed] = useState('')
  const turn = state === 'working' ? 'pause' : state === 'paused' ? 'resume' : null
  const [turning, turned] = useGoing(`turn ${id}`)
  const press = async (op: string): Promise<void> => {
    setFailed(refusal(t, await turned(() => ask<PhoneAnswer>(op, id))))
    look()
  }
  const tab = (to: Side | undefined, name: string, n = 0) => (
    <button type="button" aria-current={side === to ? 'true' : undefined} onClick={() => side !== to && onSide(to)}>
      {name}
      {n > 0 && ` ${n}`}
    </button>
  )
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{title}</h1>
          <p>{[project, state && stateWords(t, state)].filter(Boolean).join(' · ')}</p>
          {step && <p>{[stageWords(t, step), step.parts && partsWords(t, step.parts)].filter(Boolean).join(' · ')}</p>}
        </div>
        {side === 'changes' && <Look busy={files.busy} onLook={files.read} />}
        {turn && (
          <button type="button" className="ph-round" aria-label={turn === 'pause' ? t('Pause') : t('Resume')} disabled={turning} onClick={() => void press(turn)}>
            <Icon name={turn === 'pause' ? 'pause' : 'play'} size={20} />
          </button>
        )}
      </header>
      <div className="ph-sides" role="group" aria-label={t('What to see of this work')}>
        {tab(undefined, t('Chat'))}
        {tab('team', t('Team@@work'), subs?.running)}
        {tab('changes', t('Changes'), files.got?.length)}
      </div>
      {lost()}
      {failed && (
        <p role="alert" className="ph-why">
          {failed}
        </p>
      )}
      {side === 'team' ? <Team work={work} /> : side === 'changes' ? <Changes work={work} files={files} /> : <Talk work={work} />}
    </div>
  )
}
