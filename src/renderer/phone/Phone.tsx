import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { resolveLang } from '../../preload/i18n'
import type { UiState } from '../../preload/api'
import type { PhoneNow, PhoneWork } from '../../preload/phone'
import { Icon } from '../components/Icon'
import { stateWords } from '../components/StateLabel'
import { ago } from '../flow/ActivityFeed'
import { useT, useUi, UiContext } from '../ui'
import { Answer, Changed } from './Answer'
import { ask, keyIn, type Key } from './ask'
import { Bar } from './Bar'
import { Changes } from './Changes'
import { clocks, MacContext, type Mac } from './mac'
import { Mr } from './Mr'
import { Mrs, useMrs } from './Mrs'
import { NewTask } from './NewTask'
import { useDraft, useScreen, useStill, useTold } from './screen'
import { partsWords, stageWords } from './Step'
import { Search } from './Search'
import { Talk } from './Talk'

/** PH15: how often the works are asked for while the page is looked at. */
const EVERY = 3000
/** PH31: Claude may take three minutes to write, after what is before it. */
const waitFor = (op: string): number => (op === 'suggest' ? 240_000 : op === 'open' ? 300_000 : 60_000)
/** PH17: how long it is said that a wait had changed. */
const TOLD = 10_000

type Link = 'coming' | 'on' | 'lost' | 'late' | 'out'

/** PH14: this phone's key, said hello with if what came was a code. */
function useKey(): [Key | null, Link, (link: Link) => void] {
  const [key, setKey] = useState(() => keyIn(location.hash))
  const [link, setLink] = useState<Link>(key ? 'coming' : 'out')
  useEffect(() => {
    if (!key?.code) return
    let live = true
    void ask<{ id: string; key: string }>(key, 'hello').then((r) => {
      if (!live) return
      if ('silent' in r || 'late' in r) {
        setLink('late' in r ? 'late' : 'lost')
        // The same code in another object: said hello with again.
        return void setTimeout(() => live && setKey({ ...key }), EVERY)
      }
      if (!('ok' in r)) return setLink('out')
      const own = `#${r.ok.id}.${r.ok.key}`
      // In the place of the code, that is of no use any more: what is kept on the home screen is this.
      history.replaceState(null, '', own)
      setKey(keyIn(own))
    })
    return () => {
      live = false
    }
  }, [key])
  return [key?.code ? null : key, link, setLink]
}

/** PH15, PH21: the works, asked for only while somebody looks. */
function useNow(key: Key | null, setLink: (link: Link) => void): [{ now: PhoneNow; at: number } | null, () => void] {
  const [seen, setSeen] = useState<{ now: PhoneNow; at: number } | null>(null)
  const again = useRef(() => {})
  useEffect(() => {
    if (!key) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let busy = false
    let live = true
    const look = async (): Promise<void> => {
      if (busy || document.hidden) return
      clearTimeout(timer)
      busy = true
      const r = await ask<PhoneNow>(key, 'now')
      busy = false
      if (!live) return
      if ('ok' in r) setSeen({ now: r.ok, at: Date.now() })
      setLink('ok' in r ? 'on' : 'out' in r ? 'out' : 'late' in r ? 'late' : 'lost')
      if (!('out' in r)) timer = setTimeout(() => void look(), EVERY)
    }
    const back = (): void => void look()
    again.current = back
    void look()
    document.addEventListener('visibilitychange', back)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', back)
    }
  }, [key])
  return [seen, useCallback(() => again.current(), [])]
}

