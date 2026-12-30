import type { Ref } from 'react'
import type { AgentState, AutomationRun } from '../../preload/api'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT, type T } from '../ui'

/** What a run came to, in a few words. */
export function outcome(t: T, r: AutomationRun): string {
  if (r.state === 'running') return t('Running…')
  if (r.freed !== undefined) return t('cleaned')
  if (r.state === 'fine') return t('all fine')
  if (r.state === 'found') return r.lines.length === 1 ? t('1 thing to look at') : t('{n} things to look at', { n: r.lines.length })
  if (r.state === 'started') return t('its work is open')
  return r.state === 'skipped' ? t('it did not start') : t('it could not finish')
}
export const wrong = (r: AutomationRun | undefined): boolean => (r?.state === 'found' && r.freed === undefined) || r?.state === 'failed'
const lasted = (t: T, ms: number): string => (ms < 60_000 ? t('{n} s', { n: Math.max(1, Math.round(ms / 1000)) }) : t('{n} min', { n: Math.round(ms / 60_000) }))

export interface RunActions {
  /** The works there are, to know whether a run's is still open. */
  works: ReadonlyMap<string, AgentState>
  onOpenWorkspace: (id: string) => void
  onTask: (repoId: string | undefined, text: string) => void
  onBot: (id: string) => void
}

interface Props extends RunActions {
  run: AutomationRun
  /** V26: the one a notice is about. */
  lit: boolean
  row: Ref<HTMLLIElement>
  /** AU22: without `onToggle` it is always open. */
  open?: boolean
  onToggle?: () => void
  /** AU33: what has a box below is not said twice. */
  boxed?: boolean
}

export function RunRow({ run: r, lit, row, open, onToggle, boxed, works, onOpenWorkspace, onTask, onBot }: Props) {
  const t = useT()
  const locale = useLocale()
  const shown = !onToggle || open
  const when = <span title={new Date(r.at).toLocaleString(locale)}>{ago(t, r.at / 1000, Date.now())}</span>
  const said = <span className={wrong(r) ? 'wrong' : undefined}>{outcome(t, r)}</span>
  const lines = boxed ? r.lines.slice(r.clean!.length) : r.lines
  return (
    <li ref={lit ? row : undefined} className={lit ? 'lit' : undefined}>
      <span className={`auto-mark${wrong(r) ? ' wrong' : ''}`} aria-hidden="true">
        {wrong(r) ? '!' : r.state === 'fine' ? '✓' : '·'}
      </span>
      <div className="auto-what">
        {onToggle ? (
          <button type="button" className="auto-fold" aria-expanded={open} onClick={onToggle}>
            {when} · {said}
          </button>
        ) : (
          <b>{r.name}</b>
        )}
        {shown && (
          <>
            <span className="auto-meta">
              {!onToggle && said}
              <span>{r.repoId ?? (r.clean ? t('The whole Mac') : t('All the projects'))}</span>
              {!onToggle && when}
              {r.ms !== undefined && <span>{lasted(t, r.ms)}</span>}
            </span>
            {lines.length > 0 && (
              <ul>
                {lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      {shown && (
        <div className="auto-acts">
          {r.state === 'found' && !r.clean && (
            <button type="button" className="btn" onClick={() => onTask(r.repoId, [`${r.name}:`, ...r.lines.map((l) => `- ${l}`)].join('\n').slice(0, 2000))}>
              {t('Create task')}
            </button>
          )}
          {r.botId && (
            <button type="button" className="btn" onClick={() => onBot(r.botId!)}>
              {t('See the bot')}
            </button>
          )}
          {r.workspaceId && works.has(r.workspaceId) && (
            <button type="button" className="btn" onClick={() => onOpenWorkspace(r.workspaceId!)}>
              {t('Open')}
            </button>
          )}
        </div>
      )}
    </li>
  )
}
