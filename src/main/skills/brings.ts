import { lstat, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { join, sep } from 'node:path'
import type { PluginCatalog } from '../../preload/api'
import { claudeDir } from '../paths'

type Obj = Record<string, unknown>
type Available = PluginCatalog['available'][number]
type About = Pick<Available, 'brings' | 'by' | 'page'>

const PIECES = ['skills', 'commands', 'agents'] as const
type Piece = (typeof PIECES)[number]
/** What says how a plugin is, not what it does. Any other key counts as something that runs. */
const CARD = new Set<string>([...PIECES, 'outputStyles', '$schema', 'name', 'displayName', 'description', 'version', 'author', 'homepage', 'repository', 'license', 'keywords', 'category', 'tags', 'source', 'strict'])
const RUNS = ['hooks', 'bin', 'monitors', '.mcp.json', '.lsp.json', 'settings.json']

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const there = (path: string): Promise<boolean> => lstat(path).then(() => true, () => false)
async function readJson(file: string): Promise<Obj> {
  const v: unknown = JSON.parse(await readFile(file, 'utf8'))
  if (!isObject(v)) throw new Error(`${file} is not an object`)
  return v
}

/** The real path of `rel` in `root`; rejects when it is not there or leaves it, links resolved. */
async function inside(root: string, rel: string): Promise<string> {
  const path = await realpath(join(root, rel))
  if (path !== root && !path.startsWith(root + sep)) throw new Error(`${rel} leaves its folder`)
  return path
}

/** The files a path stands for: itself, or what its folder holds for that piece. */
async function filesIn(path: string, piece: Piece): Promise<string[]> {
  if (!(await stat(path)).isDirectory()) return [path]
  // Commands and agents can sit in folders of their own.
  const names = await readdir(path, { recursive: piece !== 'skills' })
  if (piece !== 'skills') return names.filter((n) => n.endsWith('.md')).map((n) => join(path, n))
  if (names.includes('SKILL.md')) return [join(path, 'SKILL.md')]
  const all = names.map((n) => join(path, n, 'SKILL.md'))
  const real = await Promise.all(all.map(there))
  return all.filter((_, i) => real[i])
}

/** K53: rejects whenever it cannot tell, so the card says so instead of guessing. */
async function bringsOf(market: string, entry: Obj): Promise<Available['brings']> {
  if (typeof entry['source'] !== 'string') return undefined
  const dir = await inside(market, entry['source'])
  const manifest = join(dir, '.claude-plugin/plugin.json')
  const own = (await there(manifest)) ? await readJson(manifest) : {}
  let runs = [entry, own].some((o) => Object.keys(o).some((k) => !CARD.has(k))) || (await Promise.all(RUNS.map((r) => there(join(dir, r))))).some(Boolean)
  const count = { skills: 0, commands: 0, agents: 0 }
  for (const piece of PIECES) {
    const paths = (await there(join(dir, piece))) ? [join(dir, piece)] : []
    for (const said of [entry[piece], own[piece]].flat()) {
      if (said === undefined) continue
      if (typeof said !== 'string') throw new Error(`${piece} is not a path`)
      paths.push(await inside(dir, said))
    }
    const files = new Set<string>()
    for (const path of paths) for (const f of await filesIn(path, piece)) files.add(await realpath(f))
    count[piece] = files.size
    // A skill or an agent can carry hooks of its own in its header.
    for (const f of files) runs ||= /^hooks[ \t]*:/m.test(await readFile(f, 'utf8'))
  }
  return { ...count, runs }
}

function cardOf(entry: Obj): About {
  const author = entry['author']
  const by = isObject(author) ? author['name'] : author
  const page = entry['homepage']
  return { ...(typeof by === 'string' && by && { by }), ...(typeof page === 'string' && page.startsWith('https://') && { page }) }
}

/** K53: what this Mac already knows of each plugin on offer; nothing is downloaded and nothing fails the catalog. */
export async function describe(available: Available[], installed: ReadonlySet<string>): Promise<Available[]> {
  const known = await readJson(join(claudeDir(), 'plugins/known_marketplaces.json')).catch((): Obj => ({}))
  const about = new Map<string, About>()
  const wanted = new Set(available.map((a) => a.pluginId).filter((id) => !installed.has(id)))
  for (const [market, info] of Object.entries(known)) {
    try {
      const root = await realpath((info as { installLocation: string }).installLocation)
      const json = await readJson(join(root, '.claude-plugin/marketplace.json'))
      // Its sources hang from another folder: rather than follow it, say nothing.
      const moved = isObject(json['metadata']) && json['metadata']['pluginRoot'] !== undefined
      for (const entry of (json['plugins'] as unknown[]).filter(isObject)) {
        const id = `${String(entry['name'])}@${market}`
        if (!wanted.has(id)) continue
        const brings = moved ? undefined : await bringsOf(root, entry).catch(() => undefined)
        about.set(id, { ...cardOf(entry), ...(brings && { brings }) })
      }
    } catch {
      // A marketplace that cannot be read leaves its plugins as they came.
    }
  }
  return available.map((a) => ({ ...a, ...about.get(a.pluginId) }))
}
