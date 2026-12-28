import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import type { Bot, BotResult } from '../../preload/api'
import { CHARACTERS, FACE_COLOURS, faceOf, type BotFace, type Character, type FaceColour } from '../../preload/bot-faces'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useT, type T } from '../ui'
import { Drawn } from './BotFace'
import { crop } from './crop'
import { DrawFace } from './DrawFace'
import { Label, type Chosen } from './Label'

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

/** BT12–BT14, BT23: what a bot is called, looks like and has to do. */
export function EditBot({ bot, onClose }: { bot: Bot; onClose: () => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const worn = bot.face ?? faceOf(bot.id)
  const [face, setFace] = useState<BotFace>(worn)
  /** BT19: where the face comes from. */
  const [way, setWay] = useState<'characters' | 'picture' | 'drawing'>(worn.image ? 'picture' : 'characters')
  const [unread, setUnread] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(bot.name)
  /** BT23. */
  const had = { label: bot.label ?? '', icon: bot.icon ?? 'bot' }
  const [chosen, choose] = useState<Chosen>({})
  const cares = { label: chosen.label ?? had.label, icon: chosen.icon ?? had.icon }
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [text, setText] = useState('')
  const [read, setRead] = useState<{ text: string } | { error: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ error: string; detail?: string; rules: boolean } | null>(null)
  /** What OpenBot and Atril already have, as it was sent. */
  const saved = useRef({ face: worn, cares: had, name: bot.name, title: '', description: '' })

  /** A picture may take long to read: what was chosen after it stays. */
  const last = useRef(0)

  /** BT15: what is chosen takes the picture off. */
  const wear = (to: Partial<BotFace>): void => {
    last.current++
    setUnread(false)
    setFace(({ character, colour }) => ({ character, colour, ...to }))
  }
  const random = (): void => {
    const one = <X,>(all: readonly X[]): X => all[Math.floor(Math.random() * all.length)]!
    wear({ character: one(CHARACTERS), colour: one(FACE_COLOURS) })
  }
  const picture = async (from: Blob): Promise<void> => {
    const mine = ++last.current
    const image = await crop(from).catch(() => undefined)
    if (mine !== last.current) return
    if (image) wear({ image })
    else setUnread(true)
  }
  const picked = async (input: HTMLInputElement): Promise<void> => {
    const [one] = input.files ?? []
    if (!one) return
    await picture(one)
    // The same file can be picked again.
    input.value = ''
  }
  /** Only files: a piece of text goes to the box it is dropped on. */
  const over = (e: DragEvent): boolean => {
    const files = e.dataTransfer.types.includes('Files')
    if (files) e.preventDefault()
    return files
  }
  const dropped = (e: DragEvent): void => {
    if (!over(e)) return
    const [one] = e.dataTransfer.files
    if (!one) return
    setWay('picture')
    void picture(one)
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
      if (cares.label !== saved.current.cares.label || cares.icon !== saved.current.cares.icon) {
        if (!(await go(window.atril.bots.label(bot.id, cares)))) return false
        saved.current.cares = cares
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
      <div className="dlg open auto-dlg" role="dialog" aria-modal="true" aria-labelledby="bot-title" tabIndex={-1} ref={dialog} onDragOver={over} onDrop={dropped}>
        <h3 id="bot-title">{t('Edit {name}', { name: bot.name })}</h3>
        <form onSubmit={(e) => void save(e)}>
          <div className="bot-look">
            <Drawn face={face} state="awake" size={84} />
            <div>
              <div className="seg" role="group" aria-label={t('Where its face comes from')}>
                {([['characters', t('Characters')], ['picture', t('Your picture')], ['drawing', t('Draw it')]] as const).map(([k, words]) => (
                  <button key={k} type="button" aria-pressed={way === k} onClick={() => setWay(k)}>
                    {words}
                  </button>
                ))}
              </div>
              {face.image && (
                <button type="button" className="linklike" onClick={() => wear({})}>
                  {t('Remove the picture')}
                </button>
              )}
            </div>
          </div>
          {unread && <p role="alert">{t('Atril cannot read that file as a picture.')}</p>}
          <div hidden={way !== 'characters'}>
            <div className="bot-pick" role="radiogroup" aria-label={t('Character')}>
              {CHARACTERS.map((c) => (
                <label key={c} title={characterName(t)[c]}>
                  <input type="radio" name="character" aria-label={characterName(t)[c]} checked={!face.image && face.character === c} onChange={() => wear({ character: c })} />
                  <Drawn face={{ character: c, colour: face.colour }} state="awake" size={34} />
                </label>
              ))}
            </div>
            <div className="bot-pick" role="radiogroup" aria-label={t('Colour')}>
              {FACE_COLOURS.map((c) => (
                <label key={c} title={colourName(t)[c]}>
                  <input type="radio" name="colour" aria-label={colourName(t)[c]} checked={!face.image && face.colour === c} onChange={() => wear({ colour: c })} />
                  <span className={`bot-dot face-${c}`} />
                </label>
              ))}
            </div>
            <button type="button" className="btn" onClick={random}>
              {t('Give it one at random')}
            </button>
          </div>
          <div className="bot-drop" hidden={way !== 'picture'}>
            <p>{t('Drop a picture here')}</p>
            <button type="button" className="btn" onClick={() => file.current!.click()}>
              {t('Use a picture…')}
            </button>
            <input ref={file} type="file" accept="image/*" hidden aria-label={t('Picture')} onChange={(e) => void picked(e.target)} />
          </div>
          <div hidden={way !== 'drawing'}>
            <DrawFace image={face.image} onWear={(image) => wear({ image })} />
          </div>
          <label>
            {t('Name')}
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <Label shown={cares} chosen={chosen} of={bot.name} colour={face.colour} onChoose={choose} />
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
