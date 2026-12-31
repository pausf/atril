import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Screen } from '../components/Rail'
import { useT, type T } from '../ui'
import iconUrl from '../../../build/icon.svg?url'

export interface Step {
  /** Value of the `data-tour` attribute on the real element. */
  target: string
  screen: Screen
  /** Skipped when its element is not in the document (nothing to show yet on a first launch). */
  optional?: true
  title: string
  text: ReactNode
}

const kbd = (k: string): ReactNode => <kbd>{k}</kbd>

// Shortcuts inside a text show as keys; the text stays one t() key.
const KEYS = /(⌘⇧?[A-Z0-9↩]|⌥|↑|↓|\bEnter\b|\bEsc\b)/

const keys = (text: string): ReactNode => text.split(KEYS).map((part, n) => (n % 2 ? <kbd key={n}>{part}</kbd> : part))

export const stepsOf = (t: T): readonly Step[] => [
  { target: 'rail', screen: 'work', title: t('Your screens'), text: keys(t('On the left are your screens: Work, Tasks, Board, MR, Libretto, QA, Notices, Automations, Pods, Bots, Skills and Settings. Click one to switch; whatever you have in Work stays alive while you are elsewhere. The number on MR counts the ones waiting for your review, and the one on Notices, the ones you have not read yet.')) },
  { target: 'next-up', screen: 'work', optional: true, title: t('Up next'), text: keys(t('This strip, at the top of every screen, gathers what is waiting for you: first the agents that need you, then how many tasks are waiting to start. Click an agent to go to its workspace or the tasks to see them in Tasks, or press ⌘↩ to go to the first. When nothing is waiting, it does not show.')) },
  { target: 'new-work', screen: 'work', title: t('Create a task'), text: keys(t('Opens a task in one of your projects: Atril creates the branch, in a worktree or in your copy depending on the repo, and launches Claude inside tmux. If you write what needs doing, Libretto starts with the spec and you pick the mode; if you leave it blank, it opens plain Claude. ⌘↩ starts it without leaving the keyboard.')) },
  { target: 'workspaces', screen: 'work', title: t('Your projects'), text: keys(t('Each project with its tasks inside: a mark says how each one is (blue works, amber needs you, green is ready to review) and the line under its name says the one thing worth knowing; its «+» gives it a new task. When an agent needs you, your Mac tells you and its row shows the question: answer it from the notification, or open it and answer in its conversation. ⌘1 to ⌘9 pick the first nine; ⌘⇧A («All») shows them all as cards, those that need you first, ⌘⇧F (focus mode) leaves only the chosen one and tells you at the top if another needs you, and ⌘⇧P pauses or resumes it.')) },
  { target: 'terminal', screen: 'work', title: t('The conversation with your agent'), text: keys(t('What you say, what it answers and what it does; «Terminal» shows your real Claude Code, read-only. You talk to it in the box below, and in the cards when it asks. If you close Atril, the agent keeps working in tmux.')) },
  { target: 'flow', screen: 'work', title: t('The Libretto panel'), text: keys(t('On the right you see how the selected workspace is going, read from its .agents folder: boxes with their code and subagents. Libretto, Activity and Code are its tabs, and the arrow keys move between them. ⌘J brings you here and ⌘L takes you to the sidebar.')) },
  { target: 'stages', screen: 'work', optional: true, title: t('The steps'), text: keys(t('Six segments on top of the panel: Intake, Spec, Plan, Build, Review and Land. The current one is named and fills as boxes close. Spec and Plan can be clicked: they open what Claude wrote, and while it waits for you, you can correct it and save with ⌘S.')) },
  { target: 'flow-checklist', screen: 'work', optional: true, title: t('Boxes'), text: keys(t('From Build on, the checklist is a timeline: the boxes done fold into one line that opens them, and pressing one shows the code that closed it; on the box due now you see the code Claude is writing, refreshed every 3 seconds. If the branch goes past 400 lines, a warning shows at the top: you can ask it to split it into chained MRs or leave it as it is.')) },
  { target: 'flow-subagents', screen: 'work', optional: true, title: t('Subagents'), text: keys(t('When Claude hands part of the work to a subagent, here you see what it asked for, what type it is and how long it has been working or how long it took. Click one to see it whole beside the conversation: what it was asked, its steps and what it answered.')) },
  { target: 'activity', screen: 'work', title: t('Activity'), text: keys(t('This tab tells in sentences what the selected agent has done: what it reads, edits, runs and asks you, newest on top. It lets you catch up without reading the whole terminal.')) },
  { target: 'tasks', screen: 'tasks', title: t('Your Jira tasks'), text: keys(t('Your open Jira tasks, grouped by status or by your board’s columns, and refreshed every 5 minutes. “Start” creates the branch, moves the task to In Progress and runs Libretto with its key; if Atril does not know yet which repo that project goes in, it asks you first. If you click with ⌥ held, it always opens the dialog to choose repo, branch, model and mode.')) },
  { target: 'start-mode', screen: 'tasks', title: t('Manual or automatic'), text: keys(t('When you start a task, or a workspace with text, you pick the mode. Manual stops with the spec and the plan written and asks you before building; Automatic goes on alone, taking the recommended answers, and asks you before pushing, opening a request or merging. In automatic mode, the Spec and the Plan are read-only.')) },
  { target: 'new-task', screen: 'tasks', title: t('New task'), text: keys(t('For something that is not in Jira: write what needs doing and pick repo, branch, model and mode. Libretto takes your text as the request and starts with the spec. ⌘↩ starts it right away.')) },
  { target: 'mr', screen: 'mr', title: t('Your MRs'), text: keys(t('Your MRs from GitHub and GitLab by whose turn it is, the most critical first; “Only high and critical” leaves what matters most. Click one and its page fills the screen: the conversation, the code with each comment on its line and, on the right, its score and what is missing to merge it (J and K move to the next or previous one). On yours that the forge lets merge, “Merge” asks you before doing it.')) },
  { target: 'mr-tools', screen: 'mr', title: t('Score and review'), text: keys(t('On an MR’s page, “Review ▾” offers Score (difficulty and risk from 1 to 5, with Claude Sonnet), Comment (drafts per lens on their line, which you publish, discard or send to the agent) and In depth (Libretto reviewing it in your repo). Score and Comment show on yours and on those you have to review, and in the list each of them also has “Score”. They only spend quota when you click them.')) },
  { target: 'notices', screen: 'notices', title: t('Notices'), text: keys(t('What changed in your MRs and your agents: reviews requested from you, new comments, failing CI, new MRs in what you follow and agents that need you. Click one to go to its MR or workspace, and it is marked read; “Mark all read” clears them at once. At the top you can filter them by type.')) },
  { target: 'libretto', screen: 'libretto', title: t('Libretto'), text: keys(t("Each repo's idea queue and what is in flight, read from its .agents folder: it costs no quota. Type an idea and “Queue” saves it and commits it on the current branch by itself; “Start” opens its work on a feat/ branch, where Libretto goes on alone. Pick the repo at the top and “Refresh” reads it again.")) },
  { target: 'qa', screen: 'qa', title: t('QA'), text: keys(t('You pick a work and see each criterion of its change as Pass, Fail or Untested. «Test live» opens a Claude alongside that walks through the app and leaves a report and screenshots; «See how» shows its steps, «Test this» repeats one criterion and «Mark as bug» takes it to Jira or to the agent.')) },
  { target: 'skills', screen: 'skills', title: t('Skills'), text: keys(t('The skills and plugins of your Claude Code, from your Mac and from each repo: search them, turn them on or off and see when you last used each one. A new one is written with its editor. Reading them spends no quota.')) },
  { target: 'doctor', screen: 'work', optional: true, title: t('Missing tools'), text: keys(t('If a tool Atril needs is missing (git, tmux, claude or jira), a red warning at the top says how many. Click it: “Copy” copies the install command and “Install” runs it in Terminal. When you come back to the Atril window, it checks again and the warning goes away once everything is there.')) },
  { target: 'palette', screen: 'work', title: t('Search with ⌘K'), text: keys(t('⌘K opens a search across all of Atril: screens, actions, workspaces, MRs and tasks. Type a few letters, move with ↑ and ↓ and press Enter to go; Esc closes it.')) },
  { target: 'usage', screen: 'work', title: t('Your Claude quota'), text: keys(t('At the bottom you see how much Claude you have left now and this week, and when it refills. Press today’s tokens to see what they went on.')) },
  { target: 'session', screen: 'work', optional: true, title: t('Your session'), text: keys(t('Top right is the Jira account you are signed in with. Click it to go to Settings and replace or delete your token.')) },
  { target: 'connections', screen: 'settings', title: t('Connections'), text: keys(t('Here you connect Jira, GitHub and GitLab with a token, and Atril checks it when you save it. They are stored encrypted in your Mac’s Keychain, never shown again and never given to your agents: you can only replace or delete them. In Jira you also pick the board that orders your Tasks.')) },
  { target: 'repos', screen: 'settings', title: t('Repos'), text: keys(t('Add the folder of a git repo, or create a new one on GitHub or GitLab and, if you want, Atril clones and adds it. Atril decides whether each workspace gets its own worktree or uses your copy: if there are unversioned files, like a .env, or the dependencies are very heavy, it uses your copy. The selector on each repo forces it.')) },
  { target: 'appearance', screen: 'settings', title: t('Appearance'), text: keys(t('Pick a theme: each card shows how it looks. Original and Graphite can also be Light, Dark or Auto, which follows your Mac. To see this tutorial again, go to Help → Tutorial or search for it with ⌘K.')) }
]


