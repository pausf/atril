import { useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Carried, CarryFail, CodeChange, RemoveResult, WorkspaceResult, WorkspaceView } from '../../preload/api'
import { stateOf, useAgentStates, useLatestActivity } from '../agents'
import { fullName, nameOf, waysOf } from '../projects'
import { Chat, type Sent, type ChatQa } from '../chat/Chat'
import type { GoTo } from '../chat/Find'
import { take } from '../given'
import { useFolded, useT, useUi } from '../ui'
import { Blank } from './Blank'
import { fixLabel, Problem, sharedFix } from './Problem'
import { NavigationContext } from '../settings/navigation'
import { RadarLine } from './RadarLine'
import { StateLabel } from './StateLabel'
import { useRadar } from '../radar'
import { Terminal } from './Terminal'
import { AsideCard } from '../chat/Aside'
import { AgentCard, type Asks } from './AgentCard'
import { ContextLine, useCompact } from './Compact'
import { EffortButton } from './Effort'
import { Composer, takesFiles } from './Composer'
import { tellChat } from '../code/asks'
import { CodeLinks } from '../code/useCode'
import { FilesOf } from '../chat/files'
import { Opened } from './Opened'
import { add, bring, drop, frontOf, keyOf, NO_TABS, OpenTab, Tabs, type Opened as Tab, type WorkTabs } from './Tabs'
import { StuckLine } from './StuckLine'

const NONE: Sent[] = []
/** W1705: under this, two columns are two bad ones. */
const ROOM_FOR_TWO = 760
/** W141: one start of the agent; a reopen gives another. */
export const startKey = (ws: WorkspaceView): string => `${ws.id}:${ws.paneId}:${ws.openedAt}`

/** W143: why the work stopped and the way back; the refusal reuses W135's fixes. */
function Stopped({ ws, onReopened, onForget }: { ws: WorkspaceView; onReopened: (ws: WorkspaceView) => Promise<void>; onForget: (id: string) => Promise<RemoveResult> }) {
  const t = useT()
  const { openSettings, openRepos = openSettings } = useContext(NavigationContext)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Exclude<WorkspaceResult, { workspace: WorkspaceView }> | null>(null)
  const reopen = (more: boolean): void => {
    setBusy(true)
    setRefusal(null)
    void window.atril.workspaces
      .reopen(ws.id, more)
      .then(async (r) => ('error' in r ? setRefusal(r) : onReopened(r.workspace)))
      .finally(() => setBusy(false))
  }
  return (
    <div className="ws-stopped">
      <b>{t('{branch} is stopped: its tmux session no longer exists (a restart or tmux closed).', { branch: ws.branch })}</b>
      <p>{t('Its agent does not go on until you reopen it.')}</p>
      <button type="button" className="btn p" disabled={busy} onClick={() => reopen(false)}>
        {t('Reopen')}
      </button>
      {ws.effort !== 'xhigh' && ws.effort !== 'max' && (
        <button type="button" className="btn" disabled={busy} onClick={() => reopen(true)}>
          {t('Go on with more effort')}
        </button>
      )}
      {refusal && (
        <Problem
          what={refusal.error}
          cant={t('Its agent does not go on until you reopen it.')}
          fix={fixLabel(t, refusal.fix)}
          onFix={() =>
            sharedFix(refusal.fix, openRepos) ||
            void (refusal.fix === 'forget'
              ? onForget(ws.id)
              : refusal.fix === 'reveal'
                ? window.atril.revealState(refusal.file ?? 'workspaces')
                : window.atril.workspaces.terminal({ id: ws.id }))
          }
          detail={refusal.detail ?? ''}
          busy={busy}
          onClose={() => setRefusal(null)}
        />
      )}
    </div>
  )
}

/** W487: names and reasons only; a carried file's contents never reach the window. */
function CarriedLines({ carried }: { carried: Carried }) {
  const t = useT()
  const reason: Record<CarryFail, string> = {
    missing: t('not found'),
    'not-a-file': t('not a regular file'),
    outside: t('outside the repo'),
    exists: t('already there'),
    'not-ignored': t('not ignored by git'),
    failed: t('could not copy')
  }
  return (
    <div className="m carried">
      {carried.copied.length > 0 && <div>{t('Copied: {files}', { files: carried.copied.join(', ') })}</div>}
      {carried.failed.length > 0 && (
        <div className="bad">{t('Not copied: {files}', { files: carried.failed.map((f) => `${f.file} (${reason[f.why]})`).join(', ') })}</div>
      )}
    </div>
  )
}

/** W1762: in both languages the sentence ends in the key, which may be a link. */
function SitsOn({ below, open }: { below: string; open?: () => void }) {
  const t = useT()
  return (
    <span className="ws-radar">
      {t('This branch starts from the one of {key}', { key: '' })}
      {open ? (
        <button type="button" className="linklike" onClick={open}>
          {below}
        </button>
      ) : (
        below
      )}
    </span>
  )
}

