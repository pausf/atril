import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaPlatform } from '../preload/api'
import { atrilHome } from './paths'

export function shotsDir(id: string): string {
  return join(atrilHome(), 'qa', id)
}
export function reportFile(id: string): string {
  return join(shotsDir(id), 'report.json')
}
/** W1637: the captures of the run before. */
export const beforeDir = (id: string): string => join(atrilHome(), 'qa', `${id}.before`)
/** W1621: what a work's QA was launched on. */
export const runningFile = (id: string): string => join(atrilHome(), 'qa', `${id}.live`)
/** W1621: what a QA was launched on: the target on screen can change while it runs. */
export interface QaRunning {
  platform: QaPlatform
  device?: { id: string; name: string }
}
export async function readRunning(id: string): Promise<QaRunning[]> {
  try {
    // One launched before there could be several says only its own.
    return [JSON.parse(await readFile(runningFile(id), 'utf8')) as QaRunning | QaRunning[]].flat()
  } catch {
    return []
  }
}
/** W1621: the browser's own folder: there it writes how to reach it, and keeps what the person signs into. */
export function profileDir(id: string): string {
  return join(atrilHome(), 'qa', `${id}.chrome`)
}

/** A browser that is closing still writes there. */
export function emptyProfile(id: string): Promise<void> {
  return rm(profileDir(id), { recursive: true, maxRetries: 5, retryDelay: 200 }).catch(() => undefined)
}
export function forgetQa(id: string): Promise<unknown> {
  return Promise.all([emptyProfile(id), rm(runningFile(id), { force: true })])
}
