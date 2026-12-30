import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { BotDraft, BotResult, NextBot } from '../../preload/api'
import { CHARACTERS, FACE_COLOURS, faceOf, type BotFace } from '../../preload/bot-faces'
import { filled, type BotLabel } from '../../preload/bot-labels'
import type { BotTemplate } from '../../preload/bot-templates'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useLocale, useT } from '../ui'
import { accountOf, BotMaker } from './Templates'
import { Schedule, whenOf } from './When'
import { Drawn } from './BotFace'
import { Label, type Chosen } from './Label'

/** BT24: with fewer characters there is nothing to choose by. */
const LEAST = 10
const after = <X,>(all: readonly X[], one: X): X => all[(all.indexOf(one) + 1) % all.length]!

export interface FormProps {
  name: string
  onName: (to: string) => void
  text: string
  onText: (to: string) => void
  guess: (text: string) => Promise<BotLabel | null>
  /** Whether it waits now: then the form is left as it is until that is known. */
  onMake: (draft: BotDraft) => Promise<boolean>
  onCancel: () => void
  failed: ReactNode
  /** BT35: what it begins with; another one is another form. */
  start?: BotTemplate | undefined
  /** Whether it opens to be written in. */
  focus?: boolean
}

/** BT24, BT25: what a new bot is wanted for; the phone's too. */
export function BotForm({ name, onName, text, onText, guess, onMake, onCancel, failed, start, focus = false }: FormProps) {
  const t = useT()
  const locale = useLocale()
  const [face, setFace] = useState<BotFace>(() => start?.face ?? faceOf(String(Date.now())))
  const [chosen, choose] = useState<Chosen>({})
  /** What Claude said, and of what. */
  const [said, setSaid] = useState<{ of: string; is: BotLabel | null | undefined } | null>(start ? { of: start.text, is: { label: start.label, icon: start.icon } } : null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  /** BT36: it spends, so it is asked for. */
  const [alone, setAlone] = useState(false)
  const [schedule, setSchedule] = useState(start?.schedule)
  const [changing, setChanging] = useState(false)
  const wish = text.trim()
  const open = (chosen.label === undefined || chosen.icon === undefined) && wish.length >= LEAST

  const ask = async (): Promise<void> => {
    setAsking(true)
    setSaid({ of: wish, is: await guess(wish).catch(() => undefined) })
    setAsking(false)
  }
  const make = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const { label, icon } = chosen
    setBusy(true)
    setBusy(await onMake({ name: name.trim(), text: wish, face, ...(label !== undefined && { label }), ...(icon && { icon }), ...(said?.is && { guess: said.is }), ...(alone && schedule && { schedule }), ...(start?.needs && { needs: start.needs }) }))
  }

  return (
    <form className="bot-new" onSubmit={(e) => void make(e)}>
      <div className="bot-new-who">
        <button type="button" onClick={() => setFace({ character: after(CHARACTERS, face.character), colour: after(FACE_COLOURS, face.colour) })}>
          <Drawn face={face} state="awake" size={52} />
          <small>{t('Another face')}</small>
        </button>
        <input aria-label={t('Name')} placeholder={t('Name')} value={name} maxLength={80} autoFocus={focus} onChange={(e) => onName(e.target.value)} />
      </div>
      <label>
        {t('What you want it to do')}
        <textarea rows={start ? 7 : 2} value={text} maxLength={32_000} placeholder={t('Tell me if a payment fails')} onChange={(e) => onText(e.target.value)} onBlur={() => void (open && !said && !asking && ask())} />
      </label>
      <Label
        shown={filled(t, chosen, said?.is ?? undefined, text)}
        chosen={chosen}
        of={text}
        colour={face.colour}
        onChoose={choose}
        note={
          <small role="status">
            {!open || wish === start?.text ? (
              ''
            ) : asking ? (
              t('Claude is choosing…')
            ) : said?.is && said.of === wish ? (
              t('Chosen by Claude')
            ) : (
              said && (
                <button type="button" onClick={() => void ask()}>
                  {t('Choose again')}
                </button>
              )
            )}
          </small>
        }
      />
      {schedule && (
        <div className="bot-alone">
          <button type="button" role="switch" className="sw" aria-checked={alone} aria-label={t('Let it do it by itself')} onClick={() => setAlone(!alone)} />
          <span>
            <b>{t('Let it do it by itself')}</b>
            <small>{whenOf(t, locale, schedule)}. {t('Each time it spends from the plan of this bot.')}</small>
          </span>
          <button type="button" className="btn" aria-expanded={changing} onClick={() => setChanging(!changing)}>
            {t('Change')}
          </button>
          {changing && <Schedule from={schedule} onChange={setSchedule} />}
        </div>
      )}
      {start?.needs && <p className="bot-needs">{t('It needs your {account}: you connect it in OpenBot, in «Apps».', { account: accountOf(t, start.needs) })}</p>}
      {failed}
      <div className="acts">
        <button type="button" className="btn" onClick={onCancel}>
          {t('Cancel')}
        </button>
        <button type="submit" className="btn p" disabled={busy || !name.trim() || !wish}>
          {t('Create bot')}
        </button>
      </div>
    </form>
  )
}

