import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Bot, BotResult } from '../../preload/api'
import { CHARACTERS, FACE_COLOURS, faceOf, type BotFace, type Character, type FaceColour } from '../../preload/bot-faces'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useT, type T } from '../ui'
import { Drawn } from './BotFace'
import { crop } from './crop'

const characterName = (t: T): Record<Character, string> => ({
  circle: t('Circle'),
  pebble: t('Pebble'),
  capsule: t('Capsule'),
  triangle: t('Triangle'),
  hexagon: t('Hexagon'),
  cloud: t('Cloud'),
  drop: t('Drop'),
  square: t('Square'),
  diamond: t('Diamond'),
  pentagon: t('Pentagon'),
  ghost: t('Ghost'),
  octopus: t('Octopus')
})
const colourName = (t: T): Record<FaceColour, string> => ({ blue: t('Blue'), orange: t('Orange'), green: t('Green'), pink: t('Pink'), violet: t('Violet'), red: t('Red'), teal: t('Teal'), brown: t('Brown') })
const same = (a: BotFace, b: BotFace): boolean => a.character === b.character && a.colour === b.colour && a.image === b.image

/** BT12–BT14: what a bot is called, looks like and has to do. */
export function EditBot({ bot, onClose }: { bot: Bot; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const worn = bot.face ?? faceOf(bot.id)
  const [face, setFace] = useState<BotFace>(worn)
  const [unread, setUnread] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(bot.name)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [text, setText] = useState('')
  const [read, setRead] = useState<{ text: string } | { error: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ error: string; detail?: string; rules: boolean } | null>(null)
  /** What OpenBot and Atril already have, as it was sent. */
  const saved = useRef({ face: worn, name: bot.name, title: '', description: '' })

  /** BT15: what is chosen takes the picture off. */
  const wear = (to: Partial<BotFace>): void => {
    setUnread(false)
    setFace(({ character, colour }) => ({ character, colour, ...to }))
  }
  const random = (): void => {
    const one = <X,>(all: readonly X[]): X => all[Math.floor(Math.random() * all.length)]!
    wear({ character: one(CHARACTERS), colour: one(FACE_COLOURS) })
  }
  const picture = async (input: HTMLInputElement): Promise<void> => {
    const [picked] = input.files ?? []
    if (!picked) return
    await crop(picked).then((image) => wear({ image }), () => setUnread(true))
    // The same file can be picked again.
    input.value = ''
  }

  const load = (): Promise<void> =>
    window.atril.bots
      .instructions(bot.id)
      .catch(() => ({ error: t('OpenBot does not answer.') }))
      .then((r) => {
        // Read once, a later failure keeps what is typed.
        if ('error' in r) return read && 'text' in read ? setFailed({ ...r, rules: true }) : setRead(r)
        setRead(r)
        setText(r.text)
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
      if (!same(face, saved.current.face)) {
        if (!(await go(window.atril.bots.setFace(bot.id, face)))) return false
        saved.current.face = face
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
          <div className="bot-look">
            <Drawn face={face} state="awake" size={84} />
            <div>
              <button type="button" className="btn" onClick={random}>
                {t('Give it one at random')}
              </button>
              <button type="button" className="btn" onClick={() => file.current!.click()}>
                {t('Use a picture…')}
              </button>
              {face.image && (
                <button type="button" className="linklike" onClick={() => wear({})}>
                  {t('Remove the picture')}
                </button>
              )}
              <input ref={file} type="file" accept="image/*" hidden aria-label={t('Picture')} onChange={(e) => void picture(e.target)} />
            </div>
          </div>
          {unread && <p role="alert">{t('Atril cannot read that file as a picture.')}</p>}
          <div className="bot-pick" role="radiogroup" aria-label={t('Character')}>
            {CHARACTERS.map((c) => (
              <label key={c} title={characterName(t)[c]}>
                <input type="radio" name="character" aria-label={characterName(t)[c]} checked={face.character === c} onChange={() => wear({ character: c })} />
                <Drawn face={{ character: c, colour: face.colour }} state="awake" size={34} />
              </label>
            ))}
          </div>
          <div className="bot-pick" role="radiogroup" aria-label={t('Colour')}>
            {FACE_COLOURS.map((c) => (
              <label key={c} title={colourName(t)[c]}>
                <input type="radio" name="colour" aria-label={colourName(t)[c]} checked={face.colour === c} onChange={() => wear({ colour: c })} />
                <span className={`bot-dot face-${c}`} />
              </label>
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
