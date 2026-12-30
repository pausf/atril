import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { agentArgv } from './agent'
import { readCriteria } from './qa-criteria'
import { t } from './lang'
import { atrilHome, userHome } from './paths'
import type { QaFix, QaKind, QaLaunchResult, QaPlatform, QaResult, QaShot, QaStatus, QaTarget, QaTargets } from '../preload/api'
import type { Runner } from './run'
import { hasPane, killPane, splitCommand } from './tmux'
import { keepBefore } from './qa-before'
import { emptyProfile, forgetQa, profileDir, reportFile, runningFile, shotsDir } from './qa-profile'
import { qaTargets } from './qa-targets'
import { readRecords } from './workspaces'

export type { QaKind }
export interface QaInfo {
  kind: QaKind
  command: string
  /** W120: one line naming the file that decided it. */
  why: string
}

const PLAYWRIGHT = '@playwright/mcp@0.0.84'
const MOBILE = '@mobilenext/mobile-mcp@1.0.16'

const exists = (p: string): Promise<boolean> => stat(p).then(() => true, () => false)
const text = (p: string): Promise<string | null> => readFile(p, 'utf8').catch(() => null)

async function packageJson(path: string): Promise<{ deps: Record<string, unknown>; scripts: Record<string, unknown> } | null> {
  const raw = await text(join(path, 'package.json'))
  if (raw === null) return null
  try {
    const p = JSON.parse(raw) as { dependencies?: object; devDependencies?: object; scripts?: object }
    return { deps: { ...p.dependencies, ...p.devDependencies }, scripts: { ...p.scripts } }
  } catch {
    return null
  }
}

/** W83: first match in this order wins. */
export async function detectQa(path: string): Promise<QaInfo | null> {
  const names = await readdir(path).catch(() => [] as string[])
  const pkg = await packageJson(path)
  const has = (n: string): boolean => names.includes(n)

  const expo = names.find((n) => n === 'app.json' || n.startsWith('app.config.'))
  if (pkg && 'expo' in pkg.deps && expo) return { kind: 'expo', command: 'npx expo start', why: t('There is an Expo {file}', { file: expo }) }
  if (pkg && 'react-native' in pkg.deps && (has('ios') || has('android')))
    return { kind: 'react-native', command: 'npx react-native run-ios / npx react-native run-android', why: t('There is a package.json with react-native') }
  if (has('pubspec.yaml') && /^flutter:/m.test((await text(join(path, 'pubspec.yaml'))) ?? '')) return { kind: 'flutter', command: 'flutter run', why: t('There is a Flutter pubspec.yaml') }
  const gradle = names.find((n) => n.startsWith('settings.gradle'))
  if (gradle && (await exists(join(path, 'app', 'src', 'main', 'AndroidManifest.xml'))))
    return { kind: 'android', command: './gradlew installDebug', why: t('There is a {file} with an Android app', { file: gradle }) }
  const xcode = names.find((n) => n.endsWith('.xcodeproj') || n.endsWith('.xcworkspace')) ?? (((await text(join(path, 'Package.swift'))) ?? '').includes('.iOS(') ? 'Package.swift' : null)
  if (xcode) return { kind: 'ios', command: 'xcodebuild -scheme <scheme> -destination "platform=iOS Simulator,name=<simulator>"', why: t('There is an iOS {file}', { file: xcode }) }
  const script = ['dev', 'start', 'preview'].find((s) => pkg && s in pkg.scripts)
  if (script) {
    const pm = has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : 'npm'
    return { kind: 'web', command: `${pm} run ${script}`, why: t('There is a package.json with the {script} script', { script }) }
  }
  return null
}

/** adb and emulator often live only in the Android SDK folder, not on PATH. */
function sdkPaths(tool: string): string[] {
  const sub = tool === 'adb' ? join('platform-tools', 'adb') : tool === 'emulator' ? join('emulator', 'emulator') : null
  if (!sub) return []
  const roots = [process.env['ANDROID_HOME'], process.env['ANDROID_SDK_ROOT'], join(userHome(), 'Library', 'Android', 'sdk')]
  return roots.flatMap((r) => (r && existsSync(join(r, sub)) ? [join(r, sub)] : []))
}