/** BT25: the steps that OpenBot leaves to the person. `copy`, only where there is a clipboard to put them in. */
export function Left({ next, paste, copied, copy }: { next: NextBot; paste: string; copied?: Copied; copy?: (what: 'name' | 'text') => void }) {
  const t = useT()
  const copier = (what: 'name' | 'text', words: string): ReactNode =>
    copy && (
      <button type="button" className="btn" aria-label={words} onClick={() => copy(what)}>
        {copied === what ? t('Copied') : t('Copy')}
      </button>
    )
  return (
    <ol className="bot-left">
      <li>
        <b>{t('Create it in OpenBot with this name')}</b>
        <p>
          <code>{next.name}</code>
          {copier('name', t('Copy the name'))}
        </p>
      </li>
      <li>
        <b>{paste}</b>
        <p>
          <q>{next.text}</q>
          {copier('text', t('Copy the instructions'))}
        </p>
      </li>
      <li>
        <b>{t('Let Atril in')}</b>
        <p>{t('In OpenBot, open the settings of the bot, «Permissions», and turn on «Local scripts».')}</p>
      </li>
      {next.needs && (
        <li>
          <b>{t('Connect your {account}', { account: accountOf(t, next.needs) })}</b>
          <p>{t('In OpenBot, open «Apps» and sign in.')}</p>
        </li>
      )}
    </ol>
  )
}
type Copied = 'name' | 'text' | undefined

/** The one that waited is there, or was forgotten: nothing is left to say of it. */
export function useWaited(next: NextBot | undefined, onOver: () => void): void {
  const waited = useRef(false)
  useEffect(() => {
    if (waited.current && !next) onOver()
    waited.current = !!next
  }, [next, onOver])
}

/** BT25, BT26: a new bot, from what is wanted of it until it is there. */
export function NewBot({ next, onClose }: { next: NextBot | undefined; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [copied, setCopied] = useState<Copied>()
  const [failed, setFailed] = useState<{ error: string; detail?: string } | null>(null)
  const go = async (call: Promise<BotResult>): Promise<boolean> => {
    setFailed(null)
    const r = await call.catch((err: unknown): BotResult => ({ error: t('I could not save the changes.'), detail: rejection(err) }))
    if ('error' in r) setFailed(r)
    return !('error' in r)
  }
  const make = async (draft: BotDraft): Promise<boolean> => {
    const done = await go(window.atril.bots.create(draft))
    if (done) setCopied('text')
    return done
  }
  const copy = (what: 'name' | 'text'): void => void navigator.clipboard.writeText(next![what]).then(() => setCopied(what), () => undefined)
  useWaited(next, onClose)
  const problem = failed && <Problem what={failed.error} detail={failed.detail ?? ''} />
  return (
    <div className="modal" onKeyDown={keys}>
      <div className={`dlg open auto-dlg${next ? '' : ' bot-dlg'}`} role="dialog" aria-modal="true" aria-labelledby="new-bot-title" tabIndex={-1} ref={dialog}>
        <h3 id="new-bot-title">{next ? t('What is left for {name}', { name: next.name }) : t('New bot')}</h3>
        {!next ? (
          <BotMaker name={name} onName={setName} text={text} onText={setText} guess={window.atril.bots.guess} onMake={make} onCancel={onClose} failed={problem} />
        ) : (
          <>
            {next.is && (
              <div className="bot-is">
                <b>{t('Is it {name}?', { name: next.is.name })}</b>
                {[false, true].map((yes) => (
                  <button key={String(yes)} type="button" className={yes ? 'btn p' : 'btn'} onClick={() => void go(window.atril.bots.isNew(next.is!.id, yes))}>
                    {yes ? t('Yes') : t('No')}
                  </button>
                ))}
              </div>
            )}
            <Left next={next} paste={copied === 'text' ? t('Paste its instructions: they are copied') : t('Paste its instructions')} copied={copied} copy={copy} />
            {problem}
            <div className="acts">
              <button type="button" className="btn auto-del" onClick={() => void go(window.atril.bots.forgetNew())}>
                {t('Forget it')}
              </button>
              <button type="button" className="btn" onClick={onClose}>
                {t('Close')}
              </button>
              <button type="button" className="btn p" onClick={() => void go(window.atril.bots.open())}>
                {t('Open OpenBot')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
