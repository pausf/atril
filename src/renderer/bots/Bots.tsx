import { useEffect, useState } from 'react'
import type { Bot, Bots as Data } from '../../preload/api'
import { canMake } from '../../preload/bot-labels'
import { Problem, rejection } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { useT } from '../ui'
import { BotFace, Drawn } from './BotFace'
import { busy } from './BotRows'
import { BotProblem, BotTalk, useBotTalk } from './BotTalk'
import { EditBot } from './EditBot'
import { Cares } from './Label'
import { Routines } from './Routines'

/** BT16: nobody home. */
const Sleeping = () => <Drawn face={{ character: 'cloud', colour: 'asleep' }} state="asleep" size={72} />

/** BT9: from nothing to a first bot, each step ticked by what Atril sees. */
function Steps({ installed, onOpen, onDownload }: { installed: boolean; onOpen: () => void; onDownload: () => void }) {
  const t = useT()
  return (
    <div className="empty bots-none">
      <Sleeping />
      <h2>{t('Your first bot, in three steps')}</h2>
      <p>{t('Your bots live in OpenBot, an app of its own. When you have one, it appears here by itself.')}</p>
      <ol className="bot-steps">
        <li>
          <b>{t('Install OpenBot')}</b>
          {installed ? <span className="tag ok">{t('Done@@step')}</span> : <p>{t("It is another company's app: free for personal use, with a paid licence at work.")}</p>}
        </li>
        <li>
          <b>{t('Open it, sign in and make a bot')}</b>
          {installed && <p>{t('If you already have one, OpenBot has to be open.')}</p>}
        </li>
        <li>
          <b>{t('Let Atril in')}</b>
          <p>{t('In OpenBot, open the settings of the bot, «Permissions», and turn on «Local scripts».')}</p>
        </li>
      </ol>
      <button type="button" className="btn p" onClick={installed ? onOpen : onDownload}>
        {installed ? t('Open OpenBot') : t('Download OpenBot')}
      </button>
    </div>
  )
}

/** `shown`: V27, the bot a notice or its row in the sidebar is about; a new object each time. `listed`: BT11, the sidebar is beside it. */
export function Bots({ shown, listed, onShown, onNew, onTask }: { shown: { id?: string }; listed: boolean; onShown: (id: string) => void; onNew: () => void; onTask: (text: string) => void }) {
  const t = useT()
  const [data, setData] = useState<Data | null>(null)
  const [picked, setPicked] = useState(shown.id)
  const talk = useBotTalk()
  const { setFailed, go, openBot } = talk
  const [editing, setEditing] = useState<Bot | null>(null)

  useEffect(() => {
    const load = (): void =>
      void window.atril.bots.get().then(setData, (e: unknown) => setData({ state: 'error', detail: rejection(e) }))
    load()
    window.atril.bots.watch(true)
    const off = window.atril.bots.onChange(load)
    return () => {
      window.atril.bots.watch(false)
      off()
    }
  }, [])
  useEffect(() => {
    if (!shown.id) return
    setPicked(shown.id)
    setFailed(null)
  }, [shown])

  const bots = data?.state === 'ok' ? data.bots : []
  // The one that waits for the person comes first; once on screen it stays until another is chosen.
  const bot = bots.find((b) => b.id === picked) ?? bots.find((b) => b.waits.length > 0) ?? bots[0]
  useEffect(() => {
    if (!bot) return
    setPicked(bot.id)
    onShown(bot.id)
  }, [bot?.id])
  const download = (): void => void go(window.atril.bots.open(true))

  return (
    <section className="tasks-screen bots">
      <ScreenHeader title={t('Bots')} lead={t('Your OpenBot bots: talk to them, answer what they ask and see what they do by themselves.')}>
        {bot && (
          <button type="button" className="btn" onClick={openBot}>
            {t('Open OpenBot')}
          </button>
        )}
        {data && canMake(data) && (
          <button type="button" className="btn" onClick={onNew}>
            {t('New bot')}
          </button>
        )}
      </ScreenHeader>
      <BotProblem talk={talk} />
      {(data?.state === 'missing' || data?.state === 'off') && <Steps installed={data.state === 'off' || !!data.installed} onOpen={openBot} onDownload={download} />}
      {data?.state === 'error' && (
        <>
          <Sleeping />
          <Problem what={t('OpenBot does not answer.')} cant={t('Until it does, you cannot see your bots here.')} fix={t('Open OpenBot')} onFix={openBot} detail={data.detail} />
        </>
      )}
      {/* Apart from `bot`: a look at OpenBot that fails must not take away what is being typed. */}
      {editing && <EditBot bot={editing} onClose={() => setEditing(null)} />}
      {bot && (
        <div className={listed ? 'bots-in listed' : 'bots-in'}>
          {!listed && <nav aria-label={t('Your bots')}>
            {bots.map((b) => (
              <button key={b.id} type="button" aria-current={b === bot ? 'true' : undefined} onClick={() => (setPicked(b.id), setFailed(null))}>
                <BotFace bot={b} />
                <span>
                  <b>{b.name}</b>
                  <Cares bot={b} />
                  <small className={b.waits.length ? 'waits' : undefined}>{b.waits.length ? t('Needs you') : busy(b) ? t('Working…') : t('Free@@bot')}</small>
                </span>
              </button>
            ))}
          </nav>}
          <BotTalk
            key={bot.id}
            bot={bot}
            talk={talk}
            onTask={onTask}
            action={
              <button type="button" className="btn" onClick={() => setEditing(bot)}>
                {t('Edit@@action')}
              </button>
            }
          >
            <Routines bot={bot} go={go} />
          </BotTalk>
        </div>
      )}
    </section>
  )
}
