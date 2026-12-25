import type { IpcMain } from 'electron'
import type { DaySpend, Spend } from '../preload/api'
import { addDay, dayOf, lastWeek, noSpend, type createCost } from './cost'
import { readHistory } from './history'
import { readRecordsOrNone } from './workspaces'

type Cost = ReturnType<typeof createCost>

/** A history line is a file anybody can edit. */
const isDay = (d: unknown): d is DaySpend => {
  const { reread, fresh, written, usd } = (d ?? {}) as Partial<Record<keyof DaySpend, unknown>>
  return [reread, fresh, written].every(Number.isFinite) && (usd === null || Number.isFinite(usd))
}

/** W1517: what the works of Atril used, the open ones and those closed since. */
export async function spendOf(cost: Pick<Cost, 'daysFor'>, now = new Date()): Promise<{ today: Spend; week: Spend }> {
  const from: { id?: string; name: string; days: Record<string, DaySpend> }[] = []
  for (const ws of await readRecordsOrNone()) from.push({ id: ws.id, name: ws.title ?? ws.branch, days: (await cost.daysFor(ws.session).catch(() => undefined)) ?? {} })
  for (const e of await readHistory()) from.push({ name: e.change ?? e.branch, days: e.days ?? {} })
  const over = (span: string[]): Spend => {
    const all = noSpend()
    const works: Spend['works'] = []
    for (const { days, ...who } of from) {
      const own = noSpend()
      for (const day of span) if (isDay(days[day])) addDay(own, days[day])
      addDay(all, own)
      const tokens = own.reread + own.fresh + own.written
      if (tokens > 0) works.push({ ...who, tokens })
    }
    return { ...all, works: works.sort((a, b) => b.tokens - a.tokens) }
  }
  return { today: over([dayOf(now)]), week: over(lastWeek(now)) }
}

export function serveSpend(ipc: Pick<IpcMain, 'handle'>, cost: Cost): void {
  ipc.handle('atril:cost:get', (_e, id: unknown) => cost.get(String(id)))
  ipc.handle('atril:cost:context', (_e, id: unknown) => cost.context(String(id)))
  ipc.handle('atril:cost:spend', () => spendOf(cost))
}