/** W1915: what the dock has elsewhere, and what it does not have. */
export const dockSteps = (t: T): readonly Step[] => {
  const other: Record<string, string> = {
    rail: t('The bar below has your screens: Work, Tasks, Board, MR, QA, Automations, Pods, Bots, Skills and Settings. Click one to switch; whatever you have in Work stays alive while you are elsewhere. The numbers say how many wait for you there, and your bots are at its right.'),
    'next-up': t('At the top left you see how many wait for you and how many work alone. Click it, or press ⌘↩, to go to the first that waits.'),
    workspaces: t('At the left are your works, each in a card with its project, its branch and how it goes: blue works, amber needs you, green is ready to review. The arrow beside «New task» opens your projects. When an agent needs you, your Mac tells you and its card shows the question; ⌘1 to ⌘9 pick the first nine.'),
    flow: t('The button at the top right opens this panel, and closes it. Its tabs are Code, Libretto, Tests and Activity, and the arrow keys move between them. ⌘J brings you here.'),
    notices: t('The bell at the top right opens them: reviews requested from you, new comments, failing CI and agents that need you. Click one to go to its MR or work, and it is marked read; “Mark all read” clears them at once.'),
    usage: t('At the top you see how much Claude you have left now and this week. Press today’s tokens to see what they went on.')
  }
  return stepsOf(t).flatMap((s) => (s.target === 'libretto' ? [] : [{ ...s, ...(other[s.target] && { text: keys(other[s.target]!) }), ...(s.target === 'workspaces' && { title: t('Your works') }) }]))
}

