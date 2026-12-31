import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { PodSide, CrashLast, DictationId, Effort, Model, Palette, Theme, UiState } from '../preload/api'
import { MAX_ASK } from '../preload/asks'
import { SKILL_STEPS, type SkillPlace, type SkillStep } from '../preload/skill-steps'
import { LANG_CHOICES, type LangChoice } from '../preload/i18n'
import { lookOf, ownOf, STYLES, type Style } from '../preload/own'
import { PALETTES } from '../preload/themes'
import { EFFORTS, MODELS } from './agent'
import { atrilHome } from './paths'

export const DEFAULT_UI: UiState = { tutorialSeen: false, theme: 'auto', folded: {}, language: 'system', palette: 'original' }
const THEMES: readonly Theme[] = ['light', 'dark', 'auto']

const file = (): string => join(atrilHome(), 'ui.json')

function crashLast(v: unknown): CrashLast | undefined {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  if (typeof o['at'] !== 'number') return undefined
  if (typeof o['url'] === 'string') return { at: o['at'], url: o['url'] }
  if (typeof o['error'] === 'string') return { at: o['at'], error: o['error'] }
  return undefined
}

function startWith(v: unknown): UiState['startWith'] {
  const { model, effort } = (v ?? {}) as { model?: unknown; effort?: unknown }
  const known = MODELS.includes(model as Model) && (effort === 'default' || EFFORTS.includes(effort as Effort))
  return known ? { model: model as Model, effort: effort as Effort } : undefined
}

/** The entries of a stored map that pass; anything that is not a map has none. */
const entries = <V>(v: unknown, ok: (x: unknown, key: string) => x is V): Record<string, V> => Object.fromEntries(Object.entries(v ?? {}).filter((e): e is [string, V] => ok(e[1], e[0])))
const orNone = <V>(map: Record<string, V>): Record<string, V> | undefined => (Object.keys(map).length > 0 ? map : undefined)
/** W1923: a name of a skill, or a repo's. */
function isName(v: unknown): v is string {
  return typeof v === 'string' && v !== '' && v.length <= 200
}
function isPlace(v: unknown, k: string): v is SkillPlace {
  return isName(k) && (v === 'all' || SKILL_STEPS.includes(v as SkillStep))
}
function isList(v: unknown, k: string): v is unknown[] {
  return isName(k) && Array.isArray(v)
}
const last = <V>(map: Record<string, V>, n: number): Record<string, V> => Object.fromEntries(Object.entries(map).slice(-n))
const COMMIT = /^[0-9a-f]{40,64}$/

function isAsk(v: unknown, k: string): v is string {
  return typeof v === 'string' && v.trim() !== '' && v.length <= MAX_ASK && k.trim() === k && k !== '' && k.length <= 60
}
const SEEN_MRS = 200
/** M80: an MR with no file left is gone; the ones touched last are at the end. */
function seenOf(v: unknown): UiState['seen'] {
  const mrs = Object.entries(entries(v, (x): x is object => typeof x === 'object')).map(([url, files]) => [url, entries(files, (x): x is string => typeof x === 'string')] as const)
  return orNone(Object.fromEntries(mrs.filter(([, files]) => orNone(files)).slice(-SEEN_MRS)))
}

/** P103: two sides, or nothing. */
function comparedOf(v: unknown): UiState['podsCompare'] {
  const side = (x: unknown): PodSide | undefined => {
    const { cluster, ns } = (x ?? {}) as Record<string, unknown>
    return typeof cluster === 'string' ? { cluster, ...(typeof ns === 'string' && { ns }) } : undefined
  }
  const { from, to } = (v ?? {}) as Record<string, unknown>
  const [a, b] = [side(from), side(to)]
  return a && b && { from: a, to: b }
}

const themeOf = (v: unknown): Theme | undefined => THEMES.find((t) => t === v)
const paletteOf = (v: unknown): Palette | undefined => PALETTES.find((p) => p === v)
/** W1899: up to forty looks with a name. */
function stylesOf(v: unknown): UiState['styles'] {
  const all = Object.entries(entries(v, (x, k): x is Record<string, unknown> => typeof x === 'object' && x !== null && k.trim() !== '' && k.length <= 40)).map(([name, s]): [string, Style] => {
    const [theme, palette] = [themeOf(s['theme']), paletteOf(s['palette'])]
    return [name, { ...(theme && { theme }), ...(palette && { palette }), own: ownOf(lookOf(ownOf(s['own']) ?? {})) ?? {} }]
  })
  return orNone(Object.fromEntries(all.slice(0, STYLES)))
}

function dictationOf(raw: unknown): DictationId | undefined {
  return (['parakeet', 'whisper-small', 'whisper-turbo'] as const).find((id) => id === raw)
}

