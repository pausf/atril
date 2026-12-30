import { useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { botTemplates, type BotNeed, type BotTemplate } from '../../preload/bot-templates'
import { Icon } from '../components/Icon'
import { fold } from '../palette/items'
import { useLocale, useT, type T } from '../ui'
import { Drawn } from './BotFace'
import { BotForm, type FormProps } from './NewBot'
import { whenOf } from './When'

/** BT37: an account, inside a sentence. */
export const accountOf = (t: T, need: BotNeed): string => ({ mail: t('mail@@account'), calendar: t('calendar@@account'), jira: 'Jira', github: 'GitHub' })[need]

/** BT34: the templates by what they are for; `on`, the one in the form. */
function Gallery({ on, onPick }: { on: BotTemplate | undefined; onPick: (to: BotTemplate | undefined) => void }) {
  const t = useT()
  const locale = useLocale()
  const [only, setOnly] = useState<number>()
  const [typed, setTyped] = useState('')
  const groups = botTemplates(t)
  const said = fold(typed).trim()
  const found = groups
    .filter((_, i) => only === undefined || only === i)
    .map((g) => ({ ...g, items: g.items.filter((x) => fold(`${x.name} ${x.about} ${g.title}`).includes(said)) }))
    .filter((g) => g.items.length > 0)
  const choice = (title: string, at: number | undefined, n?: number) => (
    <button key={title} type="button" aria-pressed={only === at} onClick={() => setOnly(at)}>
      {title} {n !== undefined && <small>{n}</small>}
    </button>
  )
  return (
    <div className="bot-gallery">
      <input type="search" aria-label={t('Search the templates')} placeholder={t('Search the templates')} value={typed} onChange={(e) => setTyped(e.target.value)} />
      <div className="bot-groups" role="group" aria-label={t('Kinds of templates')}>
        {choice(t('All@@templates'), undefined, groups.reduce((n, g) => n + g.items.length, 0))}
        {groups.map((g, i) => choice(g.title, i))}
      </div>
      <div className="bot-found">
        {found.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h4>{g.title}</h4>
            {g.items.map((x) => (
              <button key={x.id} type="button" className="bot-card" aria-pressed={x.id === on?.id} onClick={() => onPick(x)}>
                <Drawn face={x.face} state="awake" size={40} />
                <span>
                  <b>{x.name}</b>
                  <span>{x.about}</span>
                  <small>
                    {x.schedule ? whenOf(t, locale, x.schedule) : t('When you talk to it')}
                    {x.needs && <em>{t('Needs your {account}', { account: accountOf(t, x.needs) })}</em>}
                  </small>
                </span>
              </button>
            ))}
          </section>
        ))}
        {found.length === 0 && <p role="status">{t('No template says that. Begin with a blank one.')}</p>}
        <button type="button" className="bot-card bot-blank" aria-pressed={!on} onClick={() => onPick(undefined)}>
          <Icon name="plus" size={20} />
          <span>
            <b>{t('Blank bot')}</b>
            <span>{t('You say what it does')}</span>
          </span>
        </button>
      </div>
    </div>
  )
}

/** BT34, BT35: the templates and the form, side by side, or one at a time where there is no room. */
export function BotMaker(form: Omit<FormProps, 'start' | 'focus'>) {
  const t = useT()
  const { name, onName, text, onText } = form
  const [at, setAt] = useState<{ n: number; one?: BotTemplate | undefined }>({ n: 0 })
  /** Where there is room for one, whether it is the form. */
  const [writing, setWriting] = useState(name !== '' || text !== '')
  /** The one that would go over what is written. */
  const [over, setOver] = useState<{ to: BotTemplate | undefined; from: Element | null }>()
  const box = useRef<HTMLDivElement>(null)
  /** What had the focus may be hidden by this. */
  const show = (form: boolean): void => {
    flushSync(() => setWriting(form))
    const to = (form ? ['.bot-new-who input'] : ['.bot-card[aria-pressed="true"]', '.bot-gallery input']).map((s) => box.current!.querySelector<HTMLElement>(s))
    to.find(Boolean)!.focus()
  }
  const keep = (): void => {
    ;(over!.from as HTMLElement | null)?.focus()
    setOver(undefined)
  }
  /** It says no to the question, and is not the dialog's. */
  const escape = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    e.preventDefault()
    keep()
  }
  const put = (one: BotTemplate | undefined): void => {
    onName(one?.name ?? '')
    onText(one?.text ?? '')
    setAt({ n: at.n + 1, one })
    setOver(undefined)
    setWriting(true)
  }
  const pick = (to: BotTemplate | undefined): void => {
    if (to?.id === at.one?.id) return show(true)
    if (name === (at.one?.name ?? '') && text === (at.one?.text ?? '')) return put(to)
    setOver({ to, from: document.activeElement })
  }
  return (
    <div className={`bot-maker${writing ? ' writing' : ''}`} ref={box}>
      <Gallery on={at.one} onPick={pick} />
      {over && (
        <div className="bot-over" role="alertdialog" aria-label={t('Replace what you have written?')} onKeyDown={escape}>
          <b>{t('Replace what you have written?')}</b>
          <button type="button" className="btn" autoFocus onClick={keep}>
            {t('Keep mine')}
          </button>
          <button type="button" className="btn p" onClick={() => put(over.to)}>
            {t('Replace')}
          </button>
        </div>
      )}
      <div className="bot-form">
        <button type="button" className="bot-back" onClick={() => show(false)}>
          <Icon name="back" size={16} /> {t('Back to the templates')}
        </button>
        <BotForm key={at.n} {...form} start={at.one} focus={at.n > 0} />
      </div>
    </div>
  )
}
