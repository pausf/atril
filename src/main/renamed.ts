import type { HistoryEntry, StageName } from '../preload/api'

/** W1653: a stage as the history of before has it. */
function stageOf(kept: string): StageName {
  const now: Record<string, StageName> = { 'sin-libretto': 'no-libretto', entrada: 'intake', construir: 'build', terminado: 'done', aterrizado: 'landed' }
  return now[kept] ?? (kept as StageName)
}

/** W1653: an entry of the history in today's names; its line in the file stays as it was written. */
export function inEnglish(e: HistoryEntry): HistoryEntry {
  const { construir, cierre, ...steps } = (e.steps ?? {}) as NonNullable<HistoryEntry['steps']> & { construir?: number; cierre?: number }
  return {
    ...e,
    ...(e.stage && { stage: stageOf(e.stage) }),
    ...(e.steps && { steps: { ...steps, ...(construir !== undefined && { build: construir }), ...(cierre !== undefined && { wrapup: cierre }) } })
  }
}
