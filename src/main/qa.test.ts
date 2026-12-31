import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resourcesDir } from './paths'
import { detectQa, deviceHolder, launchQa, qaLive, qaStatus, stopQa } from './qa'
import { readRunning } from './qa-profile'
import { runFix } from './qa-fix'
import { chooseTarget, setOther } from './qa-targets'
import type { Runner } from './run'
import { cleanTmp, tmp } from './test-helpers'
import { turn } from '../../test/wait'

/** A temp folder holding exactly these files; a value of null makes a directory. */
function project(files: Record<string, string | null>): string {
  const root = tmp()
  for (const [name, body] of Object.entries(files)) {
    const p = join(root, name)
    if (body === null) mkdirSync(p, { recursive: true })
    else {
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, body)
    }
  }
  return root
}
const pkg = (o: { deps?: string[]; scripts?: string[] }): string =>
  JSON.stringify({ dependencies: Object.fromEntries((o.deps ?? []).map((d) => [d, '1.0.0'])), scripts: Object.fromEntries((o.scripts ?? []).map((s) => [s, 'x'])) })

afterEach(cleanTmp)

describe('detectQa', () => {
  it('projects are classified by their files', async () => {
    const cases: Array<[Record<string, string | null>, string | null, string?]> = [
      // expo wins over react-native and web, by app.json or app.config.*
      [{ 'app.json': '{}', 'package.json': pkg({ deps: ['expo', 'react-native'], scripts: ['start'] }), 'ios/': null }, 'expo', 'npx expo start'],
      [{ 'app.config.ts': 'export default {}', 'package.json': pkg({ deps: ['expo'] }) }, 'expo'],
      // an expo dependency without its config file is not expo
      [{ 'package.json': pkg({ deps: ['expo'] }) }, null],
      [{ 'package.json': pkg({ deps: ['react-native'], scripts: ['start'] }), 'android/': null }, 'react-native', 'npx react-native run-ios / npx react-native run-android'],
      [{ 'package.json': pkg({ deps: ['react-native'] }), 'ios/': null }, 'react-native'],
      // react-native without a native folder falls through to web
      [{ 'package.json': pkg({ deps: ['react-native'], scripts: ['dev'] }) }, 'web', 'npm run dev'],
      [{ 'pubspec.yaml': 'name: app\nflutter:\n  uses-material-design: true\n' }, 'flutter', 'flutter run'],
      [{ 'pubspec.yaml': 'name: pure_dart\n' }, null],
      [{ 'settings.gradle.kts': '', 'app/src/main/AndroidManifest.xml': '<manifest/>' }, 'android', './gradlew installDebug'],
      [{ 'settings.gradle': '' }, null],
      [{ 'Shop.xcodeproj/': null }, 'ios', 'xcodebuild -scheme <scheme> -destination "platform=iOS Simulator,name=<simulator>"'],
      [{ 'Shop.xcworkspace/': null }, 'ios'],
      [{ 'Package.swift': 'platforms: [.iOS(.v17)]' }, 'ios'],
      [{ 'Package.swift': 'platforms: [.macOS(.v14)]' }, null],
      // web: dev, else start, else preview; the repo's own package manager
      [{ 'package.json': pkg({ scripts: ['preview', 'start', 'dev'] }), 'pnpm-lock.yaml': '' }, 'web', 'pnpm run dev'],
      [{ 'package.json': pkg({ scripts: ['preview', 'start'] }), 'yarn.lock': '' }, 'web', 'yarn run start'],
      [{ 'package.json': pkg({ scripts: ['preview', 'build'] }) }, 'web', 'npm run preview'],
      [{ 'package.json': pkg({ scripts: ['build', 'test'] }) }, null],
      [{ 'package.json': '{ not json' }, null],
      [{}, null]
    ]
    for (const [files, kind, command] of cases) {
      const got = await detectQa(project(files))
      expect({ files: Object.keys(files), kind: got?.kind ?? null }).toEqual({ files: Object.keys(files), kind })
      if (command) expect(got?.command).toBe(command)
    }
  })
})