function clean(raw: unknown): UiState {
  const r = (raw ?? {}) as Record<string, unknown>
  const folded = entries(r['folded'], (v): v is boolean => typeof v === 'boolean')
  const big = orNone(entries(r['bigDismissed'], (v): v is number => Number.isInteger(v) && (v as number) > 0))
  const ok = orNone(entries(r['assumedOk'], (v, k): v is true => k !== '' && v === true))
  const reviewed = orNone(entries(r['reviewed'], (v): v is string => typeof v === 'string' && COMMIT.test(v)))
  const asks = orNone(entries(r['asks'], isAsk))
  const widths = orNone(entries(r['batutaWidths'], (v): v is number => Number.isInteger(v) && (v as number) >= 150 && (v as number) <= 900))
  const places = orNone(last(entries(r['skillSteps'], isPlace), 1000))
  const known = orNone(last(entries(r['skillsSeen'], isList), 100))
  const dictation = dictationOf(r['dictation'])
  const seen = seenOf(r['seen'])
  const crash = crashLast(r['crashLast'])
  const start = startWith(r['startWith'])
  const compared = comparedOf(r['podsCompare'])
  const own = ownOf(r['own'])
  const styles = stylesOf(r['styles'])
  return {
    tutorialSeen: r['tutorialSeen'] === true,
    theme: themeOf(r['theme']) ?? DEFAULT_UI.theme,
    folded,
    language: LANG_CHOICES.includes(r['language'] as LangChoice) ? (r['language'] as LangChoice) : 'system',
    // W1653: its name before.
    palette: r['palette'] === 'grafito' ? 'graphite' : (paletteOf(r['palette']) ?? 'original'),
    ...(r['view'] === 'batuta' && { view: 'batuta' as const }),
    ...(r['look'] === 'dock' && { look: 'dock' as const }),
    ...(own && { own }),
    ...(styles && { styles }),
    ...(widths && { batutaWidths: widths }),
    ...((r['mrForge'] === 'github' || r['mrForge'] === 'gitlab') && { mrForge: r['mrForge'] }),
    ...(r['setupDismissed'] === true ? { setupDismissed: true } : {}),
    ...(r['skillsWriteOk'] === true ? { skillsWriteOk: true as const } : {}),
    ...(typeof r['librettoRepo'] === 'string' && r['librettoRepo'] && { librettoRepo: r['librettoRepo'] }),
    ...(places && { skillSteps: places }),
    ...(known && { skillsSeen: Object.fromEntries(Object.entries(known).map(([repo, names]) => [repo, names.filter(isName).slice(-2000)])) }),
    ...(big && { bigDismissed: big }),
    ...(ok && { assumedOk: ok }),
    ...(reviewed && { reviewed }),
    ...(seen && { seen }),
    ...(r['crashReports'] === 'on' ? { crashReports: 'on' as const } : {}),
    ...(crash ? { crashLast: crash } : {}),
    ...(start && { startWith: start }),
    ...(asks && { asks }),
    ...(typeof r['podsCluster'] === 'string' && { podsCluster: r['podsCluster'] }),
    ...(compared && { podsCompare: compared }),
    ...(dictation && { dictation })
  }
}

/** W1551: a file that cannot be parsed reads as the defaults; writing them over it would lose what it holds. */
async function keepDamaged(): Promise<void> {
  const was = await readFile(file(), 'utf8').catch((err: NodeJS.ErrnoException) => {
    // Not there is a first start; there and not readable is not ours to write over.
    if (err.code === 'ENOENT') return '{}'
    throw err
  })
  try {
    JSON.parse(was)
  } catch {
    await rename(file(), join(atrilHome(), `ui.damaged-${Date.now()}.json`))
  }
}

export async function readUi(): Promise<UiState> {
  try {
    return clean(JSON.parse(String(await readFile(file()))))
  } catch {
    return { ...DEFAULT_UI, folded: {} }
  }
}

// Patches are serialised: two quick fold clicks must not overwrite each other.
let queue: Promise<unknown> = Promise.resolve()

/** `folded`, `bigDismissed`, `assumedOk`, `reviewed`, `own`, `asks`, `skillSteps` and `skillsSeen` merge key by key; every other field replaces. Unknown or invalid fields are dropped. */
export function patchUi(patch: unknown): Promise<UiState> {
  const next = queue.then(async () => {
    const current = await readUi()
    const own = clean(patch)
    const touched = (patch as { seen?: object } | null)?.seen ?? {}
    const p = clean({
      ...current,
      ...(patch as object | null),
      folded: { ...current.folded, ...own.folded },
      bigDismissed: { ...current.bigDismissed, ...own.bigDismissed },
      assumedOk: { ...current.assumedOk, ...own.assumedOk },
      reviewed: { ...current.reviewed, ...own.reviewed },
      skillSteps: { ...current.skillSteps, ...entries((patch as { skillSteps?: unknown } | null)?.skillSteps, (v, k): v is SkillPlace | null => v === null || isPlace(v, k)) },
      skillsSeen: { ...current.skillsSeen, ...own.skillsSeen },
      own: { ...current.own, ...((patch as { own?: object } | null)?.own ?? {}) },
      seen: { ...Object.fromEntries(Object.entries(current.seen ?? {}).filter(([url]) => !(url in touched))), ...touched },
      // One that cannot be kept changes nothing: only the empty text deletes.
      asks: { ...current.asks, ...entries((patch as { asks?: unknown } | null)?.asks, (v, k): v is string => v === '' || isAsk(v, k)) }
    })
    await mkdir(atrilHome(), { recursive: true })
    await keepDamaged()
    const tmp = `${file()}.tmp`
    await writeFile(tmp, JSON.stringify(p, null, 2))
    await rename(tmp, file())
    return p
  })
  queue = next.catch(() => undefined)
  return next
}
