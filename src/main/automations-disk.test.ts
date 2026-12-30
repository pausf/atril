import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AutomationDraft, AutomationRun } from '../preload/api'
import { sizeText } from '../preload/size'
import { createAutomations } from './automations'
import { createDisk } from './automations-disk'
import type { Runner, RunResult } from './run'
import { cleanTmp, tmp } from './test-helpers'

// Nothing here reaches the real Mac: the home, the other disks, the free room and every command are made up.
let home: string
let outside: string
beforeEach(() => {
  home = tmp()
  outside = tmp()
  process.env['ATRIL_HOME'] = tmp()
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const NOW = new Date('2026-12-30T10:00:00').getTime()
const DAY = 86_400_000
const GB = 1e9
const UDID = ['11111111-AAAA-4AAA-8AAA-000000000001', '22222222-AAAA-4AAA-8AAA-000000000002', '33333333-AAAA-4AAA-8AAA-000000000003', '44444444-AAAA-4AAA-8AAA-000000000004', '55555555-AAAA-4AAA-8AAA-000000000005'] as const
/** As `mount` says them on a Mac with Xcode; only `/` and what is under /System/ to begin with. */
const MOUNTS = [
  '/dev/disk3s1s1 on / (apfs, sealed, local, read-only, journaled)',
  'devfs on /dev (devfs, local, nobrowse)',
  '/dev/disk3s5 on /System/Volumes/Data (apfs, local, journaled, nobrowse, protect, root data)',
  'map auto_home on /System/Volumes/Data/home (autofs, automounted, nobrowse)'
]
const snap = (date: string): string => `com.apple.TimeMachine.${date}.local`

const put = (rel: string, text = 'x', daysAgo?: number, root = home): string => {
  const path = join(root, rel)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
  if (daysAgo !== undefined) utimesSync(path, (NOW - daysAgo * DAY) / 1000, (NOW - daysAgo * DAY) / 1000)
  return path
}
const there = (...rels: string[]): boolean[] => rels.map((r) => existsSync(join(home, r)))
/** Ages the folder itself too: it counts as one more of its files. */
const age = (rel: string, daysAgo: number): void => utimesSync(join(home, rel), (NOW - daysAgo * DAY) / 1000, (NOW - daysAgo * DAY) / 1000)

const CACHES = ['.npm/_cacache', 'Library/Developer/Xcode/DerivedData', '.gradle/caches', 'Library/Caches/Homebrew/downloads'] as const
/** What must be there whatever is deleted. */
const NEIGHBOURS = ['project/node_modules/a.js', 'Documents/mine.txt', '.npm/_logs/a.log', 'Library/Developer/Xcode/Archives/app', '.gradle/gradle.properties', 'Library/Caches/Homebrew/formula.json', '.android/adbkey']

function mac() {
  for (const n of NEIGHBOURS) put(n)
  put('secret.txt', 'keep', undefined, outside)
  for (const c of CACHES) {
    put(`${c}/a/blob`)
    // A link inside a cache goes; what it points at stays.
    if (!existsSync(join(home, c, 'way-out'))) symlinkSync(outside, join(home, c, 'way-out'))
  }
  put('store/v10/x', 'x', undefined, outside)
  const s = {
    ps: [] as string[],
    store: join(outside, 'store') as string | null,
    local: ['2026-12-27-100000', '2026-12-28-100000', '2026-12-29-100000'],
    other: {} as Record<string, string[]>,
    mounts: [...MOUNTS],
    devices: {} as Record<string, object[]>,
    fail: {} as Record<string, RunResult>,
    free: 30 * GB as number | null,
    gain: 0,
    seen: undefined as ((line: string) => void) | undefined
  }
  const calls: string[] = []
  const asked: Record<string, object | undefined> = {}
  const run: Runner = async (cmd, args, opts) => {
    const line = [cmd, ...args].join(' ')
    calls.push(line)
    asked[line] = opts
    s.seen?.(line)
    const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' })
    const bad = Object.entries(s.fail).find(([k]) => line.startsWith(k))
    if (bad) return bad[1]
    if (cmd === 'ps') return ok(['10-00:00:00 /sbin/launchd', ...s.ps].join('\n'))
    if (cmd === 'mount') return ok(`${s.mounts.join('\n')}\n`)
    if (cmd === 'du') return ok(`${2 * 1024 * 1024}\t${args[1]}\n`)
    if (line === 'pnpm store path') return s.store === null ? { code: 127, stdout: '', stderr: 'ENOENT' } : ok(`${s.store}\n`)
    if (line === 'pnpm store prune') return (s.free! += s.gain, ok())
    if (cmd === 'tmutil' && args[0] === 'listlocalsnapshots') {
      const dates = args[1] === '/' ? s.local : (s.other[args[1]!] ?? [])
      return ok([`Snapshots for disk ${args[1]}:`, ...dates.map(snap)].join('\n'))
    }
    if (cmd === 'tmutil' && args[0] === 'deletelocalsnapshots') return ok()
    if (line === 'xcrun simctl list devices -j') return ok(JSON.stringify({ devices: s.devices }))
    if (line.startsWith('xcrun simctl delete ')) return ok()
    throw new Error(`no such command here: ${line}`)
  }
  const disk = createDisk({ home, run, now: () => NOW, room: async () => s.free })
  return { s, calls, disk, run, asked }
}

/** A simulator as simctl lists it, with its device.plist. */
function simulator(udid: string, name: string, booted: number | null, plist: number | null, more: object = {}): object {
  const dir = `Library/Developer/CoreSimulator/Devices/${udid}`
  put(`${dir}/data/file`)
  if (plist !== null) put(`${dir}/device.plist`, 'p', plist)
  return { udid, name, state: 'Shutdown', dataPath: join(home, dir, 'data'), dataPathSize: 3 * GB, ...(booted !== null && { lastBootedAt: new Date(NOW - booted * DAY).toISOString() }), ...more }
}
/** An Android emulator that was started once, long ago. */
function android(name: string, daysAgo = 40, files = ['hardware-qemu.ini', 'config.ini']): void {
  put(`.android/avd/${name}.ini`, `avd.ini.encoding=UTF-8\npath=${join(home, `.android/avd/${name}.avd`)}\n`)
  for (const f of files) put(`.android/avd/${name}.avd/${f}`, 'x', daysAgo)
  age(`.android/avd/${name}.avd`, daysAgo)
}

it('it finds what can go, with its size', async () => {
  const { s, calls, disk } = mac()
  const all = ['packages', 'builds', 'downloads', 'snapshots'] as const
  const r = await disk.look([...all])
  const size = 2 * 1024 * 1024 * 1024
  expect(r.clean).toEqual([
    { id: 'npm', text: 'Caché de npm', size },
    { id: 'pnpm', text: 'Almacén de pnpm' },
    { id: 'xcode', text: 'Compilaciones de Xcode', size },
    { id: 'gradle', text: 'Caché de Gradle', size },
    { id: 'homebrew', text: 'Descargas de Homebrew', size },
    { id: 'snapshots', text: '2 instantáneas locales de Time Machine' }
  ])
  expect(r.found).toEqual(['Caché de npm: 2,1 GB', 'Almacén de pnpm: se sabrá al borrar', 'Compilaciones de Xcode: 2,1 GB', 'Caché de Gradle: 2,1 GB', 'Descargas de Homebrew: 2,1 GB', '2 instantáneas locales de Time Machine: se sabrá al borrar'])
  // All but the newest.
  expect([r.snapshots, r.unread, r.worth]).toEqual([['2026-12-27-100000', '2026-12-28-100000'], [], true])
  // Only what was chosen is looked at.
  calls.length = 0
  expect((await disk.look(['downloads'])).clean.map((l) => l.id)).toEqual(['homebrew'])
  expect(calls).toEqual([`du -sk ${join(home, 'Library/Caches/Homebrew/downloads')}`])

  // A date that another disk has too is left alone.
  s.mounts.push('/dev/disk9s1 on /Volumes/Backup (apfs, local, journaled)')
  s.other['/Volumes/Backup'] = ['2026-12-27-100000']
  expect((await disk.look(['snapshots'])).clean).toEqual([{ id: 'snapshots', text: '1 instantánea local de Time Machine' }])
  // A disk that cannot be asked: nothing is certain.
  s.fail['tmutil listlocalsnapshots /Volumes/Backup'] = { code: 1, stdout: '', stderr: 'no' }
  expect(await disk.look(['snapshots'])).toMatchObject({ clean: [], unread: ['las instantáneas de Time Machine'], worth: false })
  s.fail = { 'tmutil listlocalsnapshots /': { code: 1, stdout: '', stderr: 'no' } }
  expect((await disk.look(['snapshots'])).unread).toEqual(['las instantáneas de Time Machine'])
  // Only the newest, or none: nothing to say.
  s.fail = {}
  for (const local of [['2026-12-29-100000'], []]) {
    s.local = local
    expect(await disk.look(['snapshots'])).toMatchObject({ clean: [], unread: [] })
  }

  // What is not there, or not installed, is not mentioned.
  s.store = null
  rmSync(join(home, '.npm/_cacache'), { recursive: true })
  expect(await disk.look(['packages'])).toMatchObject({ clean: [], found: [], unread: [], worth: false })
  s.store = join(outside, 'no-store')
  expect((await disk.look(['packages'])).clean).toEqual([])
  // What could not be looked at is said: a folder that is a link, a size or a store that is not told.
  symlinkSync(outside, join(home, '.npm/_cacache'))
  s.fail = { 'pnpm store path': { code: 1, stdout: '', stderr: 'no' }, [`du -sk ${join(home, '.gradle')}`]: { code: 124, stdout: '', stderr: '' } }
  expect(await disk.look(['packages', 'builds'])).toMatchObject({ clean: [{ id: 'xcode' }], unread: ['Caché de npm', 'Almacén de pnpm', 'Caché de Gradle'] })
  // Under 1 GB it is not worth a word, but with what is only known once done.
  s.fail = { du: { code: 0, stdout: '1000\tx\n', stderr: '' } }
  expect(await disk.look(['builds'])).toMatchObject({ worth: false, found: ['Compilaciones de Xcode: 1 MB', 'Caché de Gradle: 1 MB'] })
  s.store = join(outside, 'store')
  expect((await disk.look(['packages'])).worth).toBe(true)
})

it('an emulator is found only when nobody uses it', async () => {
  const { s, disk } = mac()
  const found = async (): Promise<[string, string][]> => (await disk.look(['emulators'])).clean.map((l) => [l.id, l.text])
  expect(await found()).toEqual([])

  android('Old')
  android('Fresh', 10)
  // Something in it was touched lately.
  android('Touched')
  put('.android/avd/Touched.avd/snapshots/default/ram.bin', 'x', 2)
  // Never started.
  android('Unused', 40, ['config.ini'])
  // An .ini that points outside, to a folder that is not there, deeper, or by a link.
  put('Pixel.avd/hardware-qemu.ini', 'x', 90, outside)
  put('.android/avd/Far.ini', `path=${join(outside, 'Pixel.avd')}\n`)
  put('.android/avd/Gone.ini', `path=${join(home, '.android/avd/Gone.avd')}\n`)
  put('.android/avd/Up.ini', `path=${join(home, '.android/avd/../../Documents')}\n`)
  put('.android/avd/Root.ini', `path=${join(home, '.android/avd')}\n`)
  put('.android/avd/Deep.ini', `path=${join(home, '.android/avd/Old.avd/inner.avd')}\n`)
  put('.android/avd/Empty.ini', 'target=x\n')
  symlinkSync(join(outside, 'Pixel.avd'), join(home, '.android/avd/Link.avd'))
  put('.android/avd/Link.ini', `path=${join(home, '.android/avd/Link.avd')}\n`)
  // Two that name one folder: deleting one would delete the other's.
  android('Twin')
  put('.android/avd/Copy.ini', `path=${join(home, '.android/avd/TWIN.avd')}\n`)
  expect(await found()).toEqual([['android:Old', 'Emulador de Android Old']])
  expect((await disk.look(['emulators'])).clean[0]!.size).toBe(2 * 1024 * 1024 * 1024)
  for (const running of ['/sdk/emulator/qemu/darwin-aarch64/qemu-system-aarch64 -netdelay none', '/sdk/emulator/emulator -avd Fresh', 'emulator @Fresh']) {
    s.ps = [running]
    expect(await found()).toEqual([])
  }
  // A virtual machine that is not Android's.
  s.ps = ['/opt/homebrew/bin/qemu-system-aarch64 -m 2048 -name colima']
  expect(await found()).toHaveLength(1)
  s.ps = []
  s.fail = { ps: { code: 1, stdout: '', stderr: 'no' } }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: ['los emuladores de Android'] })
  s.fail = {}
  rmSync(join(home, '.android/avd'), { recursive: true })

  const ios = 'com.apple.CoreSimulator.SimRuntime.iOS-17-0'
  s.devices = {
    [ios]: [
      simulator(UDID[0], 'iPhone 15', 40, 50),
      // Booted, never; booted lately; written lately; on.
      simulator(UDID[1], 'Never', null, 50),
      simulator(UDID[2], 'Lately', 40, 3),
      simulator(UDID[3], 'On', 40, 50, { state: 'Booted' })
    ]
  }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [{ id: `simulator:${UDID[0]}`, text: 'Simulador iPhone 15', size: 3 * GB }], unread: [] })
  rmSync(join(home, 'Library/Developer/CoreSimulator/Devices', UDID[0], 'device.plist'))
  s.devices = { [ios]: [simulator(UDID[0], 'iPhone 15', 40, null)] }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: ['Simulador iPhone 15'] })
  // Two of one name: by their version and, if that is the same too, by the start of their id.
  s.devices = {
    [ios]: [simulator(UDID[0], 'iPhone 15', 40, 50), simulator(UDID[1], 'iPhone 15', 40, 50)],
    'com.apple.CoreSimulator.SimRuntime.iOS-18-2': [simulator(UDID[4], 'iPhone 15', 31, 31)]
  }
  expect((await found()).map(([, text]) => text)).toEqual(['Simulador iPhone 15 (iOS 17.0, 11111111)', 'Simulador iPhone 15 (iOS 17.0, 22222222)', 'Simulador iPhone 15 (iOS 18.2)'])
  s.fail = { xcrun: { code: 1, stdout: '', stderr: 'no' } }
  expect((await disk.look(['emulators'])).unread).toEqual(['los simuladores'])
  // Without Xcode there is nothing to say.
  s.fail = { xcrun: { code: 72, stdout: '', stderr: 'unable to find utility "simctl"' } }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: [] })
})

