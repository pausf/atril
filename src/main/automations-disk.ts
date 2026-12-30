/** AU29–AU31, AU35: the only one that knows what a clean of the disk can delete. */
import type { Dirent } from 'node:fs'
import { appendFile, lstat, readdir, readFile, realpath, rm, stat, statfs, unlink } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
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

/** npm's own aliases, from its cmd-list, for what writes in the caches; then `create`, `audit fix` and pnpm's. */
const INSTALLS = [
  'install|add|i|in|ins|inst|insta|instal|isnt|isnta|isntal|isntall',
  'ci|ic|clean-install|install-clean|isntall-clean',
  'install-test|it|install-ci-test|cit|sit|clean-install-test',
  'update|u|up|upgrade|udpate|dedupe|ddp|rebuild|rb|link|ln',
  'create|init|innit|audit(\\s+\\S+)*?\\s+fix|fetch|import|dlx|deploy'
].join('|')
const INSTALLING = new RegExp(`(^|[\\s/])(npm|npm-cli\\.js|pnpm(\\.[cm]?js)?|pn)(\\s+\\S+)*?\\s+(${INSTALLS})(\\s|$)`)
/** `npm exec` and `npx`: fetching at first, and then as long as what they started, which may be for ever. */
const EXEC = /(^|[\s/])(npx(-cli\.js)?|(npm|npm-cli\.js)(\s+\S+)*?\s+(exec|x))(\s|$)/
const FETCHING_S = 600
const HOMEBREW = /Library\/Homebrew\/|(^|[\s/])brew(\.rb|\.sh)?(\s|$)/
const XCODE = /\.app\/Contents\/MacOS\/Xcode(\s|$)|(^|[\s/])xcodebuild(\s|$)/
const GRADLE = /GradleDaemon|GradleWorkerMain|GradleWrapperMain|org\.gradle\.launcher/
const EMULATOR = /\/emulator\/qemu\/|qemu-system-.*\s(-avd\s|@)|\/emulator\/emulator(\s|$)|(^|[\s/])emulator(64-[\w-]+)?\s+(.*\s)?(-avd\s|@)/

/** One of those that run; `age` in seconds. */
interface Proc {
  command: string
  age: number
}
const by = (re: RegExp) => (p: Proc): boolean => re.test(p.command)
const installing = (p: Proc): boolean => INSTALLING.test(p.command) || (p.age < FETCHING_S && EXEC.test(p.command))
/** A line of `ps -o etime=,command=`, `[[dd-]hh:]mm:ss`; an age that cannot be read is a recent one. */
function proc(line: string): Proc {
  const m = line.match(/^\s*(?:(?:(\d+)-)?(\d+):)?(\d+):(\d+)\s+(.*)$/)
  if (!m) return { command: line, age: 0 }
  const [d, h, min, sec] = [m[1], m[2], m[3], m[4]].map((n) => Number(n ?? 0)) as [number, number, number, number]
  return { command: m[5]!, age: ((d * 24 + h) * 60 + min) * 60 + sec }
}

/** AU29: the closed list of folders, each inside the home. */
const FOLDERS: readonly { id: string; entry: DiskEntry; path: string; name: () => string; busy: (p: Proc) => boolean; why: () => string }[] = [
  { id: 'npm', entry: 'packages', path: '.npm/_cacache', name: () => t('npm cache'), busy: installing, why: () => t('npm or pnpm is installing') },
  { id: 'xcode', entry: 'builds', path: 'Library/Developer/Xcode/DerivedData', name: () => t('Xcode builds'), busy: by(XCODE), why: () => t('Xcode is open') },
  { id: 'gradle', entry: 'builds', path: '.gradle/caches', name: () => t('Gradle cache'), busy: by(GRADLE), why: () => t('Gradle is running') },
  { id: 'homebrew', entry: 'downloads', path: 'Library/Caches/Homebrew/downloads', name: () => t('Homebrew downloads'), busy: by(HOMEBREW), why: () => t('Homebrew is running') }
]
const AVD = '.android/avd'
/** Written in the `.ini`, which goes last, before anything of an emulator is deleted. */
const MARK = 'atril.deleting=true'
const SIMULATORS = 'Library/Developer/CoreSimulator/Devices'
const UDID = /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i

