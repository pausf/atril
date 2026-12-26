import type { MrPageFile, MrPageLine } from '../../preload/api'

/** The lines a person points at (M75): `from` is the one pressed first, `a` and `b` the ends, as places in the lines of that very reading of the file. */
export interface Pick {
  file: MrPageFile
  from: number
  a: number
  b: number
}

/** A jump in either numbering starts a new hunk; the line that starts one is marked. */
export function gapsOf(lines: MrPageLine[]): Set<number> {
  const gaps = new Set<number>()
  let old: number | undefined
  let nu: number | undefined
  lines.forEach((l, i) => {
    if ((l.old !== undefined && old !== undefined && l.old > old + 1) || (l.new !== undefined && nu !== undefined && l.new > nu + 1)) gaps.add(i)
    old = l.old ?? old
    nu = l.new ?? nu
  })
  return gaps
}

/** M75: with ⇧, from the line pressed first to this one, inside one hunk of one file; otherwise only this one. */
export function pickOf(f: MrPageFile, i: number, was: Pick | null): Pick {
  if (was?.file === f) {
    const [a, b] = [Math.min(was.from, i), Math.max(was.from, i)]
    if (![...gapsOf(f.lines)].some((g) => g > a && g <= b)) return { ...was, a, b }
  }
  return { file: f, from: i, a: i, b: i }
}

/** What the pick says to the forge and to the agent: only the lines the file still has. */
export function taken({ file: f, ...p }: Pick): { from: number; to: number; at: string; code: string; old?: number } {
  const lines = f.lines.slice(p.a, p.b + 1).filter((l) => l.new !== undefined)
  const last = lines.at(-1)!
  const [from, to] = [lines[0]!.new!, last.new!]
  return { from, to, at: `${f.path}:${from === to ? to : `${from}-${to}`}`, code: lines.map((l) => l.text).join('\n'), ...(last.old !== undefined && { old: last.old }) }
}

/** M76: several lines go quoted on top, in a fence longer than any run of backticks they hold. */
export function bodyOf({ from, to, code }: { from: number; to: number; code: string }, words: string): string {
  if (from === to) return words
  const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)))
  return `${fence}\n${code}\n${fence}\n\n${words}`
}

/** M80: what says a file is still the one that was seen. */
export function digest(f: MrPageFile): string {
  const text = f.lines.map((l) => `${l.kind[0]}${l.text}`).join('\n')
  let h = 5381
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0
  return `${text.length.toString(36)}-${h.toString(36)}`
}