/** Atril's automations over that made-up Mac. */
function atril() {
  const m = mac()
  const s = { now: NOW }
  const told: AutomationRun[] = []
  const on = { changed: (): void => undefined }
  const a = createAutomations({
    repos: async () => ['shop'],
    check: async (x) => m.disk.look(x.entries!),
    erase: (l, c) => m.disk.erase(l, c),
    room: m.disk.room,
    wake: async () => ({ ok: true }),
    open: async () => ({ id: 'ws' }),
    isOpen: async () => false,
    week: () => 0,
    tell: (r) => void told.push(r),
    changed: () => on.changed(),
    now: () => s.now
  })
  const last = async (): Promise<AutomationRun> => (await a.get()).runs[0]!
  const settled = (): Promise<void> => vi.waitFor(async () => expect((await a.get()).runs.filter((r) => r.state === 'running')).toEqual([]))
  const go = async (draft: AutomationDraft): Promise<AutomationRun> => {
    expect(await a.save(draft, true)).toMatchObject({ ok: true })
    await settled()
    return last()
  }
  return { ...m, clock: s, a, on, told, last, settled, go }
}
const clean: AutomationDraft = { name: 'Disco', kind: 'disk', entries: ['packages', 'builds', 'downloads', 'snapshots', 'emulators'], when: { every: 'days', days: 7, at: 10 } }
const deletes = (calls: string[]): string[] => calls.filter((c) => /prune|delete/.test(c))

