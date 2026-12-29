export const THRESHOLD: number
export function branchSize(path: string, base: string): number
export function claimSize(o: { home: string; session: string; event: string; tool: string }): number | null
export function baseOf(ws: { path: string; branch: string; baseCommit: string; baseRef?: string; on?: { branch: string } }): string
