import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { Bot, BotResult, Bots as Data } from '../../preload/api'
import { canMake } from '../../preload/bot-labels'
import { Markdown } from '../chat/Markdown'
import { Problem, rejection } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { standing } from '../../preload/standing'
import { useT } from '../ui'
import { BotFace, Drawn } from './BotFace'
import { busy } from './BotRows'
import { EditBot } from './EditBot'
import { Cares } from './Label'
import { Routines } from './Routines'
import { Wait } from './Wait'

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
  const [failed, setFailed] = useState<{ error: string; detail?: string; inOpenBot?: true } | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [editing, setEditing] = useState<Bot | null>(null)
  const end = useRef<HTMLDivElement>(null)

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
  const count = bot ? bot.turns.length + bot.waits.length : 0
  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [bot?.id, count])

  /** Whether it went well; otherwise it says what happened. */
  const go = async (call: Promise<BotResult>): Promise<boolean> => {
    const r = await call.catch((e: unknown): BotResult => ({ error: t('OpenBot does not answer.'), detail: rejection(e) }))
    setFailed('error' in r ? r : null)
    return !('error' in r)
  }
  const text = (bot && drafts[bot.id]) ?? ''
  const send = async (): Promise<void> => {
    if (!bot || sending || text.trim() === '') return
    setSending(true)
    const { id } = bot
    // What is typed meanwhile stays.
    if (await go(window.atril.bots.send(id, text))) setDrafts((d) => ({ ...d, [id]: d[id]!.startsWith(text) ? d[id]!.slice(text.length).trimStart() : d[id]! }))
    setSending(false)
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' && e.metaKey) {
      e.preventDefault()
      void send()
    }
  }
  const openBot = (): void => void go(window.atril.bots.open())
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
      {failed && <Problem what={failed.error} detail={failed.detail ?? ''} {...(failed.inOpenBot ? { fix: t('Open OpenBot'), onFix: openBot } : {})} onClose={() => setFailed(null)} />}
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
          <section className="bot-talk" aria-label={bot.name} key={bot.id}>
            <header>
              <BotFace bot={bot} size={34} />
              <h2>{bot.name}</h2>
              <Cares bot={bot} />
              <button type="button" className="btn" onClick={() => setEditing(bot)}>
                {t('Edit@@action')}
              </button>
            </header>
            <Routines bot={bot} go={go} />
            <div className="bot-said">
              {count === 0 && <p className="empty">{t('What you say to it from here, and what it answers, stays here.')}</p>}
              {bot.turns.map((turn) => {
                const how = standing(t, turn)
                return (
                  <article key={turn.id}>
                    <p className="bot-me">
                      {turn.by !== 'me' && <span className="tag">{turn.by === 'auto' ? t('An automation') : t('Its routine')}</span>}
                      {turn.text}
                    </p>
                    {how && <p className={`bot-how${turn.state === 'failed' || turn.state === 'lost' ? ' wrong' : ''}`}>{how}</p>}
                    {turn.answer && (
                      <div className="bot-answer">
                        <Markdown text={turn.answer} />
                        <button type="button" className="btn" onClick={() => onTask(turn.answer!.slice(0, 2000))}>
                          {t('Create task')}
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
              {bot.waits.map((w) => (
                <Wait key={w.id} bot={bot} wait={w} go={go} onOpen={openBot} />
              ))}
              <div ref={end} />
            </div>
            <form
              className="bot-box"
              onSubmit={(e: FormEvent) => {
                e.preventDefault()
                void send()
              }}
            >
              <textarea rows={2} aria-label={t('Message to {name}', { name: bot.name })} placeholder={t('Ask {name} for something…  ⌘↩ sends', { name: bot.name })} value={text} onChange={(e) => setDrafts((d) => ({ ...d, [bot.id]: e.target.value }))} onKeyDown={onKey} />
              <div>
                <small>{t('It uses the plan this bot has in OpenBot.')}</small>
                <button type="submit" className="btn p" disabled={sending || text.trim() === ''}>
                  {sending ? t('Sending…') : t('Send')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