it('it deletes only what was found and is still so', async () => {
  const m = atril()
  const { a, s, calls } = m
  android('Old')
  m.s.devices = { 'com.apple.CoreSimulator.SimRuntime.iOS-17-0': [simulator(UDID[0], 'iPhone', 40, 50)] }
  const run = await m.go(clean)
  const ids = run.clean!.map((l) => l.id)
  expect(ids).toEqual(['npm', 'pnpm', 'xcode', 'gradle', 'homebrew', 'snapshots', 'android:Old', `simulator:${UDID[0]}`])

  // Another run, or anything it did not find, is refused with nothing deleted.
  const refused = { error: 'Eso ya no se puede borrar: ejecútala otra vez.' }
  for (const [r, which] of [['x', ids], [run.id, []], [run.id, 'npm'], [run.id, ['npm', 'Documents']], [run.id, ['npm', join(home, 'Documents')]]] as const) expect(await a.clean(r, which)).toEqual(refused)
  expect([deletes(calls), there(...CACHES)]).toEqual([[], [true, true, true, true]])

  // Who has something open keeps it.
  s.ps = ['npm install', '/opt/homebrew/bin/brew upgrade', '/Applications/Xcode.app/Contents/MacOS/Xcode', 'java -cp x org.gradle.launcher.daemon.bootstrap.GradleDaemon 8.5', '/sdk/emulator/emulator -avd Old']
  expect(await a.clean(run.id, ids.slice(0, 5).concat('android:Old'))).toEqual({ ok: true })
  expect((await m.last()).lines).toEqual([
    'Liberados 0 MB.',
    'Caché de npm sigue ahí: npm o pnpm está instalando.',
    'Almacén de pnpm sigue ahí: npm o pnpm está instalando.',
    'Compilaciones de Xcode sigue ahí: Xcode está abierto.',
    'Caché de Gradle sigue ahí: Gradle está en marcha.',
    'Descargas de Homebrew sigue ahí: Homebrew está en marcha.',
    'Emulador de Android Old sigue ahí: hay un emulador de Android encendido.'
  ])
  expect([deletes(calls), there(...CACHES, '.android/avd/Old.avd', '.android/avd/Old.ini')]).toEqual([[], [true, true, true, true, true, true]])

  // Installing is what holds them back, not any npm or pnpm that runs.
  s.ps = ['npm run dev', '2-00:00:00 npm exec @acme/mcp', 'node /x/pnpm.cjs dev', 'node /x/.npm/_npx/1/tool add']
  // What changed since it was looked at is not touched.
  rmSync(join(home, '.gradle/caches'), { recursive: true })
  symlinkSync(join(home, 'Documents'), join(home, '.gradle/caches'))
  put('.android/avd/Old.avd/new', 'x', 1)
  s.devices['com.apple.CoreSimulator.SimRuntime.iOS-17-0'] = [simulator(UDID[0], 'iPhone', 40, 50, { state: 'Booted' })]
  s.local = ['2026-12-28-100000', '2026-12-29-100000', '2026-12-30-100000']
  calls.length = 0
  const again = await m.go({ ...clean, id: (await a.get()).items[0]!.id })
  expect(again.clean!.map((l) => l.id)).toEqual(['npm', 'pnpm', 'xcode', 'homebrew', 'snapshots'])
  // The run before is no longer the newest.
  expect(await a.clean(run.id, ['npm'])).toEqual(refused)
  s.local = ['2026-12-29-100000', '2026-12-30-100000', '2026-12-30-110000']
  calls.length = 0
  // Whatever the automation says by now, what was ticked in that run is what goes.
  await a.save({ ...clean, id: (await a.get()).items[0]!.id, entries: ['downloads'] })
  expect(await a.clean(again.id, ['npm', 'snapshots'])).toEqual({ ok: true })
  expect(there(...CACHES)).toEqual([false, true, true, true])
  // Counted then and there now, but the newest.
  expect(deletes(calls)).toEqual(['tmutil deletelocalsnapshots 2026-12-29-100000'])

  // Each thing by its own name, and nothing next to it.
  rmSync(join(home, '.gradle/caches'))
  put('.gradle/caches/a/blob')
  rmSync(join(home, '.android/avd/Old.avd/new'))
  android('Old')
  s.devices['com.apple.CoreSimulator.SimRuntime.iOS-17-0'] = [simulator(UDID[0], 'iPhone', 40, 50)]
  calls.length = 0
  await a.save({ ...clean, id: (await a.get()).items[0]!.id }, true)
  await m.settled()
  const whole = await m.last()
  expect(await a.clean(whole.id, whole.clean!.map((l) => l.id))).toEqual({ ok: true })
  expect(deletes(calls)).toEqual(['pnpm store prune', 'tmutil deletelocalsnapshots 2026-12-29-100000', 'tmutil deletelocalsnapshots 2026-12-30-100000', `xcrun simctl delete ${UDID[0]}`])
  expect(there(...CACHES, '.android/avd/Old.avd', '.android/avd/Old.ini')).toEqual([false, false, false, false, false, false])
  expect(there(...NEIGHBOURS)).toEqual(NEIGHBOURS.map(() => true))
  expect(readFileSync(join(outside, 'secret.txt'), 'utf8')).toBe('keep')

  // A home behind a link is that home; a link anywhere under it is not.
  put('.npm/_cacache/a')
  const alias = join(tmp(), 'alias')
  symlinkSync(home, alias)
  const run2: Runner = async (cmd) => ({ code: 0, stdout: cmd === 'du' ? '1\tx' : 'COMMAND', stderr: '' })
  const via = createDisk({ home: alias, run: run2, room: async () => 1 })
  await via.erase([{ id: 'npm', text: 'npm' }], [])
  expect(there('.npm/_cacache')).toEqual([false])
  put('real/_cacache/a', 'x', undefined, outside)
  rmSync(join(home, '.npm'), { recursive: true })
  symlinkSync(join(outside, 'real'), join(home, '.npm'))
  const linked = await via.erase([{ id: 'npm', text: 'Caché de npm' }], [])
  expect(linked.left).toEqual(['Caché de npm sigue ahí: no es la carpeta que debería ser.'])
  expect(existsSync(join(outside, 'real/_cacache/a'))).toBe(true)
  // Without knowing who runs, nothing goes.
  rmSync(join(home, '.npm'))
  put('.npm/_cacache/a')
  const blind = createDisk({ home, run: async () => ({ code: 1, stdout: '', stderr: 'no' }), room: async () => 1 })
  expect((await blind.erase([{ id: 'npm', text: 'Caché de npm' }], [])).left).toEqual(['Caché de npm sigue ahí: no puedo ver qué está en marcha.'])
  expect(there('.npm/_cacache/a')).toEqual([true])
})

