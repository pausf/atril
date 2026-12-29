import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import type { Bot, BotResult } from '../../preload/api'
import { standing } from '../../preload/standing'
import { Markdown } from '../chat/Markdown'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'
import { BotFace } from './BotFace'
import { Cares } from './Label'
import { Wait } from './Wait'

/** What is half written to each bot, the message on its way and why the last thing did not go. */
export function useBotTalk() {
  const t = useT()
  const [failed, setFailed] = useState<{ error: string; detail?: string; inOpenBot?: true; /** The bot a message did not reach. */ to?: string } | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  /** Whether it went well; otherwise it says what happened. */
  const go = async (call: Promise<BotResult>, to?: string): Promise<boolean> => {
    const r = await call.catch((e: unknown): BotResult => ({ error: t('OpenBot does not answer.'), detail: rejection(e) }))
    setFailed('error' in r ? { ...r, ...(to && { to }) } : null)
    return !('error' in r)
  }
  const send = async (id: string): Promise<void> => {
    const text = drafts[id] ?? ''
    if (sending || text.trim() === '') return
    setSending(true)
    // What is typed meanwhile stays.
    if (await go(window.atril.bots.send(id, text), id)) setDrafts((d) => ({ ...d, [id]: d[id]!.startsWith(text) ? d[id]!.slice(text.length).trimStart() : d[id]! }))
    setSending(false)
  }
  return {
    failed,
    setFailed,
    drafts,
    setDraft: (id: string, text: string): void => setDrafts((d) => ({ ...d, [id]: text })),
    sending,
    go,
    send,
    openBot: (): void => void go(window.atril.bots.open())
  }
}
export type BotTalking = ReturnType<typeof useBotTalk>

/** With `of`, what is of another bot is left out. */
export function BotProblem({ talk, of }: { talk: BotTalking; of?: string }) {
  const t = useT()
  const { failed } = talk
  if (!failed || (of && failed.to && failed.to !== of)) return null
  return <Problem what={failed.error} detail={failed.detail ?? ''} {...(failed.inOpenBot ? { fix: t('Open OpenBot'), onFix: talk.openBot } : {})} onClose={() => talk.setFailed(null)} />
}

interface Props {
  bot: Bot
  talk: BotTalking
  onTask: (text: string) => void
  /** Each answer with the bot's face beside it. */
  faces?: boolean
  /** The box takes the focus as the conversation appears. */
  focus?: boolean
  /** At the end of the header. */
  action: ReactNode
  /** Between the header and what was said. */
  children?: ReactNode
}

/** BT1–BT8: the conversation with one bot; give it the bot's id as key. */
export function BotTalk({ bot, talk, onTask, faces, focus, action, children }: Props) {
  const t = useT()
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const count = bot.turns.length + bot.waits.length
  useEffect(() => void end.current?.scrollIntoView({ block: 'end' }), [count])
  useEffect(() => {
    if (focus) box.current?.focus()
  }, [])
  const text = talk.drafts[bot.id] ?? ''
  const send = (): void => void talk.send(bot.id)
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' && e.metaKey) {
      e.preventDefault()
      send()
    }
  }
  return (
    <section className="bot-talk" aria-label={bot.name}>
      <header>
        <BotFace bot={bot} size={34} />
        <h2>{bot.name}</h2>
        <Cares bot={bot} />
        {action}
      </header>
      {children}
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
                <div className={faces ? 'bot-answer faced' : 'bot-answer'}>
                  {faces && <BotFace bot={bot} size={22} />}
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
          <Wait key={w.id} bot={bot} wait={w} go={talk.go} onOpen={talk.openBot} />
        ))}
        <div ref={end} />
      </div>
      <form
        className="bot-box"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea ref={box} rows={2} aria-label={t('Message to {name}', { name: bot.name })} placeholder={t('Ask {name} for something…  ⌘↩ sends', { name: bot.name })} value={text} onChange={(e) => talk.setDraft(bot.id, e.target.value)} onKeyDown={onKey} />
        <div>
          <small>{t('It uses the plan this bot has in OpenBot.')}</small>
          <button type="submit" className="btn p" disabled={talk.sending || text.trim() === ''}>
            {talk.sending ? t('Sending…') : t('Send')}
          </button>
        </div>
      </form>
    </section>
  )
}
