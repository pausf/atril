import { fold } from './palette/items'

/** What can be named: `path` tells apart two with the same name. */
export interface Named {
  name: string
  path: string
}

/** W1611: the word that starts at the «@», or the «/» (W1891), in `at` and holds the caret, without it; null if there is none. */
export function wordAt(text: string, at: number, caret: number): string | null {
  const word = /^[@/](\S*)/.exec(text.slice(at))?.[1]
  return word === undefined || caret <= at || caret > at + 1 + word.length ? null : word
}

/** W1611: by name first, then by path; the shorter path before. */
export function matching<T extends Named>(all: T[], word: string, most: number): T[] {
  const q = fold(word)
  const tier = (n: Named): number => {
    const name = fold(n.name)
    return name.startsWith(q) ? 0 : name.includes(q) ? 1 : fold(n.path).includes(q) ? 2 : 3
  }
  return all
    .map((n) => ({ n, tier: tier(n) }))
    .filter((x) => x.tier < 3)
    .sort((a, b) => a.tier - b.tier || a.n.path.length - b.n.path.length || a.n.path.localeCompare(b.n.path))
    .slice(0, most)
    .map((x) => x.n)
}