it('it says what it freed', async () => {
  const m = atril()
  const { a, s, calls, told } = m
  s.gain = 5 * GB
  const run = await m.go({ ...clean, entries: ['packages'] })
  expect(told.map((r) => r.lines)).toEqual([['Caché de npm: 2,1 GB', 'Almacén de pnpm: se sabrá al borrar']])
  expect(await a.clean(run.id, ['pnpm'])).toEqual({ ok: true })
  expect(await m.last()).toMatchObject({ id: run.id, state: 'found', freed: 5 * GB, lines: ['Liberados 5,0 GB.'] })
  // Once, and pressed by hand it leaves no notice.
  expect(await a.clean(run.id, ['npm'])).toEqual({ error: 'Eso ya no se puede borrar: ejecútala otra vez.' })
  expect([there('.npm/_cacache'), told.length]).toEqual([[true], 1])

  // Never two at once.
  await a.run((await a.get()).items[0]!.id)
  await m.settled()
  const next = await m.last()
  const both = await Promise.all([a.clean(next.id, ['pnpm']), a.clean(next.id, ['pnpm'])])
  expect(both).toEqual([{ ok: true }, { error: 'Ya se está borrando.' }])

  // By itself: off when made, and only at its time.
  await a.remove((await a.get()).items[0]!.id)
  told.length = 0
  calls.length = 0
  const by = await m.go({ ...clean, entries: ['packages'], erase: true })
  expect([by.freed, deletes(calls), there('.npm/_cacache')]).toEqual([undefined, [], [true]])
  const { id } = (await a.get()).items[0]!
  await a.turn(id, true)
  await a.tick()
  expect(deletes(calls)).toEqual([])
  m.clock.now += 8 * DAY
  told.length = 0
  await a.tick()
  expect([deletes(calls), there('.npm/_cacache')]).toEqual([['pnpm store prune'], [false]])
  expect(await m.last()).toMatchObject({ state: 'found', freed: 5 * GB, lines: ['Liberados 5,0 GB.'] })
  expect(told).toEqual([expect.objectContaining({ lines: ['Liberados 5,0 GB.'] })])

  // With nothing worth it: no notice and nothing deleted.
  s.store = null
  put('.npm/_cacache/a')
  s.fail = { du: { code: 0, stdout: '10\tx\n', stderr: '' } }
  calls.length = 0
  told.length = 0
  m.clock.now += 8 * DAY
  await a.tick()
  expect([(await m.last()).state, told, deletes(calls), there('.npm/_cacache/a')]).toEqual(['fine', [], [], [true]])
  // Turned off while it looked, it deletes nothing.
  s.fail = {}
  let end!: () => void
  const gate = new Promise<void>((r) => (end = r))
  const look = m.disk.look
  m.disk.look = async (e) => (await gate, look(e))
  m.clock.now += 8 * DAY
  const slow = a.tick()
  await vi.waitFor(async () => expect((await m.last()).state).toBe('running'))
  await a.turn(id, false)
  end()
  await slow
  expect([(await m.last()).freed, there('.npm/_cacache/a')]).toEqual([undefined, [true]])

  // What the disk does not tell is said as such.
  s.free = null
  await a.run(id)
  await m.settled()
  expect(await a.clean((await m.last()).id, ['npm'])).toEqual({ ok: true })
  expect((await m.last()).lines).toEqual(['No he podido medir lo que se ha liberado.'])
})

it('every way of installing holds the package caches', async () => {
  const { s, disk } = mac()
  const held = async (command: string): Promise<boolean> => {
    put('.npm/_cacache/b')
    s.ps = [command]
    return (await disk.erase([{ id: 'npm', text: 'npm' }], [])).left.length === 1
  }
  const npm = 'install add i in ins inst insta instal isnt isnta isntal isntall ci ic clean-install install-clean isntall-clean install-test it install-ci-test cit sit clean-install-test update u up upgrade udpate dedupe ddp rebuild rb link ln'.split(' ')
  const holding = [
    ...npm.map((verb) => `npm ${verb}`),
    'npm create vite', 'npm init @acme/app', 'npm innit', 'npm audit fix', 'npm audit --force fix', 'node /x/npm-cli.js clean-install',
    'pnpm dlx cowsay', 'pnpm create vite', 'pnpm --filter web deploy out', 'pn i', 'node /x/pnpm.cjs add left-pad',
    // Still fetching, as far as anybody can tell.
    '09:59 npm exec @acme/mcp', '00:05 npx cowsay', '01:00 npm x cowsay', '02:00 node /x/npx-cli.js cowsay', '?? npm exec @acme/mcp'
  ]
  const free = ['10:00 npm exec @acme/mcp', '10:01 npm exec @acme/mcp', '12-00:00:00 npm exec @acme/mcp', '01:00:00 npx server', '3-00:00:00 npm exec @acme/mcp', 'npm run dev', 'npm audit', 'npm ls', '00:05 npm start', 'pnpm dev']
  const wrong: string[] = []
  for (const command of holding) if (!(await held(command))) wrong.push(command)
  for (const command of free) if (await held(command)) wrong.push(command)
  expect(wrong).toEqual([])
})