/** The first way to call `tool` that answers, or null. */
export async function which(tool: string, run: Runner): Promise<string | null> {
  // `xcrun` is also in the Command Line Tools, that have no simulators: only an Xcode finds `simctl`.
  const asked: Record<string, string[]> = { node: ['--version'], adb: ['version'], emulator: ['-version'], xcrun: ['--find', 'simctl'] }
  for (const cmd of [tool, ...sdkPaths(tool)]) if ((await run(cmd, asked[tool]!)).code === 0) return cmd
  return null
}

const NEEDS: Record<QaPlatform, string[]> = { chrome: ['node'], safari: ['node'], android: ['node', 'adb', 'emulator'], ios: ['node', 'xcrun'] }

/** W125: every tool the platform needs that does not answer. `bridge` (W1597): Xcode's own MCP, that only Xcode 26.3 or later brings. */
async function tools(platform: QaPlatform, run: Runner): Promise<{ missing: string[]; bridge: boolean }> {
  const found = await Promise.all(NEEDS[platform].map(async (tool) => [tool, await which(tool, run)] as const))
  const missing = found.filter(([, cmd]) => cmd === null).map(([tool]) => tool)
  const bridge = platform === 'ios' && (await run('xcrun', ['--find', 'mcpbridge'], { timeoutMs: 5000 })).code === 0
  return { missing, bridge }
}

export interface QaDevice {
  id: string
  name: string
  boot: string
}

/** mobile-mcp opens and reads an Android 8.1, but cannot press on it (measured). */
const OLD_API = 27

async function tooOld(avd: string): Promise<boolean> {
  const ini = await text(join(process.env['ANDROID_AVD_HOME'] ?? join(userHome(), '.android', 'avd'), `${avd}.ini`))
  return Number(ini?.match(/target=android-(\d+)/)?.[1]) <= OLD_API
}

/** W124: the ones a QA can press on. */
async function pressable(list: QaDevice[]): Promise<QaDevice[]> {
  const old = await Promise.all(list.map((d) => tooOld(d.id)))
  return list.filter((_, i) => !old[i])
}

