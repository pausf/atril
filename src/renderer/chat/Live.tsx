import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import type { QaLive, QaPlatform, QaResult, QaScreen, QaTouch } from '../../preload/api'
import { useT, type T } from '../ui'

const AGAIN_MS = 1000
const IDLE_MS = 5000
const NAMES = { chrome: 'Chrome', safari: 'Safari', android: 'Android', ios: 'iPhone' } as const

export interface Live {
  live: QaLive | null
  /** The one device shown; every one without it. */
  only: QaPlatform | undefined
  setOnly: (only: QaPlatform | undefined) => void
  onHeld: (held: boolean) => void
}

/** W1625, W1635: that work's QA that can be seen, asked while the conversation is on screen and only for what is shown. */
export function useLive(id: string, on: boolean): Live {
  const [seen, setSeen] = useState<{ of: string; live: QaLive | null }>({ of: id, live: null })
  const [only, setOnly] = useState<QaPlatform>()
  useEffect(() => {
    if (!on) return
    let here = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async (): Promise<void> => {
      const now = document.hidden ? undefined : await window.atril.qa.live(id, only).catch(() => undefined)
      if (!here) return
      // Not answered, or with no picture this time: the last one stays.
      if (now !== undefined) setSeen((was) => ({ of: id, live: now && was.of === id && was.live?.run === now.run ? { ...now, screens: now.screens.map((s, i) => ({ ...was.live!.screens[i], ...s })) } : now }))
      timer = setTimeout(() => void tick(), now === null ? IDLE_MS : AGAIN_MS)
    }
    void tick()
    return () => {
      here = false
      clearTimeout(timer)
    }
  }, [id, on, only])
  const onHeld = (held: boolean): void => setSeen((was) => (was.live ? { ...was, live: { ...was.live, held } } : was))
  const live = seen.of === id ? seen.live : null
  // Another QA may not have the device that was shown.
  const gone = only !== undefined && live !== null && !live.screens.some((s) => s.platform === only)
  useEffect(() => {
    if (gone) setOnly(undefined)
  }, [gone])
  return { live, only: gone ? undefined : only, setOnly, onHeld }
}

const nameOf = ({ platform, device }: QaScreen): string => (device && device !== NAMES[platform] ? `${NAMES[platform]} · ${device}` : NAMES[platform])

/** One device: its picture, that is pressed while the person has it. */
function Screen({ s, t, onPress }: { s: QaScreen; t: T; onPress: ((at: [number, number]) => void) | undefined }) {
  if (!s.src) return <p className="live-wait">{t('Starting up…')}</p>
  const press = (e: MouseEvent): void => {
    const box = e.currentTarget.getBoundingClientRect()
    onPress!([(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height])
  }
  // The rest of the screen can be used with the keyboard; a point of it needs a pointer.
  return <img className={onPress ? 'hand' : undefined} src={s.src} alt={t('What {name} shows now', { name: nameOf(s) })} draggable={false} onClick={onPress ? press : undefined} />
}

/** W1625, W1626, W1635: the screens under test, that the person can take and give back. */
export function LiveCard({ id, live, only, setOnly, onHeld }: Live & { id: string; live: QaLive }) {
  const t = useT()
  const [passing, setPassing] = useState(false)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [pressed, setPressed] = useState<QaPlatform>()
  const { held, screens } = live
  const shown = screens.filter((s) => only === undefined || s.platform === only)
  const able = shown.filter((s) => s.platform !== 'ios')
  const to = (able.find((s) => s.platform === pressed) ?? able[0])?.platform
  const phone = shown.find((s) => s.platform === 'ios')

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
  const touch = (platform: QaPlatform, act: QaTouch): Promise<boolean> => ask(() => window.atril.qa.touch(id, platform, act))
  const pass = async (): Promise<void> => {
    if (passing) return
    setPassing(true)
    if (await ask(() => (held ? window.atril.qa.give(id) : window.atril.qa.take(id)))) onHeld(!held)
    setPassing(false)
  }
  const pressOn = ({ platform }: QaScreen): ((at: [number, number]) => void) | undefined => {
    if (!held || platform === 'ios') return undefined
    return (at) => {
      setPressed(platform)
      void touch(platform, { press: at })
    }
  }
  const write = async (e: FormEvent, platform: QaPlatform): Promise<void> => {
    e.preventDefault()
    setText('')
    if (!(await touch(platform, text ? { write: text } : { enter: true }))) setText((since) => text + since)
  }
  const tabs = [...screens.map((s) => s.platform), undefined]
  const onTabKey = (e: KeyboardEvent<HTMLElement>): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (tabs.indexOf(only) + step + tabs.length) % tabs.length
    setOnly(tabs[next])
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]!.focus()
  }

  const several = shown.length > 1
  const pictures = several ? (
    <div className="live-all">
      {shown.map((s) => (
        <figure key={s.platform}>
          <Screen s={s} t={t} onPress={pressOn(s)} />
          <figcaption>{nameOf(s)}</figcaption>
        </figure>
      ))}
    </div>
  ) : (
    <Screen s={shown[0]!} t={t} onPress={pressOn(shown[0]!)} />
  )
  const label = several && to ? t('Write on {name}', { name: NAMES[to] }) : undefined
  return (
    <section className={held ? 'live mine' : 'live'} aria-label={t('Live')}>
      <header>
        <i className="live-dot" aria-hidden="true" />
        <b>{t('Live')}</b>
        {screens.length === 1 ? (
          <span>{nameOf(screens[0]!)}</span>
        ) : (
          <div className="seg" role="tablist" aria-label={t('Devices')} onKeyDown={onTabKey}>
            {tabs.map((p) => (
              <button key={p ?? 'all'} id={`live-tab-${p ?? 'all'}`} type="button" role="tab" aria-selected={p === only} aria-controls="live-panel" tabIndex={p === only ? 0 : -1} onClick={() => setOnly(p)}>
                {p ? NAMES[p] : screens.length === 2 ? t('Both') : t('All three')}
              </button>
            ))}
          </div>
        )}
        {(held || screens.some((s) => s.src)) && (
          <button type="button" className="btn" aria-disabled={passing} onClick={() => void pass()}>
            {held ? t('Give it back to Claude') : t('Take control')}
          </button>
        )}
      </header>
      <p className="live-mine" role="status">
        {held ? t('You have it. Claude will see what you leave on the screen.') : ''}
      </p>
      {screens.length === 1 ? (
        pictures
      ) : (
        <div id="live-panel" className="live-panel" role="tabpanel" aria-labelledby={`live-tab-${only ?? 'all'}`}>
          {pictures}
        </div>
      )}
      {held && phone && (
        <div className="live-row">
          <p>{t('An iPhone can only be pressed in its own window: look for “{device}”.', { device: phone.device ?? '' })}</p>
          <button type="button" className="btn" onClick={() => void ask(() => window.atril.qa.simulator(id))}>
            {t('Open the simulator')}
          </button>
        </div>
      )}
      {held && to && (
        <form className="live-row" onSubmit={(e) => void write(e, to)}>
          {label && <label htmlFor="live-text">{NAMES[to]}</label>}
          <input id="live-text" value={text} maxLength={500} aria-label={label ?? t('Write on the screen')} placeholder={label ?? t('Press on the picture, or write here and Enter')} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn" aria-label={t('Scroll up')} title={t('Scroll up')} onClick={() => void touch(to, { scroll: 'up' })}>
            ↑
          </button>
          <button type="button" className="btn" aria-label={t('Scroll down')} title={t('Scroll down')} onClick={() => void touch(to, { scroll: 'down' })}>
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
