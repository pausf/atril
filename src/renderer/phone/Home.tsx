import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { faceOf } from '../../preload/bot-faces'
import type { PhoneBot, PhoneNow, PhoneSubs, PhoneWork } from '../../preload/phone'
import { Drawn } from '../bots/BotFace'
import { Icon } from '../components/Icon'
import { stateWords } from '../components/StateLabel'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { Answer, BotAnswer, Changed } from './Answer'
import { Back } from './Back'
import { MacContext } from './mac'
import { useDraft, useStill, type Side } from './screen'
import { partsWords, stageWords } from './Step'

export const byLatest = (works: PhoneWork[]): PhoneWork[] => works.toSorted((a, b) => b.at - a.at)
const waits = (w: PhoneWork): boolean => w.state === 'needs-you'
/** PH15: landed and not accepted, as the Mac's «To review» (W1454), or finished with nothing to land. One that waits is never asked about here. */
function ready({ state, step, accepted, merged }: PhoneWork): boolean {
  if (merged) return false
  return step?.stage === 'landed' ? !accepted && state !== 'stopped' && state !== 'paused' : state === 'done'
}
const since = (w: PhoneWork): number => w.wait?.since ?? w.at

/** PH49: something that waits for the person. */
export type Waiter = { key: string; work: PhoneWork; bot?: undefined } | { key: string; bot: PhoneBot; work?: undefined }
const botKey = (b: PhoneBot): string => `bot ${b.id}`
export function queueOf(now: PhoneNow | undefined): Waiter[] {
  if (!now) return []
  const works = byLatest(now.works.filter(waits)).sort((a, b) => since(a) - since(b))
  return [...works.map((work) => ({ key: work.id, work })), ...now.bots.filter((b) => b.waits.length > 0).map((bot) => ({ key: botKey(bot), bot }))]
}

interface Props {
  bar: ReactNode
  now: PhoneNow | undefined
  queue: Waiter[]
  coming: boolean
  onSearch: () => void
  onAll: () => void
  onOpen: (id: string, side?: Side) => void
  onBot: (id: string) => void
  onNewBot: () => void
}

