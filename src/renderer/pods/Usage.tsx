import { useEffect, useRef, useState } from 'react'
import type { PodMeasure, PodUsage, PodState } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT } from '../ui'

const GAP_MS = 3 * 60_000
const NEAR = 0.9
const [WIDE, HIGH] = [300, 64]

type Container = PodUsage['containers'][number]
function clock(locale: string, ms: number): string {
  return new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}
function lastOf(c: Container): PodMeasure {
  return c.measures.at(-1)!
}

/** P71: the one nearest to its memory limit; with no limits, the one that uses most memory. */
export function nearest(all: Container[]): Container | undefined {
  const part = (c: Container): number => (c.memory ? lastOf(c)[2] / c.memory : -1)
  return [...all].sort((a, b) => part(b) - part(a) || lastOf(b)[2] - lastOf(a)[2])[0]
}

interface Point {
  at: number
  n: number
}
/** Where a moment falls from side to side; one alone is now, at the right. */
function across(points: Point[], at: number): string {
  const [from, to] = [points[0]!.at, points.at(-1)!.at]
  return (to === from ? WIDE : ((at - from) / (to - from)) * WIDE).toFixed(1)
}
function up(n: number, top: number): string {
  return (HIGH - (n / top) * HIGH).toFixed(1)
}

/** P69: one stroke for each run of measures with no gap; one alone is a point. */
export function strokes(points: Point[], top: number): string {
  return points.map(({ at, n }, i) => `${i > 0 && at - points[i - 1]!.at <= GAP_MS ? 'L' : 'M'}${across(points, at)} ${up(n, top)}h0`).join('')
}

function Chart({ name, points, limit, write, near, sure }: { name: string; points: Point[]; limit?: number | undefined; write: (n: number) => string; near?: boolean; /** Whether it has a limit could be read. */ sure: boolean }) {
  const t = useT()
  const locale = useLocale()
  /** P70: the measure looked at; none is the present one. */
  const [looked, setLooked] = useState<number | null>(null)
  const last = points.at(-1)!
  const most = Math.max(...points.map((p) => p.n))
  const top = Math.max(limit ?? 0, most) || 1
  const old = Date.now() - last.at > GAP_MS
  const at = points.find((p) => p.at === looked)
  const shown = at ?? last
  const under = (part: number): void => {
    const when = points[0]!.at + part * (last.at - points[0]!.at)
    setLooked(points.reduce((a, b) => (Math.abs(b.at - when) < Math.abs(a.at - when) ? b : a)).at)
  }
  const alarm = near === true && !old
  return (
    <div className={alarm ? 'pod-chart near' : 'pod-chart'}>
      <p>
        <b>{name}</b> <span>{write(shown.n)}</span>{' '}
        <small>{[limit ? t('of {limit} · {n} %', { limit: write(limit), n: Math.round((shown.n / limit) * 100) }) : sure && t('no limit'), at ? clock(locale, at.at) : old && ago(t, last.at / 1000, Date.now())].filter(Boolean).join(' · ')}</small>
      </p>
      {alarm && <p className="alarm">{t('It is about to run out of memory.')}</p>}
      <div
        className="pod-plot"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          under((e.clientX - box.left) / box.width)
        }}
        onPointerLeave={() => setLooked(null)}
      >
        <svg viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="none" aria-hidden="true">
          {limit !== undefined && <path className="limit" d={`M0 ${up(limit, top)}H${WIDE}`} />}
          <path d={strokes(points, top)} />
          {at && <path className="at" d={`M${across(points, at.at)} 0V${HIGH}`} />}
        </svg>
        <input
          type="range"
          min={0}
          max={points.length - 1}
          value={points.indexOf(shown)}
          aria-label={[name, t('highest {n}', { n: write(most) }), limit ? t('limit {n}', { n: write(limit) }) : sure && t('no limit')].filter(Boolean).join(', ')}
          aria-valuetext={`${clock(locale, shown.at)}, ${write(shown.n)}`}
          onChange={(e) => setLooked(points[Number(e.target.value)]!.at)}
          onBlur={() => setLooked(null)}
        />
      </div>
    </div>
  )
}

/** P68, P72: what a pod uses, asked for again with each `tick`. Mounted for one pod. */
export function Usage({ cluster, ns, name, state, tick }: { cluster: string; ns: string; name: string; state: PodState; tick: number }) {
  const t = useT()
  const locale = useLocale()
  const [got, setGot] = useState<PodUsage | null>(null)
  const [picked, setPicked] = useState('')
  const busy = useRef(false)
  useEffect(() => {
    if (busy.current) return
    busy.current = true
    void window.atril.pods
      .usage(cluster, ns, name)
      .catch((e: unknown): PodUsage => ({ containers: [], wrong: { why: 'other', detail: rejection(e) } }))
      .then((u) => {
        busy.current = false
        // One that failed whole does not take away what was there.
        setGot((was) => (u.wrong && u.containers.length === 0 && was ? { ...was, wrong: u.wrong } : u))
      })
  }, [cluster, ns, name, tick])
  if (!got) return null
  const { containers, wrong } = got
  const c = containers.find((x) => x.name === picked) ?? nearest(containers)
  if (!c && !wrong && (state === 'down' || state === 'finished')) return null
  const memory = (n: number): string => {
    const [unit, by, digits] = n >= 2 ** 30 ? (['Gi', 2 ** 30, 1] as const) : (['Mi', 2 ** 20, 0] as const)
    return `${(n / by).toLocaleString(locale, { maximumFractionDigits: digits })} ${unit}`
  }
  const cpu = (n: number): string => {
    const whole = (n / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })
    return n < 1000 ? `${n} m` : whole === '1' ? t('1 core') : t('{n} cores', { n: whole })
  }
  return (
    <div role="group" className="pod-usage" aria-label={t('What it uses')}>
      <h3>
        {t('What it uses')}
        {containers.length > 1 && c && (
          <select aria-label={t('Container')} value={c.name} onChange={(e) => setPicked(e.target.value)}>
            {containers.map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </select>
        )}
      </h3>
      {wrong?.why === 'none' && <p className="m">{t('This cluster does not measure what its pods use.')}</p>}
      {wrong?.why === 'not-allowed' && <p className="m">{t('Your user may not see what the pods use.')}</p>}
      {wrong?.why === 'other' && <Problem what={t('What it uses could not be read.')} detail={wrong.detail} />}
      {!c && !wrong && <p className="m">{t('There are no measures yet.')}</p>}
      {c && (
        <>
          <Chart name={t('Memory')} points={c.measures.map(([at, , n]) => ({ at, n }))} limit={c.memory} sure={wrong?.why !== 'other'} write={memory} near={lastOf(c)[2] >= (c.memory ?? Infinity) * NEAR} />
          <Chart name="CPU" points={c.measures.map(([at, n]) => ({ at, n }))} limit={c.cpu} sure={wrong?.why !== 'other'} write={cpu} />
          <p className="m">{t('Measured since {when}.', { when: clock(locale, c.measures[0]![0]) })}</p>
        </>
      )}
    </div>
  )
}
