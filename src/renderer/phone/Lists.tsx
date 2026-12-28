import { useContext, useEffect, useRef, type ReactNode } from 'react'
import type { MrItem, QaEntry } from '../../preload/api'
import type { Column } from '../../preload/columns'
import type { PhoneNotice, PhonePods, PhoneTests, PhoneWork } from '../../preload/phone'
import { ago } from '../flow/ActivityFeed'
import { platformLabel } from '../qa/kinds'
import { useT } from '../ui'
import { Back } from './Back'
import { Failed } from './Changes'
import { MacContext } from './mac'
import type { MoreRead } from './More'
import type { MrsRead } from './Mrs'
import { Group } from './Phone'
import { useStill, type List as Which } from './screen'
import { useList } from './Search'

interface Props {
  works: PhoneWork[]
  more: MoreRead
  mrs: MrsRead
  onOpen: (work: string) => void
  onMr: (mr: { row: MrItem; review: boolean }) => void
}

/** PH66: what is behind each row of «More». */
export function List({ which, ...on }: { which: Which } & Props) {
  return which === 'notices' ? <Notices {...on} /> : which === 'pods' ? <Pods /> : which === 'tests' ? <Tests /> : <Board {...on} />
}

function Frame({ title, under, why, reading, none, onAgain, children }: { title: string; under?: string; why: string; reading: boolean; none: boolean; onAgain: () => void; children: ReactNode }) {
  const t = useT()
  const { lost } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{title}</h1>
          {under && <p>{under}</p>}
        </div>
      </header>
      {lost()}
      <main ref={box} className="ph-lists" onClickCapture={still}>
        {why ? <Failed why={why} onAgain={onAgain} /> : reading ? <p className="ph-none">{t('Reading…')}</p> : none ? <p className="ph-none">{t('Nothing here')}</p> : children}
      </main>
    </div>
  )
}

function Name({ name, onOpen }: { name: string; onOpen: (() => void) | undefined }) {
  return onOpen ? (
    <button type="button" className="ph-open" onClick={onOpen}>
      {name}
    </button>
  ) : (
    <span>{name}</span>
  )
}

function Notices({ works, more: { read: recount }, mrs, onOpen, onMr }: Props) {
  const t = useT()
  const { ask } = useContext(MacContext)
  const { got, why, read } = useList<PhoneNotice[]>('notices')
  const all = Array.isArray(got) ? got : []
  const unread = useRef<string[]>(undefined)
  unread.current = all.filter((n) => !n.read).map((n) => n.id)
  useEffect(
    () => () => {
      if (unread.current!.length) void ask('read-notices', unread.current).then(recount)
    },
    [ask, recount]
  )
  const leads = ({ work, mr }: PhoneNotice): (() => void) | undefined => {
    if (works.some((w) => w.id === work)) return () => onOpen(work!)
    const lists = mrs.got?.lists
    const row = lists && [...lists.mine, ...lists.review, ...lists.following].find((m) => m.url === mr)
    return row && (() => onMr({ row, review: lists.review.includes(row) }))
  }
  return (
    <Frame title={t('Notices')} why={why} reading={!got} none={!all.length} onAgain={read}>
      {all.map((n) => (
        <article key={n.id} className={n.read ? 'ph-work' : 'ph-work new'}>
          <h3>
            <Name name={n.words} onOpen={leads(n)} />
            {!n.read && <i className="ph-only">{t('unread')}</i>}
            <small>{ago(t, n.at / 1000, Date.now())}</small>
          </h3>
          <p className="ph-of">{[n.tag, n.detail].filter(Boolean).join(' · ')}</p>
        </article>
      ))}
    </Frame>
  )
}

function Pods() {
  const t = useT()
  const { got, why, read } = useList<PhonePods>('pods')
  const seen = got && 'pods' in got ? got : undefined
  const pods = (seen?.pods ?? []).toSorted((a, b) => a.ns.localeCompare(b.ns) || a.name.localeCompare(b.name))
  const down = pods.filter((p) => p.state === 'down')
  const rest = pods.filter((p) => p.state !== 'down')
  const row = (p: (typeof pods)[number], ns?: string) => (
    <article key={`${p.ns}/${p.name}`} className={p.state === 'down' ? 'ph-work bad' : 'ph-work'}>
      <h3>
        <span>{p.name}</span>
      </h3>
      <p className="ph-of">{[ns, p.words, p.restarts > 0 && (p.restarts === 1 ? t('1 restart') : t('{n} restarts', { n: p.restarts }))].filter(Boolean).join(' · ')}</p>
    </article>
  )
  return (
    <Frame title={t('Pods')} under={seen?.cluster} why={why} reading={!got} none={!!seen && !pods.length} onAgain={read}>
      {got && 'none' in got && <p className="ph-none">{got.none}</p>}
      {down.length > 0 && <Group name={t('Down@@pods')}>{down.map((p) => row(p, p.ns))}</Group>}
      {[...new Set(rest.map((p) => p.ns))].map((ns) => (
        <Group key={ns} name={ns}>
          <div className="ph-list ph-tight">{rest.filter((p) => p.ns === ns).map((p) => row(p))}</div>
        </Group>
      ))}
    </Frame>
  )
}

function Tests() {
  const t = useT()
  const { got, why, read } = useList<PhoneTests[]>('tests')
  const fails = (w: PhoneTests): number => Number(w.entries.some((e) => e.status === 'fail'))
  const all = (Array.isArray(got) ? got : []).toSorted((a, b) => fails(b) - fails(a))
  const how: Record<QaEntry['status'], string> = { pass: t('Passing'), fail: t('Failing'), untested: t('Untested') }
  return (
    <Frame title={t('Tests')} why={why} reading={!got} none={!all.length} onAgain={read}>
      {all.map((w) => (
        <Group key={w.work} name={w.title}>
          <p className="ph-of">{[w.project, ...w.on.map((p) => platformLabel(t, p))].join(' · ')}</p>
          {w.entries.map((e) => (
            <article key={e.id} className={`ph-work ${e.status}`}>
              <b>{how[e.status]}</b>
              <p>{e.text || e.id}</p>
              {e.note && <p className="ph-of">{e.note}</p>}
            </article>
          ))}
        </Group>
      ))}
    </Frame>
  )
}

function Board({ works, more: { got, read }, onOpen }: Props) {
  const t = useT()
  const board = got.board
  const at = board && 'at' in board ? board.at : {}
  const columns: { id: Column; name: string }[] = [
    { id: 'doing', name: t('In progress@@board') },
    { id: 'test', name: t('Test') },
    { id: 'done', name: t('Completed') }
  ]
  const full = columns.map((c) => ({ ...c, here: works.filter((w) => at[w.id] === c.id) })).filter((c) => c.here.length > 0)
  return (
    <Frame title={t('Board')} why={board && 'why' in board ? board.why : ''} reading={!board} none={!full.length} onAgain={read}>
      {full.map(({ id, name, here }) => (
        <Group key={id} name={name}>
          {here.map((w) => (
            <article key={w.id} className="ph-work">
              <h3>
                <Name name={w.title} onOpen={() => onOpen(w.id)} />
              </h3>
              <p className="ph-of">{w.project}</p>
            </article>
          ))}
        </Group>
      ))}
    </Frame>
  )
}
