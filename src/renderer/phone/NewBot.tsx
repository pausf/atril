import { useContext, useRef, useState } from 'react'
import type { BotDraft, BotResult, NextBot } from '../../preload/api'
import type { BotLabel } from '../../preload/bot-labels'
import { Left, useWaited } from '../bots/NewBot'
import { BotMaker } from '../bots/Templates'
import { useModalKeys } from '../flow/modalKeys'
import { useT } from '../ui'
import { MacContext, refusal } from './mac'
import { useDraft } from './screen'

/** PH63: the Mac's «New bot», from below: what is left to do is done there. */
export function NewBotSheet({ next, onClose }: { next: NextBot | undefined; onClose: () => void }) {
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const sheet = useRef<HTMLElement>(null)
  const keys = useModalKeys(sheet, onClose)
  const [name, setName] = useDraft('new bot name')
  const [text, setText] = useDraft('new bot')
  const [why, setWhy] = useState('')
  useWaited(next, onClose)
  const go = async (op: string, ...args: unknown[]): Promise<boolean> => {
    setWhy('')
    const no = refusal(t, await ask<BotResult>(op, ...args))
    setWhy(no)
    look()
    return !no
  }
  const make = async (draft: BotDraft): Promise<boolean> => {
    const done = await go('bot-new', draft)
    if (done) {
      setName('')
      setText('')
    }
    return done
  }
  const guess = async (of: string): Promise<BotLabel | null> => {
    const r = await ask<BotLabel | null>('bot-guess', of)
    return 'ok' in r ? r.ok : null
  }
  const failed = (
    <p role="alert" className="ph-why">
      {why}
    </p>
  )
  return (
    <div className="ph-scrim" onKeyDown={keys} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="ph-sheet" role="dialog" aria-modal="true" aria-labelledby="new-bot-title" tabIndex={-1} ref={sheet}>
        <h2 id="new-bot-title">{next ? t('What is left for {name}', { name: next.name }) : t('New bot')}</h2>
        {!next ? (
          <BotMaker name={name} onName={setName} text={text} onText={setText} guess={guess} onMake={make} onCancel={onClose} failed={failed} />
        ) : (
          <>
            {next.is && <p>{t('Is it {name}? Say so in Atril, on your Mac.', { name: next.is.name })}</p>}
            <Left next={next} paste={t('Paste its instructions: they are copied on your Mac')} />
            {failed}
            <div className="acts">
              <button type="button" className="btn" onClick={() => void go('bot-forget')}>
                {t('Forget it')}
              </button>
              <button type="button" className="btn p" onClick={onClose}>
                {t('Close')}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
