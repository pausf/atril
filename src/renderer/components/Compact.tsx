import { useState } from 'react'
import type { AgentState, QuickAnswer, WorkspaceView } from '../../preload/api'
import { useContextReadings } from '../context'
import { useT } from '../ui'
import { CompactIcon } from './CompactIcon'
import { Problem, ReplyProblem } from './Problem'

type Refusal = Exclude<QuickAnswer, { ok: true }>

/** W913–W915, W1167: per work, while main answers and what it refused; one per list, so each list's refusals are its own. */
export function useCompact(): { busy: (id: string) => boolean; refusal: (id: string) => Refusal | undefined; compact: (id: string) => void; forget: (id: string) => void } {
  const [compacting, setCompacting] = useState<Set<string>>(new Set())
  const [refusals, setRefusals] = useState<Record<string, Refusal>>({})
  const forget = (id: string): void =>
    setRefusals((m) => {
      const next = { ...m }
      delete next[id]
      return next
    })
  const compact = (id: string): void => {
    forget(id)
    setCompacting((s) => new Set(s).add(id))
    void window.atril.status
      .compact(id)
      .then((r) => 'error' in r && setRefusals((m) => ({ ...m, [id]: r })))
      .finally(() =>
        setCompacting((s) => {
          const next = new Set(s)
          next.delete(id)
          return next
        })
      )
  }
  return { busy: (id) => compacting.has(id), refusal: (id) => refusals[id], compact, forget }
}

/** W915: the compact refusal; `reopen` offers «Volver a abrir» as the composer's does. */
export function CompactRefusal({ workspaceId, refusal, onRetry, onClose }: { workspaceId: string; refusal: Refusal; onRetry: () => void; onClose: () => void }) {
  const t = useT()
  return refusal.fix === 'reopen' ? (
    <ReplyProblem workspaceId={workspaceId} what={refusal.error} gone cant={t('Its context stays as it was.')} onRetry={onRetry} onReopened={onClose} />
  ) : (
    <Problem what={refusal.error} cant={t('Its context stays as it was.')} detail="" onClose={onClose} />
  )
}

/** W914: the «Compactar» button, named for its work. */
export function CompactButton({ branch, title, className, busy, onPress }: { branch: string; title?: string; className: string; busy: boolean; onPress: () => void }) {
  const t = useT()
  return (
    <button type="button" className={className} title={title} aria-label={t('Compact the context of {branch}', { branch })} disabled={busy} onClick={onPress}>
      {busy ? t('Compacting…') : t('Compact')}
    </button>
  )
}

/** W1475: compacting, at the end of the line under the message box. */
export function ContextLine({ ws, state }: { ws: WorkspaceView; state: AgentState }) {
  const reading = useContextReadings([ws.id])[ws.id]
  const compacts = useCompact()
  const refused = compacts.refusal(ws.id)
  return (
    <div className="ctx-line">
      {refused && <CompactRefusal workspaceId={ws.id} refusal={refused} onRetry={() => compacts.compact(ws.id)} onClose={() => compacts.forget(ws.id)} />}
      <CompactIcon reading={reading} working={state === 'working'} busy={compacts.busy(ws.id)} onCompact={() => compacts.compact(ws.id)} />
    </div>
  )
}