/** W124: the person's devices in their own order: AVDs, or available iPhone simulators. */
async function listDevices(platform: QaPlatform, run: Runner): Promise<QaDevice[]> {
  if (platform === 'android') {
    const emulator = await which('emulator', run)
    if (!emulator) return []
    const r = await run(emulator, ['-list-avds'])
    if (r.code !== 0) return []
    return r.stdout
      .split('\n')
      .map((n) => n.trim())
      .filter((n) => /^[\w.-]+$/.test(n))
      .map((n) => ({ id: n, name: n, boot: `emulator -avd ${n}` }))
  }
  const r = await run('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])
  try {
    const runtimes = (JSON.parse(r.stdout) as { devices?: Record<string, unknown> }).devices ?? {}
    return Object.entries(runtimes)
      .filter(([runtime]) => runtime.includes('iOS'))
      .flatMap(([, list]) => (Array.isArray(list) ? (list as Array<{ name?: unknown; udid?: unknown }>) : []))
      .filter((d): d is { name: string; udid: string } => typeof d.name === 'string' && d.name.startsWith('iPhone') && typeof d.udid === 'string' && /^[\w-]+$/.test(d.udid))
      .map((d) => ({ id: d.udid, name: d.name, boot: `xcrun simctl boot ${d.udid}` }))
  } catch {
    return []
  }
}

const qaDir = (): string => join(atrilHome(), 'qa')
/** Written at each launch: W1828 reads when it was. */
export function paneFile(id: string): string {
  return join(qaDir(), `${id}.pane`)
}
function browserFile(id: string): string {
  return join(qaDir(), `${id}.browser.json`)
}
const holdsFile = (): string => join(qaDir(), 'devices.json')

type Holds = Record<string, string>

async function readHolds(): Promise<Holds> {
  try {
    // Each names a file of ours: only what an id can be.
    return Object.fromEntries(Object.entries(JSON.parse(await readFile(holdsFile(), 'utf8')) as Holds).filter(([, by]) => /^[\w-]+$/.test(by)))
  } catch {
    return {}
  }
}

// W124: every read and write of devices.json goes through this chain, so two launches never both take one device.
let holding: Promise<unknown> = Promise.resolve()

function withHolds<T>(fn: (held: Holds) => Promise<{ value: T; write: boolean }>): Promise<T> {
  const next = holding.then(async () => {
    const held = await readHolds()
    const { value, write } = await fn(held)
    if (write) {
      await mkdir(qaDir(), { recursive: true })
      const temp = `${holdsFile()}.${process.pid}.${randomUUID()}.tmp`
      await writeFile(temp, JSON.stringify(held, null, 2) + '\n')
      await rename(temp, holdsFile())
    }
    return value
  })
  holding = next.catch(() => undefined)
  return next
}

/** W124: the other workspace that has each device; a hold counts while its workspace is starting or its QA pane lives. */
function holders(id: string, list: QaDevice[], held: Holds, run: Runner): Promise<(string | null)[]> {
  return Promise.all(list.map(async (d) => {
    const by = held[d.id] ?? id
    return by !== id && (starting.has(by) || (await qaLive(by, run))) ? by : null
  }))
}

/** W1631: one device of each list, or the first list with none free and who has its first; then nothing is held. */
function reserve(id: string, lists: QaDevice[][], run: Runner): Promise<QaDevice[] | { taken: number; by: string }> {
  return withHolds<QaDevice[] | { taken: number; by: string }>(async (held) => {
    const mine: QaDevice[] = []
    for (const [i, list] of lists.entries()) {
      const by = await holders(id, list, held, run)
      const free = list[by.indexOf(null)]
      if (!free) return { value: { taken: i, by: by[0]! }, write: false }
      mine.push(free)
    }
    for (const [k, v] of Object.entries(held)) if (v === id) delete held[k]
    for (const d of mine) held[d.id] = id
    return { value: mine, write: true }
  })
}

const release = (id: string): Promise<void> =>
  withHolds(async (held) => {
    const mine = Object.keys(held).filter((k) => held[k] === id)
    for (const k of mine) delete held[k]
    return { value: undefined, write: mine.length > 0 }
  })

function mcpServers(platform: QaPlatform, id: string, bridge: boolean): object {
  const shots = shotsDir(id)
  // mobile-mcp only writes under the folder it starts in, or the temporary ones.
  const mobile = { command: '/bin/sh', args: ['-c', `cd "$0" && exec npx -y ${MOBILE}`, shots] }
  switch (platform) {
    case 'chrome':
      return { playwright: { command: 'npx', args: ['-y', PLAYWRIGHT, '--browser', 'chrome', '--user-data-dir', profileDir(id), '--config', browserFile(id), '--output-dir', shots] } }
    case 'safari':
      return { playwright: { command: 'npx', args: ['-y', PLAYWRIGHT, '--browser', 'webkit', '--isolated', '--output-dir', shots] } }
    case 'android':
      return { 'mobile-mcp': mobile }
    case 'ios':
      return { ...(bridge && { xcode: { command: 'xcrun', args: ['mcpbridge'] } }), 'mobile-mcp': mobile }
  }
}

export const PLATFORM_LABEL: Record<QaPlatform, string> = { chrome: 'Chrome', safari: 'Safari', android: 'Android', ios: 'iOS' }

const REPORT_SHAPE = '{"criteria":[{"id":"W1","status":"pass","note":"one sentence","steps":[{"text":"what you did","ms":1200,"shot":"captura.png","view":"login"}]}]}'

function toolsOf(platform: QaPlatform, bridge: boolean): string {
  return platform === 'ios' && bridge ? t("mobile-mcp and Xcode's MCP") : 'mobile-mcp'
}

/** What a QA is launched on: a browser has no device. */
interface Place {
  platform: QaPlatform
  device?: QaDevice
}

/** W1632: one line per device, with how to reach it. */
function placeLine({ platform, device }: Place, web: boolean, bridge: boolean): string {
  const at = `- ${PLATFORM_LABEL[platform]}: `
  if (!device) return at + t("open the app on a free port with Playwright's browser.")
  const use = t('use only {device}, reserved for this workspace; if it is not running, start it with “{boot}”. Drive it with {tools}.', { device: device.name, boot: device.boot, tools: toolsOf(platform, bridge) })
  // Each reaches this Mac by its own name.
  const host = platform === 'android' ? '10.0.2.2' : 'localhost'
  return web ? `${at}${use} ${t("Open the app in its own browser, at {host} and the app's port, which must listen on 127.0.0.1.", { host })}` : at + use
}

/** W84, W119: the prompt names the platform, the device, the change, and asks for a report.json per criterion; `request` goes last (W116). */
export async function qaPrompt(target: QaTarget, places: Place[], path: string, branch: string, base: string, shots: string, id: string, request: string | undefined, bridge: boolean): Promise<string> {
  const { change, criteria } = await readCriteria(path)
  const what = change
    ? t("what the change's spec in {proposal} promises", { proposal: join(path, '.agents', 'changes', change, 'proposal.md') })
    : t('what branch {branch} changes against its base ({base})', { branch, base })
  const vars = { platform: PLATFORM_LABEL[target.platform], command: target.command, target: what, shots }
  const names = places.map((p) => PLATFORM_LABEL[p.platform])
  const device = places[0]!.device
  // A web page on a phone alone also needs to be told how that phone reaches it.
  const several = (places.length > 1 || (target.platform === 'chrome' && device !== undefined)) && [
    places.length === 1 ? t("You are this workspace's QA on {last}, and only there. Start the app with “{command}” and go through {target}. Save a screenshot of every step, giving its whole path: {shots}/ and a name that starts with the platform, android or ios. Do not change code or commit; when done, sum up what works and what does not.", { ...vars, last: names[0]! }) : t("You are this workspace's QA on {some} and {last} at once. Start the app with “{command}” and go through {target} on every one of them: a criterion passes only when it passes on all, and its note says where it fails. Save a screenshot of every step, giving its whole path: {shots}/ and a name that starts with the platform, chrome, android or ios. Do not change code or commit; when done, sum up what works and what does not.", { ...vars, some: names.slice(0, -1).join(', '), last: names.at(-1)! }),
    places.map((p) => placeLine(p, target.platform === 'chrome', bridge)).join('\n')
  ].join('\n\n')
  const alone = !device
    ? t("You are this workspace's QA on {platform}. Start the app with “{command}” on a free port, open it with Playwright's browser and go through {target}. Save a screenshot of every step in {shots} (no file name, Playwright leaves them there). Do not change code or commit; when done, sum up what works and what does not.", vars)
    : t("You are this workspace's QA on {platform}. Use only {device}, reserved for this workspace (the others belong to other QA runs); if it is not running, start it with “{boot}”. Start the app with “{command}” and go through {target} with {tools}. Save a PNG screenshot of every step in {shots} with mobile-mcp's screenshot tool. Do not change code or commit; when done, sum up what works and what does not.", {
        ...vars,
        device: device.name,
        boot: device.boot,
        tools: toolsOf(target.platform, bridge)
      })
  const parts = [several || alone]
  if (places.some((p) => p.platform === 'ios')) parts.push(t('The first call on a simulator can take two minutes, while mobile-mcp installs its helper: wait for it.'))
  if (criteria.length > 0) {
    parts.push(
      t('After each criterion, write the report to {report} and rewrite it whole every time, in this shape: {shape}. "status" is pass, fail or untested; "shot" is the name of a screenshot in {shots}, with no path; "view" names the screen the screenshot shows in lowercase letters, digits and hyphens, and the same screen always has the same name. The criteria:', {
        report: reportFile(id),
        shape: REPORT_SHAPE,
        shots
      }),
      ...criteria.map((c) => `- ${c.id}: ${c.text}`)
    )
  }
  if (request) parts.push(request)
  return parts.join('\n\n')
}

/** W84: the QA pane lives while tmux still lists it in the workspace's session. */
export async function qaPane(id: string, run: Runner): Promise<string | null> {
  const pane = (await text(paneFile(id)))?.trim()
  return pane && (await hasPane(id, pane, run)) ? pane : null
}

export async function qaLive(id: string, run: Runner): Promise<boolean> {
  return (await qaPane(id, run)) !== null
}

// Two presses at once both find no pane yet: the first one holds the workspace until its pane is kept.
const starting = new Set<string>()

const fail = (what: string, cant: string, fix: QaFix, detail: string): QaLaunchResult => ({ error: what, problem: { what, cant, fix, detail } })

/** W125: the first problem in this order stops the launch, before anything starts. */
async function problemOf(platform: QaPlatform, run: Runner): Promise<{ problem: QaLaunchResult } | { bridge: boolean }> {
  const { missing, bridge } = await tools(platform, run)
  const detail = t('Missing: {tools}', { tools: missing.join(', ') })
  if (missing.includes('node')) return { problem: fail(t('Node is missing'), t('You cannot test live: the QA tools run on Node'), 'install-node', detail) }
  if (missing.length > 0 && platform === 'android') return { problem: fail(t('The Android SDK is missing'), t('You cannot test on Android'), 'install-android-studio', detail) }
  if (missing.length > 0) return { problem: fail(t('Xcode is missing'), t('You cannot test on iOS without it'), 'update-xcode', detail) }
  return { bridge }
}

function isPhone(p: QaPlatform): boolean {
  return p === 'android' || p === 'ios'
}
/** W1631: its own first. */
function platformsOf(target: QaTarget): QaPlatform[] {
  return [target.platform, ...(target.others ?? []).filter((o) => o.on).map((o) => o.platform)]
}

/** W1887: what opens the project on just these places: a target of its own for the first, or the page in the phones' browser. */
function targetOn({ targets, chosen }: QaTargets, on: QaPlatform[], key?: string): QaTarget | undefined {
  const reach = (x: QaTarget): boolean => on.every((p) => p === x.platform || x.others?.some((o) => o.platform === p) === true)
  const can = targets.filter((x) => (key === undefined || x.key === key) && reach(x))
  const own = can.filter((x) => on.includes(x.platform))
  return [...own, ...can].find((x) => x.key === chosen && (own.length === 0 || own.includes(x))) ?? own[0] ?? can[0]
}

/** `request`: W116's ask, appended to the prompt when a retest has to start QA. `key`: the target; the repo's chosen one when absent. `only`: the criterion asked for, when it is one. `on`: W1887's places, instead of the ones chosen. */
export async function launchQa(id: string, run: Runner, request?: string, key?: string, only: string | null = null, on?: QaPlatform[]): Promise<QaLaunchResult> {
  const ws = (await readRecords()).find((r) => r.id === id && r.mode !== 'review')
  if (!ws) return { error: t('That work no longer exists') }
  const listed = await qaTargets(id)
  const target = on ? listed && targetOn(listed, on, key) : listed?.targets.find((x) => x.key === (key ?? listed.chosen))
  if (!target && on && listed?.targets.length) return { error: t('This project cannot be tested on {places}', { places: on.map((p) => PLATFORM_LABEL[p]).join(', ') }) }
  if (!target && key !== undefined) return { error: t('That target does not exist') }
  if (!target)
    return fail(
      t('I do not know how to open this project'),
      t('You cannot test it live until you choose how to open it'),
      'pick-manual',
      t("I looked for package.json with dev, start or preview, Expo's app.json, pubspec.yaml, settings.gradle, .xcodeproj or Package.swift, at the root and two levels down")
    )
  if (starting.has(id)) return { error: t('A QA is already running in this work') }
  starting.add(id)
  try {
    if (!on && (await qaLive(id, run))) return { error: t('A QA is already running in this work') }
    const platforms = on ?? platformsOf(target)
    const phones = platforms.filter(isPhone)
    const lists: QaDevice[][] = []
    let bridge = false
    for (const platform of platforms) {
      const checked = await problemOf(platform, run)
      if ('problem' in checked) return checked.problem
      bridge ||= checked.bridge
      if (!(await lstat(join(ws.path, target.dir)).then((st) => st.isDirectory(), () => undefined)))
        return fail(t('The folder {dir} does not exist in this workspace', { dir: target.dir }), t('You cannot test it live until you choose how to open it'), 'pick-manual', join(ws.path, target.dir))
      if (!isPhone(platform)) continue
      const list = await listDevices(platform, run)
      const usable = await pressable(list)
      if (list.length > 0 && usable.length === 0)
        return fail(t('Your Android emulators are too old'), t('You cannot test on Android until you create one'), 'create-avd', t('{names}: Android 8.1 or older, where nothing can be pressed', { names: list.map((d) => d.name).join(', ') }))
      if (list.length === 0)
        return platform === 'android'
          ? fail(t('You have no Android emulator'), t('You cannot test on Android until you create one'), 'create-avd', t('emulator -list-avds returned none'))
          : fail(t('There is no iPhone simulator'), t('You cannot test on iOS until you have one'), 'open-xcode', t('xcrun simctl list devices available listed no iPhone'))
      lists.push(usable)
    }
    // A browser QA holds no device: one left from an earlier mobile run is freed here.
    const got = await reserve(id, lists, run)
    if ('taken' in got) {
      const branch = (await readRecords()).find((r) => r.id === got.by)?.branch ?? got.by
      return fail(
        phones[got.taken] === 'android' ? t('Every emulator is in use by another QA') : t('Every simulator is in use by another QA'),
        t('You cannot test this workspace until another QA finishes'),
        'open-workspace',
        t('{branch} is using {device}', { device: lists[got.taken]![0]!.name, branch })
      )
    }
    // What was being tested elsewhere ends only now, when nothing is left that could refuse the new places.
    if (on) await endPane(id, run)
    const places: Place[] = platforms.map((platform) => (isPhone(platform) ? { platform, device: got[phones.indexOf(platform)]! } : { platform }))
    const shots = shotsDir(id)
    await mkdir(shots, { recursive: true })
    const config = join(qaDir(), `${id}.mcp.json`)
    await writeFile(config, JSON.stringify({ mcpServers: Object.assign({}, ...platforms.map((p) => mcpServers(p, id, bridge))) as object }, null, 2) + '\n')
    await emptyProfile(id)
    // Port 0: the browser picks a free one and writes it in its profile.
    await writeFile(browserFile(id), JSON.stringify({ browser: { launchOptions: { args: ['--remote-debugging-port=0'] } } }))
    // Before the next line: it reads what the captures there are were taken on.
    await keepBefore(id, ws.path, only)
    const running = JSON.stringify(places.map(({ platform, device }) => ({ platform, ...(device && { device: { id: device.id, name: device.name } }) })))
    // Its date says since when.
    if ((await text(runningFile(id))) !== running) await writeFile(runningFile(id), running)
    const prompt = await qaPrompt(target, places, ws.path, ws.branch, ws.baseCommit, shots, id, request, bridge)
    const pane = await splitCommand(id, join(ws.path, target.dir), agentArgv({ hooks: false, mcpConfig: config, prompt }), run)
    await writeFile(paneFile(id), pane + '\n')
    return { ok: true }
  } catch (err) {
    return { error: (err as Error).message }
  } finally {
    starting.delete(id)
  }
}

/** W125: «Ver el otro QA» opens the workspace whose live QA holds what is missing: one with a device free is not in the way. */
export async function deviceHolder(id: string, run: Runner): Promise<string | null> {
  const listed = await qaTargets(id)
  const target = listed?.targets.find((x) => x.key === listed.chosen)
  if (!target) return null
  const lists = await Promise.all(platformsOf(target).filter(isPhone).map(async (p) => pressable(await listDevices(p, run))))
  const held = await readHolds()
  for (const list of lists) {
    const by = await holders(id, list, held, run)
    if (by[0] && !by.includes(null)) return by[0]
  }
  return null
}

/** Kills only the QA pane and frees its device; its MCP file and screenshots stay. */
async function endPane(id: string, run: Runner): Promise<void> {
  const pane = (await text(paneFile(id)))?.trim()
  if (pane && (await hasPane(id, pane, run))) await killPane(pane, run)
  await rm(paneFile(id), { force: true })
}

export async function stopQa(id: string, run: Runner): Promise<QaResult> {
  // The id names files under qa/: only a recorded workspace's id gets that far.
  if (!(await readRecords()).some((r) => r.id === id)) return { error: t('That work no longer exists') }
  await endPane(id, run)
  await forgetQa(id)
  await release(id)
  return { ok: true }
}

const MAX_SHOTS = 12
const MAX_BYTES = 2 * 1024 * 1024

/** F33: what the window shows; null for a workspace that is not in the list. */
export async function qaStatus(id: string, run: Runner): Promise<QaStatus | null> {
  const listed = await qaTargets(id)
  if (!listed) return null
  const dir = shotsDir(id)
  const pngs = (await readdir(dir).catch(() => [] as string[])).filter((n) => n.toLowerCase().endsWith('.png'))
  const sized = await Promise.all(pngs.map(async (name) => ({ name, st: await lstat(join(dir, name)).catch(() => null) })))
  const newest = sized
    // lstat: a link in the folder is never followed out of it.
    .filter((f) => f.st?.isFile() && f.st.size <= MAX_BYTES)
    .sort((a, b) => b.st!.mtimeMs - a.st!.mtimeMs || a.name.localeCompare(b.name))
    .slice(0, MAX_SHOTS)
  const shots: QaShot[] = await Promise.all(
    newest.map(async (f) => ({ name: f.name, at: f.st!.mtimeMs, src: `data:image/png;base64,${(await readFile(join(dir, f.name))).toString('base64')}` }))
  )
  return { target: listed.targets.find((x) => x.key === listed.chosen) ?? null, live: await qaLive(id, run), shots }
}