it('a folder that another ini names is not offered', async () => {
  const { disk } = mac()
  const found = async (): Promise<string[]> => (await disk.look(['emulators'])).clean.map((l) => l.id)
  android('Old')
  android('Other')
  const old = join(home, '.android/avd/Old.avd')
  const extra = join(home, '.android/avd/Extra.ini')
  const both = ['android:Old', 'android:Other']
  const only = ['android:Other']
  expect(await found()).toEqual(both)
  // An `.ini` that is a link, one that only says where it is from ~/.android, and one that gets there by a link.
  put('shared.ini', `path=${old}\n`, undefined, outside)
  symlinkSync(join(outside, 'shared.ini'), extra)
  expect(await found()).toEqual(only)
  rmSync(extra)
  put('.android/avd/Extra.ini', `path=${join(outside, 'gone')}\npath.rel=avd/Old.avd\n`)
  expect(await found()).toEqual(only)
  symlinkSync(old, join(outside, 'way'))
  put('.android/avd/Extra.ini', `path=${join(outside, 'way')}\n`)
  expect(await found()).toEqual(only)
  // Or that names something inside it.
  mkdirSync(join(old, 'inner.avd'))
  age('.android/avd/Old.avd/inner.avd', 40)
  age('.android/avd/Old.avd', 40)
  put('.android/avd/Extra.ini', `path=${join(old, 'inner.avd')}\n`)
  expect(await found()).toEqual(only)
  put('.android/avd/Extra.ini', `path=${join(outside, 'gone')}\n`)
  expect(await found()).toEqual(both)
  // Where one of them points cannot be told: none is offered.
  const unsure = { clean: [], unread: ['los emuladores de Android'] }
  put('.android/avd/Extra.ini', 'path=avd/Old.avd\n')
  expect(await disk.look(['emulators'])).toMatchObject(unsure)
  symlinkSync(join(outside, 'loop'), join(outside, 'loop'))
  put('.android/avd/Extra.ini', `path=${join(outside, 'loop')}\n`)
  expect(await disk.look(['emulators'])).toMatchObject(unsure)
  rmSync(extra)
  symlinkSync(join(outside, 'no-such.ini'), extra)
  expect(await disk.look(['emulators'])).toMatchObject(unsure)
})

it('a delete cut halfway is offered again', async () => {
  const { s, disk } = mac()
  const look = async (): Promise<string[]> => (await disk.look(['emulators'])).clean.map((l) => l.id)
  const erase = async (): Promise<string[]> => (await disk.erase([{ id: 'android:Old', text: 'Old' }], [])).left
  const ini = join(home, '.android/avd/Old.ini')
  const stamp = (): void => utimesSync(ini, NOW / 1000, NOW / 1000)
  android('Old')
  put('.android/avd/Old.avd/held/file', 'x', 40)
  age('.android/avd/Old.avd/held', 40)
  age('.android/avd/Old.avd', 40)
  // What makes it look used goes, and then something cannot.
  chmodSync(join(home, '.android/avd/Old.avd/held'), 0o500)
  expect(await erase()).toHaveLength(1)
  chmodSync(join(home, '.android/avd/Old.avd/held'), 0o700)
  rmSync(join(home, '.android/avd/Old.avd/hardware-qemu.ini'), { force: true })
  stamp()
  expect(there('.android/avd/Old.ini', '.android/avd/Old.avd/held/file')).toEqual([true, true])
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [{ id: 'android:Old' }], worth: true })
  // Not while an emulator runs.
  s.ps = ['emulator @Old']
  expect(await look()).toEqual([])
  s.ps = []
  // Written in since: it is in use again, and the ordinary rules say.
  put('.android/avd/Old.avd/new', 'x', -1)
  expect(await look()).toEqual([])
  rmSync(join(home, '.android/avd/Old.avd/new'))
  expect(await erase()).toEqual([])
  expect(there('.android/avd/Old.ini', '.android/avd/Old.avd')).toEqual([false, false])
  // Cut between the folder and its `.ini`.
  android('Old')
  writeFileSync(ini, `${readFileSync(ini, 'utf8')}\natril.deleting=true\n`)
  rmSync(join(home, '.android/avd/Old.avd'), { recursive: true })
  expect(await look()).toEqual(['android:Old'])
  expect(await erase()).toEqual([])
  expect(there('.android/avd/Old.ini')).toEqual([false])
  // One with no folder and no such word is nothing.
  put('.android/avd/Old.ini', `path=${join(home, '.android/avd/Old.avd')}\n`)
  expect(await look()).toEqual([])
})

it('one turned off while it waits its turn deletes nothing', async () => {
  for (const meanwhile of ['off', 'removed', 'edited'] as const) {
    const m = atril()
    const { a, calls } = m
    const first = await m.go({ ...clean, entries: ['builds'] })
    await a.save({ ...clean, name: 'Sola', entries: ['packages'], erase: true })
    const { id } = (await a.get()).items[1]!
    await a.turn(id, true)
    let end!: () => void
    const erase = m.disk.erase
    m.disk.erase = async (l, c) => (await new Promise<void>((r) => (end = r)), erase(l, c))
    const byHand = a.clean(first.id, ['xcode'])
    await vi.waitFor(() => expect(end).toBeTypeOf('function'))
    m.disk.erase = erase
    let looked = false
    const look = m.disk.look
    m.disk.look = async (e) => {
      const found = await look(e)
      looked = true
      return found
    }
    m.clock.now += 8 * DAY
    // Only that one has its time: the other is off.
    await a.turn((await a.get()).items[0]!.id, false)
    const tick = a.tick()
    // It has looked, and waits for the other deletion.
    await vi.waitFor(() => expect(looked).toBe(true))
    if (meanwhile === 'off') await a.turn(id, false)
    if (meanwhile === 'removed') await a.remove(id)
    if (meanwhile === 'edited') await a.save({ ...clean, id, name: 'Sola', entries: ['downloads'], erase: true })
    end()
    await Promise.all([byHand, tick])
    expect([meanwhile, deletes(calls), there('.npm/_cacache')]).toEqual([meanwhile, [], [true]])
    await a.remove((await a.get()).items[0]!.id)
    if (meanwhile !== 'removed') await a.remove(id)
    rmSync(join(process.env['ATRIL_HOME']!, 'automations.json'))
    for (const c of CACHES) rmSync(join(home, c), { recursive: true, force: true })
  }
})

it('what was freed is kept before another press is heard', async () => {
  const m = atril()
  const { a } = m
  const run = await m.go({ ...clean, entries: ['packages'] })
  let erased = 0
  m.disk.erase = async () => (erased++, { freed: 1, left: [] })
  // A press each time the window is told something changed, the end of the deletion included.
  const presses: Promise<unknown>[] = []
  m.on.changed = () => {
    if (presses.length < 20) presses.push(a.clean(run.id, ['npm']))
  }
  await a.clean(run.id, ['npm'])
  await Promise.all(presses)
  expect(presses.length).toBeGreaterThan(1)
  expect(erased).toBe(1)
})

