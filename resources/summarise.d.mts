export interface Summary {
  kind: string
  text: string
}
export function summarise(event: string, payload: unknown, readTranscriptTail: (path: string) => string): Summary | null
export function lastText(tail: string): string
/** W930: the main agent's run of the same failing Bash command; undefined when there is none. */
export interface Stuck {
  key: string
  cmd: string
  n: number
  since: number
  at: number
  /** The tool call last counted, so one failure reported twice counts once. */
  id?: string
}
export function stuckAfter(prev: Stuck | undefined, event: string, payload: unknown, now: number): Stuck | undefined
export function guardLine(stderr: unknown): Summary
