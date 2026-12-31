import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Clusters, Notice, Pod, PodBrief, PodDetail, PodRollout, PodState, PodThing, PodWatch, PodWhy, PodsAsked, PodsProblem } from '../../preload/api'
import { nameOf, podState } from '../../preload/pods-i18n'
import { Problem, rejection } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { ago } from '../flow/ActivityFeed'
import { useT, useUi } from '../ui'
import { Changed } from './Changed'
import { Compare, type Sides } from './Compare'
import { Logs } from './Logs'
import { Looker } from './Looker'
import { Rollouts } from './Rollouts'
import { leadOf, servicesOf } from './group'
import { Services } from './Services'
import { Usage } from './Usage'
import { Trouble } from './Trouble'
import { Why } from './Why'

const AGAIN_MS = 10_000
const idOf = (p: Pod): string => `${p.ns}/${p.name}`
function same(a: PodThing, b: PodThing): boolean {
  return a.cluster === b.cluster && a.ns === b.ns && a.of === b.of
}
/** P9: in this order; the ones that are well or finished fold into a line. */
const SHOWN: PodState[] = ['down', 'starting', 'leaving']

/** P60: from what fell to a task that says it. */
function ToTask({ write, onTask }: { write: () => Promise<PodBrief>; onTask: (repoId: string | undefined, text: string) => void }) {
  const t = useT()
  const [state, setState] = useState<{ asking?: true; failed?: string }>({})
  const here = useRef(false)
  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
  }, [])
  const ask = (): void => {
    setState({ asking: true })
    void write().then(
      // Gone to another pod, it opens nothing.
      ({ project, text }) => {
        if (!here.current) return
        setState({})
        onTask(project, text)
      },
      (e: unknown) => setState({ failed: rejection(e) })
    )
  }
  if (state.failed !== undefined) return <Problem what={t('The task could not be written.')} fix={t('Try again')} onFix={ask} detail={state.failed} />
  return (
    <button type="button" className="btn" disabled={state.asking} onClick={ask}>
      {state.asking ? t('Writing it…') : t('Create task')}
    </button>
  )
}

