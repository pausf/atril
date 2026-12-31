import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Pod, PodState, PodThing } from '../../preload/api'
import { nameOf, podState } from '../../preload/pods-i18n'
import { ago } from '../flow/ActivityFeed'
import { useT, type T } from '../ui'
import { Looker } from './Looker'
import { Rollouts, rolloutSays } from './Rollouts'
import { leadOf, STATES, type Service } from './group'

const SQUARES = 24
/** Beside the open one. */
const SMALL = 3

interface Props {
  services: Service[]
  /** P24: of clusters that kubectl no longer has. */
  gone: PodThing[]
  /** What there is in this namespace cannot be known. */
  unseen: (ns: string) => boolean
  open: Pod | undefined
  isOn: (x: PodThing) => boolean
  onTurn: (x: PodThing) => void
  onPod: (p: Pod) => void
  listing: boolean
  onListing: (on: boolean) => void
  /** The open pod, or the lines being searched. */
  children: ReactNode
}

const countOf = (t: T, n: number): string => (n === 1 ? t('1 pod') : t('{n} pods', { n }))
const stateName = (t: T, state: PodState): string => (state === 'down' ? t('Down@@pods') : podState(t, { state, reason: '' }))

/** `onPod`: for the mouse, a square opens its pod; the keyboard has the rows under it. */
function Squares({ pods, onPod }: { pods: Pod[]; onPod?: (p: Pod) => void }) {
  const t = useT()
  return (
    <span className="svc-pods" aria-hidden="true">
      {pods.slice(0, SQUARES).map((p) => (
        <i key={p.name} className={p.state} title={`${p.name} · ${podState(t, p)}`} onClick={onPod && (() => onPod(p))} />
      ))}
      {pods.length > SQUARES && <small>{t('{n} more', { n: pods.length - SQUARES })}</small>}
    </span>
  )
}

/** P104–P108: with the dock, the pods by what they belong to: a card is a service and a square is a pod. */
export function Services({ services, gone, unseen, open, isOn, onTurn, onPod, listing, onListing, children }: Props) {
  const t = useT()
  const now = Date.now()
  const mine = services.find((s) => open && s.ns === open.ns && s.of === open.of) ?? services[0]
  const small = services.filter((s) => s !== mine).slice(0, SMALL)
  const rest = services.filter((s) => s !== mine && !small.includes(s))
  const well = rest.flatMap((s) => s.pods).filter((p) => p.state === 'well').length
  const says = (s: Service): string => (s.pods[0] ? podState(t, s.pods[0]) : unseen(s.ns) ? t('It cannot be seen from here') : t('No pods'))
  const bot = ({ cluster, ns, of }: PodThing): ReactNode => <Looker name={nameOf(of)} on={isOn({ cluster, ns, of })} onTurn={() => onTurn({ cluster, ns, of })} />
  /** The card pressed becomes the large one, and the keyboard goes with it. */
  const press = (s: Service): void => {
    const lead = leadOf(s.pods)
    if (!lead) return
    flushSync(() => {
      onListing(false)
      onPod(lead)
    })
    document.querySelector<HTMLElement>('.svc.on')?.focus()
  }
  const leave = (): void => {
    flushSync(() => onListing(false))
    document.querySelector<HTMLElement>('.svc-all')?.focus()
  }
  return (
    <div className="svc-in">
      <div className="svcs" role="group" aria-label={t('Services')}>
        {mine && <Large key={mine.key} of={mine} says={says(mine)} open={open} now={now} bot={bot(mine)} onPod={(p) => (onListing(false), onPod(p))} />}
        {small.map((s) => (
          <div key={s.key} className={`svc ${s.state ?? 'none'}`}>
            {bot(s)}
            <Press on={s.pods.length > 0} onPress={() => press(s)}>
              <small>{s.ns}</small>
              <b title={s.name}>{s.name}</b>
              <small>{countOf(t, s.pods.length)}</small>
              <Squares pods={s.pods} />
              <span className="svc-says">{says(s)}</span>
              {s.deploying && <small>{rolloutSays(t, s.deploying, now)}</small>}
            </Press>
          </div>
        ))}
        {(services.length > 0 || gone.length > 0) && <button type="button" className="svc svc-all" aria-expanded={listing} onClick={() => onListing(!listing)}>
          {rest.length > 0 ? (
            <>
              <b>+{rest.length}</b>
              <small>{rest.length === 1 ? t('service') : t('services')}</small>
              <span className="svc-says">{well === 1 ? t('1 pod well') : t('{n} pods well', { n: well })}</span>
            </>
          ) : (
            <b>{services.length > 0 ? t('See them all') : t('Clusters that are gone')}</b>
          )}
        </button>}
      </div>
      {listing && <List services={services} gone={gone} says={says} bot={bot} now={now} onPress={press} onLeave={leave} />}
      <div className="svc-under" hidden={listing}>
        {children}
      </div>
    </div>
  )
}

function Press({ on, onPress, children }: { on: boolean; onPress: () => void; children: ReactNode }) {
  return on ? (
    <button type="button" className="svc-open" onClick={onPress}>
      {children}
    </button>
  ) : (
    <div className="svc-open">{children}</div>
  )
}

