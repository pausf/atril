import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { AwaySummary, Bots as BotsData, DoctorReport, JiraIssue, MenuAction, NextItem, PodsAsked, RemoveResult, RepoView, StateProblem, WorkRefusal, WorkspaceView } from '../preload/api'
import { type Failed, rejection } from './components/Problem'
import { FlowPanel, type CodeAsk, type SubAsk } from './flow/FlowPanel'
import type { GoTo } from './chat/Find'
import { MrLinks } from './chat/Links'
import { useCode } from './code/useCode'
import { composerId } from './components/AgentCard'
import { Steps } from './flow/Steps'
import { BigCode } from './flow/BigCode'
import { useBoxes, useFlow } from './flow/useFlow'
import { Leave } from './mcp/Leave'
import { Footer } from './components/Footer'
import { Rail, SCREENS, type Screen } from './components/Rail'
import { Sidebar } from './components/Sidebar'
import { SideButton } from './components/SideButton'
import { TopBar } from './components/TopBar'
import { useTuned } from './components/Effort'
import { startKey, Workspace } from './components/Workspace'
import { AwayCard } from './components/AwayCard'
import { ReviewCard } from './components/ReviewCard'
import { Setup } from './components/Setup'
import { Settings, type ConnectionId, type Reveal, type SectionId } from './settings/Settings'
import { Inbox, useInbox } from './inbox/Inbox'
import { MrScreen } from './mr/MrScreen'
import { Libretto } from './libretto/Libretto'
import { QaScreen } from './qa/QaScreen'
import { Skills } from './skills/Skills'
import type { QaPending } from './qa/pending'
import { Back, useAbsence } from './notices/Back'
import { Automations } from './automations/Automations'
import { BotRows } from './bots/BotRows'
import { Bots } from './bots/Bots'
import { NewBot } from './bots/NewBot'
import { Pods } from './pods/Pods'
import { Notices, useNotices, type NoticeTarget } from './notices/Notices'
import { useMrs } from './mr/useMrs'
import { StartDialog } from './inbox/StartDialog'
import { OwnTaskDialog, type OwnSeed } from './inbox/OwnTaskDialog'
import { NextUpStrip } from './components/NextUpStrip'
import { FocusBar } from './components/FocusBar'
import { AgentsOverview } from './components/AgentsOverview'
import { ViewSwitch } from './components/ViewSwitch'
import { FocusButton } from './components/FocusButton'
import { CloneChips, useClones } from './components/Cloning'
import { OpenProject } from './components/OpenProject'
import { PanelButton } from './components/PanelButton'
import { headingId } from './components/Projects'
import { Batuta } from './batuta/Batuta'
import { useOpenPanel } from './batuta/panel'
import { newQaSeen, QaOnBatuta } from './batuta/Testing'
import { useBotTalk } from './bots/BotTalk'
import { SILENT } from './batuta/Say'
import { Board, type BoardKept } from './board/Board'
import { inOrder, projectsOf } from './projects'
import { startOrAsk, useNextUp } from './nextup'
import { NavigationContext } from './settings/navigation'
import { focusRegion } from './focus'
import { IN_PANEL, Tour } from './tour/Tour'
import { Palette } from './palette/Palette'
import { paletteItems } from './palette/items'
import { UiProvider, useT, useFolded, useUi, useWide } from './ui'
import { requestFix } from './mr/FixCi'
import { askClose } from './components/WorkspaceList'
import { isStopped, stateOf, useAgentStates } from './agents'
import { Icon } from './components/Icon'
import { BotCorner } from './dock/BotCorner'
import { Halves } from './dock/Halves'
import { Status } from './dock/Status'
import { Works } from './dock/Works'

export function App() {
  return (
    <UiProvider>
      <Shell />
    </UiProvider>
  )
}