/** PH37, PH48: what waits, the bots and the works, in one place. */
export function Home({ bar, now, queue, coming, onSearch, onAll, onOpen, onBot, onNewBot }: Props) {
  const t = useT()
  const { lost } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  /** `calm`: a bot that waited for nothing when it was pressed; set so by the press, and told below. */
  const [held, hold] = useState<{ key: string; calm: boolean } | null>(null)
  const { works = [], bots = [] } = now ?? {}
  const calm = held?.calm ? bots.find((b) => botKey(b) === held.key) : undefined
  const shown: Waiter | undefined = queue.find((w) => w.key === held?.key) ?? (calm ? { key: botKey(calm), bot: calm } : queue[0])
  const resting = !!shown && !queue.includes(shown)
  // What is in sight stays there, whatever begins to wait meanwhile.
  useEffect(() => {
    if (shown?.key !== held?.key || (held && held.calm !== resting)) hold(shown ? { key: shown.key, calm: resting } : null)
  }, [shown, held, resting])
  const running = works.filter((w) => w.state === 'working' && !w.merged).reduce((n, w) => n + (w.subs?.running ?? 0), 0)
  const place = (w: PhoneWork): number => (ready(w) ? 0 : w.state === 'working' && !w.merged ? 1 : 2)
  const rest = byLatest(works.filter((w) => !waits(w))).sort((a, b) => place(a) - place(b))
  const count = (n: number, one: string, many: string): string | false => n > 0 && (n === 1 ? one : many)
  return (
    <>
      <header className="ph-top">
        <div>
          <h1>{queue.length === 0 ? (works.length + bots.length > 0 ? t('All up to date') : t('Works')) : queue.length === 1 ? t('1 waits for you') : t('{n} wait for you', { n: queue.length })}</h1>
          <p>
            {[count(works.length, t('1 work'), t('{n} works', { n: works.length })), count(running, t('1 subagent'), t('{n} subagents', { n: running })), count(bots.length, t('1 bot'), t('{n} bots', { n: bots.length }))].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button type="button" className="ph-round" aria-label={t('Search')} onClick={onSearch}>
          <Icon name="find" size={20} />
        </button>
      </header>
      {lost()}
      <main ref={box} onClickCapture={still}>
        {now && <Install />}
        {coming && <p className="ph-none">{t('Reading…')}</p>}
        <Faces queue={queue} bots={bots} onNew={now?.asks && onNewBot} shown={shown} onPress={(key) => hold(key === held?.key ? null : { key, calm: true })} onAll={onAll} />
        {shown && <Balloon key={shown.key} waiter={shown} at={queue.indexOf(shown)} of={queue.length} onOpen={onOpen} onBot={onBot} />}
        {now && works.length === 0 && <p className="ph-none">{t('There are no works yet.')}</p>}
        {rest.length > 0 && (
          <section className="ph-list" aria-label={t('Works')}>
            {rest.map((w) => (
              <Work key={w.id} work={w} onOpen={() => onOpen(w.id)} onChanges={() => onOpen(w.id, 'changes')} />
            ))}
          </section>
        )}
      </main>
      {bar}
    </>
  )
}

/** PH48. */
function Faces({ queue, bots, onNew, shown, onPress, onAll }: { queue: Waiter[]; bots: PhoneBot[]; /** PH63: only where a new bot can be asked for. */ onNew: (() => void) | undefined; shown: Waiter | undefined; onPress: (key: string) => void; onAll: () => void }) {
  const t = useT()
  const works = queue.flatMap((w) => w.work ?? [])
  const work = shown?.work ?? works[0]
  if (!work && bots.length === 0 && !onNew) return null
  const parts = work?.step?.parts
  const asks = work?.wait?.questions.length ? t('question') : work?.wait?.kind === 'permission' ? t('permission') : t('its turn')
  return (
    <div className="ph-faces">
      {work && (
        <div role="group" aria-label={t('Waiting for you@@works')}>
          <button type="button" className="ph-face you" aria-pressed={shown!.key === work.id} onClick={() => shown!.key !== work.id && onPress(work.id)}>
            <i className="ph-ring" style={{ '--p': parts ? `${(100 * parts.closed) / parts.total}%` : '100%' } as CSSProperties}>
              {parts ? `${parts.closed}/${parts.total}` : work.title.slice(0, 1).toUpperCase()}
            </i>
            <b>{work.title}</b>
            <small>{asks}</small>
          </button>
          {works.length > 1 && (
            <button type="button" className="ph-face you" onClick={onAll}>
              <i className="ph-ring" style={{ '--p': '100%' } as CSSProperties}>
                +{works.length - 1}
              </i>
              <b>{t('More')}</b>
              <small>{t('they wait')}</small>
            </button>
          )}
        </div>
      )}
      {(bots.length > 0 || onNew) && (
        <div role="group" className="ph-bots" aria-label={t('Your bots')}>
          {bots.map((b) => {
            const how = b.waits.length > 0 ? 'waits' : busy(b) ? 'busy' : 'awake'
            return (
              <button key={b.id} type="button" className={`ph-face ${how === 'waits' ? 'you' : how}`} aria-pressed={shown?.key === botKey(b)} onClick={() => onPress(botKey(b))}>
                <i className="ph-ring" style={{ '--p': how === 'awake' ? '0%' : how === 'busy' ? '70%' : '100%' } as CSSProperties}>
                  <Drawn face={b.face ?? faceOf(b.id)} state={how} size={34} />
                </i>
                <b>{b.name}</b>
                <small>{how === 'waits' ? t('waits@@bot') : how === 'busy' ? t('works@@bot') : t('at rest')}</small>
              </button>
            )
          })}
          {onNew && (
            <button type="button" className="ph-face new" aria-label={t('New bot')} onClick={onNew}>
              <i>
                <Icon name="plus" size={20} />
              </i>
              <b>{t('New@@bot')}</b>
              <small>{t('bot@@face')}</small>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
const busy = ({ last }: PhoneBot): boolean => last?.state === 'queued' || last?.state === 'running'

/** PH49, PH51: `at` is -1 for a bot that waits for nothing. */
function Balloon({ waiter, at, of, ...on }: { waiter: Waiter; at: number; of: number; onOpen: (id: string) => void; onBot: (id: string) => void }) {
  const t = useT()
  const [more, setMore] = useState(false)
  const { work, bot } = waiter
  const said = work ? work.wait?.questions[work.wait.next]?.options.some((o) => o.description) : bot.waits[0]?.kind === 'ask' && bot.waits[0].questions.some((q) => q.options.some((o) => o.description))
  return (
    <section className={`ph-balloon${more ? ' more' : ''}${at < 0 ? ' calm' : ''}`} data-behind={at < 0 ? 0 : Math.min(2, of - 1)} aria-label={work?.title ?? bot!.name}>
      <Asker waiter={waiter} {...on} note={at >= 0 && of > 1 ? t('{n} of {total}', { n: at + 1, total: of }) : ''} />
      {said && !more && (
        <button type="button" className="ph-more" onClick={() => setMore(true)}>
          {t('See more')}
        </button>
      )}
    </section>
  )
}

/** Who waits, and what it asks. */
function Asker({ waiter: { work, bot }, note, onOpen, onBot }: { waiter: Waiter; note: string; onOpen: (id: string) => void; onBot: (id: string) => void }) {
  const t = useT()
  if (work)
    return (
      <>
        <h3>
          <button type="button" className="ph-open" onClick={() => onOpen(work.id)}>
            {work.title}
          </button>
          <small>{note || ago(t, since(work), Date.now())}</small>
        </h3>
        {work.wait ? <Answer id={work.id} wait={work.wait} until={work.until} /> : <p>{work.line}</p>}
      </>
    )
  const [wait] = bot.waits
  const { last } = bot
  return (
    <>
      <h3>
        <button type="button" className="ph-open" onClick={() => onBot(bot.id)}>
          {bot.name}
        </button>
        <small>{note || (last && ago(t, last.at / 1000, Date.now()))}</small>
      </h3>
      {wait ? <BotAnswer key={wait.id} bot={bot} wait={wait} /> : <p className="ph-says">{last ? (busy(bot) ? t('It is at this: {what}', { what: last.words }) : last.words) : t('Nobody has asked it anything from Atril yet.')}</p>}
    </>
  )
}

/** PH50. */
export function All({ queue, known, ...on }: { queue: Waiter[]; known: boolean; onOpen: (id: string) => void; onBot: (id: string) => void }) {
  const t = useT()
  const { lost } = useContext(MacContext)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const none = known && queue.length === 0
  useEffect(() => {
    if (none) history.back()
  }, [none])
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{queue.length === 1 ? t('1 waits for you') : t('{n} wait for you', { n: queue.length })}</h1>
        </div>
      </header>
      {lost()}
      <main ref={box} onClickCapture={still}>
        {queue.map((w) => (
          <article key={w.key} className="ph-work you">
            <Asker waiter={w} note="" {...on} />
          </article>
        ))}
      </main>
    </div>
  )
}

/** PH38: that it is ready, or how closed its parts are; without any, only how it is. */
function Mark({ work }: { work: PhoneWork }) {
  const { state, alive, step } = work
  const how = alive ? (state ?? '') : 'stopped'
  if (ready(work))
    return (
      <i className="ph-tick" aria-hidden="true">
        <Icon name="check" size={20} />
      </i>
    )
  return step?.parts ? (
    <i className={`ph-ring ${how}`} style={{ '--p': `${(100 * step.parts.closed) / step.parts.total}%` } as CSSProperties} aria-hidden="true">
      {step.parts.closed}/{step.parts.total}
    </i>
  ) : (
    <i className={`ph-dot ${how}`} aria-hidden="true" />
  )
}

function Work({ work, onOpen, onChanges }: { work: PhoneWork; onOpen: () => void; onChanges: () => void }) {
  const t = useT()
  const { title, project, state, line, step, subs } = work
  return (
    <article className="ph-work marked">
      <h3>
        <Mark work={work} />
        <button type="button" className="ph-open" onClick={onOpen}>
          {title}
        </button>
        <small>{ago(t, work.at, Date.now())}</small>
      </h3>
      <Changed id={work.id} />
      {line && !subs && <p>{line}</p>}
      <p className="ph-of">
        {[project, step && stageWords(t, step), state && (state !== 'working' || work.merged) && stateWords(t, state)].filter(Boolean).join(' · ')}
        {step?.parts && <span className="ph-only"> · {partsWords(t, step.parts)}</span>}
        {ready(work) && <span className="ph-only"> · {t('ready')}</span>}
      </p>
      {subs && <Subs subs={subs} />}
      {ready(work) && (
        <button type="button" className="ph-b small" onClick={onChanges}>
          {t('See changes')}
        </button>
      )}
    </article>
  )
}

/** PH53. */
function Subs({ subs: { list, more } }: { subs: PhoneSubs }) {
  const t = useT()
  return (
    <ul className="ph-subs" aria-label={t('Subagents')}>
      {list.map((s) => (
        <li key={s.id} className={s.done && 'done'}>
          <b>{s.type}</b> <span>{s.done ? t('has finished') : <i className={s.ask && 'ph-only'}>{t('working')}</i>}{s.ask && ` · ${s.ask}`}</span>
        </li>
      ))}
      {more > 0 && <li className="rest">{t('and {n} more', { n: more })}</li>}
    </ul>
  )
}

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
