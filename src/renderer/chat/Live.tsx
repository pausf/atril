import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import type { QaLive, QaResult, QaTouch } from '../../preload/api'
import { useT } from '../ui'

const AGAIN_MS = 1000
const IDLE_MS = 5000
const NAMES = { chrome: 'Chrome', safari: 'Safari', android: 'Android', ios: 'iPhone' } as const

/** W1625: that work's QA that can be seen, asked while the conversation is on screen. */
export function useLive(id: string, on: boolean): [QaLive | null, (held: boolean) => void] {
  const [seen, setSeen] = useState<{ of: string; live: QaLive | null }>({ of: id, live: null })
  useEffect(() => {
    if (!on) return
    let here = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async (): Promise<void> => {
      const now = document.hidden ? undefined : await window.atril.qa.live(id).catch(() => undefined)
      if (!here) return
      // Not answered, or with no picture this time: the last one stays.
      if (now !== undefined) setSeen((was) => ({ of: id, live: now && !now.src && was.of === id && was.live?.run === now.run ? { ...now, src: was.live.src } : now }))
      timer = setTimeout(() => void tick(), now === null ? IDLE_MS : AGAIN_MS)
    }
    void tick()
    return () => {
      here = false
      clearTimeout(timer)
    }
  }, [id, on])
  const hold = (held: boolean): void => setSeen((was) => (was.live ? { ...was, live: { ...was.live, held } } : was))
  return [seen.of === id ? seen.live : null, hold]
}

/** W1625, W1626: the screen under test, that the person can take and give back. */
export function LiveCard({ id, live, onHeld }: { id: string; live: QaLive; onHeld: (held: boolean) => void }) {
  const t = useT()
  const [passing, setPassing] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const picture = useRef<HTMLImageElement>(null)
  const { platform, device, held, src } = live
  const phone = platform === 'ios'
  const name = device && device !== NAMES[platform] ? `${NAMES[platform]} · ${device}` : NAMES[platform]

  // One after another, in the order they were done.
  const last = useRef<Promise<unknown>>(Promise.resolve())
  const ask = async (what: () => Promise<QaResult>): Promise<boolean> => {
    setError('')
    const mine = last.current.then(what).catch((e: unknown): QaResult => ({ error: String(e) }))
    last.current = mine
    const r = await mine
    if ('error' in r) setError(r.error)
    return !('error' in r)
  }
  const touch = (act: QaTouch): Promise<boolean> => ask(() => window.atril.qa.touch(id, act))
  const pass = async (): Promise<void> => {
    if (passing) return
    setPassing(true)
    if (await ask(() => (held ? window.atril.qa.give(id) : window.atril.qa.take(id)))) onHeld(!held)
    setPassing(false)
  }
  const press = (e: MouseEvent): void => {
    const box = picture.current!.getBoundingClientRect()
    void touch({ press: [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height] })
  }
  const write = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setText('')
    if (!(await touch(text ? { write: text } : { enter: true }))) setText((since) => text + since)
  }

  return (
    <section className={held ? 'live mine' : 'live'} aria-label={t('Live')}>
      <header>
        <i className="live-dot" aria-hidden="true" />
        <b>{t('Live')}</b>
        <span>{name}</span>
        {(held || src) && (
          <button type="button" className="btn" aria-disabled={passing} onClick={() => void pass()}>
            {held ? t('Give it back to Claude') : t('Take control')}
          </button>
        )}
      </header>
      <p className="live-mine" role="status">
        {held ? t('You have it. Claude will see what you leave on the screen.') : ''}
      </p>
      {src ? (
        // The rest of the screen can be used with the keyboard; a point of it needs a pointer.
        <img ref={picture} className={held && !phone ? 'hand' : undefined} src={src} alt={t('What {name} shows now', { name })} draggable={false} onClick={held && !phone ? press : undefined} />
      ) : (
        <p className="live-wait">{t('Starting up…')}</p>
      )}
      {held && phone && (
        <div className="live-row">
          <p>{t('An iPhone can only be pressed in its own window: look for “{device}”.', { device: device ?? '' })}</p>
          <button type="button" className="btn" onClick={() => void ask(() => window.atril.qa.simulator(id))}>
            {t('Open the simulator')}
          </button>
        </div>
      )}
      {held && !phone && (
        <form className="live-row" onSubmit={(e) => void write(e)}>
          <input value={text} maxLength={500} aria-label={t('Write on the screen')} placeholder={t('Press on the picture, or write here and Enter')} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn" aria-label={t('Scroll up')} title={t('Scroll up')} onClick={() => void touch({ scroll: 'up' })}>
            ↑
          </button>
          <button type="button" className="btn" aria-label={t('Scroll down')} title={t('Scroll down')} onClick={() => void touch({ scroll: 'down' })}>
            ↓
          </button>
        </form>
      )}
      {error && (
        <p className="live-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
