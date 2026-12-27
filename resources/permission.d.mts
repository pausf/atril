import type { Judged } from '../src/preload/api'
export function judge(command: string): Judged
export function judgeTool(tool: string, summary: string | undefined): Judged | undefined
