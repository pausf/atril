import { fold } from './palette/items'

/** What can be named: `path` tells apart two with the same name. */
export interface Named {
  name: string
  path: string
}

/** W1611: the word that starts at the «@», the «/» (W1891) or the «#» (W1929) in `at` and holds the caret, without it; null if there is none. */
export function wordAt(text: string, at: number, caret: number): string | null {
  const word = /^[@/#](\S*)/.exec(text.slice(at))?.[1]
  return word === undefined || caret <= at || caret > at + 1 + word.length ? null : word
}

const inTiers = <T,>(all: T[], tier: (n: T) => number, tie: (a: T, b: T) => number = () => 0): T[] =>
  all
    .map((n) => ({ n, tier: tier(n) }))
    .filter((x) => x.tier < 3)
    .sort((a, b) => a.tier - b.tier || tie(a.n, b.n))
    .map((x) => x.n)

/** W1929: an MR or a task: by its number or key first, then by its title, then by its reference, which is its `path`. */
export function matchingRef<T extends Named>(all: T[], word: string, most: number): T[] {
  const q = fold(word)
  return inTiers(all, ({ name, path }) => (/\d+$/.exec(path)![0].startsWith(q) || (!/[#!]/.test(path) && fold(path).startsWith(q)) ? 0 : fold(name).includes(q) ? 1 : fold(path).includes(q) ? 2 : 3)).slice(0, most)
}

/** W1611: by name first, then by path; the shorter path before. */
export function matching<T extends Named>(all: T[], word: string, most: number): T[] {
  const q = fold(word)
  const tier = (n: Named): number => {
    const name = fold(n.name)
    return name.startsWith(q) ? 0 : name.includes(q) ? 1 : fold(n.path).includes(q) ? 2 : 3
  }
  return inTiers(all, tier, (a, b) => a.path.length - b.path.length || a.path.localeCompare(b.path)).slice(0, most)
}
