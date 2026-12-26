import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { atrilHome } from './paths'

export const shotsDir = (id: string): string => join(atrilHome(), 'qa', id)
export const reportFile = (id: string): string => join(shotsDir(id), 'report.json')
/** W1637: the captures of the run before. */
export const beforeDir = (id: string): string => join(atrilHome(), 'qa', `${id}.before`)
/** W1621: what a work's QA was launched on. */
export const runningFile = (id: string): string => join(atrilHome(), 'qa', `${id}.live`)
/** W1621: the browser's own folder: there it writes how to reach it, and keeps what the person signs into. */
export const profileDir = (id: string): string => join(atrilHome(), 'qa', `${id}.chrome`)

/** A browser that is closing still writes there. */
export const emptyProfile = (id: string): Promise<void> => rm(profileDir(id), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => undefined)
export const forgetQa = (id: string): Promise<unknown> => Promise.all([emptyProfile(id), rm(runningFile(id), { force: true })])
