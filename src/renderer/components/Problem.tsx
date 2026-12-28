import { useContext, useState } from 'react'
import type { NetFix, WorkFix, WorkRefusal } from '../../preload/api'
import { NavigationContext } from '../settings/navigation'
import { useT, type T } from '../ui'

/** W654: a rejected IPC call's own words, without Electron's «Error invoking remote method '…': » and «Error: ». */
export const rejection = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']*': /, '').replace(/^Error: /, '')

/** What a place keeps when its IPC call rejects: its own sentence, the rejection, and the same call again. */
export type Failed = { what: string; detail: string; retry: () => void }

/** The one button each fix gets (W130, W133, W135, W147, W150, W159); no fix, no button. */
export const fixLabel = (t: T, fix: WorkFix | NetFix | undefined, forge?: string): string | undefined =>
  fix === 'forge'
    ? t('Open in {forge} ↗', { forge: forge ?? '' })
    : fix === 'worktree'
    ? t('Use a worktree this time')
    : fix === 'terminal'
      ? t('Open in Terminal')
      : fix === 'forget'
        ? t('Remove from the list anyway')
        : fix === 'reveal'
          ? t('Show in Finder')
          : fix === 'settings'
            ? t('Open Settings')
            : fix === 'retry'
              ? t('Check again')
              : fix === 'git'
                ? t('Install Xcode tools')
                : fix === 'trust'
                  ? t('Open Claude in Terminal')
                  : undefined

/** W159: the two fixes every workspace problem does the same way; false leaves the fix to the caller. */
export function sharedFix(fix: WorkFix | undefined, openRepos: () => void): boolean {
  if (fix === 'settings') openRepos()
  else if (fix === 'git') void window.atril.installTool('git')
  else return false
  return true
}

/** The button of a work that could not start, the same in both dialogs that start one. */
export function startFix({ fix, file }: Pick<WorkRefusal, 'fix' | 'file'>, by: { repos: () => void; worktree: () => void; terminal: () => void }): void {
  if (sharedFix(fix, by.repos)) return
  if (fix === 'worktree') by.worktree()
  else if (fix === 'reveal') void window.atril.revealState(file ?? 'repos')
  else by.terminal()
}

/**
 * What happened, what that stops, one button that fixes it and the technical detail folded («Ver detalle»).
 * Without `fix` there is no button, without `detail` nothing to unfold; `onClose` adds «Cerrar aviso»; `alt` a second,
 * plain button (e.g. «Volver a comprobar»). `cant` may be left out when `what` already says it.
 */
export function Problem({ what, cant, fix, onFix, alt, onAlt, detail, busy, quiet, onClose }: { /** Read, not announced: it was already there. */ quiet?: boolean; what: string; cant?: string; fix?: string; onFix?: () => void; alt?: string; onAlt?: () => void; detail: string; busy?: boolean; onClose?: () => void }) {
  const t = useT()
  return (
    <div className="problem" role={quiet ? 'note' : 'alert'}>
      <b>{what}</b>
      {cant && <p>{cant}</p>}
      {fix && (
        <button type="button" className="btn p" disabled={busy} onClick={onFix}>
          {fix}
        </button>
      )}
      {alt && (
        <button type="button" className="btn" disabled={busy} onClick={onAlt}>
          {alt}
        </button>
      )}
      {onClose && (
        <button type="button" className="btn" onClick={onClose}>
          {t('Dismiss')}
        </button>
      )}
      {detail && (
        <details>
          <summary>{t('Show detail')}</summary>
          <code>{detail}</code>
        </details>
      )}
    </div>
  )
}

/**
 * W661: a reply whose agent was gone offers «Volver a abrir» (W141), then re-lists and selects the work; a W142 refusal
 * takes its place with its own fix, as W143 shows it. Any other failure keeps «Volver a intentar».
 */
export function ReplyProblem({ workspaceId, what, gone, cant, onRetry, onReopened }: { workspaceId: string; what: string; gone: boolean; cant: string; onRetry: () => void; onReopened: () => void }) {
  const t = useT()
  const { openSettings, openRepos = openSettings, openWorkspace } = useContext(NavigationContext)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<WorkRefusal | null>(null)
  if (refusal)
    return (
      <Problem
        what={refusal.error}
        cant={t('Its agent does not go on until you reopen it.')}
        fix={fixLabel(t, refusal.fix)}
        onFix={() =>
          sharedFix(refusal.fix, openRepos) ||
          void (refusal.fix === 'forget'
            ? window.atril.workspaces.forget(workspaceId)
            : refusal.fix === 'reveal'
              ? window.atril.revealState(refusal.file ?? 'workspaces')
              : window.atril.workspaces.terminal({ id: workspaceId }))
        }
        detail={refusal.detail ?? ''}
      />
    )
  const reopen = (): void => {
    setBusy(true)
    void window.atril.workspaces
      .reopen(workspaceId, false)
      .then((r) => {
        if ('error' in r) return setRefusal(r)
        onReopened()
        openWorkspace?.(workspaceId)
      })
      .finally(() => setBusy(false))
  }
  return <Problem what={what} cant={cant} fix={gone ? t('Reopen') : t('Try again')} onFix={gone ? reopen : onRetry} detail="" busy={busy} />
}
