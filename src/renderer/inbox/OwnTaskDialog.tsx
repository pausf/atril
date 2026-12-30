import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Effort, Model, RepoView, WorkRefusal, WorkspaceView } from '../../preload/api'
import { NavigationContext } from '../settings/navigation'
import { effortOptions, modelOptions } from '../components/models'
import { repoOption } from './repoOption'
import { useStartWith } from './startWith'
import { type Failed, fixLabel, Problem, rejection, startFix } from '../components/Problem'
import { useT } from '../ui'
import { slugBranch } from '../../preload/branch'
import { ModePicker } from './ModePicker'
import { SavedAsks } from '../asks/SavedAsks'
import { answers, Refine, withAnswers, type Asked } from './Refine'
import { suggest, type Suggestion } from './suggest'
import { SuggestLine } from './SuggestLine'

/** Dev snapshot only: what the dialog opens with, its refine section open. */
export interface OwnSeed {
  text: string
  /** The branch, when the person wrote it. */
  branch?: string
  fixed?: string[]
  asked?: Asked[]
}

interface Props {
  seed?: OwnSeed
  /** «Nuevo trabajo» from Trabajo: without text the agent is plain Claude (I27). */
  textOptional?: boolean
  /** W1457: the project it was asked from. */
  repo?: string
  onClose: () => void
  /** I25: there is no project yet; what is written comes back with the one opened. */
  onOpenProject: (seed: OwnSeed) => void
  onStarted: (ws: WorkspaceView) => Promise<void>
}

const MAX_TEXT = 2000
const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled)'

