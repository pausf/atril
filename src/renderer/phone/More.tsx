import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { UsageWindow } from '../../preload/api'
import type { Part, PhoneMore, PhonePodCount } from '../../preload/phone'
import { Icon, type IconName } from '../components/Icon'
import { ago } from '../flow/ActivityFeed'
import { leftOf, resetLabel } from '../quota'
import { useLocale, useT } from '../ui'
import { MacContext, type Mac } from './mac'
import { useStill, type List } from './screen'

/** PH64: the Mac runs kubectl for it: not at each look at the works. */
const EVERY = 30_000

/** What is known up to now. */
export type MoreSeen = Partial<PhoneMore> & { pods?: PhonePodCount }
export interface MoreRead {
  got: MoreSeen
  /** Again at once, if it is what is seen. */
  read: () => void
}
/** Asked for while «More» is seen, and the board, that has its columns from it; `at`, when the Mac last answered. */
export function useMore(ask: Mac['ask'], on: boolean, list: List | undefined, at: number): MoreRead {
  const [got, setGot] = useState<PhoneMore>()
  const [pods, setPods] = useState<PhonePodCount>()
  const again = useRef(() => {})
  const missed = useRef(false)
  const needed = on && (!list || list === 'board')
  useEffect(() => {
    if (!needed) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let busy = false
    let more = false
    let live = true
    const look = async (): Promise<void> => {
      if (busy || document.hidden) return
      clearTimeout(timer)
      busy = true
      if (!list) void ask<PhonePodCount>('pods-count').then((r) => live && 'ok' in r && setPods(r.ok))
      const r = await ask<PhoneMore>('more')
      busy = false
      if (!live) return
      missed.current = 'silent' in r
      if ('ok' in r) setGot(r.ok)
      if (more) {
        more = false
        return look()
      }
      timer = setTimeout(() => void look(), EVERY)
    }
    const back = (): void => void look()
    again.current = () => {
      // What is on its way may be of before.
      more = busy
      back()
    }
    back()
    document.addEventListener('visibilitychange', back)
    return () => {
      live = false
      clearTimeout(timer)
      again.current = () => {}
      document.removeEventListener('visibilitychange', back)
    }
  }, [ask, needed, list])
  useEffect(() => {
    if (missed.current) again.current()
  }, [at])
  return { got: { ...got, ...(pods && { pods }) }, read: useCallback(() => again.current(), []) }
}

interface Says {
  words: string
  /** Beside it, in red when `bad`. */
  mark?: string
  bad?: boolean
  /** There is nothing to open. */
  shut?: boolean
}
function Row<R extends object>({ icon, name, part, says, onOpen }: { icon: IconName; name: string; part: Part<R> | undefined; says: (got: R) => Says; onOpen: () => void }) {
  const t = useT()
  const { words, mark, bad, shut }: Says = !part ? { words: t('Reading…') } : 'why' in part ? { words: part.why } : says(part)
  return (
    <Line icon={icon} name={shut ? name : <button type="button" className="ph-open" onClick={onOpen}>{name}</button>}>
      <p>{words}</p>
      {mark && <p className={bad ? 'ph-bad' : undefined}>{mark}</p>}
    </Line>
  )
}
function Line({ icon, name, children }: { icon: IconName; name: ReactNode; children: ReactNode }) {
  return (
    <li>
      <i>
        <Icon name={icon} size={22} />
      </i>
      <h3>{name}</h3>
      {children}
    </li>
  )
}

/** PH64. */
export function More({ more, bar, onSearch, onList }: { more: MoreSeen; bar: ReactNode; onSearch: () => void; onList: (list: List) => void }) {
  const t = useT()
  const { lost, on } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  return (
    <>
      <header className="ph-top ph-row">
        <h1>{t('More')}</h1>
        <button type="button" className="ph-round" aria-label={t('Search')} onClick={onSearch}>
          <Icon name="find" size={20} />
        </button>
      </header>
      {lost()}
      <main ref={box} onClickCapture={still}>
        <ul className="ph-rows">
          <Row icon="notices" name={t('Notices')} part={more.notices} says={({ unread }) => ({ words: unread ? t('{n} unread', { n: unread }) : t('All read') })} onOpen={() => onList('notices')} />
          <Row
            icon="pods"
            name={t('Pods')}
            part={more.pods}
            says={(p) => ('none' in p ? { words: p.none, shut: true } : { words: t('{n} well', { n: p.well }), mark: p.down === 1 ? t('1 down') : t('{n} down', { n: p.down }), bad: p.down > 0 })}
            onOpen={() => onList('pods')}
          />
          <Row
            icon="qa"
            name={t('Tests')}
            part={more.tests}
            says={({ works, pass, fail }) =>
              works ? { words: pass === 1 ? t('1 passes') : t('{n} pass', { n: pass }), mark: fail === 1 ? t('1 fails') : t('{n} fail', { n: fail }), bad: fail > 0 } : { words: t('Nothing tested yet'), shut: true }
            }
            onOpen={() => onList('tests')}
          />
          <Row
            icon="board"
            name={t('Board')}
            part={more.board}
            says={({ at }) => {
              const count = (column: string): number => Object.values(at).filter((c) => c === column).length
              return { words: t('{n} in progress · {m} in test', { n: count('doing'), m: count('test') }) }
            }}
            onOpen={() => onList('board')}
          />
        </ul>
        <Plan plan={more.plan} />
        <ul className="ph-rows">
          <Line icon="work" name={t('Your Mac')}>
            <p>{on ? t('Connected · Atril open') : on === undefined ? t('Reading…') : t('It does not answer')}</p>
          </Line>
        </ul>
      </main>
      {bar}
    </>
  )
}

function Plan({ plan }: { plan: PhoneMore['plan'] | undefined }) {
  const t = useT()
  const name = t('Your Claude plan')
  return (
    <section className="ph-plan" aria-label={name}>
      <h3>{name}</h3>
      {!plan ? (
        <p>{t('Reading…')}</p>
      ) : 'why' in plan ? (
        <p>{plan.why}</p>
      ) : (
        <>
          <ul>
            <Left name={t('Now@@quota')} of={plan.now} />
            <Left name={t('Week@@quota')} of={plan.week} />
          </ul>
          {plan.since && <p>{t('It is from {when}.', { when: ago(t, plan.since / 1000, Date.now()) })}</p>}
        </>
      )}
    </section>
  )
}

function Left({ name, of }: { name: string; of: UsageWindow }) {
  const t = useT()
  const when = resetLabel(t, useLocale(), of.resetsAt)
  const n = leftOf(of)
  return (
    <li>
      <span>{name}</span>
      <b>{t('{n} % left', { n })}</b>
      <i style={{ width: `${100 - n}%` }} />
      {when && <small>{t('refills {when}', { when })}</small>}
    </li>
  )
}
