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
  screens: QaScreen[]
  /** Which screen is asked for its picture. */
  turn: number
  /** The report's `at` when this run was first seen, and the last one read. */
  base?: number
  at?: number
  changed: boolean
  done: number
  passed: number
  total: number
  /** Its pane is gone. */
  dead: boolean
  /** How it ended is not said any more. */
  gone: boolean
  was?: AgentState
}

const over = (r: Run): boolean => r.dead || (r.changed && r.total > 0 && r.done === r.total)

function counted(r: Run, report: QaReport): Run {
  const base = r.base ?? report.at
  const found = report.criteria.map((c) => report.entries.find((e) => e.id === c.id)?.status)
  return {
    ...r,
    base,
    at: report.at,
    changed: r.changed || report.at !== base,
    done: found.filter(Boolean).length,
    passed: found.filter((s) => s === 'pass').length,
    total: found.length,
    gone: r.gone && report.at === r.at
  }
}

/** W1833: kept by App, so that it outlives the screen. */
export function newQaSeen() {
  const runs = new Map<string, Run>()
  /** The works pressed on Batuta, the last one first. */
  let pressed: string[] = []
  let version = 0
  const heard = new Set<() => void>()
  const say = (): void => {
    version++
    heard.forEach((tell) => tell())
  }
  return {
    runs,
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
export function Testing({ w, state }: { w: WorkspaceView; state: AgentState }) {
  const t = useT()
  const { seen, order, open } = useContext(QaOnBatuta)
  const version = useSyncExternalStore(seen.subscribe, seen.version)
  const [pictures, setPictures] = useState<{ run: string; of: Partial<Record<QaPlatform, string>> }>()
  const { id } = w

  const ask = useEffectEvent(async (here: () => boolean): Promise<void> => {
    const had = seen.runs.get(id)
    const device = had && seen.picked(order) === id ? had.screens[had.turn % had.screens.length]?.platform : undefined
    const now: QaLive | null | undefined = await window.atril.qa.live(id, device ?? 'none').catch(() => undefined)
    if (now === undefined) return
    const report = (): Promise<QaReport | null> => window.atril.qa.report(id).catch(() => null)
    let run = seen.runs.get(id)
    if (now === null) {
      if (!run || run.dead || !here()) return
      // It may have been rewritten since it was last read.
      const last = await report()
      return seen.put(id, { ...(last ? counted(run, last) : run), dead: true })
    }
    // A dead pane does not come back: tmux gives its id again after a restart.
    if (!run || run.dead || run.id !== now.run) run = { id: now.run, screens: [], turn: 0, changed: false, done: 0, passed: 0, total: 0, dead: false, gone: false }
    const src = now.screens.find((s) => s.platform === device)?.src
    seen.put(id, { ...run, screens: now.screens.map(({ platform, device }) => ({ platform, device })), turn: run.turn + (device && !src && had?.id === run.id ? 1 : 0) })
    if (!here()) return
    if (src) setPictures((was) => ({ run: now.run, of: { ...(was?.run === now.run && was.of), [device!]: src } }))
    const read = await report()
    if (read) seen.put(id, counted(seen.runs.get(id)!, read))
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

  // W1829: how it ended goes when the agent goes back to work.
  // ponytail: a turn that starts and ends while Batuta is away is not seen.
  useEffect(() => {
    const run = seen.runs.get(id)
    if (run && run.was !== state) seen.put(id, { ...run, was: state, gone: run.gone || (over(run) && state === 'working') })
  }, [seen, id, state, version])

  const run = seen.runs.get(id)
  if (!run || (over(run) && (!run.changed || run.total === 0 || run.gone))) return null
  const failed = run.total - run.passed
  const words = over(run)
    ? [failed === 0 ? (run.total === 1 ? t('QA passed · 1 check') : t('QA passed · {n} checks', { n: run.total })) : failed === 1 ? t('QA: 1 does not pass') : t('QA: {n} do not pass', { n: failed })]
    : [t('Testing'), ...run.screens.map(deviceOf), ...(run.changed ? [t('{n} of {m}', { n: run.done, m: run.total })] : [])]
  const picked = !over(run) && seen.picked(order) === id
  const src = pictures?.run === run.id ? pictures.of[run.screens[run.turn % run.screens.length]!.platform] : undefined
  const press = (): void => {
    seen.press([id])
    open(id)
  }
  return (
    <button type="button" className={over(run) ? `bt-qa ${failed === 0 ? 'pass' : 'fail'}` : 'bt-qa'} aria-label={[nameOf(w), ...words].join(' ')} onClick={press}>
      {picked && (src ? <img src={src} alt="" draggable={false} /> : <span className="bt-qa-wait">{t('Starting up…')}</span>)}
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