describe('launchQa', () => {
  let home: string
  beforeEach(() => {
    home = tmp()
    process.env['ATRIL_HOME'] = home
    // Never this Mac's own emulators.
    process.env['ANDROID_AVD_HOME'] = join(home, 'avd')
  })
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    delete process.env['ANDROID_AVD_HOME']
  })

  const rec = (id: string, path: string, repoId = 'demo') => ({ id, repoId, branch: `feat/${id}`, mode: 'worktree', path, baseCommit: 'abc123', agent: 'claude', session: `atril-${id}`, paneId: '%1' })
  const seed = (...records: ReturnType<typeof rec>[]): void => writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: records }))
  const SIMS = JSON.stringify({
    devices: {
      'com.apple.CoreSimulator.SimRuntime.iOS-26-0': [
        { name: 'iPad Pro 13-inch (M4)', udid: 'IPAD-1', isAvailable: true },
        { name: 'iPhone 17', udid: 'UDID-17', isAvailable: true },
        { name: 'iPhone 17 Pro', udid: 'UDID-17P', isAvailable: true }
      ],
      'com.apple.CoreSimulator.SimRuntime.watchOS-26-0': [{ name: 'Apple Watch', udid: 'W-1', isAvailable: true }]
    }
  })

  // How each tool says it is there; the emulator, also what it has.
  const ASKED: Record<string, string[]> = { node: ['--version'], adb: ['version'], emulator: ['-version', '-list-avds'], xcrun: ['--find simctl', '--find mcpbridge', 'simctl list devices available -j'] }
  /** A fake tmux with the workspace pane %1, the person's devices, and every tool answering unless `missing` names it. */
  function fake() {
    const f = {
      splits: [] as string[][],
      kills: [] as string[],
      panes: ['%1'],
      missing: new Set<string>(),
      avds: 'Pixel_8\n',
      sims: SIMS,
      calls: [] as string[][],
      bridgeMs: undefined as number | undefined,
      run: undefined as unknown as Runner
    }
    f.run = async (cmd, args, opts) => {
      if (args[1] === 'mcpbridge') f.bridgeMs = opts?.timeoutMs
      f.calls.push([cmd, ...args])
      if (f.missing.has(cmd) || (cmd === 'xcrun' && args[0] === '--find' && f.missing.has(args[1]!))) return { code: 127, stdout: '', stderr: `spawn ${cmd} ENOENT` }
      const tool = cmd.split('/').at(-1)!
      if (ASKED[tool] && !ASKED[tool].includes(args.join(' '))) return { code: 1, stdout: '', stderr: 'usage' }
      if (cmd === 'tmux' && args.includes('split-window')) {
        f.splits.push(args)
        await turn()
        const pane = `%${40 + f.splits.length}`
        f.panes.push(pane)
        return { code: 0, stdout: `${pane}\n`, stderr: '' }
      }
      if (cmd === 'tmux' && args.includes('list-panes')) return { code: 0, stdout: f.panes.join('\n') + '\n', stderr: '' }
      if (cmd === 'tmux' && args.includes('kill-pane')) {
        f.kills.push(args.at(-1)!)
        f.panes = f.panes.filter((p) => p !== args.at(-1))
        return { code: 0, stdout: '', stderr: '' }
      }
      if (tool === 'emulator' && args[0] === '-list-avds') return { code: 0, stdout: f.avds, stderr: '' }
      if (cmd === 'xcrun' && args[0] === 'simctl') return { code: 0, stdout: f.sims, stderr: '' }
      return { code: 0, stdout: 'v1\n', stderr: '' }
    }
    return f
  }
  const promptOf = (split: string[]): string => split.at(-1)!
  const mcpOf = (id: string): unknown => JSON.parse(readFileSync(join(home, 'qa', `${id}.mcp.json`), 'utf8'))
  const devices = (): unknown => JSON.parse(readFileSync(join(home, 'qa', 'devices.json'), 'utf8'))
  const playwright = (browser: string, shots: string) => ({
    mcpServers: { playwright: { command: 'npx', args: ['-y', '@playwright/mcp@0.0.84', '--browser', browser, ...(browser === 'chrome' ? ['--user-data-dir', `${shots}.chrome`, '--config', `${shots}.browser.json`] : ['--isolated']), '--output-dir', shots] } }
  })
  // It only writes under the folder it starts in.
  const mobile = (id: string) => ({ command: '/bin/sh', args: ['-c', 'cd "$0" && exec npx -y @mobilenext/mobile-mcp@1.0.16', join(home, 'qa', id)] })
  const android = (): string => project({ 'settings.gradle': '', 'app/src/main/AndroidManifest.xml': '<manifest/>' })
  const ios = (): string => project({ 'Shop.xcodeproj/': null })

  it('a test opens only the places asked for', async () => {
    const web = { 'package.json': pkg({ scripts: ['dev'] }) }
    seed(rec('webqa001', project(web)), rec('mixqa001', project({ 'web/package.json': web['package.json'], 'phone/Shop.xcodeproj/': null }), 'mix'))
    const f = fake()
    const where = (id: string): string[] => (JSON.parse(readFileSync(join(home, 'qa', `${id}.live`), 'utf8')) as { platform: string }[]).map((x) => x.platform)
    // A page, in the iPhone's own browser and nowhere else.
    expect(await launchQa('webqa001', f.run, undefined, undefined, null, ['ios'])).toEqual({ ok: true })
    expect(where('webqa001')).toEqual(['ios'])
    expect(Object.keys((mcpOf('webqa001') as { mcpServers: object }).mcpServers)).not.toContain('playwright')
    const prompt = promptOf(f.splits[0]!)
    for (const part of ['iOS', 'localhost', 'npm run dev']) expect(prompt).toContain(part)
    expect(prompt).not.toMatch(/Playwright|Chrome/)
    // Another ask takes its place, with no stop between them; one that cannot be leaves it alone.
    const before = [...f.panes]
    expect(await launchQa('webqa001', f.run, undefined, 'nope', null, ['ios'])).toHaveProperty('error')
    expect(f.panes).toEqual(before)
    expect(await launchQa('webqa001', f.run, undefined, undefined, null, ['android', 'ios'])).toEqual({ ok: true })
    expect([f.panes.length, f.panes[0] === before[0], f.panes[1] === before[1]]).toEqual([2, true, false])
    expect(where('webqa001')).toEqual(['android', 'ios'])
    await stopQa('webqa001', f.run)
    // One with its own app opens it, though the page is what is chosen.
    await chooseTarget('mixqa001', 'chrome:web')
    expect(await launchQa('mixqa001', f.run, undefined, undefined, null, ['ios'])).toEqual({ ok: true })
    expect(where('mixqa001')).toEqual(['ios'])
    expect(promptOf(f.splits[2]!)).not.toContain('npm run dev')
    await stopQa('mixqa001', f.run)
    expect(await launchQa('mixqa001', f.run, undefined, 'chrome:web', null, ['ios'])).toEqual({ ok: true })
    expect(promptOf(f.splits[3]!)).toContain('npm run dev')
    await stopQa('mixqa001', f.run)
    expect(await launchQa('mixqa001', f.run, undefined, undefined, null, ['chrome'])).toEqual({ ok: true })
    expect(where('mixqa001')).toEqual(['chrome'])
  })

  it('a place the project has not is said', async () => {
    seed(rec('iosqa001', ios()), rec('nonqa001', project({})))
    const f = fake()
    expect(await launchQa('iosqa001', f.run, undefined, undefined, null, ['android', 'chrome'])).toEqual({ error: 'Este proyecto no se puede probar en Android, Chrome' })
    expect(f.splits).toEqual([])
    expect(await launchQa('nonqa001', f.run, undefined, undefined, null, ['ios'])).toMatchObject({ problem: { fix: 'pick-manual' } })
  })

  it('only a test on several places, or on a page in a phone, is told to stay there', async () => {
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) })), rec('iosqa001', ios(), 'ios'))
    const f = fake()
    await launchQa('webqa001', f.run)
    await launchQa('iosqa001', f.run)
    await launchQa('webqa001', f.run, undefined, undefined, null, ['android'])
    const said = f.splits.map((x) => promptOf(x))
    expect(said[0]).not.toContain('y solo ahí')
    expect(said[1]).toMatch(/^Eres el QA de este \w+ en iOS\. Usa solo/)
    expect(said[2]).toContain('Eres el QA de este trabajo en Android, y solo ahí')
    expect(said[2]).not.toContain('a la vez')
  })

  it('places are opened only by a project that reaches them all', async () => {
    seed(rec('iosqa001', ios()), rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) }), 'web'))
    const f = fake()
    expect(await launchQa('iosqa001', f.run, undefined, undefined, null, ['ios', 'chrome'])).toHaveProperty('error')
    expect(await launchQa('webqa001', f.run, undefined, undefined, null, ['safari', 'android'])).toHaveProperty('error')
    expect(f.splits).toEqual([])
  })

  it('of two pages that can open the places, the chosen one does', async () => {
    const web = pkg({ scripts: ['dev'] })
    const mono = project({ 'a/package.json': web, 'b/package.json': web })
    seed(rec('monqa001', mono, 'mono'))
    const f = fake()
    await chooseTarget('monqa001', 'chrome:b')
    for (const on of [['chrome'], ['ios']] as const) {
      await launchQa('monqa001', f.run, undefined, undefined, null, [...on])
      expect(f.splits.at(-1)).toContain(join(mono, 'b'))
    }
  })

  it('only a work that is listed is stopped, and a second press says why not', async () => {
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) })), rec('webqa002', project({}), 'two'))
    const f = fake()
    expect(await stopQa('gone0000', f.run)).toEqual({ error: 'Ese trabajo ya no existe' })
    expect(await stopQa('webqa002', f.run)).toEqual({ ok: true })
    const both = await Promise.all([launchQa('webqa001', f.run), launchQa('webqa001', f.run)])
    expect(both).toContainEqual({ error: 'Ya hay un QA en marcha en este trabajo' })
    expect(await launchQa('webqa001', f.run)).toEqual({ error: 'Ya hay un QA en marcha en este trabajo' })
  })

  it('a chrome qa can be looked at and a safari one cannot', async () => {
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) })), rec('andqa001', android()), rec('iosqa001', ios()))
    const f = fake()
    const at = (name: string): string => join(home, 'qa', name)
    const runs = (id: string): unknown => JSON.parse(readFileSync(at(`${id}.live`), 'utf8'))
    // What another browser left there does not count for this one.
    mkdirSync(at('webqa001.chrome'), { recursive: true })
    writeFileSync(at('webqa001.chrome/DevToolsActivePort'), '1\n/devtools/browser/old')
    expect(await launchQa('webqa001', f.run)).toEqual({ ok: true })
    expect(existsSync(at('webqa001.chrome'))).toBe(false)
    expect(JSON.parse(readFileSync(at('webqa001.browser.json'), 'utf8'))).toEqual({ browser: { launchOptions: { args: ['--remote-debugging-port=0'] } } })
    expect(runs('webqa001')).toEqual([{ platform: 'chrome' }])
    mkdirSync(at('webqa001.chrome'))
    await stopQa('webqa001', f.run)
    expect([existsSync(at('webqa001.chrome')), existsSync(at('webqa001.live'))]).toEqual([false, false])
    expect(await launchQa('webqa001', f.run, undefined, 'safari:')).toEqual({ ok: true })
    expect(runs('webqa001')).toEqual([{ platform: 'safari' }])
    expect(JSON.stringify(mcpOf('webqa001'))).not.toMatch(/user-data-dir|browser\.json/)
    await launchQa('andqa001', f.run)
    await launchQa('iosqa001', f.run)
    expect([runs('andqa001'), runs('iosqa001')]).toEqual([[{ platform: 'android', device: { id: 'Pixel_8', name: 'Pixel_8' } }], [{ platform: 'ios', device: { id: 'UDID-17', name: 'iPhone 17' } }]])
  })

  it('a qa on several devices has the tools and the device of each', async () => {
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) }), 'web'), rec('expqa001', project({ 'app.json': '{}', 'package.json': pkg({ deps: ['expo'] }) }), 'exp'))
    const f = fake()
    await setOther('webqa001', 'ios', true)
    await setOther('webqa001', 'android', true)
    expect(await launchQa('webqa001', f.run)).toEqual({ ok: true })
    const phones = [{ platform: 'android', device: { id: 'Pixel_8', name: 'Pixel_8' } }, { platform: 'ios', device: { id: 'UDID-17', name: 'iPhone 17' } }]
    expect(await readRunning('webqa001')).toEqual([{ platform: 'chrome' }, ...phones])
    expect(devices()).toEqual({ Pixel_8: 'webqa001', 'UDID-17': 'webqa001' })
    const xcode = { command: 'xcrun', args: ['mcpbridge'] }
    expect(mcpOf('webqa001')).toEqual({ mcpServers: { ...playwright('chrome', join(home, 'qa', 'webqa001')).mcpServers, xcode, 'mobile-mcp': mobile('webqa001') } })
    const said = promptOf(f.splits[0]!)
    expect(said).toContain('Eres el QA de este workspace en Chrome, Android y iOS a la vez')
    expect(said).toContain('- Chrome: abre la app en un puerto libre con el navegador de Playwright.')
    expect(said).toContain('- Android: usa solo Pixel_8, reservado para este workspace; si no está encendido, arráncalo con «emulator -avd Pixel_8». Llévalo con mobile-mcp. Abre la app en su propio navegador, en 10.0.2.2 y el puerto de la app, que tiene que escuchar en 127.0.0.1.')
    // A bare name would leave it in the project.
    expect(said).toContain(`Guarda una captura de cada paso, dando su ruta entera: ${join(home, 'qa', 'webqa001')}/ y un nombre que empiece por la plataforma`)
    expect(said).toContain("- iOS: usa solo iPhone 17, reservado para este workspace; si no está encendido, arráncalo con «xcrun simctl boot UDID-17». Llévalo con mobile-mcp y el MCP de Xcode. Abre la app en su propio navegador, en localhost y el puerto de la app, que tiene que escuchar en 127.0.0.1.")
    expect(said).toContain('puede tardar dos minutos')

    // The app of both phones, from the iPhone: its own first, and nothing of a browser. Another work's pane ends first.
    await stopQa('webqa001', f.run)
    expect(devices()).toEqual({})
    f.missing = new Set(['mcpbridge'])
    await setOther('expqa001', 'ios', true)
    expect(await launchQa('expqa001', f.run)).toEqual({ ok: true })
    expect(await readRunning('expqa001')).toEqual(phones)
    expect(mcpOf('expqa001')).toEqual({ mcpServers: { 'mobile-mcp': mobile('expqa001') } })
    const app = promptOf(f.splits[1]!)
    expect(app).toMatch(/\S\n\n- Android: usa solo Pixel_8, .*\n- iOS: usa solo iPhone 17, /)
    expect(app).toContain('en Android y iOS a la vez')
    expect(app).not.toMatch(/navegador|10\.0\.2\.2|MCP de Xcode/)

    // One launched before there were several; and none.
    writeFileSync(join(home, 'qa', 'webqa001.live'), '{"platform":"safari"}')
    expect([await readRunning('webqa001'), await readRunning('nobody00')]).toEqual([[{ platform: 'safari' }], []])
  })

  it('a device belongs to a work, and never to a name that is none', async () => {
    seed(rec('andqa001', android()), rec('andqa002', android()))
    const f = fake()
    expect(await launchQa('andqa001', f.run)).toEqual({ ok: true })
    expect([await deviceHolder('andqa001', f.run), await deviceHolder('andqa002', f.run)]).toEqual([null, 'andqa001'])
    // Its pane closed by hand, it launches again on the same.
    f.panes = ['%1']
    expect(await launchQa('andqa001', f.run)).toEqual({ ok: true })
    // The file touched by hand: a path is no work, though it leads to a live one.
    writeFileSync(join(home, 'qa', 'devices.json'), '{"Pixel_8":"x/../andqa001"}')
    expect(await launchQa('andqa002', f.run)).toEqual({ ok: true })
    expect(devices()).toEqual({ Pixel_8: 'andqa002' })
  })

  it('a qa that lacks one of its devices starts nothing and keeps none', async () => {
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) }), 'web'), rec('iosqa001', ios(), 'ios'), rec('iosqa002', ios(), 'ios'), rec('andqa001', android()))
    const f = fake()
    await setOther('webqa001', 'android', true)
    await setOther('webqa001', 'ios', true)
    const nothing = async (fix: string): Promise<void> => {
      const file = join(home, 'qa', 'devices.json')
      // As it is written: it is not even touched.
      writeFileSync(file, JSON.stringify(devices()))
      const [splits, had] = [f.splits.length, readFileSync(file, 'utf8')]
      expect(await launchQa('webqa001', f.run)).toMatchObject({ problem: { fix } })
      expect([f.splits.length, readFileSync(file, 'utf8'), existsSync(join(home, 'qa', 'webqa001.live'))]).toEqual([splits, had, false])
    }
    // Every iPhone is another work's: the Android is not kept, and «Ver el otro QA» opens that work.
    await launchQa('iosqa001', f.run)
    await launchQa('iosqa002', f.run)
    await nothing('open-workspace')
    expect(await runFix('webqa001', 'open-workspace', { run: f.run, open: async () => undefined })).toEqual({ ok: true, open: 'iosqa001' })
    expect(await launchQa('webqa001', f.run)).toMatchObject({ problem: { what: 'Todos los simuladores están ocupados por otro QA', detail: 'iPhone 17 lo usa feat/iosqa001' } })
    // A target without phones misses none.
    seed(rec('webqa001', project({ 'package.json': pkg({ scripts: ['dev'] }) }), 'web'), rec('iosqa002', ios(), 'ios'), rec('andqa001', android()), rec('pageqa01', project({ 'package.json': pkg({ scripts: ['dev'] }) }), 'page'), rec('noneqa01', project({ 'README.md': 'x' }), 'none'))
    expect([await deviceHolder('pageqa01', f.run), await deviceHolder('noneqa01', f.run)]).toEqual([null, null])
    // The work that has it may be gone from the list with its QA still open.
    expect(await launchQa('webqa001', f.run)).toMatchObject({ problem: { detail: 'iPhone 17 lo usa iosqa001' } })
    // An Android of another work is not in the way while there is a free one.
    f.avds = 'Pixel_7\nPixel_8\n'
    await launchQa('andqa001', f.run)
    expect(devices()).toMatchObject({ Pixel_7: 'andqa001' })
    await nothing('open-workspace')
    expect(await runFix('webqa001', 'open-workspace', { run: f.run, open: async () => undefined })).toEqual({ ok: true, open: 'iosqa001' })
    // What is missing is said before what is taken, Android first.
    f.missing = new Set(['xcrun'])
    await nothing('update-xcode')
    f.avds = ''
    await nothing('create-avd')
    // Without them, it is the QA of always.
    await setOther('webqa001', 'android', false)
    await setOther('webqa001', 'ios', false)
    expect(await launchQa('webqa001', f.run)).toEqual({ ok: true })
    expect(promptOf(f.splits.at(-1)!)).not.toContain('a la vez')
  })

  it('live qa starts one scoped agent with its tools', async () => {
    const web = project({ 'package.json': pkg({ scripts: ['dev'] }), 'pnpm-lock.yaml': '', '.agents/changes/add-cart/proposal.md': '# add-cart' })
    const mono = project({ 'apps/web/package.json': pkg({ scripts: ['dev'] }), 'apps/mobile/settings.gradle': '', 'apps/mobile/app/src/main/AndroidManifest.xml': '<manifest/>' })
    seed(rec('webqa001', web), rec('andqa001', android()), rec('iosqa001', ios()), rec('monqa001', mono, 'mono'))
    const f = fake()
    const qa = join(home, 'qa')
    const mcpFile = join(qa, 'webqa001.mcp.json')
    const shots = join(qa, 'webqa001')

    // Case: chrome, the first target: Playwright on Chrome; the split with claude and the prompt; two presses at once start one.
    const both = await Promise.all([launchQa('webqa001', f.run), launchQa('webqa001', f.run)])
    expect(both.filter((r) => 'ok' in r)).toHaveLength(1)
    expect(both.filter((r) => 'error' in r)).toHaveLength(1)
    expect(mcpOf('webqa001')).toEqual(playwright('chrome', shots))
    expect(readFileSync(mcpFile, 'utf8')).toMatch(/\n\}\n$/)
    expect(existsSync(shots)).toBe(true)
    expect(f.splits).toHaveLength(1)
    const split = f.splits[0]!
    const at = split.indexOf('#{pane_id}') + 1
    expect(split.slice(0, at)).toEqual(['split-window', '-h', '-t', '=atril-webqa001:', '-c', web, '-P', '-F', '#{pane_id}'])
    const argv = split.slice(at)
    const prompt = promptOf(split)
    expect(argv).toEqual(['claude', '--plugin-dir', join(resourcesDir(), 'libretto'), '--mcp-config', mcpFile, '--strict-mcp-config', prompt])
    for (const part of ['Chrome', 'pnpm run dev', join(web, '.agents', 'changes', 'add-cart', 'proposal.md'), shots]) expect(prompt).toContain(part)
    expect(readFileSync(join(qa, 'webqa001.pane'), 'utf8').trim()).toBe('%41')
    expect(await qaLive('webqa001', f.run)).toBe(true)

    // Case: a second press while the pane lives is refused.
    expect(await launchQa('webqa001', f.run)).toHaveProperty('error')
    expect(f.splits).toHaveLength(1)

    // Case: a pane closed by hand is noticed on the next query; safari, by its key: Playwright on WebKit.
    f.panes = f.panes.filter((p) => p !== '%41')
    expect(await qaLive('webqa001', f.run)).toBe(false)
    expect(await launchQa('webqa001', f.run, undefined, 'safari:')).toEqual({ ok: true })
    expect(mcpOf('webqa001')).toEqual(playwright('webkit', shots))
    expect(promptOf(f.splits[1]!)).toContain('Safari')

    // Case: «Detener QA» kills only that pane; the MCP file and the screenshots stay.
    writeFileSync(join(shots, 'a.png'), 'png')
    expect(await stopQa('webqa001', f.run)).toEqual({ ok: true })
    expect(f.kills).toEqual(['%42'])
    expect(await qaLive('webqa001', f.run)).toBe(false)
    expect(existsSync(mcpFile)).toBe(true)
    expect(existsSync(join(shots, 'a.png'))).toBe(true)
    expect(f.panes).toContain('%1')

    // Case: android, mobile-mcp, and the reserved device named in the prompt.
    expect(await launchQa('andqa001', f.run)).toEqual({ ok: true })
    expect(mcpOf('andqa001')).toEqual({ mcpServers: { 'mobile-mcp': mobile('andqa001') } })
    for (const part of ['Android', './gradlew installDebug', 'Pixel_8', 'emulator -avd Pixel_8', join(qa, 'andqa001')]) expect(promptOf(f.splits.at(-1)!)).toContain(part)

    // Case: ios, Xcode's own MCP and mobile-mcp, and the reserved simulator.
    expect(await launchQa('iosqa001', f.run)).toEqual({ ok: true })
    expect(mcpOf('iosqa001')).toEqual({ mcpServers: { xcode: { command: 'xcrun', args: ['mcpbridge'] }, 'mobile-mcp': mobile('iosqa001') } })
    for (const part of ['iOS', 'xcodebuild', 'iPhone 17', 'xcrun simctl boot UDID-17', 'mobile-mcp y el MCP de Xcode', 'dos minutos']) expect(promptOf(f.splits.at(-1)!)).toContain(part)
    for (const other of f.splits.slice(0, -1)) expect(promptOf(other)).not.toMatch(/dos minutos|Xcode/)
    // Not finding it can take long, and the QA works without it.
    expect(f.bridgeMs).toBe(5000)
    // Case: an Xcode without its MCP: mobile-mcp alone, and the prompt names nothing else.
    expect(await stopQa('iosqa001', f.run)).toEqual({ ok: true })
    f.missing = new Set(['mcpbridge'])
    expect(await launchQa('iosqa001', f.run)).toEqual({ ok: true })
    expect(mcpOf('iosqa001')).toEqual({ mcpServers: { 'mobile-mcp': mobile('iosqa001') } })
    expect(promptOf(f.splits.at(-1)!)).toContain('dos minutos')
    expect(promptOf(f.splits.at(-1)!)).not.toContain('MCP de Xcode')
    expect(promptOf(f.splits.at(-1)!)).toContain(' con mobile-mcp.')
    f.missing = new Set()

    // Case: «Detener QA» frees the device.
    expect(devices()).toEqual({ Pixel_8: 'andqa001', 'UDID-17': 'iosqa001' })
    expect(await stopQa('andqa001', f.run)).toEqual({ ok: true })
    expect(devices()).toEqual({ 'UDID-17': 'iosqa001' })

    // Case: the agent starts in the target's folder.
    expect(await launchQa('monqa001', f.run, undefined, 'chrome:apps/web')).toEqual({ ok: true })
    expect(f.splits.at(-1)!.slice(4, 6)).toEqual(['-c', join(mono, 'apps/web')])
    expect(await launchQa('monqa001', f.run, undefined, 'ios:nowhere')).toHaveProperty('error')

    // Case: with no open change the prompt names the branch and its base.
    const noChange = project({ 'package.json': pkg({ scripts: ['start'] }) })
    seed(rec('nchqa001', noChange))
    expect(await launchQa('nchqa001', f.run)).toEqual({ ok: true })
    for (const part of ['feat/nchqa001', 'abc123', 'npm run start']) expect(promptOf(f.splits.at(-1)!)).toContain(part)
  })

  it('each live qa gets its own device', async () => {
    seed(rec('dev00001', android()), rec('dev00002', android()), rec('dev00003', android()), rec('dev00004', android()), rec('ios00001', ios()), rec('ios00002', ios()))
    const f = fake()
    // An Android 8.1 cannot be pressed: it is never the first, nor the last one left. One that does not say counts.
    const avd = mkdtempSync(join(tmpdir(), 'atril-avd-'))
    process.env['ANDROID_AVD_HOME'] = avd
    writeFileSync(join(avd, 'Nexus_5.ini'), 'path=/x\ntarget=android-27\n')
    writeFileSync(join(avd, 'Pixel_8.ini'), 'path=/x\ntarget=android-28\n')
    writeFileSync(join(avd, 'Pixel_9.ini'), 'path=/x\n')
    f.avds = 'Nexus_5\nPixel_8\nPixel_9\n'
    const deviceIn = (): string => promptOf(f.splits.at(-1)!)

    // The first free device of the person's list, written down for the workspace.
    expect(await launchQa('dev00001', f.run)).toEqual({ ok: true })
    expect(deviceIn()).toContain('emulator -avd Pixel_8')
    expect(await launchQa('dev00002', f.run)).toEqual({ ok: true })
    expect(deviceIn()).toContain('emulator -avd Pixel_9')
    expect(deviceIn()).not.toContain('Pixel_8')
    expect(devices()).toEqual({ Pixel_8: 'dev00001', Pixel_9: 'dev00002' })

    // A hold whose pane no longer lives counts as free.
    f.panes = f.panes.filter((p) => p !== '%42')
    expect(await launchQa('dev00003', f.run)).toEqual({ ok: true })
    expect(deviceIn()).toContain('emulator -avd Pixel_9')
    expect(devices()).toEqual({ Pixel_8: 'dev00001', Pixel_9: 'dev00003' })

    // Every device held by a live QA: nothing starts.
    const splits = f.splits.length
    expect(await launchQa('dev00004', f.run)).toHaveProperty('error')
    expect(f.splits).toHaveLength(splits)

    rmSync(avd, { recursive: true })

    // iPhone simulators only, by udid.
    expect(await launchQa('ios00001', f.run)).toEqual({ ok: true })
    expect(deviceIn()).toContain('xcrun simctl boot UDID-17')
    expect(await launchQa('ios00002', f.run)).toEqual({ ok: true })
    expect(deviceIn()).toContain('xcrun simctl boot UDID-17P')

    // Two workspaces launching at once with one free device: one gets it, the other is told every device is held.
    await stopQa('dev00001', f.run)
    await stopQa('dev00003', f.run)
    f.avds = 'Pixel_8\n'
    const race = await Promise.all([launchQa('dev00002', f.run), launchQa('dev00004', f.run)])
    expect(race.filter((r) => 'ok' in r)).toHaveLength(1)
    const lost = race.find((r) => 'error' in r)!
    expect('error' in lost && lost.error).toBe('Todos los emuladores están ocupados por otro QA')
    const winner = race[0] && 'ok' in race[0] ? 'dev00002' : 'dev00004'
    expect(devices()).toEqual({ Pixel_8: winner, 'UDID-17': 'ios00001', 'UDID-17P': 'ios00002' })

    // An emulator that is only in the SDK's folder is asked there, by a launch and by «Ver el otro QA».
    const sdk = [process.env['ANDROID_HOME'], mkdtempSync(join(tmpdir(), 'atril-sdk-'))]
    for (const sub of ['platform-tools', 'emulator']) mkdirSync(join(sdk[1]!, sub))
    for (const file of ['platform-tools/adb', 'emulator/emulator']) writeFileSync(join(sdk[1]!, file), '')
    process.env['ANDROID_HOME'] = sdk[1]
    f.missing = new Set(['adb', 'emulator'])
    try {
      expect(await launchQa('dev00001', f.run)).toMatchObject({ problem: { fix: 'open-workspace' } })
      expect(await runFix('dev00001', 'open-workspace', { run: f.run, open: async () => undefined })).toEqual({ ok: true, open: winner })
    } finally {
      if (sdk[0]) process.env['ANDROID_HOME'] = sdk[0]
      else delete process.env['ANDROID_HOME']
    }
    f.missing = new Set()

    // A browser QA frees whatever device its workspace still held from an earlier mobile run.
    const web = rec('web00001', project({ 'package.json': pkg({ scripts: ['dev'] }) }))
    seed(rec('dev00002', android()), rec('dev00004', android()), rec('ios00001', ios()), rec('ios00002', ios()), web)
    writeFileSync(join(home, 'qa', 'devices.json'), JSON.stringify({ ...(devices() as Record<string, string>), Pixel_8: 'web00001' }))
    expect(await launchQa('web00001', f.run)).toEqual({ ok: true })
    expect(devices()).not.toHaveProperty('Pixel_8')
  })
  it('every launch problem comes with its fix', async () => {
    // No SDK anywhere: this machine's own ~/Library/Android/sdk must not count.
    const realHome = process.env['HOME']
    process.env['HOME'] = mkdtempSync(join(tmpdir(), 'atril-nohome-'))
    const sdkEnv = [process.env['ANDROID_HOME'], process.env['ANDROID_SDK_ROOT']]
    delete process.env['ANDROID_HOME']
    delete process.env['ANDROID_SDK_ROOT']
    delete process.env['ANDROID_AVD_HOME']
    try {
      seed(rec('prb00001', project({ 'README.md': 'x' })), rec('prb00002', android()), rec('prb00003', ios()), rec('prb00004', android()), rec('prb00005', project({ 'package.json': pkg({ scripts: ['dev'] }) })))
      const f = fake()
      const problem = async (id: string): Promise<unknown> => {
        const r = await launchQa(id, f.run)
        expect(r).toHaveProperty('error')
        return 'problem' in r ? r.problem : null
      }
      const PICK = 'Busqué package.json con dev, start o preview, app.json de Expo, pubspec.yaml, settings.gradle, .xcodeproj o Package.swift, en la raíz y dos niveles'

      // No target: «Elegir a mano», which the window handles alone.
      expect(await problem('prb00001')).toEqual({ what: 'No sé cómo abrir este proyecto', cant: 'No puedes probarlo en vivo hasta que elijas cómo abrirlo', fix: 'pick-manual', detail: PICK })

      // No node comes first, and every missing tool is named in the detail.
      f.missing = new Set(['node', 'adb', 'emulator'])
      expect(await problem('prb00002')).toEqual({ what: 'Falta Node', cant: 'No puedes probar en vivo: las herramientas de QA corren con Node', fix: 'install-node', detail: 'Falta: node, adb, emulator' })
      f.missing = new Set(['node'])
      expect(await problem('prb00005')).toMatchObject({ fix: 'install-node', detail: 'Falta: node' })

      // Android: no adb or emulator, then no AVD.
      f.missing = new Set(['emulator'])
      expect(await problem('prb00002')).toEqual({ what: 'Falta el SDK de Android', cant: 'No puedes probar en Android', fix: 'install-android-studio', detail: 'Falta: emulator' })
      // Not on PATH but in an SDK folder: ANDROID_HOME, ANDROID_SDK_ROOT, then ~/Library/Android/sdk, by full path.
      const sdk = (root: string, sub: string): string => {
        mkdirSync(join(root, sub, '..'), { recursive: true })
        writeFileSync(join(root, sub), '')
        return root
      }
      f.missing = new Set(['adb', 'emulator'])
      process.env['ANDROID_HOME'] = sdk(mkdtempSync(join(tmpdir(), 'atril-sdk-')), 'platform-tools/adb')
      expect(await problem('prb00002')).toMatchObject({ detail: 'Falta: emulator' })
      delete process.env['ANDROID_HOME']
      process.env['ANDROID_SDK_ROOT'] = sdk(mkdtempSync(join(tmpdir(), 'atril-sdk-')), 'platform-tools/adb')
      expect(await problem('prb00002')).toMatchObject({ detail: 'Falta: emulator' })
      delete process.env['ANDROID_SDK_ROOT']
      sdk(join(process.env['HOME']!, 'Library', 'Android', 'sdk'), 'platform-tools/adb')
      expect(await problem('prb00002')).toMatchObject({ detail: 'Falta: emulator' })
      rmSync(join(process.env['HOME']!, 'Library'), { recursive: true })
      f.missing = new Set()
      f.avds = ''
      expect(await problem('prb00002')).toEqual({ what: 'No tienes ningún emulador de Android', cant: 'No puedes probar en Android hasta que crees uno', fix: 'create-avd', detail: 'emulator -list-avds no devolvió ninguno' })

      // Only emulators that cannot be pressed: the same fix, and their names.
      const avd = join(process.env['HOME']!, '.android', 'avd')
      mkdirSync(avd, { recursive: true })
      writeFileSync(join(avd, 'Nexus_5.ini'), 'path=/x\ntarget=android-27\n')
      writeFileSync(join(avd, 'Nexus_4.ini'), 'target=android-22\n')
      f.avds = 'Nexus_5\nNexus_4\n'
      expect(await problem('prb00002')).toEqual({ what: 'Tus emuladores de Android son demasiado antiguos', cant: 'No puedes probar en Android hasta que crees uno', fix: 'create-avd', detail: 'Nexus_5, Nexus_4: Android 8.1 o anterior, donde no se puede pulsar nada' })
      rmSync(join(process.env['HOME']!, '.android'), { recursive: true })

      // iOS: no xcrun, then no iPhone simulator.
      f.missing = new Set(['xcrun'])
      expect(await problem('prb00003')).toEqual({ what: 'Falta Xcode', cant: 'No puedes probar en iOS sin él', fix: 'update-xcode', detail: 'Falta: xcrun' })
      // Only the Command Line Tools: `xcrun` answers and there is no Xcode to open.
      f.missing = new Set(['simctl'])
      expect(await problem('prb00003')).toMatchObject({ what: 'Falta Xcode', fix: 'update-xcode' })
      f.missing = new Set()
      f.sims = JSON.stringify({ devices: { 'com.apple.CoreSimulator.SimRuntime.iOS-26-0': [{ name: 'iPad Air', udid: 'IPAD-2' }] } })
      expect(await problem('prb00003')).toEqual({ what: 'No hay ningún simulador de iPhone', cant: 'No puedes probar en iOS hasta que tengas uno', fix: 'open-xcode', detail: 'xcrun simctl list devices available no trajo ningún iPhone' })

      // Every device held: «Ver el otro QA».
      f.avds = 'Pixel_8\n'
      expect(await launchQa('prb00004', f.run)).toEqual({ ok: true })
      expect(await problem('prb00002')).toEqual({ what: 'Todos los emuladores están ocupados por otro QA', cant: 'No puedes probar este trabajo hasta que otro QA termine', fix: 'open-workspace', detail: 'Pixel_8 lo usa feat/prb00004' })

      // A chosen target whose folder is not in this worktree: «Elegir a mano», never tmux's own error.
      writeFileSync(join(home, 'qa-targets.json'), JSON.stringify({ gone: { chosen: 'chrome:apps/gone', manual: [{ key: 'chrome:apps/gone', platform: 'chrome', dir: 'apps/gone', command: 'pnpm dev', why: 'Lo elegiste a mano', source: 'manual' }] } }))
      seed(rec('prb00001', project({ 'README.md': 'x' })), rec('prb00002', android()), rec('prb00003', ios()), rec('prb00004', android()), rec('prb00005', project({ 'package.json': pkg({ scripts: ['dev'] }) })), rec('prb00006', project({ 'README.md': 'x' }), 'gone'))
      expect(await problem('prb00006')).toEqual({ what: 'La carpeta apps/gone no existe en este trabajo', cant: 'No puedes probarlo en vivo hasta que elijas cómo abrirlo', fix: 'pick-manual', detail: expect.stringMatching(/\/apps\/gone$/) as string })

      // Nothing started for any problem: the one split is prb00004's.
      expect(f.splits).toHaveLength(1)
      expect(existsSync(join(home, 'qa', 'prb00002.mcp.json'))).toBe(false)

      // The fixes: main knows each name and does the fixed thing; the window only sends the name.
      const opened: string[] = []
      const deps = { run: f.run, open: async (url: string) => void opened.push(url) }
      const terminal = (): string[] => f.calls.filter((c) => c[0] === 'osascript').map((c) => c.at(-1)!)
      expect(await runFix('prb00002', 'install-node', deps)).toEqual({ ok: true })
      expect(terminal().at(-1)).toBe('tell application "Terminal" to do script "brew install node"')
      expect(await runFix('prb00002', 'create-avd', deps)).toEqual({ ok: true })
      expect(terminal().at(-1)).toBe(
        'tell application "Terminal" to do script "sdkmanager \\"system-images;android-35;google_apis;arm64-v8a\\" && avdmanager create avd -n Pixel_8_API_35 -k \\"system-images;android-35;google_apis;arm64-v8a\\" -d pixel_8"'
      )
      expect(await runFix('prb00002', 'install-android-studio', deps)).toEqual({ ok: true })
      expect(await runFix('prb00003', 'update-xcode', deps)).toEqual({ ok: true })
      expect(opened).toEqual(['https://developer.android.com/studio', 'macappstore://apps.apple.com/app/id497799835'])
      expect(await runFix('prb00003', 'open-xcode', deps)).toEqual({ ok: true })
      expect(f.calls.at(-1)).toEqual(['open', '-a', 'Xcode'])
      expect(await runFix('prb00002', 'open-workspace', deps)).toEqual({ ok: true, open: 'prb00004' })
      // A QA of before still holding an old one is not the one in the way.
      mkdirSync(avd, { recursive: true })
      writeFileSync(join(avd, 'Nexus_5.ini'), 'target=android-27\n')
      f.avds = 'Nexus_5\nPixel_8\n'
      const held = join(home, 'qa', 'devices.json')
      writeFileSync(held, JSON.stringify({ Nexus_5: 'prb00005', Pixel_8: 'prb00004' }))
      writeFileSync(join(home, 'qa', 'prb00005.pane'), readFileSync(join(home, 'qa', 'prb00004.pane'), 'utf8'))
      expect(await runFix('prb00002', 'open-workspace', deps)).toEqual({ ok: true, open: 'prb00004' })

      // No emulator to ask: nobody holds what cannot be listed.
      f.missing = new Set(['emulator'])
      expect(await runFix('prb00002', 'open-workspace', deps)).toHaveProperty('error')
      f.missing = new Set()

      // A name main does not know is refused, «Elegir a mano» included, and so is a workspace that is not there.
      const calls = f.calls.length
      for (const name of ['pick-manual', 'rm -rf /', 'https://evil.example', '', 42, null]) expect(await runFix('prb00002', name, deps)).toHaveProperty('error')
      expect(await runFix('nobody00', 'install-node', deps)).toHaveProperty('error')
      expect(f.calls).toHaveLength(calls)
      expect(opened).toHaveLength(2)
    } finally {
      process.env['HOME'] = realHome
      if (sdkEnv[0]) process.env['ANDROID_HOME'] = sdkEnv[0]
      if (sdkEnv[1]) process.env['ANDROID_SDK_ROOT'] = sdkEnv[1]
    }
  })
  it('qa status sends the newest screenshots as data urls', async () => {
    const web = project({ 'package.json': pkg({ scripts: ['dev'] }) })
    const plain = project({})
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec('stqa0001', web), rec('stqa0002', plain)] }))
    const none: Runner = async () => ({ code: 1, stdout: '', stderr: '' })
    expect(await qaStatus('stqa0002', none)).toEqual({ target: null, live: false, shots: [] })
    expect(await qaStatus('nobody00', none)).toBeNull()

    const dir = join(home, 'qa', 'stqa0001')
    mkdirSync(dir, { recursive: true })
    for (let i = 0; i < 14; i++) {
      writeFileSync(join(dir, `s${i}.png`), `png${i}`)
      utimesSync(join(dir, `s${i}.png`), 1000 + i, 1000 + i)
    }
    writeFileSync(join(dir, 'big.png'), Buffer.alloc(2 * 1024 * 1024 + 1))
    utimesSync(join(dir, 'big.png'), 5000, 5000)
    writeFileSync(join(dir, 'notes.txt'), 'x')
    symlinkSync(join(web, 'package.json'), join(dir, 'link.png'))

    const s = await qaStatus('stqa0001', none)
    expect(s?.target?.key).toBe('chrome:')
    expect(s?.live).toBe(false)
    expect(s?.shots.map((x) => x.name)).toEqual(['s13.png', 's12.png', 's11.png', 's10.png', 's9.png', 's8.png', 's7.png', 's6.png', 's5.png', 's4.png', 's3.png', 's2.png'])
    expect(s?.shots[0]?.src).toBe(`data:image/png;base64,${Buffer.from('png13').toString('base64')}`)
  })
})
