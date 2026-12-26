import type { IpcMain } from 'electron'
import { qaStatus, stopQa } from './qa'
import { beforeOf } from './qa-before'
import { createQaLive } from './qa-live'
import { qaReport, qaRetest } from './qa-report'
import { addManual, chooseTarget, removeManual, setOther } from './qa-targets'
import type { Runner } from './run'

/** What the window asks of a work's QA and needs nothing else of main. */
export function serveQa(ipc: Pick<IpcMain, 'handle'>, run: Runner, shrink: Parameters<typeof createQaLive>[0]['shrink']): void {
  const live = createQaLive({ run, shrink })
  const on = (name: string, f: (id: string, a: unknown, b: unknown) => unknown): void => ipc.handle(`atril:qa:${name}`, (_e, id: unknown, a: unknown, b: unknown) => f(String(id), a, b))
  on('status', (id) => qaStatus(id, run))
  on('stop', (id) => stopQa(id, run))
  on('report', (id) => qaReport(id, run))
  on('retest', (id, criterion) => qaRetest(id, typeof criterion === 'string' ? criterion : null, run))
  on('before', beforeOf)
  on('choose', chooseTarget)
  on('manual', addManual)
  on('unmanual', removeManual)
  on('other', setOther)
  on('live', live.live)
  on('take', live.take)
  on('give', live.give)
  on('touch', live.touch)
  on('point', live.point)
  on('simulator', live.simulator)
}