export function Phone() {
  const [key, link, setLink] = useKey()
  const [seen, look] = useNow(key, setLink)
  const [changed, setChanged] = useState('')
  const send: Mac['ask'] = useCallback((op, ...args) => ask(key!, op, args, waitFor(op)), [key])
  const mac: Mac = useMemo(() => ({ ask: send, look, changed, setChanged }), [send, look, changed])
  useEffect(() => {
    const timer = setTimeout(() => setChanged(''), TOLD)
    return () => clearTimeout(timer)
  }, [changed])
  const [screen, go] = useScreen()
  const mrs = useMrs(send, !!key && !!screen.mrs && !screen.mr)
  const [, setText] = useTold('search')
  const waiting = seen?.now.works.filter(waits).length ?? 0
  const lost = (at: number): ReactNode => <Lost link={link} at={at} />
  const bar = <Bar mrs={!!screen.mrs} waiting={waiting} onMrs={() => go({ mrs: true })} onNew={() => go({ fresh: true })} />
  const open = seen?.now.works.find((w) => w.id === screen.work)
  const none = useUi()
  const lang = seen?.now.lang ?? resolveLang(undefined, navigator.language)
  useEffect(() => void (document.documentElement.lang = lang), [lang])
  return (
    <UiContext.Provider value={{ ...none, ui: { lang } as UiState }}>
      <MacContext.Provider value={mac}>
        {link === 'out' ? (
          <Out />
        ) : open && screen.changes ? (
          <Changes key={open.id} work={open} lost={lost(seen!.at)} />
        ) : open ? (
          <Talk key={open.id} work={open} at={seen!.at} lost={lost(seen!.at)} onChanges={() => go({ work: open.id, changes: true })} />
        ) : screen.search ? (
          <Search path={screen.path} onFile={(path) => go({ search: true, path })} onProject={() => go({ fresh: true })} />
        ) : screen.fresh ? (
          <NewTask latest={byLatest(seen?.now.works ?? [])[0]?.project ?? ''} onStarted={(work) => (look(), go({ work }, true))} />
        ) : screen.mr ? (
          <Mr key={screen.mr.row.url} {...screen.mr} mrs={mrs} lost={lost} />
        ) : screen.mrs ? (
          <Mrs mrs={mrs} lost={lost(mrs.at)} bar={bar} onOpen={(mr) => go({ mrs: true, mr })} />
        ) : (
          <Works bar={bar} works={seen?.now.works} link={link} at={seen?.at} onSearch={() => (setText(''), go({ search: true }))} onOpen={(work, changes) => go({ work, ...(changes && { changes }) })} />
        )}
      </MacContext.Provider>
    </UiContext.Provider>
  )
}

function Out() {
  const t = useT()
  return (
    <main className="ph-out">
      <h1>{t('This phone is not connected')}</h1>
      <p>{t('In Atril, on your Mac, go to Settings, Phone, press «Add a phone» and scan the code with this phone.')}</p>
    </main>
  )
}

const byLatest = (works: PhoneWork[]): PhoneWork[] => works.toSorted((a, b) => b.at - a.at)
const waits = (w: PhoneWork): boolean => w.state === 'needs-you'
/** PH15: landed and not accepted, as the Mac's «To review» (W1454), or finished with nothing to land. */
const ready = ({ state, step, accepted, merged }: PhoneWork): boolean => !merged && (step?.stage === 'landed' ? !accepted && state !== 'needs-you' && state !== 'stopped' && state !== 'paused' : state === 'done')
const since = (w: PhoneWork): number => w.wait?.since ?? w.at