export function Workspace({
  ws,
  files = null,
  big,
  away,
  review,
  switcher,
  qa, onSub,
  onTask,
  goTo = null,
  onWent = () => undefined,
  fresh = null,
  next,
  openBelow,
  onReopened = async () => undefined,
  onForget = (id) => window.atril.workspaces.forget(id)
}: {
  ws: WorkspaceView | undefined
  /** What the work has changed (W1496). */
  files?: CodeChange[] | null
  /** F39: the enlarged code, shown in place of the terminal. */
  big?: ReactNode
  /** W893: the «Mientras no estabas» card, right under the header. */
  away?: ReactNode
  /** W1444: the «Por revisar» card, under it. */
  review?: ReactNode
  switcher?: ReactNode
  qa?: ChatQa
  /** W1527: a subagent's row was pressed in the conversation. */
  onSub?: (id: string) => void
  /** W1560: a new task in that repo, with that text. */
  onTask?: (repoId: string, text: string | undefined) => void
  /** W1762: opens the work this one starts from, while it is open. */
  openBelow?: () => void
  /** W1762: the sub-task that comes after this work. */
  next?: { key: string; title: string; start: () => void }
  /** W1668: a message to go to, that this takes once. */
  goTo?: GoTo | null
  onWent?: () => void
  /** The start (`startKey`) the status poll does not know yet: it says «stopped» for up to 2 s after a reopen. */
  fresh?: string | null
  /** W143: re-lists the works after a reopen, so `alive` flips and the terminal attaches. */
  onReopened?: (started?: WorkspaceView) => Promise<void>
  onForget?: (id: string) => Promise<RemoveResult>
}) {
  const t = useT()
  const { own } = useUi()
  const panes = useRef<HTMLDivElement>(null)
  const id = ws?.id ?? ''
  const compacts = useCompact()
  // W1700: by work, whose id is never given again: a closed one leaves only names.
  const [byWork, setByWork] = useState<Record<string, WorkTabs>>({})
  const tabs = byWork[id] ?? NO_TABS
  const front = big ? undefined : frontOf(tabs)
  const setTabs = useCallback((to: (w: WorkTabs) => WorkTabs): void => setByWork((all) => ({ ...all, [id]: to(all[id] ?? NO_TABS) })), [id])
  const center = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  /** Who opened each one, to give the focus back. */
  const openers = useRef(new Map<string, WeakRef<Element>>())
  /** Where the focus goes once what changes is drawn. */
  const focusAt = useRef<(() => HTMLElement | null | undefined) | null>(null)
  useLayoutEffect(() => {
    focusAt.current?.()?.focus()
    focusAt.current = null
  })
  const tabInFront = (): HTMLElement | null | undefined => list.current?.querySelector<HTMLElement>('[aria-selected="true"]')
  const openTab = useCallback(
    (o: Tab): void => {
      openers.current.set(`${id} ${keyOf(o)}`, new WeakRef(document.activeElement!))
      focusAt.current = () => center.current!.querySelector<HTMLElement>('.tab-in')
      setTabs((w) => add(w, o))
    },
    [id, setTabs]
  )
  const closeTab = (key: string): void => {
    const opener = openers.current.get(`${id} ${key}`)!.deref()
    const after = drop(tabs, key)
    if (front && keyOf(front) === key) focusAt.current = () => (!frontOf(after) && opener instanceof HTMLElement && opener.isConnected ? opener : tabInFront())
    // Another one: only a focus that was on its tab has to go somewhere.
    else if (list.current!.contains(document.activeElement)) focusAt.current = tabInFront
    setTabs(() => after)
  }
  const picks = useRef(0)
  const links = useMemo(() => ({ files, open: (file: string, line?: number) => openTab({ kind: 'code', pick: { n: ++picks.current, file, line } }) }), [files, openTab])
  const [fits, setFits] = useState(false)
  useEffect(() => {
    if (!window.ResizeObserver) return
    const ro = new ResizeObserver(([e]) => setFits(e!.contentRect.width >= ROOM_FOR_TWO))
    ro.observe(center.current!)
    return () => ro.disconnect()
  }, [])
  const [apart, toggleBeside] = useFolded('beside', true)
  const covered = frontOf(tabs) !== undefined && (apart || !fits)
  const alone = covered && !big
  /** W1700: the conversation is needed in sight, also once the code of a box goes. */
  const showTalk = (): void => {
    if (covered) setTabs((w) => bring(w, ''))
  }
  const wasBig = useRef(false)
  const states = useAgentStates()
  const latest = useLatestActivity()
  const radar = useRadar()
  // W1470: kept with the other folds: the terminal is folded away until the person asks for it.
  const [chat, toggleChat] = useFolded('terminal', true)
  /** W1647: how many times the search was asked for, while it is open. */
  const [find, setFind] = useState<{ of: string; n: number; to?: GoTo & { n: number } }>({ of: '', n: 0 })
  // F39: the terminal stays mounted while the code is large; closing it gives the terminal its focus back, unless the search took it.
  useEffect(() => {
    if (wasBig.current && !big && find.n === 0) panes.current!.querySelector<HTMLElement>('.xterm-helper-textarea, .ch-box')?.focus()
    wasBig.current = Boolean(big)
  }, [big, find.n])
  const onFind = useEffectEvent((): void => {
    if (!ws || document.querySelector('[aria-modal="true"]')) return
    showTalk()
    if (!chat) toggleChat()
    setFind((f) => ({ ...f, of: ws.id, n: f.n + 1 }))
  })
  useEffect(() => window.atril.menu.onAction((a) => a.kind === 'find' && onFind()), [])
  const endFind = useCallback(() => setFind({ of: '', n: 0 }), [])
  useEffect(() => endFind, [ws?.id, endFind])
  const onGoTo = useEffectEvent((to: GoTo): void => {
    showTalk()
    if (!chat) toggleChat()
    setFind((f) => ({ of: to.of, n: f.n + 1, to: { ...to, n: f.n + 1 } }))
    onWent()
  })
  // Gone to once: coming back from the terminal does not go again.
  useEffect(() => {
    if (!chat) setFind(({ of, n }) => ({ of, n }))
  }, [chat])
  // After the one that ends the search of the work before.
  useEffect(() => {
    if (ws && goTo?.of === ws.id) onGoTo(goTo)
  }, [goTo, ws?.id])
  const [sent, setSent] = useState<{ of: string; items: Sent[] }>({ of: '', items: [] })
  const serial = useRef(0)
  const onLanded = useCallback((key: number) => setSent((s) => ({ ...s, items: s.items.filter((x) => x.key !== key) })), [])
  // W1568: told by the card, which knows what the agent waits for.
  const [asks, setAsks] = useState<Asks>(null)
  const [waits, setWaits] = useState(true)
  const onAsks = useCallback((question: Asks, waiting: boolean): void => {
    setAsks(question)
    setWaits(waiting)
  }, [])
  const onSending = (text: string): (() => void) => {
    const key = ++serial.current
    setSent((s) => ({ of: id, items: [...(s.of === id ? s.items : []), { key, text, at: Date.now() }] }))
    return () => onLanded(key)
  }
  useEffect(() => {
    tellChat.set(id, onSending)
    return () => void tellChat.delete(id)
  })
  const stopped = ws !== undefined && (!ws.alive || (stateOf(states, ws) === 'stopped' && startKey(ws) !== fresh))
  // W1605: files held over the column, while there is a box to take them.
  const [over, setOver] = useState(false)
  const takes = (e: DragEvent): boolean => ws !== undefined && !big && !alone && takesFiles(stopped, asks) && e.dataTransfer.types.includes('Files')
  const held = (e: DragEvent): void => {
    if (!takes(e)) return
    e.preventDefault()
    setOver(true)
  }
  const dropped = (e: DragEvent): void => {
    setOver(false)
    if (!takes(e)) return
    e.preventDefault()
    take(id, [...e.dataTransfer.files], t)
  }
  return (
    <main className="col center" ref={center} onDragOver={held} onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node | null) || setOver(false)} onDrop={dropped}>
      <div className="whead">
        <div className="wname">
        <h1 title={ws && fullName(ws)}>{ws ? nameOf(ws) : t('Pick a workspace')}</h1>
        <span className="m">{ws ? [ws.repoId, ...waysOf(t, ws)].join(' · ') : t('No work open')}</span>
        </div>
        {ws && <StateLabel state={stateOf(states, ws)} merged={ws.merged} />}
        <span className="sp" />
        {switcher && (
          <span className="wtools">
            {switcher}
          </span>
        )}
      </div>
      {ws && !big && (
        <Tabs
          key={ws.id}
          id={ws.id}
          tabs={tabs}
          chat={chat}
          onBase={(is) => {
            if (front) setTabs((w) => bring(w, ''))
            if (chat !== is) toggleChat()
          }}
          onBring={(key) => setTabs((w) => bring(w, key))}
          onClose={closeTab}
          onOpen={openTab}
          files={files}
          beside={fits ? !apart : null}
          onBeside={toggleBeside}
          list={list}
        />
      )}
      {ws && (
        <div className="wnotes">
          {stateOf(states, ws) === 'working' && <StuckLine key={ws.id} workspaceId={ws.id} line={latest[ws.id]} />}
          <RadarLine hits={radar[ws.id]} />
          {ws.on && <SitsOn below={ws.on.key} open={openBelow} />}
          {next && (
            <div className="stuck-line">
              <span className="stuck-text">{t('Next: {key} {title}', { key: next.key, title: next.title })}</span>
              <button type="button" className="quick-reply" aria-label={t('Start {key}', { key: next.key })} onClick={next.start}>
                {t('Start')}
              </button>
            </div>
          )}
          {ws.carried && <CarriedLines carried={ws.carried} />}
        </div>
      )}
      {ws && alone && stateOf(states, ws) === 'needs-you' && (
        <div className="tab-asks" role="status">
          <span>{t('Claude is waiting for you')}</span>
          <button
            type="button"
            className="btn p"
            onClick={() => {
              focusAt.current = () => center.current!.querySelector<HTMLElement>('.term-ask .ask') ?? tabInFront()
              showTalk()
            }}
          >
            {t('Answer')}
          </button>
        </div>
      )}
      <div className="room">
      <div className="talk-side" id="tab-talk" hidden={alone} {...(ws && !big && { role: 'tabpanel', 'aria-label': chat ? t('Chat') : t('Terminal@@view') })}>
      {away}
      {!big && review}
      {big}
      <div className="panes" hidden={Boolean(big)} ref={panes}>
        <div className={!ws || chat ? 'pane talk' : 'pane'} data-tour="terminal">
          {ws && !chat && (
            <div className="ph">
              <b>{t('terminal')}</b>
              <span>tmux · {ws.session}</span>
            </div>
          )}
          {stopped && (
            <Stopped
              key={ws.id}
              ws={ws}
              onReopened={onReopened}
              onForget={onForget}
            />
          )}
          {ws && chat ? (
            <OpenTab.Provider value={openTab}>
            <FilesOf.Provider value={ws.id}>
            <CodeLinks.Provider value={links}>
            {/* Its own key: with the bar's, a stopped work got two bars. */}
            <Chat key={`chat ${ws.id}`} waits={waits} tunes={!big && ws.mode !== 'review'} takes={takesFiles(stopped, asks)} id={ws.id} talk={ws.talk} folder={ws.path} qa={qa && { ...qa, shown: qa.shown !== false && !alone, liveTab: front?.kind === 'live' }} doing={stateOf(states, ws) === 'working' ? (latest[ws.id]?.text ?? own.working ?? t('Working…')) : null} state={states[ws.id]} stopped={stopped} onSub={onSub} sent={sent.of === ws.id ? sent.items : NONE} onLanded={onLanded} onTerminal={toggleChat} find={find.of === ws.id ? find.n : 0} goTo={find.to} onFound={endFind} />
            </CodeLinks.Provider>
            </FilesOf.Provider>
            </OpenTab.Provider>
          ) : ws?.alive ? (
            // A new tmux server can reuse the pane id: the reopen's stamp still gives a new key, so a new client.
            <Terminal key={startKey(ws)} id={ws.id} />
          ) : (
            !ws && (
              <Blank icon="chat" title={t('The conversation with your agent will show up here')}>
                <p>{t('Pick a work on the left, or start one with “New task”.')}</p>
              </Blank>
            )
          )}
        </div>
      </div>
      {ws && !big && <AsideCard key={`aside ${ws.id}`} work={ws.id} takes={takesFiles(stopped, asks)} />}
      {ws && !big && stateOf(states, ws) === 'needs-you' && (
        <div className="term-ask">
          <AgentCard key={ws.id} workspaceId={ws.id} activityAt={latest[ws.id]?.at} onAsks={onAsks} told={chat} />
        </div>
      )}
      {ws && !big && <Composer key={ws.id} workspaceId={ws.id} folder={ws.path} over={over} stopped={stopped} asks={asks} onSending={onSending} tools={
        <>
          {ws.talk && (
            <button type="button" className="btn" onClick={() => void window.atril.open.request(ws.id).catch(() => undefined).then((text) => onTask!(ws.repoId, text))}>
              {t('Turn into a task')}
            </button>
          )}
          {ws.mode !== 'review' && <EffortButton ws={ws} onChanged={() => void onReopened()} />}
          {!stopped && <ContextLine key={ws.id} ws={ws} state={stateOf(states, ws)} compacts={compacts} />}
        </>
      } />}
      </div>
      {ws && front && (
        <Opened
          key={ws.id}
          id={ws.id}
          o={front}
          files={files}
          working={stateOf(states, ws) === 'working'}
          takes={takesFiles(stopped, asks)}
          shown={qa?.shown !== false}
          onChange={(o) => setTabs((w) => add(w, o))}
          onClose={() => closeTab(keyOf(front))}
          onPointed={() => flushSync(showTalk)}
        />
      )}
      </div>
    </main>
  )
}
