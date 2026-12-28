import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { resolveLang } from '../../preload/i18n'
import type { UiState } from '../../preload/api'
import type { PhoneNow } from '../../preload/phone'
import { useT, useUi, UiContext } from '../ui'
import { ask, keyIn, type Key } from './ask'
import { Bar } from './Bar'
import { BotTalk } from './Bot'
import { All, byLatest, Home, queueOf } from './Home'
import { clocks, MacContext, type Mac } from './mac'
import { List } from './Lists'
import { More, useMore } from './More'
import { Mr } from './Mr'
import { Mrs, useMrs } from './Mrs'
import { NewBotSheet } from './NewBot'
import { NewTask } from './NewTask'
import { useScreen, useTold } from './screen'
import { Search } from './Search'
import { Work } from './Work'

/** PH15: how often the works are asked for while the page is looked at. */
const EVERY = 3000
/** PH31: Claude may take three minutes to write, after what is before it. */
const waitFor = (op: string): number => (op === 'suggest' ? 240_000 : op === 'open' ? 300_000 : 60_000)
/** PH17: how long it is said that a wait had changed. */
const TOLD = 10_000

type Link = 'coming' | 'on' | 'lost' | 'late' | 'out'

/** PH14: this phone's key, said hello with if what came was a code. */
function useKey(): [Key | null, Link, Dispatch<SetStateAction<Link>>] {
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
function useNow(key: Key | null, setLink: Dispatch<SetStateAction<Link>>): [{ now: PhoneNow; at: number } | null, () => void] {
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
    const cut = (): void => setLink((was) => (was === 'out' ? was : 'lost'))
    document.addEventListener('visibilitychange', back)
    window.addEventListener('online', back)
    window.addEventListener('offline', cut)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('online', back)
      window.removeEventListener('offline', cut)
    }
  }, [key])
  return [seen, useCallback(() => again.current(), [])]
}

const back = (): void => history.back()

export function Phone() {
  const [key, link, setLink] = useKey()
  const [seen, look] = useNow(key, setLink)
  const [changed, setChanged] = useState('')
  const send: Mac['ask'] = useCallback((op, ...args) => ask(key!, op, args, waitFor(op)), [key])
  const seenAt = seen?.at ?? 0
  const mac: Mac = useMemo(() => ({ ask: send, look, changed, setChanged, on: link === 'coming' ? undefined : link === 'on', at: seenAt, lost: (at = seenAt) => <Lost link={link} at={at} /> }), [send, look, changed, seenAt, link])
  useEffect(() => {
    const timer = setTimeout(() => setChanged(''), TOLD)
    return () => clearTimeout(timer)
  }, [changed])
  const [screen, go] = useScreen()
  // A notice opens an MR that is in the list: it is needed there too.
  const mrs = useMrs(send, !!key && !screen.mr && (!!screen.mrs || screen.list === 'notices'))
  const more = useMore(send, !!key && !!screen.more, screen.list, seenAt)
  const [, setText] = useTold('search')
  const queue = queueOf(seen?.now)
  const search = (pick?: true): void => (setText(''), go({ search: true, ...(pick && { pick }) }))
  const bar = <Bar at={screen.more ? 'more' : screen.mrs ? 'mrs' : 'home'} waiting={queue.length} onGo={(to, instead) => go({ [to]: true }, instead)} onNew={() => go({ ...screen, fresh: true })} />
  const open = seen?.now.works.find((w) => w.id === screen.work)
  const none = useUi()
  const lang = seen?.now.lang ?? resolveLang(undefined, navigator.language)
  useEffect(() => void (document.documentElement.lang = lang), [lang])
  return (
    <UiContext.Provider value={{ ...none, ui: { lang } as UiState }}>
      <MacContext.Provider value={mac}>
        {link === 'out' ? (
          <Out />
        ) : open ? (
          <Work key={open.id} work={open} side={screen.side} onSide={(side) => go({ work: open.id, ...(side && { side }) }, true)} />
        ) : screen.bot ? (
          <BotTalk key={screen.bot} id={screen.bot} />
        ) : screen.all ? (
          <All queue={queue} known={!!seen} onOpen={(work) => go({ work })} onBot={(bot) => go({ bot })} />
        ) : screen.search ? (
          <Search path={screen.path} under={!!screen.fresh} onFile={(path) => go({ ...screen, path })} onProject={() => (screen.pick ? back() : go({ ...screen, fresh: true }))} />
        ) : screen.mr ? (
          <Mr key={screen.mr.row.url} {...screen.mr} mrs={mrs} />
        ) : screen.list ? (
          <List which={screen.list} works={seen?.now.works ?? []} more={more} mrs={mrs} onOpen={(work) => go({ work })} onMr={(mr) => go({ ...screen, mr })} />
        ) : screen.more ? (
          <More more={more.got} bar={bar} onSearch={() => search()} onList={(list) => go({ more: true, list })} />
        ) : screen.mrs ? (
          <Mrs mrs={mrs} bar={bar} onOpen={(mr) => go({ mrs: true, mr })} />
        ) : (
          <>
            <Home bar={bar} now={seen?.now} queue={queue} coming={link === 'coming'} onAll={() => go({ all: true })} onSearch={() => search()} onOpen={(work, side) => go({ work, ...(side && { side }) })} onBot={(bot) => go({ bot })} onNewBot={() => go({ newBot: true })} />
            {screen.newBot && <NewBotSheet next={seen?.now.next} onClose={back} />}
          </>
        )}
        {screen.fresh && link !== 'out' && <NewTask latest={byLatest(seen?.now.works ?? [])[0]?.project ?? ''} onSearch={() => search(true)} onStarted={(work) => (look(), go({ work }, true))} />}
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

/** PH21, PH22: that what is seen may be old, and why. */
function Lost({ link, at }: { link: Link; at: number }) {
  const t = useT()
  return (
    <p className="ph-lost" role="status">
      {link === 'late'
        ? clocks(t)
        : link === 'lost'
          ? at
            ? t('Reconnecting with your Mac… This is from {when}.', { when: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
            : t('Your Mac does not answer. Is it awake, with Atril open and on this same Wi-Fi?')
          : ''}
    </p>
  )
}

export const Group = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name}>
    <h2>{name}</h2>
    {children}
  </section>
)