export type Look = Findings & Required<Pick<Findings, 'clean' | 'snapshots' | 'worth'>>
interface Emulator {
  id: string
  text: string
  size: number | null
}
interface Emulators {
  /** `half`, one that a delete left in pieces. */
  found: (Emulator & { dir?: string; ini?: string; half?: true })[]
  unread: string[]
}

const gone = (err: unknown): boolean => ['ENOENT', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '')

export function createDisk({ home, run, now = Date.now, room }: { home: string; run: Runner; now?: () => number; room?: () => Promise<number | null> }) {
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
  /** All that runs; null when it cannot be told. */
  async function running(): Promise<Proc[] | null> {
    const r = await run('ps', ['-axo', 'etime=,command='], { timeoutMs: READ_MS })
    return r.code === 0 ? r.stdout.split('\n').map(proc) : null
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
    const mounted = await run('mount', [], { timeoutMs: READ_MS })
    if (mounted.code !== 0) return false
    for (const line of mounted.stdout.split('\n').filter(Boolean)) {
      // The last pair of brackets: a disk's name can hold its own.
      const m = line.match(/^.+? on (\/.*) \(([^()]*)\)$/)
      if (!m) return false
      const type = m[2]!.split(', ')[0]
      const disk = m[1]!
      // Only an APFS disk holds them, the Mac's own are `/`, and Xcode mounts its simulators' systems read-only.
      if (type !== 'apfs' || disk === '/' || disk.startsWith('/System/') || disk.startsWith('/Library/Developer/CoreSimulator/')) continue
      const other = await list(disk)
      if (other.code !== 0) return false
      for (const [date] of other.stdout.matchAll(/\d{4}-\d{2}-\d{2}-\d{6}/g)) elsewhere.add(date)
    }
    return mine.slice(0, -1).filter((date) => !elsewhere.has(date))
  }

  /** The date of its newest file, and with `folders` of the folders too; links are not followed. */
  async function newest(dir: string, folders = true): Promise<number> {
    let last = folders ? (await lstat(dir)).mtimeMs : 0
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, e.name)
      last = Math.max(last, e.isDirectory() ? await newest(path, folders) : (await lstat(path)).mtimeMs)
    }
    return last
  }

  /** AU35. */
  async function androids(): Promise<Emulators & { running?: true }> {
    const out: Emulators & { running?: true } = { found: [], unread: [] }
    const cannot = (): typeof out => ({ found: [], unread: [t('the Android emulators')] })
    const avd = join(home, AVD)
    let inis: Dirent[]
    try {
      inis = (await readdir(avd, { withFileTypes: true })).filter((e) => e.name.endsWith('.ini')).sort((a, b) => a.name.localeCompare(b.name))
    } catch (err) {
      return gone(err) ? out : cannot()
    }
    if (inis.length === 0) return out
    const ps = await running()
    if (!ps) return cannot()
    if (ps.some(by(EMULATOR))) return { ...out, running: true }
    // Every `.ini` says which folders it holds, links too: if one cannot be told, none is offered.
    const named = await Promise.all(
      inis.map(async (e) => {
        const text = await readFile(join(avd, e.name), 'utf8')
        const value = (key: string): string | undefined => text.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1]?.trim()
        const path = value('path')
        const rel = value('path\\.rel')
        if (path && !isAbsolute(path)) throw new Error()
        const targets = [path, rel && join(home, '.android', rel)].filter((p): p is string => !!p)
        // What is not there is no folder; anything else unresolved is not certain.
        const real = await Promise.all(targets.map((p) => realpath(p).then((r) => r.toLowerCase(), (err: unknown) => (gone(err) ? '' : Promise.reject(err as Error)))))
        return { ini: e.name, file: e.isFile(), dir: path && resolve(path), real, marked: text.split('\n').includes(MARK) }
      })
    ).catch(() => null)
    if (!named) return cannot()
    for (const { ini, file, dir, marked } of named) {
      // Only a folder right inside `avd`, named by one `.ini` alone.
      if (!file || !dir || dirname(dir) !== avd || !dir.endsWith('.avd')) continue
      // The Mac's disk takes two spellings for one folder.
      const real = join(await realpath(home), AVD, basename(dir)).toLowerCase()
      if (named.some((o) => o.ini !== ini && (o.dir?.toLowerCase() === dir.toLowerCase() || o.real.some((r) => r === real || r.startsWith(`${real}/`))))) continue
      const there = await own(join(AVD, basename(dir)))
      if (there === false || (there === null && !marked)) continue
      const name = ini.slice(0, -'.ini'.length)
      const text = t('Android emulator {name}', { name })
      try {
        // Half deleted: offered whatever its dates, unless a file was written in it since.
        const half = marked && (!there || (await newest(dir, false)) <= (await stat(join(avd, ini))).mtimeMs)
        if (!half) {
          if (!there) continue
          const files = await readdir(dir)
          // What the emulator writes once it has been started.
          if (!files.some((f) => ['hardware-qemu.ini', 'userdata-qemu.img', 'userdata-qemu.img.qcow2'].includes(f))) continue
          if (now() - (await newest(dir)) <= UNUSED_MS) continue
        }
        out.found.push({ id: `android:${name}`, text, size: there ? await du(dir) : 0, dir, ini: join(avd, ini), ...(half && { half }) })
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
    let half = false
    if (entries.includes('emulators')) {
      for (const some of [await androids(), await simulators()]) {
        unread.push(...some.unread)
        for (const e of some.found) {
          add(e.id, e.text, e.size)
          // What is left of one is small, and still news.
          half ||= e.half === true
        }
      }
    }
    const found = clean.map((l) => `${l.text}: ${l.size === undefined ? t('known once deleted') : sizeText(l.size, getLang())}`)
    const worth = half || clean.some((l) => l.size === undefined) || clean.reduce((sum, l) => sum + (l.size ?? 0), 0) >= WORTH
    return { found, unread, clean, snapshots: dates, worth }
  }

  const must = async (cmd: string, args: string[], cwd?: string): Promise<void> => {
    const r = await run(cmd, args, { ...(cwd && { cwd }), timeoutMs: DELETE_MS, killSignal: 'SIGTERM' })
    if (r.code !== 0) throw new Error(r.stderr.trim().split('\n')[0] || t('{command} failed', { command: cmd }))
  }
  /** Stops at whoever has it open, or when that cannot be told. */
  async function unused(busy: (p: Proc) => boolean, why: () => string): Promise<void> {
    const ps = await running()
    if (!ps) throw new Error(t('I cannot see what is running'))
    if (ps.some(busy)) throw new Error(why())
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
      await unused(installing, () => t('npm or pnpm is installing'))
      await must('pnpm', ['store', 'prune'], home)
    } else if (id === 'snapshots') {
      const now = await snapshots()
      if (!now) throw new Error(t('I could not find it again'))
      for (const date of now.filter((d) => counted.includes(d))) await must('tmutil', ['deletelocalsnapshots', date])
    } else if (id.startsWith('android:')) {
      const all = await androids()
      const it = all.found.find((e) => e.id === id)
      if (!it) throw new Error(all.running ? t('an Android emulator is running') : t('it is no longer unused'))
      // Cut halfway, this is how it is known again.
      if (!it.half) await appendFile(it.ini!, `\n${MARK}\n`)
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