/** Mounted for one pod: what was said of another goes with it. */
function Detail({ pod, got, changed, why, task, usage, search, hidden }: { pod: Pod; got: PodDetail | null; changed: ReactNode; why: ReactNode; task: ReactNode; usage: ReactNode; search: ReactNode; /** P86: under the search of its service. */ hidden: boolean }) {
  const t = useT()
  const now = Date.now()
  const at = (iso: string): string => (iso ? ago(t, Date.parse(iso) / 1000, now) : '')
  return (
    <aside className="pod-detail" aria-label={pod.name} hidden={hidden}>
      <h2>{pod.name}</h2>
      <p className="m">
        {[pod.ns, podState(t, pod), at(pod.since)].join(' · ')}
      </p>
      {changed}
      {why}
      {task}
      {usage}
      <h3>{t('Its last lines')}</h3>
      {!got ? (
        <p className="m">{t('Reading…')}</p>
      ) : 'why' in got.lines ? (
        <Problem what={t('Its lines could not be read.')} detail={got.lines.why} />
      ) : got.lines.length === 0 ? (
        <p className="m">{t('It has said nothing.')}</p>
      ) : (
        <pre tabIndex={0}>{got.lines.join('\n')}</pre>
      )}
      {search}
      <h3>{t('What happened')}</h3>
      {!got ? null : 'why' in got.events ? (
        <Problem what={t('What happened to it could not be read.')} detail={got.events.why} />
      ) : got.events.length === 0 ? (
        <p className="m">{t('Nothing in the last hour.')}</p>
      ) : (
        <ul className="pod-events">
          {got.events.map((e, i) => (
            <li key={i} className={e.bad ? 'bad' : undefined}>
              <time>{at(e.at)}</time>
              <span>{e.times > 1 ? t('{text} ({n} times)', { text: e.text, n: e.times }) : e.text}</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

/** The pods of a cluster, only read (P1): what is down on top and already open, what is well folded. */
export function Pods({ asked, notices, kept, compared, onCompared, onCluster, onDown, onTask }: { asked?: PodsAsked | undefined; /** P40: where why something fell comes. */ notices: Notice[]; /** P13. */ kept?: string | undefined; /** P103. */ compared?: Sides | undefined; onCompared: (sides: Sides) => void; onCluster: (name: string) => void; /** P14: how many are down, as last seen. */ onDown: (n: number) => void; /** P60. */ onTask: (repoId: string | undefined, text: string) => void }) {
  const t = useT()
  const { ui } = useUi()
  const [all, setAll] = useState<Clusters | null>(null)
  const [round, setRound] = useState(0)
  const [seen, setSeen] = useState<{ of: string; at: number; pods: Pod[]; only: boolean } | null>(null)
  const [wrong, setWrong] = useState<(PodsProblem & { of: string }) | null>(null)
  const [rolling, setRolling] = useState<{ of: string; list: PodRollout[] }>()
  const [picked, setPicked] = useState('')
  const [first, setFirst] = useState('')
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [detail, setDetail] = useState<{ of: string; got: PodDetail } | null>(null)
  const [{ things: watched, why: looksInto }, setWatched] = useState<PodWatch>({ things: [], why: false })
  /** P37: by cluster, namespace and pod, while the screen is open. */
  const [answers, setAnswers] = useState<Record<string, PodWhy | 'asking'>>({})
  /** What was unmarked in this visit: it does not go from under the pointer. */
  const [stay, setStay] = useState<PodThing[]>([])
  const [refused, setRefused] = useState('')
  const [about, setAbout] = useState(asked)
  /** P86: the service whose lines are being searched. */
  const [searching, setSearching] = useState<PodThing | null>(null)
  const toSearch = useRef<HTMLButtonElement>(null)
  /** P99. */
  const [comparing, setComparing] = useState(false)
  /** P107: the list of every service is open. */
  const [listing, setListing] = useState(false)
  const toCompare = useRef<HTMLButtonElement>(null)
  const pick = (id: string): void => {
    setPicked(id)
    setSearching(null)
  }
  const back = (): void => {
    flushSync(() => setSearching(null))
    const to = toSearch.current ?? document.querySelector<HTMLElement>('.pods-in button, .svc.on')
    to?.focus()
  }
  useEffect(() => {
    if (!asked) return
    setAbout(asked)
    setComparing(false)
    setListing(false)
    pick('')
  }, [asked])
  useEffect(() => {
    void window.atril.pods.watched().then(setWatched, () => undefined)
    return window.atril.pods.onWatched(setWatched)
  }, [])
  /** The pod whose detail is on its way: a slow one is waited for. */
  const asking = useRef('')
  const failed = (e: unknown): PodsProblem => ({ trouble: 'other', detail: rejection(e) })
  const choose = (name: string): void => {
    setSeen(null)
    setSearching(null)
    setListing(false)
    setWrong(null)
    onDown(0)
    onCluster(name)
  }
  /** P51: the next question is a press. */
  const pressed = useRef(false)
  const again = (): void => {
    pressed.current = true
    setRound((n) => n + 1)
  }

  useEffect(() => {
    let live = true
    void window.atril.pods.clusters().catch(failed).then((c) => live && setAll(c))
    return () => void (live = false)
  }, [round])
  const names = all && 'names' in all ? all.names : []
  const cluster = names.find((n) => n === kept) ?? (all && 'names' in all ? all.current : null) ?? ''

  // P8: only while it is looked at.
  useEffect(() => {
    if (!cluster) return
    let live = true
    let busy = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const look = async (): Promise<void> => {
      if (busy || document.hidden) return
      busy = true
      clearTimeout(timer)
      const press = pressed.current
      pressed.current = false
      const r = await window.atril.pods.list(cluster, press).catch(failed)
      busy = false
      if (!live) return
      timer = setTimeout(() => void look(), AGAIN_MS)
      if ('trouble' in r) return setWrong({ ...r, of: cluster })
      setWrong(null)
      setSeen({ of: cluster, at: Date.now(), ...r })
      const down = r.pods.filter((p) => p.state === 'down')
      onDown(down.length)
      // P10: the one that opened by itself stays while it is down.
      setFirst((was) => (down.some((p) => idOf(p) === was) ? was : down[0] ? idOf(sorted(down)[0]!) : ''))
    }
    void look()
    const back = (): void => void look()
    document.addEventListener('visibilitychange', back)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', back)
    }
  }, [cluster, round])

  const mine = seen?.of === cluster ? seen : null
  const pods = mine?.pods ?? []
  const askedFor = about?.cluster === cluster ? pods.filter((p) => p.ns === about.ns && p.of === about.of) : []
  const pod = pods.find((p) => idOf(p) === picked) ?? askedFor.find((p) => p.state === 'down') ?? askedFor[0] ?? pods.find((p) => idOf(p) === first)
  const key = pod && `${cluster} ${idOf(pod)}`
  useEffect(() => {
    if (!key || document.hidden || asking.current === key) return
    asking.current = key
    void window.atril.pods
      .detail(cluster, pod!)
      .catch((e: unknown): PodDetail => ({ lines: { why: rejection(e) }, events: { why: rejection(e) } }))
      .then((got) => {
        if (asking.current !== key) return
        asking.current = ''
        setDetail({ of: key, got })
      })
  }, [key, mine?.at])

  /** The question about the deployments that is on its way: a slow one is waited for. */
  const following = useRef<{ of: string }>(null)
  useEffect(() => {
    if (!mine || document.hidden || following.current?.of === cluster) return
    const asked = { of: cluster }
    following.current = asked
    void window.atril.pods
      .rollouts(cluster)
      .catch(() => [])
      .then((list) => {
        if (following.current !== asked) return
        following.current = null
        setRolling({ of: cluster, list })
      })
  }, [cluster, mine?.at])
  // P76: with the cluster silent, how they went is no longer known.
  const deploying = mine && wrong?.of !== cluster && rolling?.of === cluster ? rolling.list : []
  /** P78. */
  const opener = (r: PodRollout): (() => void) | undefined => {
    const p = leadOf(pods.filter((p) => p.ns === r.ns && p.of === `Deployment/${r.name}`))
    return p && (() => pick(idOf(p)))
  }

  const whyKey = (p: Pod): string => `${cluster} ${p.ns} ${p.name}`
  /** P40: what was asked here, or what came with the notice of its fall. */
  const whyOf = (p: Pod): PodWhy | 'asking' | undefined => {
    const v = notices.find((n) => n.vars?.['cluster'] === cluster && n.vars['ns'] === p.ns && n.vars['pod'] === p.name)?.vars
    const mine = answers[whyKey(p)]
    // One that could not be had does not hide the one that came by itself.
    return mine && (mine === 'asking' || 'looks' in mine) ? mine : v ? { looks: String(v['looks']), first: String(v['first']) } : mine
  }
  const askWhy = (p: Pod): void => {
    const put = (got: PodWhy | 'asking'): void => setAnswers((all) => ({ ...all, [whyKey(p)]: got }))
    put('asking')
    void window.atril.pods.why(cluster, p.ns, p.name).then(put, (e: unknown) => put({ error: t('Claude failed.'), detail: rejection(e) }))
  }
  const why = pod && whyOf(pod)
  const briefOf = (p: Pod): Promise<PodBrief> => {
    const known = whyOf(p)
    return window.atril.pods.brief(cluster, p.ns, p.name, known && known !== 'asking' && 'looks' in known ? `${known.looks}\n${known.first}` : undefined)
  }
  const trouble = all && 'trouble' in all ? all : wrong?.of === cluster ? wrong : null
  const now = Date.now()
  const isOn = (x: PodThing): boolean => watched.some((w) => same(w, x))
  const thing = ({ ns, of }: Pod): PodThing => ({ cluster, ns, of })
  const turn = (x: PodThing): void => {
    setRefused('')
    void window.atril.pods.watch(x, !isOn(x)).then(
      (now) => {
        setWatched(now)
        setStay((s) => [...s.filter((o) => !same(o, x)), x])
      },
      (e: unknown) => setRefused(rejection(e))
    )
  }
  const turnWhy = (on: boolean): void => {
    setRefused('')
    void window.atril.pods.turnWhy(on).then(setWatched, (e: unknown) => setRefused(rejection(e)))
  }
  const inSight = [...watched, ...stay.filter((x) => !isOn(x))]
  // P24: what has no pods, and what is of a cluster that kubectl no longer has.
  const bare = mine || trouble ? inSight.filter((x) => x.cluster === cluster && !pods.some((p) => same(thing(p), x))) : []
  const gone = all && ('names' in all || all.trouble === 'no-cluster') ? inSight.filter((x) => !names.includes(x.cluster)) : []
  const spaces = [...new Set([...pods, ...bare, ...deploying].map((p) => p.ns))]
    .map((ns) => ({ ns, deploying: deploying.filter((r) => r.ns === ns), bare: bare.filter((x) => x.ns === ns), pods: sorted(pods.filter((p) => p.ns === ns)), down: pods.filter((p) => p.ns === ns && p.state === 'down').length }))
    .sort((a, b) => Number(b.down > 0) - Number(a.down > 0) || a.ns.localeCompare(b.ns))
  const empty = (x: PodThing, says: string) => (
    <li key={`${x.cluster} ${x.ns} ${x.of}`} className="pod-row">
      <span className="pod">
        <i aria-hidden="true" />
        <b>{nameOf(x.of)}</b>
        <span>{says}</span>
      </span>
      <Looker name={nameOf(x.of)} on={isOn(x)} onTurn={() => turn(x)} />
    </li>
  )
  const row = (p: Pod) => (
    <li key={p.name} className="pod-row">
      <button type="button" className={`pod ${p.state}`} aria-current={p === pod || undefined} onClick={() => pick(idOf(p))}>
        <i aria-hidden="true" />
        <b>{p.name}</b>
        <span>{podState(t, p)}</span>
        <small>{p.restarts === 1 ? t('1 restart') : p.restarts > 1 ? t('{n} restarts', { n: p.restarts }) : ''}</small>
        <time>{ago(t, Date.parse(p.since) / 1000, now)}</time>
      </button>
      <Looker name={nameOf(p.of)} on={isOn(thing(p))} onTurn={() => turn(thing(p))} />
    </li>
  )
  const under = (
    <>
      {pod && <Detail key={key} pod={pod} got={detail?.of === key ? detail!.got : null} why={(why || pod.state === 'down') && <Why got={why} down={pod.state === 'down'} onAsk={() => askWhy(pod)} />} changed={<Changed cluster={cluster} ns={pod.ns} of={pod.of} />} task={pod.state === 'down' && <ToTask write={() => briefOf(pod)} onTask={onTask} />} usage={<Usage cluster={cluster} ns={pod.ns} name={pod.name} state={pod.state} tick={mine!.at} />} hidden={searching !== null} search={<button ref={toSearch} type="button" className="btn" onClick={() => setSearching(thing(pod))}>{t('Search in all of {name}', { name: nameOf(pod.of) })}</button>} />}
      {searching && <Logs {...searching} rise={ui?.look === 'dock'} onBack={back} />}
    </>
  )
  const dock = ui?.look === 'dock'
  if (comparing) {
    const leave = (): void => {
      flushSync(() => setComparing(false))
      toCompare.current!.focus()
    }
    return (
      <section className="tasks-screen pods">
        <ScreenHeader title={t('Compare environments')} lead={t('Atril only looks: it changes nothing in your cluster.')} />
        <Compare names={names} cluster={cluster} kept={compared} onKept={onCompared} onBack={leave} />
      </section>
    )
  }
  return (
    <section className="tasks-screen pods">
      <ScreenHeader title={t('Pods')} lead={t('Atril only looks: it changes nothing in your cluster.')}>
        {watched.length > 0 && (
          <label className="pods-why" title={t('What a watched pod says when it goes down is sent to Claude, without what looks like a key.')}>
            <button type="button" role="switch" className="sw" aria-checked={looksInto} aria-labelledby="pods-why" aria-describedby="pods-why-says" onClick={() => turnWhy(!looksInto)} />
            <span id="pods-why">{t('Claude looks into why')}</span>
            <span id="pods-why-says" className="sr-only">
              {t('What a watched pod says when it goes down is sent to Claude, without what looks like a key.')}
            </span>
          </label>
        )}
        {names.length > 0 && (
          <button ref={toCompare} type="button" className="btn" onClick={() => setComparing(true)}>
            {t('Compare')}
          </button>
        )}
        {names.length > 1 && (
          <select aria-label={t('Cluster')} value={cluster} onChange={(e) => choose(e.target.value)}>
            {!cluster && <option value="">{t('Choose a cluster')}</option>}
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        )}
      </ScreenHeader>
      {trouble && <Trouble of={trouble} cluster={cluster} onAgain={again} />}
      {refused && <Problem what={t('It could not be kept.')} detail={refused} />}
      {trouble && mine && <p className="m">{t('These are from {when}.', { when: new Date(mine.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) })}</p>}
      {!trouble && !mine && <p className="m" role="status">{!all || cluster ? t('Reading…') : t('Choose above which cluster to look at.')}</p>}
      {mine?.only && <p className="m">{t('Your user only sees its own namespace.')}</p>}
      {mine && pods.length === 0 && <p className="m">{t('There are no pods here.')}</p>}
      {dock && (spaces.length > 0 || gone.length > 0 || searching) && (
        <Services services={servicesOf(cluster, pods, bare, deploying, isOn)} gone={gone} unseen={(ns) => !mine || (mine.only && !pods.some((p) => p.ns === ns))} open={pod} isOn={isOn} onTurn={turn} onPod={(p) => pick(idOf(p))} listing={listing} onListing={setListing}>
          {under}
        </Services>
      )}
      {!dock && (spaces.length > 0 || gone.length > 0 || searching) && (
        <div className="pods-in">
          <div>
            {spaces.map(({ ns, pods: here, down, bare, deploying }) => {
              const shown = here.filter((p) => SHOWN.includes(p.state) || (p.state === 'well' && inSight.some((x) => same(x, thing(p)))))
              const rest = here.filter((p) => !shown.includes(p))
              const well = rest.filter((p) => p.state === 'well').length
              const finished = rest.length - well
              const unfolded = open.has(ns)
              const unseen = !mine || (mine.only && here.length === 0)
              return (
                <section key={ns} aria-label={ns}>
                  <h2>
                    {ns} <small>{unseen ? '' : down === 1 ? t('1 down of {n}', { n: here.length }) : down > 0 ? t('{down} down of {n}', { down, n: here.length }) : here.length === 1 ? t('1 pod') : t('{n} pods', { n: here.length })}</small>
                  </h2>
                  {deploying.length > 0 && <Rollouts of={deploying} onOpen={opener} />}
                  <ul>
                    {/* One list: a row that changes place keeps the focus. */}
                    {[
                      ...shown.map(row),
                      ...bare.map((x) => empty(x, unseen ? t('It cannot be seen from here') : t('No pods'))),
                      rest.length > 0 && (
                        <li key=" rest">
                          <button
                            type="button"
                            className="pods-rest"
                            aria-expanded={unfolded}
                            onClick={() => setOpen((o) => new Set(unfolded ? [...o].filter((x) => x !== ns) : [...o, ns]))}
                          >
                            {[well > 0 && t('{n} well', { n: well }), finished === 1 ? t('1 finished') : finished > 1 && t('{n} finished', { n: finished })].filter(Boolean).join(' · ')}
                          </button>
                        </li>
                      ),
                      ...(unfolded ? rest.map(row) : [])
                    ]}
                  </ul>
                </section>
              )
            })}
            {gone.length > 0 && (
              <section aria-label={t('Clusters that are gone')}>
                <h2>{t('Clusters that are gone')}</h2>
                <ul>{gone.map((x) => empty(x, `${x.ns} · ${x.cluster}`))}</ul>
              </section>
            )}
          </div>
          {under}
        </div>
      )}
    </section>
  )
}

/** By what is worse, then by name. */
function sorted(pods: Pod[]): Pod[] {
  const at = (p: Pod): number => (SHOWN.indexOf(p.state) + SHOWN.length + 1) % (SHOWN.length + 1)
  return [...pods].sort((a, b) => at(a) - at(b) || a.ns.localeCompare(b.ns) || a.name.localeCompare(b.name))
}
