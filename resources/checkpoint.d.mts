import type { Runner } from '../src/main/run'
export interface BackFile {
  path: string
  how: 'changed' | 'gone' | 'back'
}
export function checkpoint(path: string, run: Runner, now: number, ms?: number): Promise<void>
export function checkpoints(path: string, run: Runner): Promise<{ at: number[]; undo: string[] }>
export function settle(path: string, run: Runner): Promise<void>
export function goBack(path: string, run: Runner, name: string, seen?: string): Promise<{ files: BackFile[]; seen: string } | { why: 'none' | 'git' | 'moved' } | { why: 'failed' | 'half'; detail: string } | { why: 'way'; file: string }>
