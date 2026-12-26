import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { AgentState, BranchActResult, BranchCard, BranchProject, MrItem, MrLists } from '../../preload/api'
import { useAgentStates } from '../agents'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { useT, type T } from '../ui'

type Known = Extract<BranchCard, { why?: undefined }>
type Tone = 'run' | 'you' | 'bad' | 'ok' | 'calm'
const FILES = 3
/** M87: how long a request to an agent that has not started yet is still told on opening the tab. */
const SENT_MS = 60_000
const sent = new Map<string, number>()

export interface BranchesState {
  projects: BranchProject[] | null
  failed: string | null
  loading: boolean
  refresh: () => void
  put: (card: BranchCard) => void
}

/** M83: read when `on`, and again only when asked. */
export function useBranches(on: boolean): BranchesState {
  const [projects, setProjects] = useState<BranchProject[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const busy = useRef(false)
  const refresh = useCallback(() => {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    window.atril.mr
      .branches()
      .then((p) => (setFailed(null), setProjects(p)), (e: unknown) => setFailed(rejection(e)))
      .finally(() => (setLoading(false), (busy.current = false)))
  }, [])
  useEffect(() => {
    if (on) refresh()
  }, [on, refresh])
  const put = useCallback((card: BranchCard) => setProjects((all) => all && all.map((p) => ({ ...p, cards: p.cards.map((c) => (c.id === card.id ? card : c)) }))), [])
  return { projects, failed, loading, refresh, put }
}

const few = (t: T, files: string[]): string => files.slice(0, FILES).join(', ') + (files.length > FILES ? ` ${t('and {n} more', { n: files.length - FILES })}` : '')

/** M84: the first that is true. */
function stateOf(t: T, c: Known, state: AgentState, mr: MrItem | undefined, whole: boolean): [string, Tone] {
  if (state === 'working') return [t('Claude is working'), 'run']
  if (state === 'needs-you') return [t('It needs you'), 'you']
  if (c.clash?.length) return [t('Clashes with {base}', { base: c.base }), 'bad']
  if (c.dirty) return [c.dirty === 1 ? t('Uncommitted: 1 file') : t('Uncommitted: {n} files', { n: c.dirty }), 'calm']
  if (mr) return [t('It has an MR'), 'run']
  if (c.ahead === 0) return [t('No commits yet'), 'calm']
  if (!c.clash) return [t('Unchecked'), 'calm']
  return whole ? [t('Ready for an MR'), 'ok'] : [t('No MR in sight'), 'calm']
}

function Card({ c, live, mr, whole, onPut, onMr }: { c: BranchCard; live: AgentState | undefined; mr: MrItem | undefined; whole: boolean; onPut: (c: BranchCard) => void; onMr: (url: string) => void }) {
  const t = useT()
  const { openWorkspace } = useContext(NavigationContext)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<Extract<BranchActResult, { error: string }> | null>(null)
  const [asked, setAsked] = useState(() => Date.now() - (sent.get(c.id) ?? 0) < SENT_MS)
  const known = c.why === undefined ? c : undefined
  const state = live ?? known?.state
  const was = useRef(state)
  useEffect(() => {
    if (state === 'working') {
      sent.delete(c.id)
      setAsked(false)
    } else if (was.current === 'working') void window.atril.mr.branch(c.id).then((now) => now && onPut(now))
    was.current = state
  }, [state, c.id, onPut])

  const press = (work: Promise<BranchActResult>, done?: () => void): void => {
    setBusy(true)
    setRefused(null)
    work
      .catch((e: unknown): BranchActResult => ({ error: t('It could not be done.'), detail: rejection(e) }))
      .then((r) => {
        if (r.card) onPut(r.card)
        if ('error' in r) setRefused(r)
        else done?.()
      })
      .finally(() => setBusy(false))
  }
  const solve = (): void =>
    press(window.atril.mr.solveBranch(c.id), () => {
      sent.set(c.id, Date.now())
      setAsked(true)
    })
  const [label, tone] = known ? stateOf(t, known, state!, mr, whole) : [null, 'calm' as Tone]
  const idle = state !== 'working' && state !== 'needs-you'
  const clash = known?.clash ?? []
  const why =
    c.why === 'origin'
      ? t("I don't know what to compare it with: this repo has no origin.")
      : c.why === 'main'
        ? t("I don't know what to compare it with: I can't find origin's main branch.")
        : c.why === 'elsewhere'
          ? c.on
            ? t('That folder is now on another branch: {branch}.', { branch: c.on })
            : t('That folder is now on no branch.')
          : null
  return (
    <li className="br-card" data-tone={tone} aria-label={c.title}>
      <div className="br-top">
        <span className="br-name">
          <b>{c.title}</b>
          <code>{c.branch}</code>
        </span>
        {label && <span className="tag">{label}</span>}
        {known && (
          <span className="br-count" title={t('Commits of this branch, and commits of {base} it lacks', { base: known.base })}>
            <span>{`↑${known.ahead}`}</span>
            <span>{known.behind ? `↓${known.behind}` : t('up to date@@branch')}</span>
          </span>
        )}
      </div>
      {why && <p>{why}</p>}
      {clash.length > 0 && <p className="br-clash">{t('The same place changed in {base}: {files}', { base: known!.base, files: few(t, clash) })}</p>}
      {known && !known.clash && <p>{t("I don't know whether it clashes with {base}: this git cannot tell.", { base: known.base })}</p>}
      {known && known.commits.length > 0 && (
        <ul className="br-commits">
          {known.commits.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
          {known.ahead > known.commits.length && <li className="more">{t('and {n} more', { n: known.ahead - known.commits.length })}</li>}
        </ul>
      )}
      {clash.length > 0 && state === 'stopped' && <p>{t('Its agent has stopped: open it so it can solve it.')}</p>}
      {refused && <Problem what={refused.error} fix={fixLabel(t, refused.fix)} onFix={() => void window.atril.workspaces.terminal({ id: c.id })} detail={refused.detail ?? ''} />}
      <div className="br-acts">
        {asked && clash.length > 0 && <span role="status">{t('Sent to the agent')}</span>}
        {!asked && idle && known?.rest && clash.length > 0 && known.dirty === 0 && state !== 'stopped' && (
          <button type="button" className="btn p" disabled={busy} onClick={solve}>
            {t('Let the AI solve it')}
          </button>
        )}
        {idle && known && known.behind > 0 && known.clash?.length === 0 && (
          <button type="button" className="btn" disabled={busy} onClick={() => press(window.atril.mr.updateBranch(c.id))}>
            {busy ? t('Bringing {base}…', { base: known.base }) : t('Bring it up to date')}
          </button>
        )}
        {mr && (
          <button type="button" className="btn" onClick={() => onMr(mr.url)}>
            {t('See its MR')}
          </button>
        )}
        <button type="button" className="btn" onClick={() => openWorkspace?.(c.id)}>
          {t('Go to the work')}
        </button>
      </div>
    </li>
  )
}

/** M83–M88: the branches of the open works. */
export function Branches({ b, lists, onMr }: { b: BranchesState; lists: MrLists | null; onMr: (url: string) => void }) {
  const t = useT()
  const live = useAgentStates()
  const whole = !!lists && lists.connected.length > 0 && lists.errors.length === 0
  if (b.failed) return <Problem what={t('I could not look at the branches.')} fix={t('Check again')} onFix={b.refresh} detail={b.failed} />
  if (!b.projects) return <div className="empty">{t('Looking at the branches…')}</div>
  if (b.projects.length === 0) return <div className="empty">{t('No work has a branch yet.')}</div>
  return b.projects.map((p) => {
    const main = p.cards.find((c): c is Known => c.why === undefined)?.base
    // M84: one of the person's own on that branch, in the project that `origin` names.
    const mrOf = (c: BranchCard) => lists?.mine.find((m) => m.branch === c.branch && `${new URL(m.url).hostname}/${m.project}`.toLowerCase() === p.origin)
    return (
      <section key={p.id} className="br-project" aria-label={p.id}>
        <h2>{p.id}</h2>
        {p.stale && <Problem what={t('I could not bring the latest from origin.')} fix={t('Check again')} onFix={b.refresh} busy={b.loading} detail="" />}
        {main && <p className="br-main">{main}</p>}
        <ul className="br-list">
          {p.cards.map((c) => (
            <Card key={c.id} c={c} live={live[c.id]} mr={mrOf(c)} whole={whole} onPut={b.put} onMr={onMr} />
          ))}
        </ul>
      </section>
    )
  })
}