/** W1916: the steps that are told inside the right panel. */
export const IN_PANEL = ['flow', 'stages', 'flow-checklist', 'flow-subagents', 'activity']

const found = (target: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)]
const present = (target: string): boolean => found(target).length > 0

/** The next step in a direction that is not skipped; the first and last steps are never optional, so it lands. */
function hop(steps: readonly Step[], from: number, dir: 1 | -1, gone: ReadonlySet<string>): number {
  for (let j = from + dir; ; j += dir) {
    const s = steps[j]
    if (!s) return from
    if (!gone.has(s.target)) return j
  }
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

const PAD = 6
const TIP_W = 340
const MARGIN = 12

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(v, hi))

/** Beside the target when there is room, else over a corner of the window. */
function placeTip(r: Box, h: number, vw: number, vh: number): { left: number; top: number } {
  const alongY = clamp(r.top, MARGIN, vh - h - MARGIN)
  const alongX = clamp(r.left, MARGIN, vw - TIP_W - MARGIN)
  const right = r.left + r.width + PAD + 16
  const left = r.left - PAD - 16 - TIP_W
  const below = r.top + r.height + PAD + 16
  const above = r.top - PAD - 16 - h
  if (right + TIP_W <= vw - MARGIN) return { left: right, top: alongY }
  if (below + h <= vh - MARGIN) return { left: alongX, top: below }
  if (left >= MARGIN) return { left, top: alongY }
  if (above >= MARGIN) return { left: alongX, top: above }
  return { left: vw - TIP_W - 24, top: vh - h - 60 }
}

interface Props {
  /** The look that is on. */
  dock: boolean
  screen: Screen
  goTo: (s: Screen) => void
  /** Told with each move, so what the step points at is on screen when it is measured (S52). */
  onStep: (target: string) => void
  /** Skipped or finished: either way the tutorial is done. */
  onClose: () => void
  /** Dev snapshots open on a given step. */
  startAt: number
}

