/** AU29–AU31, AU35: the only one that knows what a clean of the disk can delete. */
import { lstat, readdir, readFile, realpath, rm, stat, statfs, unlink } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import type { CleanLine, DiskEntry } from '../preload/api'
import { sizeText } from '../preload/size'
import type { Findings } from './automations-checks'
import { getLang, t } from './lang'
import type { Runner } from './run'

const DAY = 86_400_000
/** AU35: an emulator opened since then is in use. */
const UNUSED_MS = 30 * DAY
const WORTH = 1e9
const READ_MS = 60_000
const DU_MS = 120_000
const DELETE_MS = 600_000

/** Who keeps a folder while it runs, as `ps` shows it. */
const INSTALLING = /(^|[\s/])(npm|npm-cli\.js|pnpm(\.[cm]?js)?)(\s+\S+)*?\s+(install|i|ci|add|update|up|upgrade|dedupe|fetch|rebuild|import|link|install-test|it|install-ci-test|cit)(\s|$)/
const HOMEBREW = /Library\/Homebrew\/|(^|[\s/])brew(\.rb|\.sh)?(\s|$)/
const XCODE = /\.app\/Contents\/MacOS\/Xcode(\s|$)|(^|[\s/])xcodebuild(\s|$)/
const GRADLE = /GradleDaemon|GradleWorkerMain|GradleWrapperMain|org\.gradle\.launcher/
const EMULATOR = /\/emulator\/qemu\/|qemu-system-.*\s(-avd\s|@)|\/emulator\/emulator(\s|$)|(^|[\s/])emulator(64-[\w-]+)?\s+(.*\s)?(-avd\s|@)/

/** AU29: the closed list of folders, each inside the home. */
const FOLDERS: readonly { id: string; entry: DiskEntry; path: string; name: () => string; busy: RegExp; why: () => string }[] = [
  { id: 'npm', entry: 'packages', path: '.npm/_cacache', name: () => t('npm cache'), busy: INSTALLING, why: () => t('npm or pnpm is installing') },
  { id: 'xcode', entry: 'builds', path: 'Library/Developer/Xcode/DerivedData', name: () => t('Xcode builds'), busy: XCODE, why: () => t('Xcode is open') },
  { id: 'gradle', entry: 'builds', path: '.gradle/caches', name: () => t('Gradle cache'), busy: GRADLE, why: () => t('Gradle is running') },
  { id: 'homebrew', entry: 'downloads', path: 'Library/Caches/Homebrew/downloads', name: () => t('Homebrew downloads'), busy: HOMEBREW, why: () => t('Homebrew is running') }
]
const AVD = '.android/avd'
const SIMULATORS = 'Library/Developer/CoreSimulator/Devices'
const UDID = /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i

export type Look = Findings & Required<Pick<Findings, 'clean' | 'snapshots' | 'worth'>>
interface Emulator {
  id: string
  text: string
  size: number | null
}
interface Emulators {
  found: (Emulator & { dir?: string; ini?: string })[]
  unread: string[]
}

const gone = (err: unknown): boolean => ['ENOENT', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '')