/** PH21, PH22: that what is seen may be old, and why. */
function Lost({ link, at }: { link: Link; at?: number | undefined }) {
  const t = useT()
  return (
    <p className="ph-lost" role="status">
      {link === 'late'
        ? clocks(t)
        : link === 'lost'
          ? at
            ? t('Your Mac does not answer. This is from {when}.', { when: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
            : t('Your Mac does not answer. Is it awake, with Atril open and on this same Wi-Fi?')
          : ''}
    </p>
  )
}

function Works({ bar, works, link, at, onSearch, onOpen }: { bar: ReactNode; works: PhoneWork[] | undefined; link: Link; at: number | undefined; onSearch: () => void; onOpen: (id: string, changes?: true) => void }) {
  const t = useT()
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const latest = byLatest(works ?? [])
  const running = (w: PhoneWork): boolean => w.state === 'working' && !w.merged && !ready(w)
  const you = latest.filter(waits).sort((a, b) => since(a) - since(b))
  const [done, run] = [latest.filter(ready), latest.filter(running)]
  const groups: [string, PhoneWork[]][] = [
    [t('Waiting for you@@works'), you],
    [t('Ready@@works'), done],
    [t('Working@@works'), run],
    [t('The rest'), latest.filter((w) => !waits(w) && !ready(w) && !running(w))]
  ]
  const says = [run.length > 0 && t('{n} working', { n: run.length }), done.length > 0 && (done.length === 1 ? t('1 ready') : t('{n} ready', { n: done.length }))].filter(Boolean).join(' · ')
  return (
    <>
      <header className="ph-top">
        <div>
          <h1>{latest.length > 0 && !you.length ? t('All up to date') : t('Works')}</h1>
          {latest.length > 0 && (
            <p>
              {you.length > 0 && <b>{you.length === 1 ? t('1 waits for you') : t('{n} wait for you', { n: you.length })}</b>}
              {you.length > 0 && says && ' · '}
              {says || (!you.length && t('Nothing is going on now'))}
            </p>
          )}
        </div>
        <button type="button" className="ph-round" aria-label={t('Search')} onClick={onSearch}>
          <Icon name="find" size={20} />
        </button>
      </header>
      <main ref={box} onClickCapture={still}>
        <Lost link={link} at={at} />
        {link === 'coming' && <p className="ph-none">{t('Reading…')}</p>}
        {works?.length === 0 && <p className="ph-none">{t('There are no works yet.')}</p>}
        {groups.map(
          ([name, those], i) => (
            <Fragment key={name}>
              {those.length > 0 && (
                <Group name={name}>
                  {those.map((w) => (
                    <Work key={w.id} work={w} onOpen={() => onOpen(w.id)} onChanges={() => onOpen(w.id, true)} />
                  ))}
                </Group>
              )}
              {i === 0 && works && <Install />}
            </Fragment>
          )
        )}
      </main>
      {bar}
    </>
  )
}

export const Group = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name}>
    <h2>{name}</h2>
    {children}
  </section>
)

/** PH35, PH36: how this phone keeps the page as an app, until it does or the person puts it away. */
function Install() {
  const t = useT()
  const [away, put] = useDraft('install')
  if (away || (navigator as { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches) return null
  return (
    <section className="ph-work ph-install" aria-label={t('Have Atril as an app')}>
      <h3>{t('Have Atril as an app')}</h3>
      <p>
        {navigator.userAgent.includes('Android')
          ? t('In the menu of Chrome (⋮), press «Add to Home screen».')
          : t('In Safari, press Share (on the newest iPhones it is inside «…») and then «Add to Home Screen».')}
      </p>
      <button type="button" className="ph-b" onClick={() => put('no')}>
        {t('Got it')}
      </button>
    </section>
  )
}

/** PH38: that it is ready, or how closed its parts are; without any, or while it waits, only how it is. */
function Mark({ work }: { work: PhoneWork }) {
  const { state, alive, step } = work
  const parts = state === 'needs-you' ? undefined : step?.parts
  const how = alive ? (state ?? '') : 'stopped'
  if (ready(work))
    return (
      <i className="ph-tick" aria-hidden="true">
        <Icon name="check" size={20} />
      </i>
    )
  return parts ? (
    <i className={`ph-ring ${how}`} style={{ '--p': `${(100 * parts.closed) / parts.total}%` } as CSSProperties} aria-hidden="true">
      {parts.closed}/{parts.total}
    </i>
  ) : (
    <i className={`ph-dot ${how}`} aria-hidden="true" />
  )
}

function Work({ work, onOpen, onChanges }: { work: PhoneWork; onOpen: () => void; onChanges: () => void }) {
  const t = useT()
  const { title, project, state, line, step } = work
  const you = waits(work)
  return (
    <article className={you ? 'ph-work you' : 'ph-work marked'}>
      <h3>
        <Mark work={work} />
        <button type="button" className="ph-open" onClick={onOpen}>
          {title}
        </button>
        <small>{ago(t, you ? since(work) : work.at, Date.now())}</small>
      </h3>
      {you && work.wait ? (
        <Answer id={work.id} wait={work.wait} />
      ) : (
        <>
          <Changed id={work.id} />
          {line && <p>{line}</p>}
        </>
      )}
      <p className="ph-of">
        {[project, step && stageWords(t, step), state && !you && (state !== 'working' || work.merged) && stateWords(t, state)].filter(Boolean).join(' · ')}
        {!you && step?.parts && <span className="ph-only"> · {partsWords(t, step.parts)}</span>}
      </p>
      {ready(work) && (
        <button type="button" className="ph-b" onClick={onChanges}>
          {t('See changes')}
        </button>
      )}
    </article>
  )
}
