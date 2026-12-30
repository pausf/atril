import { createContext, useContext, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import type { AgentState, QaLive, QaPlatform, QaReport, QaScreen, WorkspaceView } from '../../preload/api'
import { nameOf as deviceOf } from '../chat/Live'
import { nameOf } from '../projects'
import { useT } from '../ui'

const PICKED_MS = 3000
const OTHER_MS = 5000
/** A question of before this card was here is still out. */
const BUSY_MS = 500

/** What is known of one run of a work's QA. */
interface Run {
  id: string
  since: number
  screens: QaScreen[]
  /** Which screen is asked for its picture. */
  turn: number
  /** The `at` of the last report read. */
  at: number
  done: number
  passed: number
  total: number
  /** Its pane is gone. */
  dead: boolean
}

/** W1828: written after the run began. */
const own = (r: Run): boolean => r.at >= r.since
const over = (r: Run): boolean => r.dead || (own(r) && r.total > 0 && r.done === r.total)

function counted(r: Run, report: QaReport | null): Run {
  if (!report) return r
  const found = report.criteria.map((c) => report.entries.find((e) => e.id === c.id)?.status)
  return { ...r, at: report.at, done: found.filter((s) => s === 'pass' || s === 'fail').length, passed: found.filter((s) => s === 'pass').length, total: found.length }
}

/** W1833: kept by App, so that it outlives the screen. */
export function newQaSeen() {
  const runs = new Map<string, Run>()
  /** The works pressed on Batuta, the last one first. */
  let pressed: string[] = []
  const states = new Map<string, AgentState>()
  /** When each agent last went back to work. */
  const back = new Map<string, number>()
  let version = 0
  const heard = new Set<() => void>()
  const say = (): void => {
    version++
    heard.forEach((tell) => tell())
  }
  return {
    runs,
    back,
    /** W1829: told on every screen; the first state seen of a work is no change. */
    states(now: Record<string, AgentState>): void {
      for (const [id, state] of Object.entries(now)) {
        const was = states.get(id)
        states.set(id, state)
        if (was === undefined || was === 'working' || state !== 'working') continue
        back.set(id, Date.now())
        say()
      }
    },
    asking: new Set<string>(),
    version: (): number => version,
    subscribe(tell: () => void): () => void {
      heard.add(tell)
      return () => void heard.delete(tell)
    },
    put(id: string, run: Run): void {
      if (JSON.stringify(run) === JSON.stringify(runs.get(id))) return
      runs.set(id, run)
      say()
    },
    press(ids: string[]): void {
      pressed = [...ids, ...pressed.filter((id) => !ids.includes(id))]
      say()
    },
    /** W1830: the one work whose device is seen. */
    picked(order: string[]): string | undefined {
      const tested = (id: string): boolean => runs.has(id) && !over(runs.get(id)!)
      return pressed.find((id) => order.includes(id) && tested(id)) ?? order.find(tested)
    }
  }
}

export const QaOnBatuta = createContext<{
  seen: ReturnType<typeof newQaSeen>
  /** The works on Batuta, in its order. */
  order: string[]
  open: (id: string) => void
}>({ seen: newQaSeen(), order: [], open: () => undefined })

/** W1828–W1831: the QA of one work, inside its card. */
export function Testing({ w }: { w: WorkspaceView }) {
  const t = useT()
  const { seen, order, open } = useContext(QaOnBatuta)
  useSyncExternalStore(seen.subscribe, seen.version)
  const [pictures, setPictures] = useState<{ run: string; of: Partial<Record<QaPlatform, string>> }>()
  const { id } = w

  const ask = useEffectEvent(async (here: () => boolean): Promise<void> => {
    const had = seen.runs.get(id)
    const device = had && seen.picked(order) === id ? had.screens[had.turn % had.screens.length]?.platform : undefined
    const now: QaLive | null | undefined = await window.atril.qa.live(id, device ?? 'none').catch(() => undefined)
    if (now === undefined || !here()) return
    const run = seen.runs.get(id)
    if (now === null && (!run || run.dead)) return
    // Read once more when its pane goes: it may have been rewritten since.
    const report = await window.atril.qa.report(id).catch(() => null)
    if (now === null) return seen.put(id, { ...counted(run!, report), dead: true })
    const same = run?.id === now.run && run.since === now.since
    const next: Run = same ? run : { id: now.run, since: now.since, screens: [], turn: 0, at: 0, done: 0, passed: 0, total: 0, dead: false }
    const src = now.screens.find((s) => s.platform === device)?.src
    seen.put(id, counted({ ...next, dead: false, screens: now.screens.map(({ platform, device }) => ({ platform, device })), turn: next.turn + (same && device && !src ? 1 : 0) }, report))
    if (src) setPictures((was) => ({ run: now.run, of: { ...(was?.run === now.run && was.of), [device!]: src } }))
  })
  const delay = useEffectEvent((): number => (seen.picked(order) === id ? PICKED_MS : OTHER_MS))

  useEffect(() => {
    let here = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = async (): Promise<void> => {
      const busy = seen.asking.has(id)
      if (!busy && !document.hidden) {
        seen.asking.add(id)
        await ask(() => here).finally(() => seen.asking.delete(id))
      }
      if (here) timer = setTimeout(() => void tick(), busy ? BUSY_MS : delay())
    }
    void tick()
    return () => {
      here = false
      clearTimeout(timer)
    }
  }, [seen, id])

  const run = seen.runs.get(id)
  // W1829: how it ended goes once the agent has gone back to work.
  if (!run || (over(run) && (!own(run) || run.total === 0 || (seen.back.get(id) ?? 0) > run.at))) return null
  const failed = run.total - run.passed
  const words = over(run)
    ? [failed === 0 ? (run.total === 1 ? t('QA passed · 1 check') : t('QA passed · {n} checks', { n: run.total })) : failed === 1 ? t('QA: 1 does not pass') : t('QA: {n} do not pass', { n: failed })]
    : [t('Testing'), ...run.screens.map(deviceOf), ...(own(run) ? [t('{n} of {m}', { n: run.done, m: run.total })] : [])]
  const picked = !over(run) && seen.picked(order) === id
  const src = pictures?.run === run.id ? pictures.of[run.screens[run.turn % run.screens.length]!.platform] : undefined
  const waiting = picked && !src ? t('Starting up…') : null
  const press = (): void => {
    seen.press([id])
    open(id)
  }
  return (
    <button type="button" className={over(run) ? `bt-qa ${failed === 0 ? 'pass' : 'fail'}` : 'bt-qa'} aria-label={[nameOf(w), ...(waiting ? [waiting] : []), ...words].join(' ')} onClick={press}>
      {waiting && <span className="bt-qa-wait">{waiting}</span>}
      {picked && src && <img src={src} alt="" draggable={false} />}
      <span className="bt-qa-side">
        {words.map((line, i) => (
          <span className="bt-qa-words" key={i}>
            {line}
          </span>
        ))}
      </span>
    </button>
  )
}
