import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Bot, BotResult } from '../../preload/api'
import { BOT_ICONS, type BotIcon } from '../../preload/bot-icons'
import { Icon } from '../components/Icon'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useT, type T } from '../ui'

const iconName = (t: T): Record<BotIcon, string> => ({ bots: t('Robot'), 'a-search': t('Magnifier'), avisos: t('Bell'), mr: t('Branches'), 'a-tool': t('Wrench'), lock: t('Padlock'), 'a-read': t('Book'), 'a-run': t('Terminal@@view') })

/** BT12–BT14: what a bot is called, looks like and has to do. */
export function EditBot({ bot, onClose }: { bot: Bot; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const [icon, setIcon] = useState(bot.icon)
  const [name, setName] = useState(bot.name)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [text, setText] = useState('')
  const [read, setRead] = useState<{ text: string } | { error: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ error: string; detail?: string; rules: boolean } | null>(null)
  /** What OpenBot and Atril already have, as it was sent. */
  const saved = useRef({ icon: bot.icon, name: bot.name, title: '', description: '' })

  const load = (): Promise<void> =>
    window.atril.bots
      .instructions(bot.id)
      .catch(() => ({ error: t('OpenBot does not answer.') }))
      .then((r) => {
        // Read once, a later failure keeps what is typed.
        if ('error' in r && read && 'text' in read) return setFailed({ ...r, rules: true })
        setRead(r)
        if ('text' in r) setText(r.text)
        setFailed(null)
      })
  useEffect(() => void load(), [])

  const save = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    const go = async (call: Promise<BotResult>, rules = false): Promise<boolean> => {
      const r = await call.catch((err: unknown): BotResult => ({ error: t('I could not save the changes.'), detail: rejection(err) }))
      if ('error' in r) setFailed({ ...r, rules })
      return !('error' in r)
    }
    const all = async (): Promise<boolean> => {
      if (icon !== saved.current.icon) {
        if (!(await go(window.atril.bots.setIcon(bot.id, icon)))) return false
        saved.current.icon = icon
      }
      const now = { name, title, description }
      const news = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== saved.current[k as keyof typeof now]))
      if (Object.keys(news).length > 0) {
        if (!(await go(window.atril.bots.profile(bot.id, news)))) return false
        Object.assign(saved.current, now)
      }
      return !read || 'error' in read || text === read.text || go(window.atril.bots.instruct(bot.id, text, read.text), true)
    }
    if (await all()) return onClose()
    setBusy(false)
  }

  return (
    <div className="modal" onKeyDown={keys}>
      <div className="dlg open auto-dlg" role="dialog" aria-modal="true" aria-labelledby="bot-title" tabIndex={-1} ref={dialog}>
        <h3 id="bot-title">{t('Edit {name}', { name: bot.name })}</h3>
        <form onSubmit={(e) => void save(e)}>
          <div className="bot-icons" role="radiogroup" aria-label={t('Icon')}>
            {[undefined, ...BOT_ICONS].map((i) => (
              <button key={i ?? ''} type="button" role="radio" aria-checked={icon === i} aria-label={i ? iconName(t)[i] : t('Its initial')} title={i ? iconName(t)[i] : t('Its initial')} onClick={() => setIcon(i)}>
                {i ? <Icon name={i} size={18} /> : [...name.trim()][0]?.toUpperCase()}
              </button>
            ))}
          </div>
          <label>
            {t('Name')}
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            {t('Title@@job')}
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            {t('Description')}
            <textarea rows={2} value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <p>{t('OpenBot does not say what title and description it has. What you leave empty stays as it is.')}</p>
          <label>
            {t('Instructions')}
            <textarea rows={6} value={text} maxLength={32_000} disabled={!read || 'error' in read} onChange={(e) => setText(e.target.value)} />
          </label>
          {read && 'error' in read && <p>{read.error}</p>}
          {failed && <Problem what={failed.error} detail={failed.detail ?? ''} {...(failed.rules ? { fix: t('Bring what OpenBot has'), onFix: () => void load() } : {})} />}
          <div className="acts">
            <button type="button" className="btn" onClick={onClose}>
              {t('Cancel')}
            </button>
            <button type="submit" className="btn p" disabled={busy || name.trim() === ''}>
              {t('Save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
