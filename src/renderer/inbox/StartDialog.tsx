import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Effort, JiraIssue, Model, RepoView, StartProposal, WorkRefusal, WorkspaceView } from '../../preload/api'
import { Icon } from '../components/Icon'
import { effortOptions, modelOptions } from '../components/models'
import { useStartWith } from './startWith'
import { type Failed, fixLabel, Problem, rejection, startFix } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { ModePicker } from './ModePicker'
import { suggest, type Suggestion } from './suggest'
import { SuggestLine } from './SuggestLine'
import { useT } from '../ui'

interface Props {
  issue: JiraIssue
  onClose: () => void
  /** The workspace exists: refresh lists. Returns once the app knows about it. */
  onStarted: (ws: WorkspaceView) => Promise<void>
  onOpenWorkspace: (id: string) => void
  /** Asked from the board: it starts and the person stays there. */
  stay?: boolean
}

const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), input:not(:disabled)'

export function StartDialog({ issue, onClose, onStarted, onOpenWorkspace, stay }: Props) {
  const t = useT()
  const { openSettings, openRepos = openSettings } = useContext(NavigationContext)
  const dialog = useRef<HTMLDivElement>(null)
  const lastRepo = useRef<string | undefined>(undefined)
  const [repos, setRepos] = useState<RepoView[] | null>(null)
  const [repoId, setRepoId] = useState('')
  const [branch, setBranch] = useState('')
  const [model, setModel] = useState<Model>('default')
  const [effort, setEffort] = useState<Effort>('default')
  useStartWith((s) => {
    setModel(s.model)
    setEffort(s.effort)
  })
  const [auto, setAuto] = useState(false)
  const [proposal, setProposal] = useState<StartProposal | null>(null)
  // I58: a branch of the person's own, asked about when its field is left.
  const [asked, setAsked] = useState<string>()
  const [error, setError] = useState<string | null>(null)
  // W130: a refusal with its way past (a worktree this once, or Terminal in the repo).
  const [problem, setProblem] = useState<WorkRefusal | null>(null)
  // W654: a rejected call, with the same call again.
  const [failed, setFailed] = useState<Failed | null>(null)
  const [busy, setBusy] = useState(false)
  const [warning, setWarning] = useState<{ ws: WorkspaceView; text: string } | null>(null)
  const suggestion = warning ? null : suggest(t, issue.summary, issue.type)
  const use = (s: Suggestion): void => {
    setModel(s.model)
    setEffort(s.effort)
  }

  const listRepos = (): void => {
    setFailed(null)
    window.atril.repos.list().then(
      (r) => (Array.isArray(r) ? setRepos(r) : setProblem(r.problem)),
      (e: unknown) => setFailed({ what: t("I couldn't read your repos."), detail: rejection(e), retry: listRepos })
    )
  }

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    listRepos()
    return () => opener?.focus?.()
  }, [])

  // The repo decides the branch (taken names get a suffix); model and effort only change the command line.
  useEffect(() => {
    let last = true
    void window.atril.jira.proposeStart(issue, repoId || undefined, model, auto, effort, ...(asked ? [asked] : [])).then((p) => {
      if (!last) return
      if ('error' in p) return 'fix' in p ? setProblem(p) : setError(p.error)
      setProposal(p)
      if (p.repoId && !repoId) setRepoId(p.repoId)
      if (p.branch && lastRepo.current !== p.repoId) setBranch(p.branch)
      lastRepo.current = p.repoId
    })
    return () => void (last = false)
  }, [issue, repoId, model, auto, effort, asked])

  useEffect(() => dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus(), [repos])

  const ready = repoId !== '' && branch.trim() !== '' && !busy && !warning

  const submit = async (worktree = false): Promise<void> => {
    if (!ready) return
    setBusy(true)
    setError(null)
    setProblem(null)
    setFailed(null)
    try {
      const r = await window.atril.jira.start({ key: issue.key, summary: issue.summary, components: issue.components, group: issue.group, repoId, branch: branch.trim(), model, ...(effort !== 'default' && { effort }), ...(auto && { auto: true }), ...(worktree && { worktree: true }) })
      if ('error' in r) return r.fix ? setProblem(r) : setError(r.error)
      await onStarted(r.workspace)
      if (r.transitionError) setWarning({ ws: r.workspace, text: r.transitionError })
      else if (stay) onClose()
      else onOpenWorkspace(r.workspace.id)
    } catch (e) {
      setFailed({ what: t("Atril couldn't start the work."), detail: rejection(e), retry: () => void submit(worktree) })
    } finally {
      setBusy(false)
    }
  }

  const openTerminal = async (): Promise<void> => {
    const r = await window.atril.workspaces.terminal({ repoId })
    if ('error' in r) setError(r.error)
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') return onClose()
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') {
      e.preventDefault()
      void submit()
    }
    if (e.key === 'Tab') {
      const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
      const first = items[0]
      const last = items.at(-1)
      if (!first || !last) return
      const wrap = e.shiftKey ? document.activeElement === first && last : document.activeElement === last && first
      if (wrap) {
        e.preventDefault()
        wrap.focus()
      }
    }
  }

  return (
    <div className="modal" onKeyDown={onKeyDown}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="start-title" ref={dialog}>
        <h3 id="start-title">{t('Start {key}', { key: issue.key })}</h3>
        <p>{issue.summary}</p>

        <div className="f">
          <label htmlFor="start-repo">{t('Repo')}</label>
          <select id="start-repo" value={repoId} onChange={(e) => (setRepoId(e.target.value), setAsked(undefined))} disabled={!repos?.length || !!warning}>
            {repoId === '' && <option value="">{repos?.length === 0 ? t('No repos registered') : t('Pick a repo…')}</option>}
            {(repos ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.id}
              </option>
            ))}
          </select>
        </div>
        {repos?.length === 0 && <div className="f-note">{t('Register a repo with “Add repo…” in Work and start again.')}</div>}
        {repos && repos.length > 0 && !proposal?.repoId && repoId === '' && (
          <div className="f-note">{t('This is the first task for {project}: pick a repo and Atril will remember it.', { project: `${issue.key.slice(0, issue.key.lastIndexOf('-'))}${issue.components[0] ? ` / ${issue.components[0]}` : ''}` })}</div>
        )}

        <div className="f">
          <label htmlFor="start-branch">{t('Branch')}</label>
          <input id="start-branch" value={branch} onChange={(e) => setBranch(e.target.value)} onBlur={() => branch.trim() !== (asked ?? proposal?.branch ?? '') && setAsked(branch.trim())} disabled={!!warning} spellCheck={false} />
        </div>
        {proposal?.note && <div className="f-note">{proposal.note}</div>}

        <div className="f">
          <span className="lbl">{t('Where')}</span>
          <span>
            {proposal?.mode ? (
              <>
                <span className={proposal.mode === 'in-place' ? 'mode ip' : 'mode'}>
                  <Icon name={proposal.mode} size={14} /> {proposal.mode}
                </span>{' '}
                <span className="why-inline">{proposal.reason}</span>
              </>
            ) : (
              <span className="why-inline">{t('Depends on the repo')}</span>
            )}
          </span>
        </div>

        <div className="f">
          <label htmlFor="start-model">{t('Model')}</label>
          <select id="start-model" value={model} onChange={(e) => setModel(e.target.value as Model)} disabled={!!warning}>
            {modelOptions(t).map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="f">
          <label htmlFor="start-effort">{t('Effort')}</label>
          <select id="start-effort" value={effort} onChange={(e) => setEffort(e.target.value as Effort)} disabled={!!warning}>
            {effortOptions(t).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <SuggestLine suggestion={suggestion} model={model} effort={effort} onUse={use} />

        <ModePicker auto={auto} onChange={setAuto} disabled={!!warning} />

        <div className="f">
          <span className="lbl">{t('Runs')}</span>
          <code className="launch" aria-label={t('Command that will run')}>{proposal?.command ?? '…'}</code>
        </div>
        <div className="f">
          <span className="lbl">Jira</span>
          <span className="why-inline">{issue.group === 'doing' ? t('already in progress') : t('will move to In Progress')}</span>
        </div>

        {failed && <Problem what={failed.what} cant={t("I haven't created the work.")} fix={t('Try again')} onFix={failed.retry} busy={busy} detail={failed.detail} />}
        {problem && (
          <Problem
            what={problem.error}
            cant={t("I haven't created the work.")}
            fix={fixLabel(t, problem.fix)}
            busy={busy}
            onFix={() => startFix(problem, { repos: () => (onClose(), openRepos()), worktree: () => void submit(true), terminal: () => void openTerminal() })}
            detail={problem.detail ?? ''}
          />
        )}
        {error && (
          <div className="bad" role="alert">
            {error}
          </div>
        )}
        {warning && (
          <div className="bad" role="alert">
            {t('It is running, but {detail}', { detail: warning.text.charAt(0).toLowerCase() + warning.text.slice(1) })}
          </div>
        )}

        {/* I58: a press takes no focus from the branch field: asking again then moves the buttons from under it. */}
        <div className="btns" onMouseDown={(e) => e.preventDefault()}>
          {warning ? (
            <button type="button" className="btn p" onClick={() => onOpenWorkspace(warning.ws.id)}>
              {t('Go to the work')}
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={onClose}>
                {t('Cancel')}
              </button>
              <button type="button" className="btn p" disabled={!ready} onClick={() => void submit()}>
                {busy ? t('Starting…') : t('Start')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