function Shell() {
  const { ui, setFolded, markTutorialSeen, dismissSetup, setLibrettoRepo, setPodsCluster, setPodsCompare, setTheme, setPalette: setUiPalette, setLanguage } = useUi()
  const states = useAgentStates()
  const [fresh, setFresh] = useState<string | null>(null)
  // The poll knows the new start: from here a «stopped» is a new one.
  if (fresh && ![undefined, 'stopped'].includes(states[fresh.split(':')[0]!])) setFresh(null)
  const [reveal, setReveal] = useState<Reveal>()
  const t = useT()
  const [tourOpen, setTourOpen] = useState(false)
  const [tourStart, setTourStart] = useState(-1)
  const unseen = ui !== null && !ui.tutorialSeen
  useEffect(() => {
    if (unseen) setTourOpen(true)
  }, [unseen])
  const closeTour = (): void => {
    setReveal(undefined)
    setTourOpen(false)
    setScreen('work')
    markTutorialSeen()
  }
  const [report, setReport] = useState<DoctorReport | null>(null)
  const problems = useMemo(() => (report ?? []).filter((r) => !r.ok), [report])
  const pending = problems.length > 0 || !!report?.some((r) => r.signedIn === false)

  const check = (): void => {
    window.atril
      .doctor()
      .then(setReport)
      .catch((err: unknown) =>
        setReport([{ tool: 'doctor', ok: false, problem: t("I couldn't check your tools."), detail: rejection(err), install: '' }])
      )
  }
  useEffect(check, [])
  // A tool installed, or a sign-in done, in another window shows up as soon as the person comes back (W71).
  useEffect(() => {
    if (!pending) return
    window.addEventListener('focus', check)
    return () => window.removeEventListener('focus', check)
  }, [pending])

  const [workspaces, setWorkspaces] = useState<WorkspaceView[]>([])
  // W145: a damaged workspaces.json; the list keeps what it last showed, so open terminals stay.
  const [wsProblem, setWsProblem] = useState<StateProblem | null>(null)
  const listWorkspaces = async (): Promise<WorkspaceView[] | null> => {
    const r = await window.atril.workspaces.list()
    if (!Array.isArray(r)) {
      setWsProblem(r.problem)
      return null
    }
    setWsProblem(null)
    setWorkspaces(r)
    return r
  }
  // A request opens its work from main.
  useEffect(() => window.atril.automations.onChange(() => void listWorkspaces()), [])
  useTuned(workspaces, () => void listWorkspaces())
  const [repos, setRepos] = useState<RepoView[] | null>(null)
  const listRepos = (): Promise<void> => window.atril.repos.list().then((r) => setRepos(Array.isArray(r) ? r : null), () => undefined)
  /** False until listed: the setup card must not flash before the real list arrives. */
  const [listed, setListed] = useState(false)
  const [worked, setWorked] = useState<boolean | null>(null)
  const [openDoctor, setOpenDoctor] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const selectedWs = workspaces.find((w) => w.id === selected)
  const [asked, setScreen] = useState<Screen | null>(null)
  const [learnt, setLearnt] = useState<'skills' | 'lessons'>('skills')
  // W1802: until something is opened, the design chosen says where. A list that cannot be read is told in Work's sidebar (W1574).
  const batuta = ui?.view === 'batuta' && wsProblem === null
  const screen = asked === null ? (ui?.own?.opens && (ui.own.opens !== 'batuta' || batuta) ? ui.own.opens : batuta ? 'batuta' : 'work') : asked === 'batuta' && !batuta ? 'work' : asked
  /** W1816: Batuta's box; what did not arrive is there on coming back. */
  const [saying, setSaying] = useState(SILENT)
  /** W1833: what Batuta knows of each QA. */
  const [qaSeen] = useState(newQaSeen)
  useEffect(() => qaSeen.states(states), [qaSeen, states])
  // «Conecta Jira» in Tasks lands on Settings with the Jira row open; any other way out of Settings forgets it.
  const [jiraOpen, setJiraOpen] = useState(false)
  /** V26: the run a notice asked for; the screen reads it once. */
  const [autoRun, setAutoRun] = useState<{ id: string }>()
  /** W1585: the task the board asked Tareas for. */
  const [litTask, setLitTask] = useState<{ key: string }>()
  const [board, setBoard] = useState<BoardKept>({ only: null, merged: [] })
  /** V27: the bot a notice is about. */
  const [botShown, setBotShown] = useState<{ id?: string }>({})
  /** BT4, BT11: the bots, for the rail's count and the sidebar. */
  const [openbot, setOpenbot] = useState<BotsData>({ state: 'missing' })
  /** BT25: the new one's dialog. */
  const [newBot, setNewBot] = useState(false)
  const closeNewBot = useCallback(() => setNewBot(false), [])
  const [podsDown, setPodsDown] = useState(0)
  // P14: the count is of the cluster that was shown.
  useEffect(() => setPodsDown(0), [ui?.podsCluster])
  const [podAsked, setPodAsked] = useState<PodsAsked>()
  const [botOn, setBotOn] = useState<string | null>(null)
  /** BT29: what is half written to each bot in Batuta. */
  const botTalk = useBotTalk()
  const batutaPanel = useOpenPanel(openbot, botTalk, screen === 'batuta', workspaces.some((w) => !w.merged))
  useEffect(() => {
    const load = (): void => void window.atril.bots.get().then(setOpenbot, () => undefined)
    load()
    return window.atril.bots.onChange(load)
  }, [])
  useEffect(() => {
    setAutoRun(undefined)
    setBotShown({})
    setPodAsked(undefined)
    setLitTask(undefined)
    if (screen === 'settings') return
    setJiraOpen(false)
    setReveal(undefined)
  }, [screen])
  /** BT8: a bot's answer becomes a task. */
  const seedTask = (text: string): void => {
    setOwnSeed({ text })
    setDialog('task')
  }
  const showBot = (id: string): void => {
    setBotShown({ id })
    setScreen('bots')
  }
  const showPod = ({ cluster, ns, of }: PodsAsked): void => {
    setPodsCluster(cluster)
    setPodAsked({ cluster, ns, of })
    setScreen('pods')
  }
  const showRun = (id: string): void => {
    setAutoRun({ id })
    setScreen('automations')
  }
  // Settings adds, moves and removes repos: the sidebar catches up on the way out.
  useEffect(() => {
    if (screen === 'work') void listRepos()
  }, [screen])
  // W77: never stored, focus is for the moment. It only holds on Trabajo with a workspace selected:
  // elsewhere the pill is not on screen, so main must notify as usual (W78).
  const [focusMode, setFocusMode] = useState(false)
  const focused = focusMode && selected !== null && screen === 'work'
  /** W79: the workspace open at the first jump; later jumps and manual switches leave it alone. */
  const [returnTo, setReturnTo] = useState<string | null>(null)
  const exitFocus = (): void => {
    setFocusMode(false)
    setReturnTo(null)
  }
  const [all, setAll] = useState(false)
  const toggleFocus = (): void => {
    if (focused) exitFocus()
    else if (screen === 'work' && selected) {
      setFocusMode(true)
      setAll(false)
    }
  }
  // W81: «Todos», never stored; focus is for one workspace, so entering it turns focus off (W77).
  const showAll = (on: boolean): void => {
    setAll(on)
    if (on) exitFocus()
  }
  // W890, W894, W896: each switch tells main; a summary shows only while its work is still the selected one.
  const [away, setAway] = useState<{ id: string; summary: AwaySummary } | null>(null)
  const visiting = useRef<string | null>(null)
  useEffect(() => {
    setAway(null)
    visiting.current = selected
    void window.atril.away
      .visit(selected)
      .then((summary) => {
        if (summary && selected && visiting.current === selected) setAway({ id: selected, summary })
      })
      .catch(() => undefined)
  }, [selected])
  const flow = useFlow(selected)
  const boxes = useBoxes(selected, flow ?? null)
  // F39: the enlarged code of one box, never stored. It lives where the terminal is, so only on «Uno».
  const [big, setBig] = useState<{ index: number; file?: string } | null>(null)
  // W522: below 1240 px the Libretto panel is a drawer; opening a box's code closes it so the code is not covered.
  const [panelAsked, setPanelOpen] = useState(false)
  const wide = useWide()
  const dock = ui?.look === 'dock'
  // W1882: with the dock the conversation has the whole width until the panel is asked for.
  const [panelKept, togglePanel] = useFolded(dock ? 'dock-panel' : 'panel', dock)
  // W1916: the tour opens what it tells about, and leaves it as it was.
  const touring = dock && IN_PANEL.includes(reveal?.card ?? '')
  const panelFolded = panelKept && !touring
  const panelOpen = panelAsked || touring
  // W1573: hidden by the person; the tutorial, which points at it, and a list that cannot be read, which is told in it, show it meanwhile (W1574).
  const [barFolded, toggleBar] = useFolded('sidebar', false)
  // W1880: over the window, so never left open for the next start.
  const [drawer, setDrawer] = useState(false)
  const sideFolded = dock ? !drawer : barFolded
  const toggleSide = dock ? () => setDrawer((o) => !o) : toggleBar
  const sideHidden = sideFolded && !(tourOpen && !dock) && wsProblem === null
  const showPanel = (): void => {
    if (!wide) setPanelOpen(true)
    else if (panelFolded) togglePanel()
  }
  const [reportAsk, setReportAsk] = useState(0)
  const codeFiles = useCode(selected)
  const [codeAsk, setCodeAsk] = useState<CodeAsk>({ n: 0 })
  const showCode = (to: Omit<CodeAsk, 'n'>): void => {
    // Folded, the panel takes no focus: it opens first.
    flushSync(showPanel)
    setCodeAsk((was) => ({ ...to, n: was.n + 1 }))
  }
  const [subAsk, setSubAsk] = useState<SubAsk>({ n: 0, id: '' })
  const showSub = (id: string): void => {
    flushSync(showPanel)
    setSubAsk((was) => ({ n: was.n + 1, id }))
  }
  useEffect(() => {
    if (big) setPanelOpen(false)
  }, [big])
  const bigAvailable = screen === 'work' && !all && selected !== null
  const bigBox = big ? boxes.boxes.find((b) => b.index === big.index) : undefined
  useEffect(() => window.atril.menu.setBig(bigAvailable), [bigAvailable])
  useEffect(() => {
    if (!bigAvailable || (big && !bigBox)) setBig(null)
  }, [bigAvailable, big, bigBox])
  useEffect(() => setBig(null), [selected])
  const inbox = useInbox()
  const next = useNextUp()
  const mrs = useMrs()
  // W1857: an agent that stops may have just opened one.
  const working = useRef<string[]>([])
  const stopped = useRef<boolean>(undefined)
  useEffect(() => {
    const now = Object.keys(states).filter((id) => states[id] === 'working')
    if (screen === 'batuta' && working.current.some((id) => !now.includes(id))) stopped.current = true
    working.current = now
    // What is being read now may have begun before.
    if (!stopped.current || mrs.loading) return
    stopped.current = false
    void mrs.refresh()
  }, [states, screen, mrs.loading, mrs.refresh])
  const notices = useNotices()
  const [absence, closeAbsence] = useAbsence(notices.items)
  const [openUrl, setOpenUrl] = useState<string | null>(null)
  const openMr = useCallback((url: string): void => {
    setOpenUrl(url)
    setScreen('mr')
  }, [])
  const mrLinks = useMemo(() => ({ openMr }), [mrs.result, inbox.issues, openMr])
  const [starting, setStarting] = useState<(JiraIssue & { stay?: boolean }) | null>(null)
  const [dialog, setDialog] = useState<'task' | 'work' | null>(null)
  /** W1457: the project a new task was asked from. */
  const [newIn, setNewIn] = useState<string | undefined>(undefined)
  const newWork = (repoId?: string): void => {
    setNewIn(repoId)
    setDialog('work')
  }
  const closeTask = (): void => {
    setDialog(null)
    setNewIn(undefined)
    setOwnSeed(undefined)
  }
  // What else to do with the one opened, when a task asked for it; `opened`, only with a folder: a clone never takes the screen. Null, nothing is being opened.
  const [openingProject, setOpeningProject] = useState<{ then?: (id: string) => void; opened?: (id: string) => void } | null>(null)
  const [ownSeed, setOwnSeed] = useState<OwnSeed | undefined>(undefined)
  const taskIn = (repoId: string | undefined, text: string): void => {
    setNewIn(repoId)
    setOwnSeed({ text })
    setDialog('task')
  }
  const [startError, setStartError] = useState<string | Failed | null>(null)
  /** The palette's starting query; null while it is closed. */
  const [palette, setPalette] = useState<string | null>(null)
  const quickBusy = useRef(false)
  /** W113: the work whose QA a notice asked for. */
  const [qaStart, setQaStart] = useState<{ id: string | null }>({ id: null })
  const [qaPending, setQaPending] = useState<Record<string, QaPending>>({})

  useEffect(() => {
    void window.atril.snapshotView().then((v) => {
      const named = SCREENS.find((s) => s === v)
      if (named) setScreen(named)
      if (v === 'skills-state' || v === 'skills-editor' || v === 'skills-plugins' || v === 'skills-usage') setScreen('skills')
      if (v === 'mr-score' || v === 'mr-thread' || v === 'mr-lens') setScreen('mr')
      if (v === 'tasks-board') setScreen('tasks')
      if (v === 'settings-board') connect()
      if (v === 'create-repo' || v === 'settings-harness') connect('repos')
      if (v === 'settings-crashes') connect('help')
      if (v === 'tasks-own' || v === 'tasks-refine') {
        setScreen('tasks')
        setDialog('task')
      }
      // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=tasks-refine opens «Afinar la petición» answered, with Claude's questions, without calling Claude.
      if (v === 'tasks-refine')
        setOwnSeed({
          text: 'Añadir filtro de laboratorios al listado de productos', // i18n-ignore
          fixed: ['El listado filtra por laboratorio y recuerda el filtro', 'La app móvil', '', ''], // i18n-ignore
          asked: [
            { q: '¿Se pueden elegir varios laboratorios a la vez?', a: 'Sí, varios' }, // i18n-ignore
            { q: '¿El filtro va en la URL para poder compartirlo?', a: '' }, // i18n-ignore
            { q: '¿Qué se enseña si un laboratorio no tiene productos?', a: '' } // i18n-ignore
          ]
        })
      // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=palette opens it with a query typed for a photo.
      if (v === 'palette') setPalette('listado')
      // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=focus turns focus mode on over the first workspace for a photo.
      if (v === 'focus') setFocusMode(true)
      // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=overview opens «Todos» for a photo.
      if (v === 'overview') setAll(true)
      if (v === 'start') {
        setScreen('tasks')
        // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=start opens the dialog on a fake issue so it can be photographed without Jira.
        setStarting({ key: 'PF-4870', summary: 'Filtro de laboratorios en el listado', type: 'Story', status: 'To Do', statusId: '2', project: 'PF', components: [], group: 'todo' }) // i18n-ignore
      }
      const at = /^tour(\d+)$/.exec(v ?? '')
      if (at) setTourStart(Number(at[1]))
    })
  }, [])

  useEffect(() => {
    void (async () => {
      const list = await listWorkspaces()
      setListed(true)
      // Dev snapshot: show the first workspace without a click.
      if (list?.[0] && (await window.atril.snapshotWorkspace())) return setSelected(list[0].id)
      // W1919: what was chosen meanwhile stays.
      const last = list && (await window.atril.away.last(list.filter((w) => !w.merged).map((w) => w.id)))
      setSelected((now) => now ?? last)
    })()
  }, [])

  useEffect(() => {
    let pushed = false
    void window.atril.history.list().then((e) => !pushed && setWorked(e.length > 0), () => setWorked(false))
    return window.atril.history.onChange((e) => {
      pushed = true
      setWorked(e.length > 0)
      // W1211: main's merged sweep closes works or marks why it kept them; either way the list changed.
      void listWorkspaces()
    })
  }, [])
  // W97: only for someone who never worked here, and never over the tutorial. A live workspace is any listed one,
  // stopped in tmux or not; the closed ones are in the history.
  const setup = listed && worked === false && ui !== null && !ui.setupDismissed && !tourOpen && workspaces.length === 0 && wsProblem === null

  // A notification click must show the workspace, not just select it behind another screen (W38).
  useEffect(
    () =>
      window.atril.status.onOpen((id) => {
        setSelected(id)
        setAll(false)
        setScreen('work')
      }),
    []
  )

  // W1500, W1574: the question lives in the work's row, so the sidebar is there for it.
  const closeFromOutside = (id: string): void => {
    exitFocus()
    setFolded('sidebar', false)
    setDrawer(true)
    askClose(id)
  }
  // W186, W187, W194: a Mac notification brings the window to what it was about.
  useEffect(
    () =>
      window.atril.notify.onOpen((to) => {
        if (to.kind === 'notices') return setScreen('notices')
        if (to.kind === 'auto') return showRun(to.id)
        if (to.kind === 'bot') return showBot(to.id)
        if (to.kind === 'pod') return showPod(to)
        if (to.kind === 'close') {
          setSelected(to.id)
          setAll(false)
          setScreen('work')
          return closeFromOutside(to.id)
        }
        if (to.kind === 'fixCi') requestFix(to.url)
        setOpenUrl(to.url)
        setScreen('mr')
      }),
    []
  )
  useEffect(() => window.atril.menu.setState(selected, workspaces.length), [selected, workspaces.length])
  // V21: a workspace on screen has had its questions seen.
  useEffect(() => {
    if (screen === 'work' && selected) void window.atril.notices.seen(selected).catch(() => undefined)
  }, [screen, selected])
  // Also on load: a reload starts with focus off, and main must know (W78).
  useEffect(() => window.atril.menu.setFocus(focused, screen === 'work' && selected !== null), [focused, screen, selected])
  // W79: in focus, the agents waiting except the open one, in N1 order; tasks never count.
  const waiting = focused
    ? next.flatMap((n) => (n.kind === 'agent' && n.id !== selected ? workspaces.filter((w) => w.id === n.id) : []))
    : []
  const jump = (id: string): void => {
    if (returnTo === null) setReturnTo(selected)
    setSelected(id)
  }
  // A workspace removed while remembered is forgotten, so the next jump can remember a new one.
  useEffect(() => {
    if (returnTo !== null && !workspaces.some((w) => w.id === returnTo)) setReturnTo(null)
  }, [workspaces, returnTo])
  const goBack = async (): Promise<void> => {
    if (returnTo === null) return
    setReturnTo(null)
    // Re-listed: a workspace closed meanwhile is not gone back to.
    const list = await listWorkspaces()
    if (list?.some((w) => w.id === returnTo)) setSelected(returnTo)
  }
  // N2: ⌘↩ only where the list is on screen or one click away; in focus, only for a waiting agent (W79).
  const nextEnabled = focused ? waiting.length > 0 : (screen === 'work' || screen === 'tasks' || screen === 'batuta') && next.length > 0
  useEffect(() => window.atril.menu.setNext(nextEnabled), [nextEnabled])

  /** W1668: the message chosen in the palette, until its work takes it. */
  const [goTo, setGoTo] = useState<GoTo | null>(null)
  const wentTo = useCallback(() => setGoTo(null), [])
  const openWorkspace = (id: string): void => {
    pick(id)
    setScreen('work')
  }
  /** W1804: what was pressed goes away with Batuta, or with the factory (K57), so the focus goes to the box, or to Work itself where nobody listens. */
  const openFromBatuta = (id: string): void => {
    flushSync(() => openWorkspace(id))
    ;(document.getElementById(composerId(id)) ?? document.querySelector<HTMLElement>('.rail [aria-current]')!).focus()
  }
  /** W1831: the card's button goes away too, so the focus goes to QA. */
  const openQaFromBatuta = (id: string): void => {
    flushSync(() => showQa(id))
    document.querySelector<HTMLElement>('.rail [aria-current]')!.focus()
  }
  /** W1820: the same, with its code in the panel. */
  const changesFromBatuta = (id: string): void => {
    openFromBatuta(id)
    showCode({})
  }
  /** W1559: the project's conversation, ready to write in. */
  const talk = async (repoId: string): Promise<WorkRefusal | undefined> => {
    const r = await window.atril.open.talk(repoId)
    if ('error' in r) return r
    if (stateOf(states, r.workspace) === 'stopped') setFresh(startKey(r.workspace))
    await listWorkspaces()
    flushSync(() => openWorkspace(r.workspace.id))
    document.getElementById(composerId(r.workspace.id))?.focus()
    return undefined
  }
  /** Choosing a workspace shows it: from «Todos» that means «Uno». */
  const pick = (id: string): void => {
    setSelected(id)
    setAll(false)
    setDrawer(false)
  }
  // The projects stay beside every other screen while the window has room for both; Automations has a list of its own (AU21).
  const beside = !dock && screen !== 'work' && screen !== 'batuta' && screen !== 'automations' && wide && !sideHidden
  /** There is a place for it, and nothing else decides about it. */
  const sideFits = !focused && !tourOpen && wsProblem === null && (screen === 'work' || (!dock && wide && screen !== 'batuta'))
  const flipSide = (): void => {
    if (!sideFits) return
    const inside = document.activeElement?.closest('.col.left')
    flushSync(toggleSide)
    if (inside) document.querySelector<HTMLElement>('.side-toggle')?.focus()
  }
  const showSide = (): void => {
    if (sideFolded) flushSync(toggleSide)
  }
  const overviewAvailable = screen === 'work' && workspaces.length > 0
  const botRows = <BotRows data={openbot} current={screen === 'bots' ? botOn : null} onPick={showBot} onNew={() => setNewBot(true)} onNext={() => (setScreen('bots'), setNewBot(true))} />
  useEffect(() => window.atril.menu.setOverview(overviewAvailable), [overviewAvailable])

  // Only on leaving Work: a close asked from outside opens it on the way in.
  useEffect(() => {
    if (screen !== 'work') setDrawer(false)
  }, [screen])
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return
      flushSync(() => setDrawer(false))
      document.querySelector<HTMLElement>('.side-toggle')?.focus()
    }
    const onPress = (e: PointerEvent): void => {
      if (!(e.target as Element).closest('.col.left, .side-toggle, [role="menu"], [popover], .modal')) setDrawer(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPress)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPress)
    }
  }, [drawer])
  const asListed = inOrder(repos ?? [], workspaces).filter((w) => !w.merged)
  // W1896: only the works' column; the sidebar is by project already.
  const waits = (w: WorkspaceView): number => (stateOf(states, w) === 'needs-you' ? 0 : 1)
  const inWork = ui?.own?.order === 'waiting' ? asListed.toSorted((a, b) => waits(a) - waits(b)) : ui?.own?.order === 'project' ? asListed.toSorted((a, b) => a.repoId.localeCompare(b.repoId)) : asListed
  const sideButton = <SideButton open={!focused && !sideHidden && (screen === 'work' || (wide && screen !== 'batuta'))} fits={sideFits} onClick={flipSide} dock={dock} />

  const go = (s: Screen): void => {
    setOpenUrl(null)
    setQaStart({ id: null })
    setScreen(s)
  }

  /** One work's QA, or all the tests. */
  const showQa = (id: string | null): void => {
    setQaStart({ id })
    setScreen('qa')
  }

  // V6: only what the latest listing (or the workspace list) still holds can be opened.
  const openNotice = (to: NoticeTarget): string | null => {
    if (to.kind === 'forge') {
      void window.atril.mr.open(to.url)
      return null
    }
    if (to.kind === 'auto') {
      showRun(to.id)
      return null
    }
    if (to.kind === 'bot') {
      showBot(to.id)
      return null
    }
    if (to.kind === 'pod') {
      showPod(to)
      return null
    }
    if (to.kind !== 'mr') {
      if (!workspaces.some((w) => w.id === to.id)) return t('That workspace is gone')
      if (to.kind === 'qa') {
        showQa(to.id)
        return null
      }
      openWorkspace(to.id)
      if (to.kind === 'close') closeFromOutside(to.id)
      return null
    }
    const r = mrs.result
    // M108: not listed yet, or a forge that failed, is not gone: the MR screen says which.
    if (r && r.errors.length === 0 && ![...r.mine, ...r.review, ...r.following].some((m) => m.url === to.url)) return t('This MR is no longer in the list')
    setOpenUrl(to.url)
    setScreen('mr')
    return null
  }

  // W1762: a finished turn may free the next sub-task, or leave a work rebased.
  const done = workspaces.filter((w) => w.jiraKey && states[w.id] === 'done').map((w) => w.id).join()
  useEffect(() => {
    if (!done) return
    void inbox.refresh()
    void listWorkspaces()
  }, [done])
  const below = workspaces.find((w) => w.mode !== 'review' && w.repoId === selectedWs?.repoId && w.branch === selectedWs.on?.branch)
  const after = inbox.issues.find((i) => i.next?.workId === selected)

  const openNext = (item: NextItem | undefined): void => {
    if (item?.kind === 'agent') openWorkspace(item.id)
    else if (item) {
      const issue = inbox.issues.find((i) => i.key === item.key)
      // Not loaded here yet: Tasks refetches on mount, so the task shows up there.
      if (issue) setStarting(issue)
      else setScreen('tasks')
    }
  }

  // W1314: one subscription; the effect event reads the render React last committed, so an action that lands
  // between the DOM commit and the passive effects never sees the previous render's lists.
  const onMenu = useEffectEvent((a: MenuAction): void => {
    // W1931: over a drawing, leaving the work would throw it away.
    if (document.querySelector('dialog[aria-modal="true"]')) return
    if (a.kind === 'next') {
      // W204, W1814: ⌘↩ in a box that writes to an agent sends it; elsewhere it is N2 / W79.
      const typing = document.activeElement
      if (typing instanceof HTMLTextAreaElement && typing.form?.matches('.composer, .say, .bot-box')) return void typing.form.requestSubmit()
      if (!focused) return openNext(next[0])
      if (waiting[0]) jump(waiting[0].id)
      return
    }
    if (a.kind === 'back') return void goBack()
    if (a.kind === 'select') {
      // W562: the digits count the rows of «Work in progress», where a merged work is not.
      const ws = inOrder(repos ?? [], workspaces).filter((w) => !w.merged)[a.index]
      if (ws && screen === 'batuta') openWorkspace(ws.id)
      else if (ws) pick(ws.id)
      return
    }
    // W54: ⌘K does nothing while any dialog, the palette included, is open.
    if (a.kind === 'palette') {
      if (!document.querySelector('[aria-modal="true"]')) setPalette('')
      return
    }
    if (a.kind === 'focusMode') {
      toggleFocus()
      return
    }
    if (a.kind === 'bigCode') {
      if (big) return setBig(null)
      const target = boxes.boxes.find((b) => b.state === 'current') ?? boxes.boxes.filter((b) => b.state === 'closed').at(-1)
      if (bigAvailable && target) setBig({ index: target.index })
      return
    }
    if (a.kind === 'code') {
      if (bigAvailable) showCode({ back: wide ? !panelFolded : panelOpen })
      return
    }
    // The work that is on screen answers it; the enlarged code would cover the conversation.
    if (a.kind === 'find') return void (document.querySelector('[aria-modal="true"]') ?? setBig(null))
    if (a.kind === 'overview') {
      if (overviewAvailable) showAll(!all)
      return
    }
    if (a.kind === 'sidebar') return flipSide()
    if (a.kind === 'tutorial') setTourOpen(true)
    else {
      // ponytail: flushSync, not an effect: a folded panel takes no focus until it is on screen.
      if (a.target === 'flow')
        flushSync(() => {
          showPanel()
        })
      else if (sideFits) showSide()
      focusRegion(a.target)
    }
  })
  useEffect(() => window.atril.menu.onAction((a) => onMenu(a)), [])

  // Start already created the workspace in main: only the list and the inbox links are stale.
  const started = async (ws: WorkspaceView, stay?: boolean): Promise<void> => {
    await listWorkspaces()
    if (!stay) setSelected(ws.id)
  }

  const showProject = (id: string): void => {
    // Batuta has no list of projects: a new one is seen in Work's.
    if (screen === 'batuta') flushSync(() => setScreen('work'))
    showSide()
    flushSync(() => setFolded(`project:${id}`, false))
    document.getElementById(headingId(id))?.focus()
  }

  // W1549: it shows without taking the focus or the screen: the person is doing something else.
  const clones = useClones((id) => void listRepos().then(() => setFolded(`project:${id}`, false)))

  const reveals = (card?: string): void => setReveal((r) => ({ card, n: (r?.n ?? 0) + 1 }))
  const connect = (card?: ConnectionId | SectionId): void => {
    reveals(card)
    setScreen('settings')
  }

  /** `stay`: the board and Batuta start it without leaving nor opening it (W1858), and tell what went wrong in the card. */
  const beginStart = async (issue: JiraIssue, optionClick: boolean, stay = false): Promise<string | Failed | null> => {
    if (quickBusy.current) return null
    quickBusy.current = true
    const say = (e: string | Failed | null): string | Failed | null => {
      setStartError(e)
      return e
    }
    say(null)
    try {
      const r = await startOrAsk(issue, optionClick)
      if (r.kind === 'dialog') {
        setStarting({ ...issue, stay })
        return null
      }
      if (r.kind === 'error') return say(r.error)
      await started(r.workspace, stay)
      void inbox.refresh()
      if (r.transitionError) return say(t('It is running, but {detail}', { detail: `${r.transitionError.charAt(0).toLowerCase()}${r.transitionError.slice(1)}` }))
      if (!stay) openWorkspace(r.workspace.id)
      return null
    } catch (e) {
      return say({ what: t("Atril couldn't start the work."), detail: rejection(e), retry: () => void beginStart(issue, optionClick) })
    } finally {
      quickBusy.current = false
    }
  }

  const seeTask = (key: string): void => {
    setLitTask({ key })
    setScreen('tasks')
  }

  const remove = async (id: string, forget = false): Promise<RemoveResult> => {
    const r = await (forget ? window.atril.workspaces.forget(id) : window.atril.workspaces.remove(id))
    if ('error' in r) return r
    // The one open now, not when it began to close.
    setSelected((open) => (open === id ? null : open))
    await listWorkspaces()
    return r
  }


  const items = () =>
    paletteItems({
      t,
      batuta,
      lessons: dock
        ? () => {
            setLearnt('lessons')
            go('skills')
          }
        : undefined,
      workspaces,
      states,
      mrs: mrs.result,
      issues: inbox.issues,
      go,
      openWorkspace,
      openMr,
      // Tasks' own button: Abrir trabajo when it already has one, Empezar otherwise (I20/I21).
      startTask: (issue) => {
        if (issue.workspaceId) return openWorkspace(issue.workspaceId)
        setScreen('tasks')
        void beginStart(issue, false)
      },
      newWork: () => newWork(),
      newTask: () => setDialog('task'),
      refreshMrs: () => void mrs.refresh(),
      markAllRead: () => notices.markRead('all'),
      tutorial: () => setTourOpen(true),
      setTheme,
      setPalette: setUiPalette,
      setLanguage,
      connect,
      copyReport:
        selected && flow?.change
          ? () => {
              openWorkspace(selected)
              showPanel()
              setReportAsk((n) => n + 1)
            }
          : undefined
    })

  /** W1900: with the dock, Tasks has the ideas beside. */
  const halves = (at: 'tasks' | 'libretto', half: ReactNode): ReactNode =>
    dock ? (
      <Halves name={t('Tasks')} halves={{ tasks: t('Your tasks'), libretto: t('Queued ideas') }} at={at} onPick={setScreen}>
        {half}
      </Halves>
    ) : (
      half
    )
  const rail = <Rail screen={screen} onChange={go} reviews={mrs.result?.review.length ?? 0} unread={notices.unread} bots={openbot.state === 'ok' ? openbot.bots.filter((b) => b.waits.length > 0).length : 0} down={podsDown} batuta={batuta} dock={dock ? { waiting: inWork.filter((w) => stateOf(states, w) === 'needs-you').length, tasks: next.filter((n) => n.kind === 'task').length } : undefined} />
  const barEnd = (
    <>
      {!ui?.own?.hide?.includes('top-usage') && <Footer works={workspaces} onOpen={openWorkspace} inBar />}
      <button type="button" className="ibtn" aria-label={t('Search')} title={`${t('Search')} ⌘K`} onClick={() => setPalette('')}>
        <Icon name="find" size={16} />
      </button>
      <button type="button" className="ibtn bell" aria-current={screen === 'notices' ? 'page' : undefined} aria-label={notices.unread ? t('Notices: {n} unread', { n: notices.unread }) : t('Notices')} title={t('Notices')} onClick={() => go('notices')}>
        <Icon name="notices" size={16} />
        {notices.unread > 0 && <i />}
      </button>
    </>
  )

  return (
    <div className={dock ? 'win docked' : 'win'}>
      <NavigationContext.Provider
        value={{
          openSettings: () => connect(),
          openRepos: () => connect('repos'),
          openConnection: connect,
          openAutomations: () => setScreen('automations'),
          openJiraSettings: () => {
            setJiraOpen(true)
            connect()
          },
          openWorkspace: (id) => void listWorkspaces().then(() => openWorkspace(id))
        }}
      >
        <TopBar start={!dock && sideButton} end={dock && barEnd} problems={problems} screen={screen} openDoctor={openDoctor} onRecheck={check}>
          {focused ? (
            <FocusBar waiting={waiting} back={workspaces.find((w) => w.id === returnTo)} onJump={jump} onBack={() => void goBack()} onExit={exitFocus} />
          ) : dock ? (
            !ui?.own?.hide?.includes('top-waits') && <Status works={inWork} states={states} next={next[0]} onNext={() => openNext(next[0])} />
          ) : (
            <NextUpStrip items={next} workspaces={workspaces} onOpen={openNext} onTasks={() => setScreen('tasks')} hint={nextEnabled} />
          )}
          <CloneChips clones={clones} onReady={(id) => (flushSync(() => setScreen('work')), showProject(id))} onFailed={() => setOpeningProject({})} />
        </TopBar>
        <Back
          absence={absence}
          opened={screen === 'work' ? (selected ?? null) : null}
          items={notices.items}
          workspaces={workspaces}
          states={states}
          onOpen={openNotice}
          onRead={notices.markRead}
          onAll={() => {
            closeAbsence()
            setScreen('notices')
          }}
          onClose={closeAbsence}
        />
        <div className="shell">
          {dock ? (
            <div className="deck">
              {rail}
              <BotCorner {...(screen === 'batuta' ? { data: batutaPanel.data, open: batutaPanel.open, onPick: batutaPanel.press, onEscape: batutaPanel.onEscape } : { data: openbot, onPick: showBot })} onNew={() => setNewBot(true)} onAll={() => go('bots')} />
            </div>
          ) : (
            rail
          )}
          {dock && !focused && screen === 'work' && <Works works={inWork} states={states} selected={selected} files={codeFiles} onOpen={openWorkspace} onNew={newWork} projects={sideButton} />}
          {/* Hidden, not unmounted: the terminals must survive a visit to Settings. */}
          <div className={beside ? 'work beside' : 'work'} hidden={screen !== 'work' && !beside}>
            <div className={`${focused ? 'body focus' : all ? 'body all' : 'body'}${dock || focused || sideHidden ? ' no-side' : ''}${panelOpen ? ' panel-open' : ''}${panelFolded ? ' no-panel' : ''}`}>
              {!focused && !sideHidden && (
                <Sidebar
                  workspaces={workspaces}
                  problem={wsProblem}
                  selected={selected}
                  onSelect={openWorkspace}
                  onRemove={remove}
                  onForget={(id) => remove(id, true)}
                  repos={repos}
                  onNewTask={newWork}
                  onTalk={talk}
                  onOpenProject={() => setOpeningProject({})}
                  inbox={inbox}
                  onOpenTasks={() => setScreen('tasks')}
                  bots={!dock && botRows}
                />
              )}
              {all && !beside && <AgentsOverview workspaces={inOrder(repos ?? [], workspaces)} onOpen={pick} switcher={<ViewSwitch all={all} onChange={showAll} />} />}
              {/* Hidden, not unmounted, in «Todos»: the terminal must survive. */}
              <div className="one-work" hidden={all || beside}>
                {setup ? (
                  <Setup
                    report={report}
                    active={screen === 'work'}
                    projects={repos?.length}
                    onTools={() => setOpenDoctor((n) => n + 1)}
                    onOpenProject={() => setOpeningProject({})}
                    onNewWork={() => newWork()}
                    onDismiss={dismissSetup}
                  />
                ) : (
                  <MrLinks.Provider value={mrLinks}>
                  <Workspace
                    files={codeFiles}
                    goTo={goTo}
                    onWent={wentTo}
                    ws={workspaces.find((w) => w.id === selected)}
                    qa={{ pending: qaPending, setPending: setQaPending, onAll: () => showQa(null), onWork: showQa, shown: screen === 'work' && !all && !bigBox }}
                    onSub={showSub}
                    onTask={(repoId, text) => {
                      setOwnSeed(text ? { text } : undefined)
                      newWork(repoId)
                    }}
                    fresh={fresh}
                    openBelow={below && (() => setSelected(below.id))}
                    // As Tareas' «Start»; what goes wrong is said there.
                    next={after && { key: after.key, title: after.summary, start: () => void beginStart(after, false).then((e) => e && setScreen('tasks')) }}
                    onReopened={async (started) => {
                      if (started) setFresh(startKey(started))
                      await listWorkspaces()
                    }}
                    onForget={(id) => remove(id, true)}
                    away={
                      away && selectedWs && away.id === selectedWs.id ? <AwayCard ws={selectedWs} summary={away.summary} onDone={() => setAway(null)} /> : null
                    }
                    review={selectedWs && <ReviewCard key={`review:${selectedWs.id}`} ws={selectedWs} flow={flow} />}
                    big={bigBox && selected ? <BigCode key={bigBox.index} workspaceId={selected} box={bigBox} tick={boxes.tick} start={big?.file} onClose={() => setBig(null)} /> : null}
                    switcher={
                      <>
                        <ViewSwitch all={all} onChange={showAll} />
                        <FocusButton on={focused} disabled={selected === null} onClick={toggleFocus} />
                        <PanelButton open={wide ? !panelFolded : panelOpen} onClick={wide ? togglePanel : () => setPanelOpen((o) => !o)} />
                      </>
                    }
                  />
                  </MrLinks.Provider>
                )}
                <FlowPanel
                  steps={selectedWs && <Steps ws={selectedWs} flow={flow ?? null} />}
                  workspaceId={selected}
                  jiraKey={selectedWs?.jiraKey}
                  stopped={selectedWs !== undefined && isStopped(states, selectedWs)}
                  flow={flow}
                  boxes={boxes}
                  onBig={(index, file) => setBig({ index, file })}
                  reportAsk={reportAsk}
                  subAsk={subAsk}
                  tests={dock ? { pending: qaPending, setPending: setQaPending, onWork: showQa } : undefined}
                  shown={screen === 'work' && !all && (wide ? !panelFolded : panelOpen)}
                  code={{
                    files: codeFiles,
                    working: selectedWs !== undefined && stateOf(states, selectedWs) === 'working',
                    ask: codeAsk
                  }}
                  onOpenLibretto={() => {
                    const repoId = workspaces.find((w) => w.id === selected)?.repoId
                    if (repoId) setLibrettoRepo(repoId)
                    setScreen('libretto')
                  }}
                />
              </div>
            </div>
          </div>
          {screen === 'batuta' && (
            <QaOnBatuta.Provider value={{ seen: qaSeen, order: inOrder(repos ?? [], workspaces).flatMap((w) => (w.merged ? [] : [w.id])), open: openQaFromBatuta }}>
              <Batuta listed={listed} projects={projectsOf(repos ?? [], workspaces)} states={states} onOpen={(id) => (qaSeen.press([id]), openFromBatuta(id))} onChanges={changesFromBatuta} onNewTask={newWork} onOpenProject={() => setOpeningProject({})} openbot={openbot} talk={botTalk} onBots={() => go('bots')} onTask={seedTask} said={saying} onSaid={setSaying} waiting={next.flatMap((n) => (n.kind === 'agent' ? [n.id] : []))} starting={{ inbox, works: workspaces, onStart: (i) => beginStart(i, false, true), onTask: seeTask }} mrs={mrs.result?.mine} onMr={openMr} panel={batutaPanel} dock={dock} />
            </QaOnBatuta.Provider>
          )}
          {/* One place for the two, so that the button just pressed stays, with the focus. */}
          {(screen === 'tasks' || screen === 'libretto') && halves(screen, screen === 'libretto' ? <Libretto part={dock ? 'ideas' : undefined} onOpenProject={() => setOpeningProject({})} /> : (
            <Inbox
              inbox={inbox}
              repos={repos ?? []}
              works={workspaces}
              states={states}
              lit={litTask}
              onStart={(i, alt) => void beginStart(i, alt)}
              startError={startError}
              onOpenWorkspace={openWorkspace}
              onNewTask={() => setDialog('task')}
              onOpenProject={(then) => setOpeningProject({ then })}
            />
          ))}
          {screen === 'board' && (
            <Board
              works={inOrder(repos ?? [], workspaces)}
              inbox={inbox}
              states={states}
              refreshMrs={() => void mrs.refresh()}
              kept={board}
              keep={setBoard}
              onStart={(i) => beginStart(i, false, true)}
              onOpen={openWorkspace}
              onTask={seeTask}
              onNewTask={() => setDialog('task')}
              onQa={showQa}
              onMr={(url) => {
                setOpenUrl(url)
                setScreen('mr')
              }}
            />
          )}
          {screen === 'mr' && <MrScreen mrs={mrs} openUrl={openUrl} />}
          {screen === 'qa' && <QaScreen workspaces={workspaces} start={qaStart} onChat={(id) => (setFolded('terminal', true), openWorkspace(id))} pending={qaPending} setPending={setQaPending} openSettings={() => connect()} onNewTask={() => newWork()} known={listed && wsProblem === null} dock={dock} />}
          {screen === 'notices' && <Notices notices={notices} open={openNotice} waiting={dock ? new Set(workspaces.filter((w) => stateOf(states, w) === 'needs-you').map((w) => w.id)) : undefined} />}
          {screen === 'automations' && (
            <Automations
              bots={botRows}
              sidebar={wide && (dock || !sideHidden)}
              dock={dock}
              repos={repos ?? []}
              shown={autoRun}
              works={new Map(workspaces.map((w) => [w.id, stateOf(states, w)]))}
              onBot={showBot}
              onOpenWorkspace={openWorkspace}
              onTask={taskIn}
            />
          )}
          {screen === 'pods' && ui && <Pods asked={podAsked} notices={notices.items} kept={ui.podsCluster} compared={ui.podsCompare} onCompared={setPodsCompare} onCluster={setPodsCluster} onDown={setPodsDown} onTask={taskIn} />}
          {screen === 'bots' && (
            <Bots
              shown={botShown}
              listed={beside}
              onShown={setBotOn}
              onNew={() => setNewBot(true)}
              onTask={seedTask}
            />
          )}
          {screen === 'skills' &&
            (dock ? (
              <Halves name={t('Skills')} halves={{ skills: t('Skills'), lessons: t('Lessons') }} at={learnt} onPick={setLearnt}>
                {learnt === 'skills' ? <Skills factory={{ works: workspaces.filter((w) => !w.merged && !isStopped(states, w)), onWork: openFromBatuta }} /> : <Libretto part="lessons" onOpenProject={() => setOpeningProject({})} />}
              </Halves>
            ) : (
              <Skills />
            ))}
          {screen === 'settings' && (
            <Settings reveal={reveal} jiraOpen={jiraOpen} onRepos={setRepos} />
          )}
        </div>
      {newBot && <NewBot next={openbot.next} onClose={closeNewBot} />}
      {starting && (
        <StartDialog
          issue={starting}
          stay={starting.stay}
          onClose={() => setStarting(null)}
          onStarted={async (ws) => {
            await started(ws, starting.stay)
            void inbox.refresh()
          }}
          onOpenWorkspace={(id) => {
            setStarting(null)
            openWorkspace(id)
          }}
        />
      )}
      {dialog && (
        <OwnTaskDialog
          textOptional={dialog === 'work'}
          repo={newIn}
          seed={ownSeed}
          onClose={closeTask}
          onOpenProject={(seed) => {
            closeTask()
            // Kept until a task's dialog closes: without a project now, the next «New task» has it.
            setOwnSeed(seed)
            setOpeningProject({
              opened: (id) => {
                setNewIn(id)
                setDialog(dialog)
              }
            })
          }}
          onStarted={async (ws) => {
            await started(ws)
            closeTask()
            openWorkspace(ws.id)
          }}
        />
      )}
      {openingProject && (
        <OpenProject
          clones={clones}
          then={openingProject.then}
          onSettings={connect}
          onClose={() => setOpeningProject(null)}
          onOpened={(id) => {
            void listRepos().then(() => {
              flushSync(() => setOpeningProject(null))
              ;(openingProject.opened ?? openingProject.then ?? showProject)(id)
            })
          }}
        />
      )}
      {palette !== null && <Palette items={items()} initialQuery={palette} onSaid={(m, words) => (openWorkspace(m.work), setBig(null), setGoTo({ of: m.work, id: m.id, words }))} onClose={() => setPalette(null)} />}
      {tourOpen && <Tour dock={dock} startAt={tourStart} screen={screen} goTo={setScreen} onStep={reveals} onClose={closeTour} />}
      </NavigationContext.Provider>
      {!dock && !ui?.own?.hide?.includes('top-usage') && <Footer works={workspaces} onOpen={openWorkspace} />}
      <Leave />
    </div>
  )
}
