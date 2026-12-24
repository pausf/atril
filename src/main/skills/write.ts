import { mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SkillRef, SkillSet, SkillsList, SkillState, SkillTo } from '../../preload/api'
import { t } from '../lang'
import { claudeDir } from '../paths'
import { listSkills, readAll, repoDirOf, type RepoList } from './read'
import { lockOf, writeIndex } from './state'

const STATES: readonly SkillState[] = ['on', 'name-only', 'user-invocable-only', 'off']
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

type Target = { file: string; section: 'skillOverrides' | 'enabledPlugins'; key: string; value: SkillState | boolean; index: number; repoDir?: string }

/** K13/K14: the file and key a request writes to, or the reason it is refused. */
async function target(req: SkillSet, repos: () => Promise<RepoList>): Promise<Target> {
  const warnings: string[] = []
  const repoDir = await repoDirOf(typeof req.repoId === 'string' ? req.repoId : undefined, repos, warnings)
  if ('plugin' in req) {
    if (typeof req.plugin !== 'string' || !req.plugin || typeof req.enabled !== 'boolean') throw new Error(t('Invalid request.'))
    return { file: join(claudeDir(), 'settings.json'), section: 'enabledPlugins', key: req.plugin, value: req.enabled, index: 0, repoDir }
  }
  if (req.origin === 'atril' || req.origin === 'plugin') throw new Error(t('A plugin is switched whole, not skill by skill.'))
  if (req.origin !== 'personal' && req.origin !== 'project') throw new Error(t('Invalid request.'))
  if (typeof req.name !== 'string' || !req.name) throw new Error(t('Invalid request.'))
  if (!STATES.includes(req.state)) throw new Error(t('Invalid state: {state}.', { state: String(req.state) }))
  const index = writeIndex(req.origin)
  if (req.origin === 'project') {
    if (!repoDir) throw new Error(t('A project skill needs a repo.'))
    return { file: join(repoDir, '.claude/settings.local.json'), section: 'skillOverrides', key: req.name, value: req.state, index, repoDir }
  }
  return { file: join(claudeDir(), 'settings.json'), section: 'skillOverrides', key: req.name, value: req.state, index, repoDir }
}

/** The file a ref would write to, for «Ver en Finder» (K17); main recomputes it, never trusts a path. */
export async function revealFile(ref: SkillRef, repos: () => Promise<RepoList>): Promise<string> {
  if (ref.origin !== 'personal' && ref.origin !== 'project' && ref.origin !== 'plugin') throw new Error(t('Invalid request.'))
  const req: SkillSet =
    ref.origin === 'plugin' && ref.plugin
      ? { plugin: ref.plugin, enabled: true, repoId: ref.repoId }
      : { origin: ref.origin === 'project' ? 'project' : 'personal', name: ref.name || '-', repoId: ref.repoId, state: 'on' }
  return (await target(req, repos)).file
}

/** The JSON object in a settings file, `null` text when there is none; anything else is left alone. */
async function readObject(file: string): Promise<{ text: string | null; obj: Record<string, unknown> }> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error(t('I could not read {file}.', { file }), { cause: e })
    return { text: null, obj: {} }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = undefined
  }
  if (!isObject(parsed)) throw new Error(t('{file} is not a JSON object: I leave it alone.', { file }))
  return { text, obj: parsed }
}

/** K13/K14/K51: every target checked first, then each file written once; every other byte of intent stays. */
async function write(targets: Target[], repoId: string | undefined, repos: () => Promise<RepoList>, libretto: string): Promise<SkillsList> {
  const read = await readAll({ claude: claudeDir(), repoDir: targets[0]!.repoDir, libretto }, [])
  const files = new Map<string, Awaited<ReturnType<typeof readObject>>>()
  for (const tg of targets) {
    const f = files.get(tg.file) ?? (await readObject(tg.file))
    files.set(tg.file, f)
    if (tg.section in f.obj && !isObject(f.obj[tg.section])) {
      throw new Error(t('{file} has {key} and it is not an object: I leave it alone.', { file: tg.file, key: tg.section }))
    }
    const lock = lockOf(read.settings, read.where, tg.section, tg.key, tg.index)
    if (lock) throw new Error(t('{file} fixes it.', { file: lock }))
    f.obj[tg.section] = { ...(f.obj[tg.section] as object | undefined), [tg.key]: tg.value }
  }
  const ready: { tmp: string; file: string; text: string | null }[] = []
  let done = 0
  try {
    for (const [path, { text, obj }] of files) {
      // A settings file kept as a symlink (dotfiles) is written through, so the link survives the rename.
      const file = text === null ? path : await realpath(path)
      await mkdir(dirname(file), { recursive: true })
      ready.push({ tmp: `${file}.tmp`, file, text })
      await writeFile(`${file}.tmp`, JSON.stringify(obj, null, 2) + '\n')
    }
    for (; done < ready.length; done++) await rename(ready[done]!.tmp, ready[done]!.file)
  } catch (e) {
    // All or none: what was already replaced says again what it said.
    for (const { file, text } of ready.slice(0, done)) await (text === null ? rm(file, { force: true }) : writeFile(file, text))
    for (const { tmp } of ready.slice(done)) await rm(tmp, { force: true })
    throw e
  }
  return listSkills(repoId, repos, libretto)
}

/** K13/K14: set one key in the one file that decides; answers the new list. */
export async function setSkill(req: SkillSet, repos: () => Promise<RepoList>, libretto: string): Promise<SkillsList> {
  if (!isObject(req)) throw new Error(t('Invalid request.'))
  return write([await target(req, repos)], req.repoId, repos, libretto)
}

/** K51: many at once, or none when one is refused. K9 reads 300 from each of the four folders. */
export async function setMany(repoId: string | undefined, items: SkillTo[], repos: () => Promise<RepoList>, libretto: string): Promise<SkillsList> {
  if (!Array.isArray(items) || items.length < 1 || items.length > 1200) throw new Error(t('Invalid request.'))
  const list = repos()
  const targets: Target[] = []
  for (const i of items) {
    if (!isObject(i) || 'plugin' in i) throw new Error(t('Invalid request.'))
    targets.push(await target({ origin: i.origin, name: i.name, state: i.state, repoId }, () => list))
  }
  return write(targets, repoId, repos, libretto)
}