/** P106: the open one: what fails has its name in sight, and the rest is a count. */
function Large({ of: s, says, open, now, bot, onPod }: { of: Service; says: string; open: Pod | undefined; now: number; bot: ReactNode; onPod: (p: Pod) => void }) {
  const t = useT()
  const [unfolded, setUnfolded] = useState(false)
  const down = s.pods.filter((p) => p.state === 'down')
  const calm = s.pods.filter((p) => p.state === 'well' || p.state === 'finished')
  const well = calm.filter((p) => p.state === 'well').length
  const finished = calm.length - well
  const since = down.map((p) => p.since).sort()[0]
  const row = (p: Pod) => (
    <li key={p.name}>
      <button type="button" className={`svc-pod ${p.state}`} aria-current={p === open || undefined} onClick={() => onPod(p)}>
        <b title={p.name}>{p.name}</b>
        <span>{podState(t, p)}</span>
        <small>{p.restarts === 1 ? t('1 restart') : p.restarts > 1 ? t('{n} restarts', { n: p.restarts }) : ''}</small>
      </button>
    </li>
  )
  return (
    <section className={`svc on ${s.state ?? 'none'}`} aria-label={s.name} tabIndex={-1}>
      {bot}
      <div className="svc-what">
        <small>{s.ns}</small>
        <h2 title={s.name}>{s.name}</h2>
        <small>{countOf(t, s.pods.length)}</small>
        <Squares pods={s.pods} onPod={onPod} />
        <span className="svc-says">{since === undefined ? says : `${t('{n} of {total} down', { n: down.length, total: s.pods.length })} · ${ago(t, Date.parse(since) / 1000, now)}`}</span>
        {s.deploying && <Rollouts of={[s.deploying]} onOpen={() => undefined} />}
      </div>
      {s.pods.length > 0 && (
        <ul>
          {s.pods.filter((p) => !calm.includes(p)).map(row)}
          {calm.length > 0 && (
            <li>
              <button type="button" className="pods-rest" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
                {[well > 0 && t('{n} well', { n: well }), finished === 1 ? t('1 finished') : finished > 1 && t('{n} finished', { n: finished })].filter(Boolean).join(' · ')}
              </button>
            </li>
          )}
          {unfolded && calm.map(row)}
        </ul>
      )}
    </section>
  )
}

/** P107: every service in a row, by its state and by what is written. */
function List({ services, gone, says, bot, now, onPress, onLeave }: { services: Service[]; gone: PodThing[]; says: (s: Service) => string; bot: (x: PodThing) => ReactNode; now: number; onPress: (s: Service) => void; onLeave: () => void }) {
  const t = useT()
  const [chosen, setChosen] = useState<PodState>()
  const [text, setText] = useState('')
  // In a small window the cards leave it one row of room.
  const top = useRef<HTMLElement>(null)
  useEffect(() => void top.current!.scrollIntoView({ block: 'start' }), [])
  const has = STATES.map((state) => ({ state, n: services.filter((s) => s.state === state).length })).filter(({ n }) => n > 0)
  const only = has.some((h) => h.state === chosen) ? chosen : undefined
  const said = text.trim().toLowerCase()
  const shown = services.filter((s) => (!only || s.state === only) && [s.name, s.ns, ...s.pods.map((p) => p.name)].some((x) => x.toLowerCase().includes(said)))
  return (
    <section
      ref={top}
      className="svc-list"
      aria-label={t('All the services')}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.preventDefault()
        onLeave()
      }}
    >
      <header>
        <div role="group" aria-label={t('State@@pods')}>
          {[{ state: undefined, n: services.length }, ...has].map(({ state, n }) => (
            <button key={state ?? 'all'} type="button" className="chip" aria-pressed={state === only} onClick={() => setChosen(state)}>
              {state ? stateName(t, state) : t('All')} {n}
            </button>
          ))}
        </div>
        <input type="search" autoFocus aria-label={t('Search')} placeholder={t('Name, namespace or pod')} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="ibtn" aria-label={t('Close')} onClick={onLeave}>
          ×
        </button>
      </header>
      <ul>
        {shown.map((s) => (
          <li key={s.key} className={s.state ?? 'none'}>
            <Press on={s.pods.length > 0} onPress={() => onPress(s)}>
              <b>{s.name}</b>
              <small>{s.ns}</small>
              <Squares pods={s.pods} />
              <span className="svc-says">{[says(s), s.deploying && rolloutSays(t, s.deploying, now)].filter(Boolean).join(' · ')}</span>
              <small>{s.pods.length > 0 && t('{n} of {total} well', { n: s.pods.filter((p) => p.state === 'well').length, total: s.pods.length })}</small>
            </Press>
            {bot(s)}
          </li>
        ))}
      </ul>
      {shown.length === 0 && services.length > 0 && <p className="m">{t('No service is like that.')}</p>}
      {gone.length > 0 && (
        <>
          <h3>{t('Clusters that are gone')}</h3>
          <ul>
            {gone.map((x) => (
              <li key={`${x.cluster} ${x.ns} ${x.of}`} className="none">
                <div className="svc-open">
                  <b>{nameOf(x.of)}</b>
                  <small>{`${x.ns} · ${x.cluster}`}</small>
                </div>
                {bot(x)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