it('closed while deleting, it says so and offers nothing', async () => {
  const cut = 'Atril se cerró mientras borraba: puede que parte ya no esté. Ejecútala otra vez para ver qué queda.'
  for (const how of ['hand', 'time'] as const) {
    const m = atril()
    const { a } = m
    await m.go({ ...clean, entries: ['packages'], erase: how === 'time' })
    const { id } = (await a.get()).items[0]!
    let written: AutomationRun[] = []
    // It never ends: Atril is closed.
    m.disk.erase = () => {
      written = JSON.parse(readFileSync(join(process.env['ATRIL_HOME']!, 'automations.json'), 'utf8')).runs
      return new Promise(() => undefined)
    }
    expect((await a.get()).deleting).toBeUndefined()
    if (how === 'time') {
      await a.turn(id, true)
      m.clock.now += 8 * DAY
      void a.tick()
    } else void a.clean((await m.last()).id, ['npm'])
    await vi.waitFor(() => expect(written.length).toBeGreaterThan(0))
    // Written before the first delete, and said while it goes.
    expect([written[0]!.erasing, (await a.get()).deleting]).toEqual([true, true])
    const next = atril()
    const after = await next.last()
    expect(after).toMatchObject({ id: written[0]!.id, automationId: id, name: 'Disco', state: 'failed', lines: [cut] })
    expect([after.erasing, after.freed, next.told.map((r) => r.lines)]).toEqual([undefined, undefined, [[cut]]])
    expect(await next.a.clean(after.id, ['npm'])).toMatchObject({ error: expect.any(String) })
    await next.a.run(id)
    await next.settled()
    expect((await next.last()).clean!.map((l) => l.id)).toContain('npm')
    rmSync(join(process.env['ATRIL_HOME']!, 'automations.json'))
  }
})

it('only a disk that can hold snapshots is asked', async () => {
  const { s, calls, disk } = mac()
  const asked = (): string[] => calls.filter((c) => c.startsWith('tmutil listlocalsnapshots')).map((c) => c.slice('tmutil listlocalsnapshots '.length))
  s.mounts.push(
    'OrbStack:/OrbStack on /Users/ana/OrbStack (nfs, nodev, nosuid, noatime, mounted by ana)',
    '/dev/disk5s1 on /Volumes/Some App (Beta) 0.1.17 Installer (hfs, local, nodev, nosuid, read-only, noowners, quarantine)',
    '/dev/disk7s1 on /Library/Developer/CoreSimulator/Volumes/iOS_22E238 (apfs, sealed, local, nodev, nosuid, read-only, journaled, noowners, noatime, nobrowse)',
    '/dev/disk9s1 on /Volumes/My Disk (2) on a shelf (apfs, local, nodev, nosuid, journaled, noowners)',
    // The copy on the person's own disk may be mounted so, and it is never touched.
    '/dev/disk11s2 on /Volumes/Copia (apfs, local, nodev, nosuid, read-only, journaled, nobrowse)'
  )
  s.other['/Volumes/My Disk (2) on a shelf'] = []
  s.other['/Volumes/Copia'] = ['2026-12-28-100000']
  expect((await disk.look(['snapshots'])).snapshots).toEqual(['2026-12-27-100000'])
  expect(asked()).toEqual(['/', '/Volumes/My Disk (2) on a shelf', '/Volumes/Copia'])
  const unsure = { clean: [], unread: ['las instantáneas de Time Machine'] }
  s.mounts.push('something else entirely')
  expect(await disk.look(['snapshots'])).toMatchObject(unsure)
  s.mounts.pop()
  s.fail = { mount: { code: 1, stdout: '', stderr: 'no' } }
  expect(await disk.look(['snapshots'])).toMatchObject(unsure)
})

it('every command has its time limit, and a delete is asked to stop politely', async () => {
  const { s, asked, disk } = mac()
  s.mounts.push('/dev/disk9s1 on /Volumes/Backup (apfs, local, journaled)')
  s.devices = { 'com.apple.CoreSimulator.SimRuntime.iOS-17-0': [simulator(UDID[0], 'iPhone', 40, 50, { dataPathSize: undefined })] }
  const { clean: lines, snapshots } = await disk.look(['packages', 'snapshots', 'emulators'])
  await disk.erase(lines, snapshots)
  const read = { timeoutMs: 60_000 }
  const gone = { timeoutMs: 600_000, killSignal: 'SIGTERM' }
  expect(asked).toStrictEqual({
    'pnpm store path': { cwd: home, timeoutMs: 60_000 },
    'pnpm store prune': { cwd: home, ...gone },
    [`du -sk ${join(home, '.npm/_cacache')}`]: { timeoutMs: 120_000 },
    [`du -sk ${join(home, 'Library/Developer/CoreSimulator/Devices', UDID[0], 'data')}`]: { timeoutMs: 120_000 },
    'ps -axo etime=,command=': read,
    mount: read,
    'tmutil listlocalsnapshots /': read,
    'tmutil listlocalsnapshots /Volumes/Backup': read,
    'tmutil deletelocalsnapshots 2026-12-27-100000': gone,
    'tmutil deletelocalsnapshots 2026-12-28-100000': gone,
    'xcrun simctl list devices -j': read,
    [`xcrun simctl delete ${UDID[0]}`]: gone
  })
})

it('which snapshots can go is certain or nothing', async () => {
  const { s, disk } = mac()
  const dates = async (): Promise<unknown> => {
    const r = await disk.look(['snapshots'])
    return r.unread.length ? 'unsure' : r.snapshots
  }
  const said = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' })
  s.local = ['2026-12-29-100000', '2026-12-27-100000', '2026-12-28-100000']
  expect(await dates()).toEqual(['2026-12-27-100000', '2026-12-28-100000'])
  s.local = ['2026-12-27-100000', '2026-12-28-100000']
  expect(await dates()).toEqual(['2026-12-27-100000'])
  // A line that only holds such a name is not one.
  s.fail = { 'tmutil listlocalsnapshots /': said([snap('2026-12-27-100000'), snap('2026-12-28-100000'), `x${snap('2026-12-29-100000')}`, `${snap('2026-12-30-100000')}.old`].join('\n')) }
  expect(await dates()).toEqual(['2026-12-27-100000'])
  // Without `tmutil` there is nothing to say, and with one alone no other disk matters.
  s.fail = { 'tmutil listlocalsnapshots /': { code: 127, stdout: '', stderr: 'ENOENT' } }
  expect(await disk.look(['snapshots'])).toMatchObject({ clean: [], unread: [] })
  s.fail = { mount: { code: 1, stdout: '', stderr: 'no' } }
  s.local = ['2026-12-28-100000']
  expect(await dates()).toEqual([])
  s.fail = {}
  s.local = ['2026-12-27-100000', '2026-12-28-100000']
  s.mounts.push('/dev/disk9s1 on /Volumes/Backup (apfs, local) and more')
  expect(await dates()).toBe('unsure')
  expect((await disk.look(['downloads'])).snapshots).toEqual([])
})

