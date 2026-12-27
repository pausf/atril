import { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { BotResult, BotTurn } from '../../preload/api'
import type { PhoneTalk } from '../../preload/phone'
import { standing } from '../../preload/standing'
import { BotFace } from '../bots/BotFace'
import { Cares } from '../bots/Label'
import { Markdown, OpenWeb } from '../chat/Markdown'
import { useT } from '../ui'
import { BotAnswer } from './Answer'
import { Back } from './Back'
import { MacContext, refusal, useFollowed, whyNot } from './mac'
import { useStill, useWhy } from './screen'
import { Box, openWeb } from './Talk'

/** PH58: a bot's conversation. */
export function BotTalk({ id }: { id: string }) {
  const t = useT()
  const { ask, lost } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const [bot, setBot] = useState<Extract<PhoneTalk, { id: string }> | null>(null)
  /** The last answer: why there is nothing new, when it is not a bot. */
  const [not, setNot] = useState<object>({})
  const [failed, setFailed] = useWhy(`bot ${id}`)
  const read = useFollowed<PhoneTalk>(
    'bot',
    [id],
    useCallback((r) => {
      const got = 'ok' in r ? r.ok : r
      if ('id' in got) setBot(got)
      setNot(got)
    }, [])
  )
  const no = 'gone' in not ? t('That bot no longer lets Atril in.') : whyNot(t, not, '')
  const wait = bot?.waits[0]
  const last = bot?.turns.at(-1)
  useLayoutEffect(() => {
    box.current!.scrollTop = box.current!.scrollHeight
  }, [last?.id, last?.state, wait?.id])
  const send = async (text: string): Promise<boolean> => {
    const why = refusal(t, await ask<BotResult>('bot-say', id, text))
    setFailed(why)
    read()
    return !why
  }
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        {bot && <BotFace bot={bot} size={34} />}
        <div>
          <h1>{bot?.name}</h1>
          {bot && <Cares bot={bot} />}
        </div>
      </header>
      {lost()}
      <main ref={box} onClickCapture={still}>
        {!bot && !no && <p className="ph-none">{t('Reading…')}</p>}
        {bot?.turns.length === 0 && <p className="ph-none">{t('Nobody has asked it anything from Atril yet.')}</p>}
        <OpenWeb.Provider value={openWeb}>
          {bot?.turns.map((turn) => (
            <Turn key={turn.id} turn={turn} />
          ))}
        </OpenWeb.Provider>
        {bot && wait && (
          <article className="ph-work you">
            <BotAnswer key={wait.id} bot={bot} wait={wait} />
          </article>
        )}
        {no && (
          <p role="alert" className="ph-lost">
            {no}
          </p>
        )}
      </main>
      <p role="alert" className="ph-why">
        {failed}
      </p>
      {bot && <Box name={`bot ${id}`} label={t('Write to {name}', { name: bot.name })} onSend={send} />}
    </div>
  )
}

function Turn({ turn }: { turn: BotTurn }) {
  const t = useT()
  const how = standing(t, turn)
  return (
    <>
      <div className="ph-me" role="article" aria-label={t('You@@speaker')}>
        {turn.text}
      </div>
      {turn.answer && <Markdown text={turn.answer} />}
      {how && <p className="ph-did">{how}</p>}
    </>
  )
}
