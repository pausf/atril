import { useContext, useEffect, useState } from 'react'
import type { DoctorReport, ForgeId } from '../../preload/api'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'

/** Step 1's tools; jira's CLI belongs to step 4, which is optional (W97). */
const CORE = ['git', 'tmux', 'claude']
const FORGES: ForgeId[] = ['github', 'gitlab']

interface Live {
  repos: boolean
  jira: boolean
  forge: boolean
}

interface Step {
  name: string
  /** null while unknown; undefined for a step that is never marked. */
  done?: boolean | null
  optional?: boolean
  note?: string
  error?: string
  button?: string
  onClick?(): void
}

/** W97: what a new person still has to do, read again each time Trabajo comes back on screen. */
export function Setup({ report, active, projects, onTools, onOpenProject, onNewWork, onDismiss }: {
  /** null while the doctor has not answered. */
  report: DoctorReport | null
  active: boolean
  /** How many there are: one opened from here or from the sidebar ticks its step. */
  projects: number | undefined
  onTools(): void
  onOpenProject(): void
  onNewWork(): void
  onDismiss(): void
}) {
  const t = useT()
  const { openSettings: onSettings } = useContext(NavigationContext)
  const [live, setLive] = useState<Live | null>(null)
  /** By the name asked to main: 'running' or its error; each new report starts them again. */
  const [asked, setAsked] = useState<Record<string, string>>({})
  useEffect(() => setAsked({}), [report])
  const ask = (name: string): void => {
    setAsked((s) => ({ ...s, [name]: 'running' }))
    void window.atril.installTool(name).then((r) => 'error' in r && setAsked((s) => ({ ...s, [name]: r.error })))
  }

  useEffect(() => {
    if (!active) return
    let on = true
    const saved = (p: Promise<{ saved: boolean }>): Promise<boolean> => p.then((s) => s.saved, () => false)
    void Promise.all([
      window.atril.repos.list().then((r) => Array.isArray(r) && r.length > 0, () => false),
      saved(window.atril.settings.jira.status()),
      Promise.all(FORGES.map((f) => saved(window.atril.settings.forge.status(f)))).then((s) => s.includes(true))
    ]).then(([repos, jira, forge]) => on && setLive({ repos, jira, forge }))
    return () => {
      on = false
    }
  }, [active, projects])

  const unchecked = report?.some((r) => r.tool === 'doctor')
  const missing = (report ?? []).filter((r) => !r.ok && CORE.includes(r.tool)).map((r) => r.tool)
  const claude = report?.find((r) => r.tool === 'claude')
  const toSettings = t('Go to Settings')
  /** A step done in Terminal: its button, or what is happening once pressed. */
  const inTerminal = (name: string, button: string, running: string, note?: string): Pick<Step, 'button' | 'onClick' | 'note' | 'error'> => {
    const state = asked[name]
    if (state === 'running') return { note: running }
    return { button, onClick: () => ask(name), note, error: state }
  }
  const steps: Step[] = [
    {
      name: t('Tools ready'),
      done: report ? !unchecked && missing.length === 0 : null,
      ...(!report
        ? { note: t('Checking…') }
        : unchecked
          ? { button: t('See what is missing'), onClick: onTools }
          : inTerminal('missing', t('Install what is missing'), t('Installing in Terminal…'), missing.join(', ')))
    },
    {
      name: t('Sign in to Claude Code'),
      done: claude && !claude.ok ? false : (claude?.signedIn ?? null),
      ...(claude && !claude.ok
        ? { note: t('the tools first') }
        : claude && claude.signedIn === undefined
          ? { note: t('I cannot check it') }
          : inTerminal('claude-login', t('Sign in'), t('Continue in Terminal…')))
    },
    { name: t('Open a project@@step'), done: live?.repos ?? null, button: t('Open project'), onClick: onOpenProject },
    { name: t('Connect Jira'), done: live?.jira ?? null, optional: true, button: toSettings, onClick: onSettings },
    { name: t('Connect GitHub or GitLab'), done: live?.forge ?? null, optional: true, button: toSettings, onClick: onSettings },
    { name: t('Start your first task'), button: t('New task'), onClick: onNewWork }
  ]
  // An unknown step (null) does not hold the person back; while anything is still being read, nothing stands out.
  const next = report && live ? steps.find((s) => !s.optional && !s.done && s.done !== null) : undefined

  return (
    <main className="col center">
      <section className="setup" aria-labelledby="setup-h">
        <h1 id="setup-h">{t('First steps')}</h1>
        <p className="setup-lead">{t('What is left to get started. Each step ticks itself.')}</p>
        <ol>
          {steps.map((s, i) => (
            <li key={s.name} className={s.done ? 'done' : undefined}>
              {s.done === undefined ? (
                <span className="setup-mark" aria-hidden="true">{i + 1}</span>
              ) : s.done === null ? (
                <span className="setup-mark" aria-hidden="true" />
              ) : (
                <span className="setup-mark" role="img" aria-label={s.done ? t('Done@@task') : t('To do')}>
                  {s.done ? '✓' : i + 1}
                </span>
              )}
              <span className="setup-name">{s.name}</span>
              {s.optional && <span className="setup-opt">{t('optional')}</span>}
              {s.note && <span className="setup-opt">{s.note}</span>}
              {s.error && <span className="setup-error" role="alert">{s.error}</span>}
              <span className="sp" />
              {s.button && (s.done === false || s.done === undefined) ? (
                <button className={s === next ? 'btn p' : 'btn'} onClick={s.onClick}>
                  {s.button}
                </button>
              ) : null}
            </li>
          ))}
        </ol>
        <div className="setup-foot">
          <button className="linklike" onClick={onDismiss}>
            {t('Got it')}
          </button>
        </div>
      </section>
    </main>
  )
}
