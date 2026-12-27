import { useCallback, useContext, useId, useRef, useState, type ReactNode } from 'react'
import type { MrItem } from '../../preload/api'
import type { PhoneMrs } from '../../preload/phone'
import { Icon } from '../components/Icon'
import { ago } from '../flow/ActivityFeed'
import { levelName } from '../mr/Criticality'
import { criticalityOf, groupsOf, type GroupId } from '../mr/groups'
import { useT } from '../ui'
import { MacContext, whyNot, type Mac } from './mac'
import { Group } from './Phone'
import { useFresh, useStill } from './screen'

export interface MrsRead {
  got: PhoneMrs | null
  /** When it was read; 0, never. */
  at: number
  reading: boolean
  failed: object | null
  read: () => Promise<void>
}

/** PH27: the list, kept while one of it is open; `on` while it is what is seen. */
export function useMrs(ask: Mac['ask'], on: boolean): MrsRead {
  const [{ got, at, failed }, setSeen] = useState<{ got: PhoneMrs | null; at: number; failed: object | null }>({ got: null, at: 0, failed: null })
  const [reading, setReading] = useState(false)
  const busy = useRef(false)
  const read = useCallback(async (): Promise<void> => {
    if (busy.current) return
    busy.current = true
    setReading(true)
    const r = await ask<PhoneMrs>('mrs')
    busy.current = false
    setReading(false)
    // One that is being scored again keeps the score it had.
    setSeen((was) => ('ok' in r ? { got: { ...r.ok, scores: { ...was.got?.scores, ...r.ok.scores } }, at: Date.now(), failed: null } : { ...was, failed: r }))
  }, [ask])
  useFresh(on, at, () => void read())
  return { got, at, reading, failed, read }
}

export function Look({ busy, onLook }: { busy: boolean; onLook: () => void }) {
  const t = useT()
  return (
    <button type="button" className="ph-round" aria-label={t('Check again')} disabled={busy} onClick={onLook}>
      <Icon name="reload" size={20} />
    </button>
  )
}

/** PH26. */
export function Mrs({ mrs: { got, at, reading, failed, read }, bar, onOpen }: { mrs: MrsRead; bar: ReactNode; onOpen: (mr: { row: MrItem; review: boolean }) => void }) {
  const t = useT()
  const { lost } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const titles: Record<GroupId, string> = { you: t('Your turn@@mr'), others: t('Waiting for others'), ready: t('Ready to merge'), following: t('Following') }
  const groups = got ? groupsOf(got.lists, got.scores).filter((g) => g.rows.length > 0) : []
  return (
    <>
      <header className="ph-top ph-row">
        <h1>{t('MR')}</h1>
        <Look busy={reading} onLook={() => void read()} />
      </header>
      {lost(at)}
      <main ref={box} onClickCapture={still}>
        {failed && (
          <p role="alert" className="ph-lost">
            {whyNot(t, failed, t('Your Mac did not answer. Try again.'))}
          </p>
        )}
        {got?.lists.errors.map((e) => (
          <p key={e.forge} role="alert" className="ph-lost">
            {e.error}
          </p>
        ))}
        {!got && reading && <p className="ph-none">{t('Reading…')}</p>}
        {got && !groups.length && !got.lists.errors.length && <p className="ph-none">{got.lists.connected.length ? t('There is no open MR.') : t('Connect GitHub or GitLab in Settings, on your Mac.')}</p>}
        {groups.map(({ id, rows }) => (
          <Group key={id} name={titles[id]}>
            {rows.map((m) => (
              <Row key={m.url} m={m} level={id === 'following' ? null : criticalityOf(got!.scores[m.url])} onOpen={() => onOpen({ row: m, review: got!.lists.review.includes(m) })} />
            ))}
          </Group>
        ))}
      </main>
      {bar}
    </>
  )
}

/** `level` null: one that is only followed, of which nothing is asked (M70). */
function Row({ m, level, onOpen }: { m: MrItem; level: ReturnType<typeof criticalityOf> | null; onOpen: () => void }) {
  const t = useT()
  const id = useId()
  const facts =
    level === null
      ? []
      : [level ? levelName(t)[level] : t('Not scored'), m.ci === 'fail' && t('CI is failing'), m.conflict && t('In conflict'), m.waiting && (m.waiting === 1 ? t('1 thread waits for you') : t('{n} threads wait for you', { n: m.waiting }))]
  return (
    <article className="ph-work" aria-labelledby={id}>
      <h3>
        <button type="button" id={id} className="ph-open" onClick={onOpen}>
          {m.title}
        </button>
        <small>{ago(t, Date.parse(m.updatedAt) / 1000, Date.now())}</small>
      </h3>
      <p className="ph-of">{[m.project, ...facts].filter(Boolean).join(' · ')}</p>
    </article>
  )
}
