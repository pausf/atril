import { readFile, stat } from 'node:fs/promises'
import { transcriptsFile } from './cost'
import { sessionName } from './tmux'

export type Obj = Record<string, unknown>

export const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
export const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : [])

/** The longest line read: a tool's picture is in its line twice, and real ones reach 6 MB. */
export const LONGEST = 16 * 1024 * 1024

export interface Picture {
  /** The tool that gave it; none for one the person pasted. */
  tool?: string
  type: string
  data: string
}
const PICTURE = /^image\/(png|jpeg|gif|webp)$/

/** W1504: the pictures of one line, in order. Their place in this list is part of how each is asked for. */
export function picturesOf(line: Obj): Picture[] {
  const of = (blocks: Obj[], tool?: string): Picture[] =>
    blocks.flatMap((b) => {
      const { type, media_type, data } = obj(b['source'])
      if (b['type'] !== 'image' || type !== 'base64' || typeof data !== 'string' || typeof media_type !== 'string' || !PICTURE.test(media_type)) return []
      return [{ ...(tool !== undefined && { tool }), type: media_type, data }]
    })
  // What was sent while the agent was busy is in `prompt`.
  return list(obj(line['message'])['content'] ?? obj(line['attachment'])['prompt']).flatMap((b) => (b['type'] === 'tool_result' ? (typeof b['tool_use_id'] === 'string' ? of(list(b['content']), b['tool_use_id']) : []) : of([b])))
}

/** W1462: a session gone back to is not listed again, so the newest is the one written last, not the last line. */
export async function newest(id: string): Promise<{ file: string; ino: number } | { missing: string } | null> {
  const raw = await readFile(transcriptsFile(sessionName(id)), 'utf8').catch(() => '')
  let best: { file: string; ino: number; at: number } | null = null
  let missing: string | null = null
  for (const file of raw.split('\n').filter((p) => p.endsWith('.jsonl'))) {
    try {
      const { mtimeMs: at, ino } = await stat(file)
      if (!best || at >= best.at) best = { file, ino, at }
    } catch (e) {
      missing = String(e)
    }
  }
  return best ?? (missing === null ? null : { missing })
}