export function Tour({ dock, screen, goTo, onStep, onClose, startAt }: Props) {
  const t = useT()
  const STEPS = useMemo(() => (dock ? dockSteps(t) : stepsOf(t)), [t, dock])
  // -1 is the welcome card.
  const [i, setI] = useState(startAt)
  const [box, setBox] = useState<Box | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const tip = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const shown = STEPS.filter((s) => !gone.has(s.target))
  const waiting = !!step?.optional && !box

  const begin = (): void => {
    // Work stays mounted whatever screen is up, so its missing elements are known before the first step.
    setGone(new Set(STEPS.filter((s) => s.optional && s.screen === 'work' && !present(s.target)).map((s) => s.target)))
    setI(0)
  }
  const move = (to: number): void => {
    setI(to)
    onStep(STEPS[to]!.target)
  }
  const next = (): void => {
    if (last) onClose()
    else move(hop(STEPS, i, 1, gone))
  }
  const prev = (): void => move(hop(STEPS, i, -1, gone))

  // A dev snapshot opens on a step no move led to.
  useEffect(() => void (step && onStep(step.target)), [])

  useEffect(() => {
    if (step && step.screen !== screen) goTo(step.screen)
  }, [step, screen, goTo])

  useEffect(() => {
    if (!step || step.screen !== screen) return setBox(null)
    const measure = (): void => {
      // With the dock, the one in the projects' drawer is folded away.
      const els = found(step.target)
      const el = els.find((x) => x.getBoundingClientRect().width > 0) ?? els[0]
      el?.scrollIntoView?.({ block: 'nearest' })
      const r = el?.getBoundingClientRect()
      // A target that is there but folded away (display: none) measures 0×0: show it like a missing one.
      setBox(r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null)
    }
    measure()
    // The footer and the session chip fill in after their data arrives and move.
    const late = setTimeout(measure, 300)
    const onResize = (): void => measure()
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(late)
      window.removeEventListener('resize', onResize)
    }
  }, [step, screen, STEPS])

  useLayoutEffect(() => {
    setPos(step && box ? placeTip(box, tip.current?.offsetHeight ?? 260, window.innerWidth, window.innerHeight) : null)
  }, [step, box])

  useEffect(() => {
    tip.current?.querySelector<HTMLElement>('[data-primary]')?.focus()
  }, [i, waiting])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') return onClose()
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Tab') {
        const items = Array.from(tip.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])
        const first = items[0]
        const end = items.at(-1)
        if (!first || !end) return
        const active = document.activeElement
        const inside = tip.current?.contains(active) ?? false
        const wrap = !inside ? (e.shiftKey ? end : first) : e.shiftKey && active === first ? end : !e.shiftKey && active === end ? first : null
        if (wrap) {
          e.preventDefault()
          wrap.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  return (
    <div className="tour">
      {box ? (
        <div
          className="spot"
          data-target={step?.target}
          style={{ left: box.left - PAD, top: box.top - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      ) : (
        <div className="scrim" />
      )}
      <div
        ref={tip}
        className={`tip${!step ? ' welcome' : box ? '' : ' centred'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        style={{ ...(step && pos ? { ...pos, right: 'auto', bottom: 'auto' } : {}), ...(waiting ? { visibility: 'hidden' } : {}) }}
      >
        {step ? (
          <>
            <div className="stepn">
              {t('Step {n} of {total}', { n: shown.indexOf(step) + 1, total: shown.length })}
            </div>
            <h4 id="tour-title">{step.title}</h4>
            <p>
              {/* W1153: without a session the footer shows why, not what is left. */}
              {step.target === 'usage' && document.querySelector('.foot-err')
                ? dock
                  ? t('At the top goes your Claude quota for the last 5 hours and 7 days. Right now I cannot read it: the line says why and its button fixes it.')
                  : t('At the bottom is your Claude quota for the last 5 hours and 7 days. Right now I cannot read it: the line says why and its button fixes it.')
                : step.text}
            </p>
            <div className="dots" aria-hidden>
              {shown.map((s) => (
                <i key={s.target} className={s === step ? 'on' : undefined} />
              ))}
            </div>
            <div className="nav">
              <button type="button" className="skip" onClick={onClose}>
                {t('Skip')}
              </button>
              <span className="sp" />
              <button type="button" className="btn" disabled={i === 0} onClick={prev}>
                {t('Back@@nav')}
              </button>
              <button type="button" className="btn p" data-primary onClick={next}>
                {last ? t('Finish') : t('Next')}
              </button>
            </div>
            <div className="kb">{kbd('←')} {kbd('→')} {t('to move')} · {kbd('Enter')} {t('next')} · {kbd('Esc')} {t('exit')}</div>
          </>
        ) : (
          <>
            <img className="welcome-icon" src={iconUrl} alt="" />
            <h4 id="tour-title">{t('Welcome to Atril')}</h4>
            <p>
              {t('Your Jira tasks, your Claude agents and the Libretto flow, in a single window. I will show you each piece in three minutes.')}
            </p>
            <ol className="flowmini">
              {['Jira', t('Start'), t('agent at work'), t('Libretto flow@@chain'), t('tells you if it needs you')].map((w, n) => (
                <li key={n}>
                  {n > 0 && <span aria-hidden="true">→</span>}
                  {w}
                </li>
              ))}
            </ol>
            <div className="nav">
              <button type="button" className="btn" onClick={onClose}>
                {t('Skip')}
              </button>
              <span className="sp" />
              <button type="button" className="btn p" data-primary onClick={begin}>
                {t('Show me · 3 min')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