export function OwnTaskDialog({ seed, textOptional = false, repo = '', onClose, onOpenProject, onStarted }: Props) {
  const { openSettings, openRepos = openSettings } = useContext(NavigationContext)
  const toRepos = (): void => (onClose(), openRepos())
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const [repos, setRepos] = useState<RepoView[] | null>(null)
  const [text, setText] = useState(seed?.text ?? '')
  const [repoId, setRepoId] = useState(repo)
  const [edited, setEdited] = useState<string | null>(seed?.branch ?? null)
  const [model, setModel] = useState<Model>('default')
  const [effort, setEffort] = useState<Effort>('default')
  useStartWith((s) => {
    setModel(s.model)
    setEffort(s.effort)
  })
  const [auto, setAuto] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // W130: a refusal main can get past with a worktree this once, or from Terminal in the repo.
  const [problem, setProblem] = useState<WorkRefusal | null>(null)
  // W654: a rejected call, with the same call again.
  const [failed, setFailed] = useState<Failed | null>(null)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [fixed, setFixed] = useState(seed?.fixed ?? ['', '', '', ''])
  const [asked, setAsked] = useState<Asked[]>(seed?.asked ?? [])
  const branch = edited ?? slugBranch(text)
  const suggestion = suggest(t, text)
  const use = (s: Suggestion): void => {
    setModel(s.model)
    setEffort(s.effort)
  }

  const listRepos = (): void => {
    setFailed(null)
    window.atril.repos.list().then(
      (r) => {
        if (!Array.isArray(r)) return setProblem(r.problem)
        setRepos(r)
        if (r.length === 1 && r[0]?.health === 'ok') setRepoId(r[0].id)
      },
      (e: unknown) => setFailed({ what: t("I couldn't read your repos."), detail: rejection(e), retry: listRepos })
    )
  }

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    listRepos()
    dialog.current?.querySelector('textarea')?.focus()
    return () => opener?.focus?.()
  }, [])

  const blank = text.trim() === ''
  const pairs = answers(t, fixed, asked)
  const composed = withAnswers(text, pairs)
  // I33: main refuses past 2000; the dialog says so before Empezar.
  const tooLong = !blank && composed.length > MAX_TEXT
  const title = t('New task')
  const ready = (textOptional || !blank) && repoId !== '' && branch.trim() !== '' && !busy && !tooLong

  const submit = async (worktree = false): Promise<void> => {
    if (!ready) return
    setBusy(true)
    setError(null)
    setProblem(null)
    setFailed(null)
    try {
      const args: Parameters<typeof window.atril.workspaces.open> = [repoId, branch.trim(), 'claude', model, blank ? undefined : composed, blank ? undefined : auto, worktree, effort === 'default' ? undefined : effort]
      // Trailing options left unset are not sent. The sixth is the mode, whose `false` is a choice (W58).
      while (args.at(-1) === undefined || (args.length > 6 && args.at(-1) === false)) args.pop()
      const r = await window.atril.workspaces.open(...args)
      if ('error' in r) return r.fix ? setProblem(r) : setError(r.error)
      await onStarted(r.workspace)
    } catch (e) {
      setFailed({ what: t("Atril couldn't start the work."), detail: rejection(e), retry: () => void submit(worktree) })
    } finally {
      setBusy(false)
    }
  }

  /** AU16: the same task, for its turn. */
  const leave = async (): Promise<void> => {
    setBusy(true)
    setLeaving(true)
    setError(null)
    setProblem(null)
    setFailed(null)
    try {
      const r = await window.atril.automations.line.add({ text: composed, repoId, branch: branch.trim(), model, effort, auto })
      if ('error' in r) setError(r.error)
      else onClose()
    } catch (e) {
      setFailed({ what: t("I couldn't leave it in line."), detail: rejection(e), retry: () => void leave() })
    } finally {
      setBusy(false)
      setLeaving(false)
    }
  }

  const openTerminal = async (): Promise<void> => {
    const r = await window.atril.workspaces.terminal({ repoId })
    if ('error' in r) setError(r.error)
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') return onClose()
    if (e.key === 'Enter' && (e.metaKey || (e.target as HTMLElement).tagName === 'INPUT')) {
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
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="own-title" ref={dialog}>
        <h3 id="own-title">{title}</h3>
        <p>
          {textOptional
            ? t('With text, Libretto takes it as a request and starts with the spec; without text, it opens plain Claude.')
            : t('Write what needs doing: Libretto takes it as a request and starts with the spec.')}
        </p>

        <div className="f stack">
          <label htmlFor="own-text">{textOptional ? t('What needs doing? (optional)') : t('What needs doing?')}</label>
          <textarea id="own-text" rows={5} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Add a laboratory filter to the list…')} />
          <SavedAsks text={text} onText={setText} box={() => dialog.current!.querySelector('textarea')!} />
        </div>

        {!blank && <Refine startOpen={seed?.fixed !== undefined} text={text} fixed={fixed} onFixed={setFixed} asked={asked} onAsked={setAsked} count={pairs.length} />}

        <div className="f">
          <label htmlFor="own-repo">{t('Repo')}</label>
          <select id="own-repo" value={repoId} onChange={(e) => setRepoId(e.target.value)} disabled={!repos?.length}>
            {repoId === '' && <option value="">{repos?.length === 0 ? t('No repos registered') : t('Pick a repo…')}</option>}
            {/* W1192: a repo Atril cannot open is shown marked, never picked. */}
            {(repos ?? []).map((r) => (
              <option key={r.id} value={r.id} disabled={r.health === 'missing' || r.health === 'not-git'}>
                {repoOption(t, r)}
              </option>
            ))}
          </select>
        </div>
        {repos?.length === 0 && (
          <div className="f-note">
            {t('A task needs a project.')}{' '}
            <button type="button" className="linklike" onClick={() => onOpenProject({ text, ...(edited !== null && { branch: edited }), ...((fixed.some(Boolean) || asked.length > 0) && { fixed, asked }) })}>
              {t('Open project')}
            </button>
          </div>
        )}

        <div className="f">
          <label htmlFor="own-branch">{t('Branch')}</label>
          <input id="own-branch" value={branch} onChange={(e) => setEdited(e.target.value)} spellCheck={false} />
        </div>

        <div className="f">
          <label htmlFor="own-model">{t('Model')}</label>
          <select id="own-model" value={model} onChange={(e) => setModel(e.target.value as Model)}>
            {modelOptions(t).map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="f">
          <label htmlFor="own-effort">{t('Effort')}</label>
          <select id="own-effort" value={effort} onChange={(e) => setEffort(e.target.value as Effort)}>
            {effortOptions(t).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <SuggestLine suggestion={suggestion} model={model} effort={effort} onUse={use} />

        {!blank && <ModePicker auto={auto} onChange={setAuto} />}

        <div className="f">
          <span className="lbl">{t('Runs')}</span>
          <code className="launch" aria-label={t('Command that will run')}>{blank && textOptional
              ? 'claude'
              : blank
                ? auto ? t('/libretto:libretto-attacca “your text”') : t('/libretto:libretto-flow “your text”')
                : auto ? t('/libretto:libretto-attacca “{text}”', { text: composed }) : t('/libretto:libretto-flow “{text}”', { text: composed })}</code>
        </div>

        {failed && <Problem what={failed.what} cant={t("I haven't created the work.")} fix={t('Try again')} onFix={failed.retry} busy={busy} detail={failed.detail} />}
        {problem && (
          <Problem
            what={problem.error}
            cant={t("I haven't created the work.")}
            fix={fixLabel(t, problem.fix)}
            busy={busy}
            onFix={() => startFix(problem, { repos: toRepos, worktree: () => void submit(true), terminal: () => void openTerminal() })}
            detail={problem.detail ?? ''}
          />
        )}
        {tooLong && (
          <div className="bad" role="alert">
            {pairs.length > 0 ? t('With the answers it goes over 2000 characters: shorten something.') : t('It goes over 2000 characters: shorten something.')}
          </div>
        )}
        {error && (
          <div className="bad" role="alert">
            {error}
          </div>
        )}

        <div className="btns">
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn" disabled={!ready || blank} title={t('It starts when you start the line, in Automations')} onClick={() => void leave()}>
            {t('Leave in line')}
          </button>
          <button type="button" className="btn p" disabled={!ready} onClick={() => void submit()}>
            {busy && !leaving ? t('Starting…') : t('Start')}
          </button>
        </div>
      </div>
    </div>
  )
}