it('a folder or a size that cannot be told is said, and what is not there is not', async () => {
  const { s, disk, run } = mac()
  android('Old')
  expect((await disk.look(['downloads'])).clean.map((l) => l.id)).toEqual(['homebrew'])
  for (const du of [{ code: 1, stdout: '5\tx\n', stderr: 'denied' }, { code: 0, stdout: 'what', stderr: '' }]) {
    s.fail = { du }
    expect(await disk.look(['downloads'])).toMatchObject({ clean: [], unread: ['Descargas de Homebrew'] })
  }
  s.fail = {}
  // A relative path is no store, even if there is such a folder.
  s.store = '.'
  rmSync(join(home, '.npm'), { recursive: true })
  put('.npm')
  expect(await disk.look(['packages'])).toMatchObject({ clean: [], unread: [] })
  rmSync(join(home, '.gradle/caches'), { recursive: true })
  symlinkSync(join(home, '.gradle/caches'), join(home, '.gradle/caches'))
  expect((await disk.look(['builds'])).unread).toEqual(['Caché de Gradle'])

  // Left to itself, the room is that of the disk the home is on.
  expect(await createDisk({ home, run }).room()).toBeGreaterThan(1e6)
  expect(await createDisk({ home: join(home, 'nowhere'), run }).room()).toBeNull()
  expect([sizeText(1e9, 'es'), sizeText(999e6, 'es')]).toEqual(['1,0 GB', '999 MB'])
})

it('what cannot be deleted says why', async () => {
  const { s, calls, disk, run } = mac()
  const left = async (id: string, counted: string[] = []): Promise<string[]> => (await disk.erase([{ id, text: id }], counted)).left
  s.fail = { 'pnpm store prune': { code: 1, stdout: '', stderr: '\n  Cannot delete a.app.\nmore\n' } }
  expect(await left('pnpm')).toEqual(['pnpm sigue ahí: Cannot delete a.app.'])
  s.fail = { 'pnpm store prune': { code: 1, stdout: '', stderr: '' } }
  expect(await left('pnpm')).toEqual(['pnpm sigue ahí: pnpm ha fallado.'])
  s.fail = {}
  calls.length = 0
  s.store = null
  expect(await left('pnpm')).toEqual(['pnpm sigue ahí: no he podido volver a encontrarlo.'])
  s.fail = { 'tmutil listlocalsnapshots /': { code: 1, stdout: '', stderr: 'no' } }
  expect(await left('snapshots', ['2026-12-27-100000'])).toEqual(['snapshots sigue ahí: no he podido volver a encontrarlo.'])
  expect(deletes(calls)).toEqual([])
  s.fail = {}

  // Gone by the time its turn comes, or while it was being looked at: nothing to say.
  s.seen = (line) => {
    if (line.startsWith('ps')) rmSync(join(home, '.npm/_cacache'), { recursive: true, force: true })
  }
  expect(await left('npm')).toEqual([])
  s.seen = undefined
  s.ps = ['npm install']
  expect(await left('npm')).toEqual([])

  // Freed is what there is more of, and unknown when either reading is.
  for (const [readings, freed] of [[[null, 5], null], [[5, null], null], [[10, 5], 0], [[5, 12], 7]] as const) {
    const queue: (number | null)[] = [...readings]
    expect((await createDisk({ home, run, room: async () => queue.shift()! }).erase([], [])).freed).toBe(freed)
  }
})

it('only the emulator that was ticked is deleted', async () => {
  const { s, calls, disk } = mac()
  android('alpha')
  android('Beta')
  // By their name as a person reads it.
  expect((await disk.look(['emulators'])).clean.map((l) => l.id)).toEqual(['android:alpha', 'android:Beta'])
  expect((await disk.erase([{ id: 'android:Other', text: 'Other' }], [])).left).toEqual(['Other sigue ahí: ya no está sin usar.'])
  expect((await disk.erase([{ id: 'android:Beta', text: 'Beta' }], [])).left).toEqual([])
  expect(there('.android/avd/alpha.avd', '.android/avd/alpha.ini', '.android/avd/Beta.avd', '.android/avd/Beta.ini')).toEqual([true, true, false, false])

  s.devices = { 'com.apple.CoreSimulator.SimRuntime.iOS-17-0': [simulator(UDID[0], 'iPhone', 40, 50), simulator(UDID[1], 'iPad', 40, 50, { state: 'Booted' })] }
  calls.length = 0
  expect((await disk.erase([{ id: `simulator:${UDID[1]}`, text: 'iPad' }], [])).left).toEqual(['iPad sigue ahí: ya no está sin usar.'])
  expect(deletes(calls)).toEqual([])
})

it('an emulator is old only by all it holds, and only inside its own folder', async () => {
  const { s, disk } = mac()
  const look = async (): Promise<{ ids: string[]; unread: string[] }> => {
    const r = await disk.look(['emulators'])
    return { ids: r.clean.map((l) => l.id), unread: r.unread }
  }
  const nothing = { ids: [], unread: [] }
  // Without an `.ini` nothing is asked about what runs.
  mkdirSync(join(home, '.android/avd'))
  s.fail = { ps: { code: 1, stdout: '', stderr: 'no' } }
  expect(await look()).toEqual(nothing)
  s.fail = {}
  android('Edge', 30)
  android('Added')
  age('.android/avd/Added.avd', 2)
  // Its `.ini` names one outside, one with no `.avd`, and one that is not there.
  android('Far')
  put('.android/avd/Far.ini', `path=${join(outside, 'Far.avd')}\n`)
  put('.android/avd/Plain/hardware-qemu.ini', 'x', 40)
  age('.android/avd/Plain', 40)
  put('.android/avd/Plain.ini', `path=${join(home, '.android/avd/Plain')}\n`)
  put('.android/avd/Gone.ini', `path=${join(home, '.android/avd/Gone.avd')}\n`)
  expect(await look()).toEqual(nothing)

  // What a started one writes, any of them; spaces after the path are not part of it.
  android('Img', 40, ['userdata-qemu.img'])
  android('Qcow', 40, ['userdata-qemu.img.qcow2'])
  put('.android/avd/Img.ini', `path=${join(home, '.android/avd/Img.avd')}   \n`)
  expect(await look()).toEqual({ ids: ['android:Img', 'android:Qcow'], unread: [] })
  rmSync(join(home, '.android/avd'), { recursive: true })

  android('Locked')
  mkdirSync(join(home, '.android/avd/Locked.avd/held'))
  chmodSync(join(home, '.android/avd/Locked.avd/held'), 0o000)
  try {
    expect(await look()).toEqual({ ids: [], unread: ['Emulador de Android Locked'] })
  } finally {
    chmodSync(join(home, '.android/avd/Locked.avd/held'), 0o700)
  }
})