export function createDisk({ home, run, volumes = '/Volumes', now = Date.now, room }: { home: string; run: Runner; volumes?: string; now?: () => number; room?: () => Promise<number | null> }) {
  const free = room ?? (() => statfs(home).then((s) => s.bavail * s.bsize, () => null))

  /** AU30: the folder, inside the home with no link in its path; null, not there; false, not certain. */
  async function own(rel: string): Promise<string | null | false> {
    const path = join(home, rel)
    try {
      const real = await realpath(path)
      return real === join(await realpath(home), rel) && (await lstat(real)).isDirectory() ? path : false
    } catch (err) {
      return gone(err) ? null : false
    }
  }
  async function du(path: string): Promise<number | null> {
    const r = await run('du', ['-sk', path], { timeoutMs: DU_MS })
    const kb = Number.parseInt(r.stdout, 10)
    return r.code === 0 && Number.isFinite(kb) ? kb * 1024 : null
  }
  /** The commands of all that runs; null when it cannot be told. */
  async function running(): Promise<string[] | null> {
    const r = await run('ps', ['-axo', 'command'], { timeoutMs: READ_MS })
    return r.code === 0 ? r.stdout.split('\n') : null
  }
  async function pnpmStore(): Promise<string | null | false> {
    // From the home, so that no project says which pnpm answers.
    const r = await run('pnpm', ['store', 'path'], { cwd: home, timeoutMs: READ_MS })
    if (r.code !== 0) return r.code === 127 ? null : false
    const path = r.stdout.trim()
    return path.startsWith('/') && (await stat(path).then((s) => s.isDirectory(), () => false)) ? path : null
  }

  /** AU29: the dates that can go; false when it is not certain which. */
  async function snapshots(): Promise<string[] | false> {
    const list = async (disk: string) => run('tmutil', ['listlocalsnapshots', disk], { timeoutMs: READ_MS })
    const local = await list('/')
    if (local.code !== 0) return local.code === 127 ? [] : false
    const mine = [...local.stdout.matchAll(/^com\.apple\.TimeMachine\.(\d{4}-\d{2}-\d{2}-\d{6})\.local$/gm)].map((m) => m[1]!).sort()
    if (mine.length < 2) return []
    // `deletelocalsnapshots` goes by date on every disk, so one that another has stays.
    const elsewhere = new Set<string>()
    const disks = await readdir(volumes, { withFileTypes: true }).catch(() => null)
    if (!disks) return false
    for (const d of disks) {
      // The start disk is a link here.
      if (!d.isDirectory()) continue
      // ponytail: one disk that cannot be asked (a share, an old image) holds them all back; tell its kind apart if it bites.
      const other = await list(join(volumes, d.name))
      if (other.code !== 0) return false
      for (const [date] of other.stdout.matchAll(/\d{4}-\d{2}-\d{2}-\d{6}/g)) elsewhere.add(date)
    }
    return mine.slice(0, -1).filter((date) => !elsewhere.has(date))
  }

  /** The date of its newest file, the folder's own too; links are not followed. */
  async function newest(dir: string): Promise<number> {
    let last = (await lstat(dir)).mtimeMs
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, e.name)
      last = Math.max(last, e.isDirectory() ? await newest(path) : (await lstat(path)).mtimeMs)
    }
    return last
  }

  /** AU35. */
  async function androids(): Promise<Emulators & { running?: true }> {
    const out: Emulators & { running?: true } = { found: [], unread: [] }
    const cannot = (): typeof out => ({ found: [], unread: [t('the Android emulators')] })
    const avd = join(home, AVD)
    let inis: string[]
    try {
      inis = (await readdir(avd, { withFileTypes: true })).filter((e) => e.isFile() && e.name.endsWith('.ini')).map((e) => e.name).sort()
    } catch (err) {
      return gone(err) ? out : cannot()
    }
    if (inis.length === 0) return out
    const ps = await running()
    if (!ps) return cannot()
    if (ps.some((c) => EMULATOR.test(c))) return { ...out, running: true }
    const named = await Promise.all(
      inis.map(async (ini) => {
        const path = (await readFile(join(avd, ini), 'utf8').catch(() => '')).match(/^path=(.+)$/m)?.[1]?.trim()
        return { ini, dir: path ? resolve(path) : undefined }
      })
    )
    for (const { ini, dir } of named) {
      // Only a folder right inside `avd`, named by one `.ini` alone.
      // The Mac's disk takes two spellings for one folder.
      if (!dir || dirname(dir) !== avd || !dir.endsWith('.avd') || named.filter((n) => n.dir?.toLowerCase() === dir.toLowerCase()).length > 1) continue
      if ((await own(join(AVD, basename(dir)))) !== dir) continue
      const name = ini.slice(0, -'.ini'.length)
      const text = t('Android emulator {name}', { name })
      try {
        const files = await readdir(dir)
        // What the emulator writes once it has been started.
        if (!files.some((f) => ['hardware-qemu.ini', 'userdata-qemu.img', 'userdata-qemu.img.qcow2'].includes(f))) continue
        if (now() - (await newest(dir)) > UNUSED_MS) out.found.push({ id: `android:${name}`, text, size: await du(dir), dir, ini: join(avd, ini) })
      } catch {
        out.unread.push(text)
      }
    }
    return out
  }

  /** AU35. */
  async function simulators(): Promise<Emulators> {
    const out: Emulators = { found: [], unread: [] }
    const dir = join(home, SIMULATORS)
    // Without the folder, `xcrun` is not asked: on a Mac without Xcode it may open its installer.
    if (!(await stat(dir).catch(() => undefined))) return out
    const r = await run('xcrun', ['simctl', 'list', 'devices', '-j'], { timeoutMs: READ_MS })
    if (r.code === 127 || r.code === 72) return out
    let all: { udid: string; name: string; state: string; lastBootedAt?: string; dataPathSize?: number; version: string }[]
    try {
      if (r.code !== 0) throw new Error()
      const { devices } = JSON.parse(r.stdout) as { devices: Record<string, typeof all> }
      all = Object.entries(devices).flatMap(([runtime, list]) => {
        const [os, ...version] = runtime.split('.').at(-1)!.split('-')
        return list.map((d) => ({ ...d, version: `${os} ${version.join('.')}` }))
      })
    } catch {
      return { found: [], unread: [t('the simulators')] }
    }
    const text = (d: (typeof all)[number]): string => {
      const same = all.filter((o) => o.name === d.name)
      const twin = same.filter((o) => o.version === d.version).length > 1
      return `${t('Simulator {name}', { name: d.name })}${same.length > 1 ? ` (${d.version}${twin ? `, ${d.udid.slice(0, 8)}` : ''})` : ''}`
    }
    for (const d of all) {
      const booted = Date.parse(d.lastBootedAt ?? '')
      if (d.state !== 'Shutdown' || !UDID.test(d.udid) || Number.isNaN(booted)) continue
      const plist = await stat(join(dir, d.udid, 'device.plist')).catch(() => undefined)
      if (!plist) out.unread.push(text(d))
      else if (now() - Math.max(booted, plist.mtimeMs) > UNUSED_MS) out.found.push({ id: `simulator:${d.udid}`, text: text(d), size: d.dataPathSize ?? (await du(join(dir, d.udid, 'data'))) })
    }
    return out
  }

  /** AU29: what there is of what was chosen. */
  async function look(entries: readonly DiskEntry[]): Promise<Look> {
    const clean: CleanLine[] = []
    const unread: string[] = []
    let dates: string[] = []
    const add = (id: string, text: string, size: number | null): void => void (size === null ? unread.push(text) : clean.push({ id, text, size }))
    const pnpm = async (): Promise<void> => {
      const store = await pnpmStore()
      if (store === false) unread.push(t('pnpm store'))
      else if (store) clean.push({ id: 'pnpm', text: t('pnpm store') })
    }
    for (const f of FOLDERS.filter((f) => entries.includes(f.entry))) {
      const path = await own(f.path)
      if (path === false) unread.push(f.name())
      else if (path) add(f.id, f.name(), await du(path))
      // pnpm goes after npm, which it shares its entry with.
      if (f.id === 'npm') await pnpm()
    }
    if (entries.includes('snapshots')) {
      const found = await snapshots()
      if (!found) unread.push(t('the Time Machine snapshots'))
      else if (found.length) {
        dates = found
        clean.push({ id: 'snapshots', text: found.length === 1 ? t('1 local Time Machine snapshot') : t('{n} local Time Machine snapshots', { n: found.length }) })
      }
    }
    if (entries.includes('emulators')) {
      for (const some of [await androids(), await simulators()]) {
        unread.push(...some.unread)
        for (const { id, text, size } of some.found) add(id, text, size)
      }
    }
    const found = clean.map((l) => `${l.text}: ${l.size === undefined ? t('known once deleted') : sizeText(l.size, getLang())}`)
    const worth = clean.some((l) => l.size === undefined) || clean.reduce((sum, l) => sum + (l.size ?? 0), 0) >= WORTH
    return { found, unread, clean, snapshots: dates, worth }
  }

  const must = async (cmd: string, args: string[], cwd?: string): Promise<void> => {
    const r = await run(cmd, args, { ...(cwd && { cwd }), timeoutMs: DELETE_MS, killSignal: 'SIGTERM' })
    if (r.code !== 0) throw new Error(r.stderr.trim().split('\n')[0] || t('{command} failed', { command: cmd }))
  }
  /** Stops at whoever has it open, or when that cannot be told. */
  async function unused(busy: RegExp, why: () => string): Promise<void> {
    const ps = await running()
    if (!ps) throw new Error(t('I cannot see what is running'))
    if (ps.some((c) => busy.test(c))) throw new Error(why())
  }

  /** AU30: looks again right before, and deletes that one thing or says why not. */
  async function one(id: string, counted: readonly string[]): Promise<void> {
    const folder = FOLDERS.find((f) => f.id === id)
    if (folder) {
      const path = await own(folder.path)
      if (path === false) throw new Error(t('it is not the folder it should be'))
      if (!path) return
      await unused(folder.busy, folder.why)
      // Does not follow links: what one inside points at stays.
      await rm(path, { recursive: true, force: true })
    } else if (id === 'pnpm') {
      if (!(await pnpmStore())) throw new Error(t('I could not find it again'))
      await unused(INSTALLING, () => t('npm or pnpm is installing'))
      await must('pnpm', ['store', 'prune'], home)
    } else if (id === 'snapshots') {
      const now = await snapshots()
      if (!now) throw new Error(t('I could not find it again'))
      for (const date of now.filter((d) => counted.includes(d))) await must('tmutil', ['deletelocalsnapshots', date])
    } else if (id.startsWith('android:')) {
      const all = await androids()
      const it = all.found.find((e) => e.id === id)
      if (!it) throw new Error(all.running ? t('an Android emulator is running') : t('it is no longer unused'))
      await rm(it.dir!, { recursive: true, force: true })
      await unlink(it.ini!)
    } else {
      const it = (await simulators()).found.find((e) => e.id === id)
      if (!it) throw new Error(t('it is no longer unused'))
      await must('xcrun', ['simctl', 'delete', id.slice('simulator:'.length)])
    }
  }

  return {
    look,
    room: free,
    /** AU30, AU31: `counted`, the snapshots the run saw; `left`, what stays and why. */
    erase: async (lines: readonly Pick<CleanLine, 'id' | 'text'>[], counted: readonly string[]): Promise<{ freed: number | null; left: string[] }> => {
      const before = await free()
      const left: string[] = []
      for (const { id, text } of lines) {
        await one(id, counted).catch((err: unknown) => left.push(t('{what} is still there: {why}.', { what: text, why: (err instanceof Error ? err.message : String(err)).replace(/\.$/, '') })))
      }
      const after = await free()
      return { freed: before === null || after === null ? null : Math.max(0, after - before), left }
    }
  }
}
