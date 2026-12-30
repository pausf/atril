import { useCallback, useContext, useEffect, useRef, useState, type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import type { ActivityLine, AgentState, Bot, Bots, FlowStage, MrItem, SubagentEntry, WorkspaceView } from '../../preload/api'
import { localiseActivity } from '../../preload/activity-i18n'
import { mrOn } from '../../preload/mr-place'
import { BotFaces } from './BotFaces'
import { Heard } from './HeardPanel'
import { BotProblem, BotTalk, type BotTalking } from '../bots/BotTalk'
import { isStopped, stateOf, useFlows, useLatestActivity } from '../agents'
import { nameOf as subName, useTeam } from '../chat/Team'
import { AgentCard, useAsking, type Question } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { Problem } from '../components/Problem'
import { StateLabel } from '../components/StateLabel'
import { ago } from '../flow/ActivityFeed'
import { StepLine } from '../flow/Steps'
import { duration } from '../flow/Subagents'
import { fullName, nameOf, type Project } from '../projects'
import { useSubagents } from '../subagents'
import { useT } from '../ui'
import { Changed } from './Changed'
import { useClash } from './Clash'
import { Column } from './Grip'
import { Plan } from './PlanCard'
import { Proof } from './Proof'
import { Say, type Saying } from './Say'
import { QaOnBatuta, Testing } from './Testing'
import { useNumbers } from './numbers'
import { placeOf, useTalks, type Talk, type Hold } from './talks'
import { useTray, type Starting } from './Tray'
import { Threads, type Sent } from './Threads'

interface Props {
  /** False until the works have been read once. */
  listed: boolean
  projects: Project[]
  states: Record<string, AgentState>
  onOpen: (id: string) => void
  /** W1820: opens the work on its code. */
  onChanges: (id: string) => void
  onNewTask: (repoId?: string) => void
  onOpenProject: () => void
  openbot: Bots
  /** Kept above, so that what is half written outlives the screen. */
  talk: BotTalking
  onBots: () => void
  onTask: (text: string) => void
  /** The box's, kept by App while Batuta is away. */
  said: Saying
  onSaid: Dispatch<SetStateAction<Saying>>
  /** The works that wait for the person, the one that has waited longest first. */
  waiting: string[]
  starting: Starting
  /** The person's own, when the lists have been read. */
  mrs?: MrItem[]
  onMr: (url: string) => void
}

/** W1803: every project with work in progress, side by side. */
export function Batuta({ listed, projects, states, onOpen, onChanges, onNewTask, onOpenProject, openbot, talk, onBots, onTask, said, onSaid, waiting, starting, mrs, onMr }: Props) {
  const t = useT()
  const { seen } = useContext(QaOnBatuta)
  const shown = projects.filter((p) => p.works.length > 0)
  const ids = shown.flatMap((p) => p.works.map((w) => w.id))
  const flows = useFlows(ids)
  const clash = useClash(flows, onSaid)
  const subs = useSubagents(ids)
  const stay = useStay(subs)
  const latest = useLatestActivity()
  const { talks, before, hold } = useTalks(shown.flatMap((p) => p.works), subs)
  // W1854: the cards looked at, by the pointer and by the keyboard, and the one pressed.
  const [over, setOver] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const heard = (...places: (string | null)[]): Talk[] => before.filter((x) => places.includes(placeOf(x.from)) || places.includes(placeOf(x.to)))
  const endOf = (e: { target: EventTarget }): string | null => (e.target as Element).closest<HTMLElement>('[data-end]')?.dataset['end'] ?? null
  const numbers = useNumbers(shown.flatMap((p) => p.works.flatMap((w) => (stateOf(states, w) === 'needs-you' ? [w.id] : []))), waiting)
  const { tray, takes, held, drops } = useTray(starting)
  // Where a task can be left whose project has no column.
  const places = (held?.repoId ? [held.repoId] : held ? projects.flatMap((p) => (p.repo?.health === 'ok' ? [p.id] : [])) : []).filter((id) => !shown.some((p) => p.id === id))
  const telling: Told = { talks, hold, onTold: onOpen, picked, onPick: (place) => setPicked((was) => (was === place ? null : place)), heard }
  const { bots, bot, open, listening, press, close, onEscape } = useOpenPanel(openbot, talk, shown.length > 0)
  const [pressed, setPressed] = useState<{ id: string } | null>(null)
  const [aim, setAim] = useState<string[]>([])
  const [sent, setSent] = useState<Sent | null>(null)
  const onSent = useCallback((to: string[]) => setSent((was) => ({ n: (was?.n ?? 0) + 1, to })), [])
  const says = listed && (shown.length > 0 || said.failed.length > 0)
  return (
    <section className="col center batuta" aria-label={t('Batuta')}>
      <h1 className="sr-only">{t('Batuta')}</h1>
      <div className="bt-stage" {...drops}>
        {listed && tray}
        {!listed ? null : shown.length + places.length === 0 ? (
          <div className="bt-none">
            <p>{t('Nothing in progress')}</p>
            <button type="button" className="btn p" onClick={() => onNewTask()}>
              {t('New task')}
            </button>
            <button type="button" className="btn" onClick={onOpenProject}>
              {t('Open project')}
            </button>
          </div>
        ) : (
          <div className="bt-cols" onPointerOver={(e) => setOver(endOf(e))} onPointerLeave={() => setOver(null)} onFocus={(e) => setFocused(e.target.matches(':focus-visible') ? endOf(e) : null)} onBlur={() => setFocused(null)}>
            {shown.map((p) => (
              <Column key={p.id} id={p.id} calm={p.works.every((w) => stateOf(states, w) !== 'needs-you')} can={takes(p.id)}>
                <h2>
                  <button type="button" onClick={() => (setPressed({ id: p.id }), seen.press(p.works.map((w) => w.id)))}>
                    {p.id}
                  </button>
                  {p.repo?.health === 'ok' && (
                    <button type="button" className="proj-new" aria-label={t('New task in {repo}', { repo: p.id })} title={t('New task in {repo}', { repo: p.id })} onClick={() => onNewTask(p.id)}>
                      <Icon name="plus" size={16} />
                    </button>
                  )}
                </h2>
                {p.works.map((w, i) => (
                  <Work key={w.id} w={w} many={p.works.length > 1} before={p.works.slice(0, i).reduce((n, x) => n + (isStopped(states, x) ? 1 : (subs[x.id] ?? []).filter(stay).length), 0)} newest={newestOf(p.works.flatMap((x) => (isStopped(states, x) ? [] : (subs[x.id] ?? []))))} stay={stay} state={stateOf(states, w)} stopped={isStopped(states, w)} flow={flows[w.id]} act={latest[w.id]} subs={subs[w.id] ?? []} onOpen={() => onOpen(w.id)} onChanges={() => onChanges(w.id)} clash={clash.of(w, p.works)} number={numbers[w.id]} telling={telling} mr={w.mode === 'review' ? undefined : mrOn(mrs, w.branch, p.repo?.origin)} onMr={onMr} />
                ))}
              </Column>
            ))}
            {places.length > 0 && (
              <div className="bt-places">
                {places.map((id) => (
                  <div key={id} className="bt-col bt-new can" data-col={id}>
                    {t('Leave it here to start it in {repo}', { repo: id })}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {listening && (
          <aside className="bt-side" tabIndex={-1} onKeyDown={onEscape}>
            <Heard order={projects.map((p) => p.id)} works={shown.flatMap((p) => p.works)} states={states} subs={subs} onOpen={onOpen} onClose={close} />
          </aside>
        )}
        {bot && (
          <aside className="bt-side" onKeyDown={onEscape}>
            <BotTalk
              key={bot.id}
              bot={bot}
              talk={talk}
              onTask={onTask}
              faces
              focus
              action={
                <button type="button" className="btn" onClick={close}>
                  {t('Close')}
                </button>
              }
            >
              {openbot.state !== 'ok' && <Problem what={t('OpenBot does not answer.')} cant={t('Until it does, what is here may be out of date.')} fix={t('Open OpenBot')} onFix={talk.openBot} detail={openbot.state === 'error' ? openbot.detail : ''} />}
              <BotProblem talk={talk} of={bot.id} />
            </BotTalk>
          </aside>
        )}
      </div>
      {(says || bots.length > 0) && (
        <footer className="bt-foot">
          {shown.length > 0 && (
            <button type="button" className="bt-heard" aria-pressed={listening} onClick={() => press(HEARD)} onKeyDown={onEscape}>
              <Icon name="a-says" size={28} />
              <b>{t('What matters')}</b>
            </button>
          )}
          {bots.length > 0 && <BotFaces bots={bots} open={open} onPress={press} onEscape={onEscape} onAll={onBots} />}
          {says && (
            <div className="bt-say">
              <span className="bt-podium" data-thread="box" />
              <Say projects={projects} states={states} subs={subs} latest={latest} said={said} onSaid={onSaid} pressed={pressed} onAim={setAim} onSent={onSent} onWritable={clash.setWritable} />
            </div>
          )}
        </footer>
      )}
      {says && <Threads chosen={aim} sent={sent} talks={talks} before={heard(over, focused, picked)} onHold={hold} onOpen={onOpen} />}
    </section>
  )
}

/** The panel that is not a bot's. */
const HEARD = Symbol('heard')

/** BT28, W1841: which panel is open at the right, a bot's or «What matters»; OpenBot is asked more often while it is a bot's (BT4). */
function useOpenPanel(openbot: Bots, talk: BotTalking, anyWork: boolean) {
  const [open, setOpen] = useState<string | typeof HEARD | null>(null)
  const openBot = typeof open === 'string' ? open : null
  // What it last had, for while OpenBot is quiet.
  const [kept, setKept] = useState<Bot[]>([])
  if (openbot.state === 'ok' && openbot.bots !== kept) setKept(openbot.bots)
  const bots = openbot.state === 'ok' ? openbot.bots : openBot === null ? [] : kept
  const bot = bots.find((b) => b.id === openBot)
  if ((openBot !== null && !bot) || (open === HEARD && !anyWork)) setOpen(null)
  const watching = openBot !== null
  useEffect(() => {
    if (!watching) return
    window.atril.bots.watch(true)
    return () => window.atril.bots.watch(false)
  }, [watching])
  // Closed by itself with the last work, the focus goes to what is there now.
  const wasHeard = useRef(false)
  useEffect(() => {
    if (wasHeard.current && !anyWork && document.activeElement === document.body) document.querySelector<HTMLElement>('.bt-none button')?.focus()
    wasHeard.current = open === HEARD
  }, [open])
  const close = (): void => {
    const button = (): HTMLElement | null => document.querySelector(openBot === null ? '.bt-heard' : `.bt-bots [data-bot="${openBot}"]`)
    button()!.focus()
    flushSync(() => setOpen(null))
    // One that was only there for being open has gone with it.
    if (!button()) document.querySelector<HTMLElement>('.bt-bots button:last-child')?.focus()
  }
  const press = (id: string | typeof HEARD): void => {
    if (id === open) return close()
    if (typeof id === 'string' && talk.failed?.to !== id) talk.setFailed(null)
    setOpen(id)
  }
  const onEscape = (e: KeyboardEvent): void => {
    // The button of another panel.
    if (e.currentTarget.getAttribute('aria-pressed') === 'false') return
    if (e.key !== 'Escape' || open === null || e.nativeEvent.isComposing || document.querySelector('[aria-modal="true"]')) return
    e.preventDefault()
    close()
  }
  return { bots, bot, open: openBot, listening: open === HEARD, press, close, onEscape }
}

/** W1804, W1805, W1807, W1819, W1825–W1827, W1857. */
function Work({ w, many, before, newest, stay, state, stopped, flow, act, subs, onOpen, onChanges, clash, number, telling, mr, onMr }: { w: WorkspaceView; many: boolean; before: number; newest: string | undefined; stay: Stay; state: AgentState; stopped: boolean; flow: FlowStage | null | undefined; act: ActivityLine | undefined; subs: SubagentEntry[]; onOpen: () => void; onChanges: () => void; clash: ReactNode; number: number | undefined; telling: Told; mr: MrItem | undefined; onMr: (url: string) => void }) {
  const t = useT()
  const [asking, mark] = useAsking()
  const now = useNow(30_000)
  const running = subs.filter((e) => e.endedAt === undefined).length
  const [question, setQuestion] = useState<Question | null | undefined>(undefined)
  // W1827: what has to change for the plan and the review to be read again; nothing is read before the step is known.
  const step = flow === undefined ? null : `${state} ${flow?.stage} ${flow?.change} ${flow?.checklist?.closed}/${flow?.checklist?.total}`
  const planned = step !== null && state === 'needs-you' && question?.stop ? `${step} ${question.key}` : null
  // While it asks something, the question has to be known first, or it would be read twice.
  const finished = step === null ? null : state === 'done' ? step : state === 'needs-you' && question !== undefined ? `${step} ${question?.key}` : null
  return (
    <article data-work={w.id} className={`bt-work ${state}`} aria-label={nameOf(w)}>
      <div className="bt-head" data-end={w.id}>
        <Shines {...telling} place={w.id} />
        <button type="button" className="bt-name" title={fullName(w)} onClick={onOpen}>
          {nameOf(w)}
        </button>
        <p className="bt-meta">
          {number !== undefined && (
            <span className="bt-nth" title={t('Press {n} to go to it', { n: number })}>
              {number}
            </span>
          )}
          {w.jiraKey && <span className="bt-key">{w.jiraKey}</span>}
          <StateLabel state={state} />
          <Changed id={w.id} onOpen={onChanges} />
        </p>
        <StepLine flow={flow ?? null} />
        {!stopped && act && !asking.has(w.id) && (
          <p className="bt-act">
            <span>{localiseActivity(act.text, t)}</span> <time>{ago(t, act.at, now)}</time>
          </p>
        )}
        {clash}
        {mr && <MrCard mr={mr} onMr={onMr} />}
        <Tells {...telling} place={w.id} />
      </div>
      <div className="bt-note">
        {many && <p className="bt-of">{nameOf(w)}</p>}
        <Plan id={w.id} when={planned} />
        {state === 'needs-you' && (
          <>
            <AgentCard workspaceId={w.id} activityAt={act?.at} onShown={(on) => mark(w.id, on)} onQuestion={setQuestion} skipMultiSelect named />
            {question?.holds && <p className="bt-else">{running === 0 ? t("If you don't answer, it waits here and does nothing else.") : running === 1 ? t("If you don't answer, it waits here; its subagent goes on.") : t("If you don't answer, it waits here; its {n} subagents go on.", { n: running })}</p>}
            <button type="button" className="bt-see" onClick={onOpen}>
              {t('See its conversation')}
            </button>
          </>
        )}
        <Testing w={w} />
        <Proof id={w.id} when={finished} waiting={state === 'needs-you'} onOpen={onOpen} />
      </div>
      {stopped ? (
        <div className="bt-crew">
          <div className={side(before, 'bt-sub only')}>
            <p className="tm-branch">
              <Icon name="worktree" size={13} />
              <span>{w.branch}</span>
            </p>
            <p className="bt-act">{t('Nobody is working here now')}</p>
          </div>
        </div>
      ) : (
        <Crew id={w.id} subs={subs} newest={newest} stay={stay} before={before} telling={telling} />
      )}
    </article>
  )
}

/** W1857: the MR that its branch has. */
function MrCard({ mr, onMr }: { mr: MrItem; onMr: (url: string) => void }) {
  const t = useT()
  const notes = (mr.notes ?? 0) + (mr.lineNotes ?? 0)
  const ref = `${mr.forge === 'gitlab' ? 'MR !' : 'PR #'}${/\d+$/.exec(mr.url)![0]}`
  return (
    <button type="button" className="bt-mr" title={mr.title} onClick={() => onMr(mr.url)}>
      <Icon name="mr" size={14} />
      <b>{t('{ref} created', { ref })}</b>
      {notes > 0 && <span>{notes === 1 ? t('1 comment') : t('{n} comments', { n: notes })}</span>}
      {!!mr.waiting && <span>{t('{n} unanswered', { n: mr.waiting })}</span>}
    </button>
  )
}

/** What a card needs to say what its agent tells, and with whom it has talked. */
interface Told {
  talks: Talk[]
  hold: Hold
  /** Opens the work of who is told. */
  onTold: (id: string) => void
  picked: string | null
  onPick: (place: string) => void
  heard: (place: string) => Talk[]
}

/** W1846, W1853: what it is telling another, for a moment; it waits while it is looked at. */
function Tells({ talks, place, hold, onTold }: Told & { place: string }) {
  const t = useT()
  return talks
    .filter((x) => placeOf(x.from) === place)
    .map((x) => (
      <p className="bt-tells" key={x.key}>
        <button type="button" ref={handOver} onPointerEnter={() => hold(x.key, 'pointer', true)} onPointerLeave={() => hold(x.key, 'pointer', false)} onFocus={() => hold(x.key, 'focus', true)} onBlur={() => hold(x.key, 'focus', false)} onClick={() => onTold(x.to.work)}>
          <small>{t('to {name}@@talk', { name: x.name })}</small> {x.text}
        </button>
      </p>
    ))
}

/** W1852: the card of who is told something shines as it gets there, once for each. */
const Shines = ({ talks, place }: Told & { place: string }) => talks.filter((x) => placeOf(x.to) === place).map((x) => <i key={x.key} className={x.held ? 'bt-shine held' : 'bt-shine'} aria-hidden="true" />)

/** What leaves by itself gives the focus it has to its work. */
const handOver = (el: HTMLElement | null) => {
  const work = el!.closest('.bt-work')!
  return () => {
    if (document.activeElement === el) work.querySelector<HTMLElement>('.bt-name')!.focus()
  }
}

/** W1854: the name of a subagent, that says whom it has talked with. */
function Name({ e, place, picked, onPick }: Told & { e: SubagentEntry; place: string }) {
  const t = useT()
  return (
    <button type="button" ref={handOver} aria-pressed={picked === place} title={t('{name}: see whom it has talked with', { name: subName(e) })} onClick={() => onPick(place)}>
      <b>{subName(e)}</b>
    </button>
  )
}

/** W1854: whom it has talked with, and what they said last. */
function With({ place, heard }: { place: string; heard: Talk[] }) {
  const t = useT()
  if (heard.length === 0) return <p className="bt-with">{t('It has not talked with anybody yet')}</p>
  return heard.map((x) => (
    <p className="bt-with" key={x.key}>
      <small>{placeOf(x.from) === place ? t('to {name}@@talk', { name: x.name }) : t('from {name}@@talk', { name: x.by })}</small> {x.text}
    </p>
  ))
}

const READ_MS = 10_000

/** W1844: one to the left and the next to the right, all along the column. */
const side = (place: number, name: string): string => (place % 2 ? `${name} right` : name)

/** W1806: who works for the agent now; the ones that ended are only counted. */
function Crew({ id, subs, newest, stay, before, telling }: { id: string; subs: SubagentEntry[]; newest: string | undefined; stay: Stay; before: number; telling: Told }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const running = subs.filter((e) => e.endedAt === undefined)
  const here = subs.filter(stay)
  const gone = subs.length - here.length
  const now = useNow(1000, running.length > 0)
  const team = useTeam({ workspaceId: id, entries: subs, cut: false }, running.length > 0, box, READ_MS)
  return (
    <div className="bt-crew" ref={box}>
      {here.map((e, i) => {
        const place = placeOf({ work: id, sub: e.id })
        // The keys keep its name, and the focus on it, when it finishes.
        if (e.endedAt !== undefined)
          return (
            <div className={side(before + i, 'bt-sub over')} key={e.id} data-end={place} role="group" aria-label={subName(e)}>
              <p key="who" className="bt-who">
                <Icon name="done" size={14} />
                <Name key="name" {...telling} e={e} place={place} />
                <time title={t('finished in {time}@@subagent', { time: duration(t, e.endedAt - e.startedAt) })}>{t('finished@@card')}</time>
              </p>
              {telling.picked === place && <With place={place} heard={telling.heard(place)} />}
              <Tells {...telling} place={place} />
            </div>
          )
        const m = team[e.id]
        const step = m?.steps.at(-1)
        return (
          <div className={side(before + i, e.id === newest ? 'bt-sub newest' : 'bt-sub')} key={e.id} data-end={place} role="group" aria-label={subName(e)}>
            <Shines {...telling} place={place} />
            <p key="who" className="bt-who">
              <Icon name="spark" size={14} />
              <span className="sr-only">{t('Subagent@@icon')} </span>
              <Name key="name" {...telling} e={e} place={place} />
              <time>{duration(t, now / 1000 - e.startedAt)}</time>
            </p>
            {step && <p className="bt-act">{`${step.name} ${step.arg}`.trim()}</p>}
            {m?.branch && (
              <p className="tm-branch" title={m.branch}>
                <Icon name="worktree" size={13} />
                <span>{m.branch}</span>
              </p>
            )}
            {telling.picked === place && <With place={place} heard={telling.heard(place)} />}
            <Tells {...telling} place={place} />
          </div>
        )
      })}
      {gone > 0 && <p className="bt-ended">{gone === 1 ? t('1 finished@@subagents') : t('{n} finished@@subagents', { n: gone })}</p>}
    </div>
  )
}

/** W1850: how long the card of one that has finished is still there. */
const STAY_S = 60
type Stay = (e: SubagentEntry) => boolean

/** Which subagents have a card: those that run, and for a while those that have finished. */
function useStay(subs: Record<string, SubagentEntry[]>): Stay {
  const [looked, look] = useState(0)
  const stay: Stay = (e) => e.endedAt === undefined || Date.now() / 1000 - e.endedAt < STAY_S
  const next = Math.min(...Object.values(subs).flatMap((l) => l.flatMap((e) => (e.endedAt !== undefined && stay(e) ? [e.endedAt + STAY_S] : []))))
  useEffect(() => {
    if (next === Infinity) return
    const timer = setTimeout(() => look((n) => n + 1), next * 1000 - Date.now())
    return () => clearTimeout(timer)
    // `looked`: a clock set back leaves the same moment still to come.
  }, [next, looked])
  return stay
}

/** The last one to begin, whose detail is the last to be taken off. */
const newestOf = (subs: SubagentEntry[]): string | undefined =>
  subs.filter((e) => e.endedAt === undefined).reduce<SubagentEntry | undefined>((a, b) => (a && a.startedAt > b.startedAt ? a : b), undefined)?.id

/** The clock, in ms, while it is `on`. */
function useNow(every: number, on = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(timer)
  }, [every, on])
  return now
}