it('what is left of a delete is news however small, and nothing else is', async () => {
  const { s, disk } = mac()
  const ini = join(home, '.android/avd/Old.ini')
  const marked = (daysAgo: number): void => {
    writeFileSync(ini, `path=${join(home, '.android/avd/Old.avd')}\n\natril.deleting=true\n`)
    utimesSync(ini, (NOW - daysAgo * DAY) / 1000, (NOW - daysAgo * DAY) / 1000)
  }
  s.fail = { du: { code: 0, stdout: '10\tx\n', stderr: '' } }
  android('Old')
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [{ id: 'android:Old' }], worth: false })
  // The newest file is as old as the mark, and the folder changed when its files went.
  marked(40)
  age('.android/avd/Old.avd', 1)
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [{ id: 'android:Old' }], worth: true })

  // Cut again, it is not marked twice.
  put('.android/avd/Old.avd/held/file', 'x', 40)
  chmodSync(join(home, '.android/avd/Old.avd/held'), 0o500)
  try {
    expect((await disk.erase([{ id: 'android:Old', text: 'Old' }], [])).left).toHaveLength(1)
    expect(readFileSync(ini, 'utf8').split('atril.deleting=true')).toHaveLength(2)
  } finally {
    chmodSync(join(home, '.android/avd/Old.avd/held'), 0o700)
  }

  // Its folder is now a link: it is not what was being deleted.
  rmSync(join(home, '.android/avd/Old.avd'), { recursive: true })
  symlinkSync(join(home, 'Documents'), join(home, '.android/avd/Old.avd'))
  marked(0)
  expect((await disk.look(['emulators'])).clean).toEqual([])
  expect((await disk.erase([{ id: 'android:Old', text: 'Old' }], [])).left).toHaveLength(1)
  expect(there('Documents/mine.txt', '.android/avd/Old.ini')).toEqual([true, true])
  // Two that name a folder which is gone.
  rmSync(join(home, '.android/avd/Old.avd'))
  expect((await disk.look(['emulators'])).clean.map((l) => l.id)).toEqual(['android:Old'])
  put('.android/avd/Copy.ini', `path=${join(home, '.android/avd/Old.avd')}\n`)
  expect((await disk.look(['emulators'])).clean).toEqual([])
})

it('simulators are asked for only where there are some, and by the day they were used', async () => {
  const { s, calls, disk } = mac()
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: [] })
  expect(calls).toEqual([])
  s.devices = { 'com.apple.CoreSimulator.SimRuntime.iOS-17-0': [simulator(UDID[0], 'iPhone', 30, 30)] }
  expect((await disk.look(['emulators'])).clean).toEqual([])
  s.devices = { 'com.apple.CoreSimulator.SimRuntime.iOS-17-0': [simulator(UDID[0], 'iPhone', 40, 50, { dataPathSize: 1e9 })] }
  expect((await disk.look(['emulators'])).worth).toBe(true)
  s.fail = { xcrun: { code: 127, stdout: '', stderr: 'ENOENT' } }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: [] })
  // It failed, whatever it printed.
  s.fail = { xcrun: { code: 1, stdout: JSON.stringify({ devices: s.devices }), stderr: 'no' } }
  expect(await disk.look(['emulators'])).toMatchObject({ clean: [], unread: ['los simuladores'] })
})

it('by itself it deletes only at its time, as the one that was turned on, and says so', async () => {
  const m = atril()
  const { a, calls, told } = m
  const draft: AutomationDraft = { ...clean, entries: ['packages'], erase: true }
  await m.go(draft)
  const { id } = (await a.get()).items[0]!
  await a.turn(id, true)
  await a.run(id)
  await m.settled()
  expect(deletes(calls)).toEqual([])

  let states: string[] = []
  const erase = m.disk.erase
  m.disk.erase = async (l, c) => {
    states = [(await m.last()).state]
    m.clock.now += 5000
    return erase(l, c)
  }
  m.clock.now += 8 * DAY
  await a.tick()
  expect([states, (await m.last()).ms, (await m.last()).freed]).toEqual([['running'], 5000, 0])

  // Another one that is on, with the same entries, does not answer for the one turned off.
  m.disk.erase = erase
  put('.npm/_cacache/a')
  await a.save({ ...draft, name: 'Otra' })
  const other = (await a.get()).items[1]!.id
  await a.run(other)
  await m.settled()
  await a.turn(other, true)
  await a.turn(id, false)
  await a.turn(id, true)
  const look = m.disk.look
  m.disk.look = async (e) => {
    const found = await look(e)
    await a.turn(other, false)
    await a.turn(id, true)
    return found
  }
  calls.length = 0
  told.length = 0
  m.clock.now += 8 * DAY
  await a.turn(id, false)
  await a.tick()
  // What it found is what it had found: nothing new to say either.
  expect([deletes(calls), there('.npm/_cacache/a'), told]).toEqual([[], [true], []])
})

it('a delete that breaks is told, and the window hears when it is over', async () => {
  const m = atril()
  const { a } = m
  const run = await m.go({ ...clean, entries: ['packages'] })
  m.disk.erase = async () => {
    throw new Error('pum')
  }
  let heard = 0
  m.on.changed = () => void heard++
  expect(await a.clean(run.id, ['npm'])).toEqual({ ok: true })
  expect(await m.last()).toMatchObject({ freed: null, lines: ['No he podido medir lo que se ha liberado.', 'pum'] })
  // Begun, done, and no longer deleting.
  expect(heard).toBe(3)
})

it('only the newest run of an automation that is still there can be cleaned', async () => {
  const m = atril()
  const { a } = m
  const first = await m.go({ ...clean, entries: ['packages'] })
  const second = await m.go({ ...clean, entries: ['builds'] })
  const [one, two] = (await a.get()).items.map((i) => i.id) as [string, string]
  const refused = { error: 'Eso ya no se puede borrar: ejecútala otra vez.' }
  // Another automation ran since: it is still the newest of its own.
  expect(await a.clean(first.id, ['npm'])).toEqual({ ok: true })
  await a.run(two)
  await m.settled()
  expect(await a.clean(second.id, ['xcode'])).toEqual(refused)
  const last = await m.last()
  await a.remove(two)
  expect((await a.get()).items.map((i) => i.id)).toEqual([one])
  expect(await a.clean(last.id, ['xcode'])).toEqual(refused)
  expect(there('Library/Developer/Xcode/DerivedData')).toEqual([true])
})

it('a bot is told of a new thing to delete', async () => {
  const woken: string[][] = []
  const lines = [{ id: 'npm', text: 'npm' }]
  const a = createAutomations({
    repos: async () => [],
    check: async () => ({ found: lines.map((l) => l.text), unread: [], clean: [...lines], worth: true }),
    erase: async () => ({ freed: 0, left: [] }),
    room: async () => null,
    wake: async (_bot, _ask, found) => (woken.push(found), { ok: true }),
    open: async () => ({ id: 'w' }),
    isOpen: async () => false,
    week: () => 0,
    tell: () => undefined,
    changed: () => undefined
  })
  const go = async (): Promise<void> => vi.waitFor(async () => expect((await a.get()).runs.filter((r) => r.state === 'running')).toEqual([]))
  await a.save({ ...clean, bot: { id: 'ada', name: 'Ada', ask: 'Mira' } }, true)
  await go()
  lines.push({ id: 'xcode', text: 'Xcode' })
  await a.run((await a.get()).items[0]!.id)
  await go()
  expect(woken).toEqual([['npm'], ['npm', 'Xcode']])
})
