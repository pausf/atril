import { app, BrowserWindow, clipboard, dialog, ipcMain, Notification, powerMonitor, protocol, safeStorage, shell } from 'electron'
import { effortError, librettoDir, MODELS, writeHooksFile } from './agent'
import { cdpConfig, guardCdp, LAUNCH_QUERY, verifyOwnTarget, withLaunch } from './cdp'
import { createActivity } from './activity'
import { createAway } from './away'
import { createSubagents } from './subagents'
import { serveChat } from './chat'
import { serveKeys } from './keys'
import { serveLinks } from './links'
import { claimTrials, serveTrials } from './trial'
import { serveOut } from './out'
import { serveCode } from './code'
import { serveBack } from './checkpoint'
import { createCost } from './cost'
import { readHistory } from './history'
import { serveAnswers } from './answers'
import { serveSpend } from './spend'
import { startAutomations } from './automations-start'
import { startBots } from './bots'
import { serveTune, spentShares } from './tune'
import { servePodChange } from './podchange'
import { servePods } from './pods'
import { startPodWatch } from './podwatch'
import { serveDictation } from './dictation/serve'
import { heard, serveDoor } from './mcp/door'
import { network } from './phone/network'
import { servePhones } from './phone/server'
import phonePage, { icon } from 'virtual:phone-page'
import { createQaAsk, testOn } from './qa-ask'
import { serveQa } from './qa-ipc'
import { smallPicture } from './small-picture'
import { createQaDone, qaBug } from './qa-report'
import { runFix } from './qa-fix'
import { createNotices, NOTIFY_DEFAULTS, patchNotifySettings, readNotifySettings, unread, workName } from './notices'
import { agentState, createStatus, leftWait, optionCount, pauseAgent, replyFromNotice, replyToAgent, resumeAgent, compactAgent } from './status'
import { getLang, setLang, t } from './lang'
import { resolveLang } from '../preload/i18n'
import { readDocs, saveDoc } from './flow/document'
import { FORGES, forgeSettings, type ForgeId } from './credentials/forge'
import { serveCreate } from './forge/create'
import { serveOpenProject } from './open-project'
import { createForgeGuards } from './forge/guards'
import { listMrs } from './forge/mrs'
import { createLenses } from './forge/lenses'
import { createOpenMr, workOfNotice, type MrEntry } from './forge/openmr'
import { createOutcome } from './forge/outcome'
import { createQueue, createScorer } from './forge/scores'
import { createSuggest } from './forge/suggest'
import { createActs, serveTalk } from './forge/talk'
import { createThreads } from './forge/threads'
import { createPage } from './forge/page'
import { createMerge } from './forge/merge'
import { createQaPublish } from './qa-publish'
import { ocrText } from './qa-pictures'
import { createQaHosting, splice } from './forge/qa-hosting'
import { createProofCheck } from './flow/proof'
import { forgetPlans } from './flow/boxes'
import { closeQuiet } from './flow/quiet'
import { serveRadar } from './radar'
import { changeFolders } from './flow/stage'
import { nextUp } from './nextup'
import { readFile, writeFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import { basename, join } from 'node:path'
import { createSecretStore, openKeychain } from './credentials/store'
import { installCrashHooks } from './crash/hooks'
import { createCrash, OFFICIAL_REPO } from './crash/send'
import { jiraSettings, readJira } from './credentials/jira'
import { searchBoards } from './credentials/boards'
import type { JiraCreds } from './credentials/check'
import { doctor, inTerminal, installTool } from './doctor'
import { createDiagnostics } from './diagnostics'
import { createReport } from './flow/report'
import { serveJira } from './flow/comment'
import type { Notice, NotifyPatch, NotifyPermission, NotifyType, Mode, MrDraftsResult, MrLists, MrPage, MrReply, MrScoreState, UiState, Agent, AgentState, Effort, InboxResult, Model, NextItem, QaBugRequest, QaLaunchResult, QuickAnswer } from '../preload/api'
import { readInbox } from './jira/inbox'
import { fakeInbox } from './jira/fake'
import { fakeMrs, fakeNotices, fakeScores, fakeThreads, fakeSubagents, fakeSubagentLog, fakeDrafts, fakePage } from './snapshot-samples'
import { servePlaces } from './jira/place'
import { createSplitter, serveSplit } from './jira/split'
import { finishedBy, markStacks } from './jira/stack'
import { serveStart } from './jira/start'
import { registerSkills } from './skills/ipc'
import { harnessGet, openDoc } from './repoharness'
import { addRepoByPath, listRepos, readRepos, registerRepo, relocateRepo, removeRepo, repoHealth, setCarry, setOverride, suggestCarry } from './repos'
import { createRefiner } from './refine'
import { orProblem, revealState } from './state'
import { dropIdea, editIdea, ideaToJira, librettoCounts, librettoStateFor, queueIdea, readLessons, startQueued, startRetro, initLibretto } from './libretto'
import * as pty from './pty'
import { loginPath, withBundledLibretto } from './login-path'
import { checkSpecs, revealablePath } from './speccheck'
import { run } from './run'
import { createMrPoll } from './mrpoll'
import { createQuotaWatch, createUsage } from './usage'
import { atStop, waitWithStop } from './stop'
import { createClosing } from './cleanup'
import { listWorkspaces, listWorkspacesOrNone, readRecordsOrNone, openWorktree, flowWorkspace, forgetWorkspace, reopenWorkspace, terminalAt, markMergedFrom, codeOf, panelBoxDiff, panelBoxes, workBase } from './workspaces'
import { serveTrees } from './worktrees'
import { createFlowHub } from './flow/watch'
import { redGreen } from './flow/redgreen'
import { installMenu } from './menu'
import { createNotifier, parseNcprefs } from './notify'
import { patchUi, readUi } from './ui'
import { atrilHome, userHome } from './paths'

// Dev-only evidence hooks (screenshots for review). A packaged app ignores them all, so no
// environment variable can swap real data for fake data in front of the person.
const SNAPSHOT = app.isPackaged ? undefined : process.env['ATRIL_SNAPSHOT']
// Dev-only: ATRIL_CDP_PORT lets a session drive the real window with Playwright, but only with the
// launcher's ATRIL_LAUNCH_TOKEN, and cdpGate() below refuses to start if the port is not ours (issue #13).
const CDP = cdpConfig({ packaged: app.isPackaged, env: process.env })
if (CDP && 'error' in CDP) {
  process.stderr.write(`atril: ${CDP.error}\n`)
  app.exit(1)
} else if (CDP) app.commandLine.appendSwitch('remote-debugging-port', String(CDP.port))

// True until the first real window exists: closing cdpGate's probe must not fire window-all-closed's quit.
let starting = true

// ponytail: a hidden probe window so the guard runs before the rest of startup; a textual order test is the ceiling, a lint rule if it ever drifts
async function cdpGate(): Promise<void> {
  if (!CDP || 'error' in CDP) return
  const { port, token } = CDP
  const probe = new BrowserWindow({ show: false, width: 1, height: 1 })
  await probe.loadURL(withLaunch('about:blank', token))
  let refused = false
  await guardCdp({ verify: () => verifyOwnTarget(port, token), attempts: 10, delayMs: 150, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), port, err: (line) => process.stderr.write(line), exit: (code) => { refused = true; app.exit(code) } })
  if (refused) await new Promise<never>(() => {})
  probe.destroy()
}

// ponytail: dev-only, ATRIL_FAKE_QA_FORGE=1 drives «Publicar en la MR» in the real app against an in-memory forge:
// every work has MR 41, and what would reach the forge is written to $ATRIL_HOME/fake-mr.md. OCR and the checks stay real.
const FAKE_QA_FORGE = !app.isPackaged && process.env['ATRIL_FAKE_QA_FORGE'] === '1'
function fakeQaForge() {
  const url = 'https://github.com/acme/shop-web/pull/41'
  const mr = { forge: 'github' as const, ref: '/repos/acme/shop-web/pulls/41' }
  const file = (): string => join(atrilHome(), 'fake-mr.md')
  const read = async (): Promise<string> => readFile(file(), 'utf8').catch(() => 'Adds the province holiday calendar.')
  const lists = async (): Promise<MrLists> => ({
    connected: ['github'],
    mine: (await readRecordsOrNone()).map((r) => ({ forge: 'github' as const, url, title: 'Holiday calendar', project: 'acme/shop-web', author: 'you', updatedAt: '2026-11-26T10:00:00Z', branch: r.branch })),
    review: [],
    following: [],
    more: { mine: [], review: [], following: [] },
    errors: []
  })
  return {
    last: () => null,
    list: lists,
    target: (u: string) => (u === url ? mr : undefined),
    post: async (_u: string, body: string) => (await writeFile(file(), `${await read()}\n\n---\nCOMMENT\n${body}`), { comment: { id: '1', author: 'you', body, at: '', mine: true } }) as unknown as MrReply,
    hosting: {
      readMr: async (m: { ref: string }) => (m.ref === mr.ref ? { description: await read(), target: 'main', merged: false } : { description: '', target: 'main', merged: true }),
      host: async (_m: unknown, pics: Array<{ name: string }>) => Object.fromEntries(pics.map((p) => [p.name, `https://github.com/acme/shop-web/blob/fake/qa/${p.name}?raw=true`])),
      replaceBlock: async (_m: unknown, _e: string | null, block: string) => (await writeFile(file(), splice(await read(), block)), { ok: true as const })
    }
  }
}

function createWindow(): void {
  starting = false
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 640,
    title: 'Atril',
    backgroundColor: '#fbfbfd',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 12 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  // No navigation away and no new windows: the app never loads remote content.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  const launch = CDP && !('error' in CDP) ? CDP.token : undefined
  if (devUrl) void win.loadURL(launch ? withLaunch(devUrl, launch) : devUrl)
  else void win.loadFile(join(__dirname, '../renderer/index.html'), launch ? { query: { [LAUNCH_QUERY]: launch } } : undefined)

  // ponytail: dev-only hook so a session can see the render. ATRIL_SNAPSHOT=/abs/path.png
  // captures the page once doctor has rendered, writes the PNG and quits.
  const snapshot = SNAPSHOT
  if (snapshot) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const image = await win.webContents.capturePage()
        await writeFile(snapshot, image.toPNG())
        app.quit()
      }, Number(process.env['ATRIL_SNAPSHOT_DELAY_MS']) || 4000)
    })
  }
}

const secretStore = createSecretStore({
  isAvailable: () => safeStorage.isEncryptionAvailable(),
  encrypt: (s) => safeStorage.encryptString(s),
  decrypt: (b) => safeStorage.decryptString(b)
})

// crash R5: hooked before ready so an early failure waits for the gates instead of being lost.
const crash = createCrash({
  store: secretStore,
  fetch,
  now: Date.now,
  home: app.getPath('home'),
  versions: { atril: app.getVersion(), electron: process.versions.electron ?? '', macos: process.getSystemVersion() }
})
installCrashHooks({ proc: process, app, ipc: ipcMain, isOwnWindow: (s) => BrowserWindow.getAllWindows().some((w) => w.webContents === s), crash })

claimTrials(protocol)
app.whenReady().then(async () => {
  await cdpGate()
  const handlers = heard(ipcMain)
  // W128: before the doctor or any agent spawns anything.
  process.env['PATH'] = withBundledLibretto(await loginPath(run), join(librettoDir(), 'bin'))
  // Packaged builds take build/icon.icns from the bundle; in dev the Dock needs telling.
  if (!app.isPackaged) app.dock?.setIcon(join(__dirname, '../../build/icon.png'))
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=doctor photographs two missing tools with the list open.
  ipcMain.handle('atril:doctor', () =>
    SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'doctor'
      ? doctor(async (cmd) => (cmd === 'tmux' || cmd === 'jira' ? { code: 127, stdout: '', stderr: `${cmd}: command not found` } : { code: 0, stdout: `${cmd} 1.0`, stderr: '' }))
      : doctor(run)
  )
  ipcMain.handle('atril:doctor:install', (_e, tool: unknown) => installTool(tool, run))
  ipcMain.handle('atril:harness:get', (_e, id: unknown) => harnessGet(id, { readRepos, health: (path) => repoHealth(path, run) }))
  ipcMain.handle('atril:harness:doc', (_e, id: unknown) => openDoc(id, (url) => void shell.openExternal(url)))
  ipcMain.handle('atril:repos:list', () => listRepos(run))
  const pickRepo = async (): Promise<string | null> => (await dialog.showOpenDialog({ properties: ['openDirectory'] })).filePaths[0] ?? null
  ipcMain.handle('atril:repos:add', async () => {
    const path = await pickRepo()
    return path && { ...(await registerRepo(path, run)), path }
  })
  ipcMain.handle('atril:repos:addWithId', (_e, path: string, id: string) => registerRepo(path, run, { id }))
  ipcMain.handle('atril:repos:addPath', (_e, text: unknown) => addRepoByPath(text, run))
  ipcMain.handle('atril:repos:setOverride', async (_e, id: string, mode: Mode | null) => {
    const problem = await setOverride(id, mode)
    return problem ? { problem } : listRepos(run)
  })
  // W480: the list is untrusted until setCarry has checked every entry.
  ipcMain.handle('atril:repos:setCarry', async (_e, id: unknown, files: unknown) => {
    const r = await setCarry(String(id), files)
    return 'ok' in r ? listRepos(run) : 'fix' in r ? { problem: r } : r
  })
  ipcMain.handle('atril:repos:carrySuggest', (_e, id: unknown) => suggestCarry(String(id), run))
  // The window sends an id only: main opens the picker (W158).
  ipcMain.handle('atril:repos:remove', (_e, id: unknown) => removeRepo(String(id)))
  ipcMain.handle('atril:repos:relocate', (_e, id: unknown) => relocateRepo(String(id), pickRepo, run))
  ipcMain.handle('atril:state:reveal', (_e, file: unknown) => revealState(file, (path) => shell.showItemInFolder(path)))
  const jiraCreds = jiraSettings(secretStore)
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=settings-board photographs the Jira card with a picked board.
  ipcMain.handle('atril:settings:jira:status', () =>
    SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'settings-board'
      ? { saved: true, account: 'Pau Sánchez', site: 'https://shop.atlassian.net', board: { id: 7, name: 'TEAM' } } // i18n-ignore
      : jiraCreds.status()
  )
  ipcMain.handle('atril:settings:jira:save', (_e, creds: { site: string; email: string; token: string }) =>
    jiraCreds.save({ site: String(creds.site), email: String(creds.email), token: String(creds.token) })
  )
  ipcMain.handle('atril:settings:jira:delete', () => jiraCreds.delete())
  ipcMain.handle('atril:settings:jira:searchBoards', async (_e, query: unknown) => {
    const creds = await savedJira()
    return creds ? searchBoards(creds, String(query).trim(), fetch) : { error: t('Connect Jira in Settings.') }
  })
  ipcMain.handle('atril:settings:jira:pickBoard', (_e, board: { id: unknown; name: unknown } | null) =>
    jiraCreds.pickBoard(board && { id: Number(board.id), name: String(board.name) })
  )
  ipcMain.handle('atril:settings:openKeychain', async () => void (await openKeychain(run)))
  ipcMain.handle('atril:settings:openTokenPage', () =>
    shell.openExternal('https://id.atlassian.com/manage-profile/security/api-tokens')
  )
  const forges = forgeSettings(secretStore)
  const isForge = (f: unknown): f is ForgeId => FORGES.includes(f as ForgeId)
  // The report is built and copied here: the window only learns whether it worked.
  const diagnostics = createDiagnostics({
    run,
    versions: { atril: app.getVersion(), macos: process.getSystemVersion() },
    status: { jira: () => jiraCreds.status(), forge: (f) => forges.status(f) },
    write: (text) => clipboard.writeText(text)
  })
  ipcMain.handle('atril:diagnostics:copy', () => diagnostics.copy())
  ipcMain.handle('atril:settings:forge:status', (_e, f: unknown) => (isForge(f) ? forges.status(f) : { saved: false }))
  ipcMain.handle('atril:settings:forge:save', (_e, f: unknown, creds: { site?: unknown; token?: unknown }) =>
    isForge(f) && typeof creds?.token === 'string' && creds.token.trim() !== ''
      ? forges.save(f, { token: creds.token, ...(typeof creds.site === 'string' && { site: creds.site }) })
      : { error: t('The token is missing.') }
  )
  const guards = createForgeGuards()
  serveOpenProject(ipcMain, { run, store: secretStore, picked: guards.cloneFolder })
  serveCreate(ipcMain, { run, store: secretStore, guards })
  ipcMain.handle('atril:forge:open', (_e, url: unknown) => {
    if (typeof url === 'string' && guards.openable(url)) return shell.openExternal(url)
  })
  let latestMrs = new Map<string, MrEntry>()
  const openMr = createOpenMr({ latest: (url) => latestMrs.get(url), run })
  ipcMain.handle('atril:mr:workFor', (_e, url: unknown) =>
    // ponytail: dev-only, the mr-lens photo shows «Seguir en Atril» without a registered repo.
    SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'mr-lens' ? { kind: 'continue' } : openMr.workFor(typeof url === 'string' ? url : '')
  )
  ipcMain.handle('atril:mr:openWork', (_e, url: unknown) => openMr.open(url).finally(() => void pushNext()))
  let lastMrs: { at: number; lists: MrLists } | null = null
  const listAllMrs = async (): Promise<MrLists> => {
    // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr|notices|palette photographs believable lists without any forge.
    const fake = SNAPSHOT && /^(mr|notices|palette)/.test(process.env['ATRIL_SNAPSHOT_VIEW'] ?? '')
    const r = fake ? fakeMrs() : await waiting.fill(await listMrs(secretStore, fetch, guards.scorable, guards.threadable))
    guards.listed([...r.mine, ...r.review, ...r.following].map((m) => m.url))
    // Each list holds an MR once and Mías comes first, so the first list an URL is seen in is its own.
    latestMrs = new Map()
    for (const list of ['mine', 'review', 'following'] as const)
      for (const m of r[list]) if (!latestMrs.has(m.url)) latestMrs.set(m.url, { list, forge: m.forge, title: m.title, project: m.project, ...(m.branch && { branch: m.branch }) })
    // Notices come from comparing listings; a failure there must never break the listing itself.
    // Fake photo listings never reach the real feed.
    if (!fake) tell(notices.onListing(r))
    lastMrs = { at: Date.now(), lists: r }
    return r
  }
  ipcMain.handle('atril:mr:list', listAllMrs)
  // M41: merge only what the latest listing has in Mías as mergeable, with its known head and API path.
  const merger = createMerge({
    store: secretStore,
    entry: (url) => {
      const row = lastMrs?.lists.mine.find((m) => m.url === url)
      const tgt = guards.scoreTarget(url)
      return row && tgt ? { list: 'mine', forge: row.forge, ref: tgt.ref, ...(row.head && { head: row.head }), ...(row.mergeable && { mergeable: true }) } : undefined
    },
    relist: listAllMrs
  })
  ipcMain.handle('atril:mr:merge', (_e, url: unknown, confirmed: unknown) => merger.merge(typeof url === 'string' ? url : '', confirmed === true))
  // W185: MR notices keep coming with the window closed.
  const mrPoll = createMrPoll({ last: () => lastMrs, list: listAllMrs, connected: async () => (await Promise.all(FORGES.map((f) => secretStore.hasSecret(f)))).some((s) => s.saved) })
  if (!SNAPSHOT) mrPoll.start()
  const fakeFeed = SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'notices'
  const closable = (a: Notice): Promise<string | undefined> => workOfNotice(run, a)
  serveDictation(ipcMain)
  servePhones(ipcMain, { handlers, store: secretStore, network: () => network(run), page: phonePage, icon: Buffer.from(icon, 'base64') }, (cb) => powerMonitor.on('resume', cb))
  const wakeWaiting = serveDoor(ipcMain, { handlers, store: secretStore, notices: () => notices.list(), copy: (text) => clipboard.writeText(text), version: app.getVersion(), tell: (a) => tell(notices.onLeave(a)), changed: (shown) => (void notices.left(shown), BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:leave:changed', shown))) })
  const notices = createNotices((items) => (app.setBadgeCount(unread(items)), wakeWaiting(), BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:notices:changed', items))), { outcome: createOutcome(secretStore), events: { merged: () => autos.waitsFor('merged'), found: (items) => autos.found(items) } })
  void notices.list().then((items) => app.setBadgeCount(unread(items)))
  // W177, W186–W194: what reaches the Mac, and what a click or an action on it does.
  const notifier = createNotifier({
    make: (o) => {
      // ponytail: dev-only, the Mac banner cannot be seen through CDP; the dev log says what it carried.
      if (!app.isPackaged) console.log('[notify]', JSON.stringify(o))
      return new Notification(o)
    },
    settings: readNotifySettings,
    context: () => ({ focusOn: menu.focusOn, windowFocused: BrowserWindow.getAllWindows()[0]?.isFocused() === true }),
    markRead: (ids) => void notices.markRead(ids).catch(() => undefined),
    front: (target) => {
      const win = BrowserWindow.getAllWindows()[0]
      if (!win) return
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      if (target?.kind === 'workspace') win.webContents.send('atril:status:open', target.id)
      else if (target) win.webContents.send('atril:notify:open', target)
    },
    openExternal: (url) => {
      if (/^https:\/\//.test(url)) void shell.openExternal(url)
    },
    reply: (a, text) => (a.workspaceId ? replyFromNotice(a.workspaceId, text, run) : Promise.resolve('gone')),
    options: async (a) => {
      const rec = (await readRecordsOrNone()).find((r) => r.id === a.workspaceId)
      return rec ? optionCount(rec.session) : 0
    },
    reopen: async (id) => {
      const r = await reopenWorkspace(id, {}, run).finally(() => void pushNext())
      return 'error' in r ? { error: r.error } : {}
    },
    closable
  })
  // W1211: set once «Cerrar trabajo»'s path exists, below.
  let sweep: (only?: string) => Promise<void> = async () => undefined
  const tell = (p: Promise<Notice[]>): void =>
    void p
      .then((added) => {
        // W306: whatever the notice's own route, a merged MR marks its work; W1211 then sweeps it.
        void markMergedFrom(added, closable)
          .then(() => (added.some((a) => a.kind === 'merged') ? sweep() : undefined))
          .catch(() => undefined)
        return notifier.notify(added)
      })
      .catch(() => undefined)
  // W192: what macOS says of Atril's notifications; any doubt is «no lo sé».
  const permission = async (): Promise<NotifyPermission> => {
    const r = await run('defaults', ['export', 'com.apple.ncprefs', '-'], { timeoutMs: 5000 })
    return r.code === 0 ? parseNcprefs(r.stdout, app.isPackaged ? 'dev.atril.app' : 'com.github.Electron') : 'unknown'
  }
  ipcMain.handle('atril:notify:get', () => readNotifySettings())
  ipcMain.handle('atril:notify:set', (_e, patch: unknown) =>
    patchNotifySettings(patch as NotifyPatch).catch((err: unknown) => ({
      error: t('I could not save your notification settings: they stay as they were.'),
      detail: (err as { code?: unknown })?.code ? String((err as { code: unknown }).code) : err instanceof Error ? err.name : 'Error'
    }))
  )
  ipcMain.handle('atril:notify:test', (_e, type: unknown) => (typeof type === 'string' && type in NOTIFY_DEFAULTS ? notifier.test(type as NotifyType, permission) : permission()))
  ipcMain.handle('atril:notify:permission', permission)
  ipcMain.handle('atril:notify:openSystem', () => shell.openExternal('x-apple.systempreferences:com.apple.Notifications-Settings.extension'))
  ipcMain.handle('atril:notices:list', () => (fakeFeed ? fakeNotices() : notices.list()))
  ipcMain.handle('atril:notices:markRead', (_e, ids: unknown) =>
    notices.markRead(ids === 'all' ? 'all' : Array.isArray(ids) ? ids.filter((i): i is string => typeof i === 'string') : [])
  )
  // V15: the same match as the Mac's «Cerrar su trabajo».
  ipcMain.handle('atril:notices:closable', async (_e, id: unknown) => {
    const a = (await notices.list()).find((n) => n.id === id && (n.kind === 'merged' || n.kind === 'closed'))
    return (a && (await closable(a))) ?? null
  })
  ipcMain.handle('atril:notices:seen', (_e, id: unknown) => notices.seen(String(id)))
  ipcMain.handle('atril:mr:open', (_e, url: unknown) => {
    if (typeof url === 'string' && guards.openable(url)) return shell.openExternal(url)
  })
  // One claude at a time across scores and lens reviews (M25).
  const queue = createQueue()
  const scorer = createScorer({
    store: secretStore,
    run,
    queue,
    target: guards.scoreTarget,
    emit: (url, state) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:mr:score-changed', url, state))
  })
  // W208: beside the queue, not in it; its own one-at-a-time.
  const refiner = createRefiner({ run })
  ipcMain.handle('atril:refine:ask', (_e, text: unknown) => refiner.ask(text))
  registerSkills({ ipcMain, shell, run, repos: readRepos })
  ipcMain.handle('atril:mr:score', (_e, url: unknown): Promise<MrScoreState> =>
    scorer.score(typeof url === 'string' ? url : '')
  )
  ipcMain.handle('atril:mr:scoreOf', (_e, urls: unknown) =>
    // ponytail: dev-only, the MR photos show one fresh score and one from an earlier commit.
    SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW']?.startsWith('mr')
      ? fakeScores()
      : scorer.stateOf(Array.isArray(urls) ? urls.filter((u): u is string => typeof u === 'string') : [])
  )
  const threads = createThreads({ store: secretStore, target: guards.threadTarget })
  const mrPage = createPage({ store: secretStore, target: guards.threadTarget })
  ipcMain.handle('atril:mr:page', (_e, url: unknown): Promise<MrPage> =>
    // ponytail: dev-only, the MR photos read a fake page; their fake listing never reaches main's targets.
    SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW']?.startsWith('mr') ? Promise.resolve(fakePage()) : mrPage.read(typeof url === 'string' ? url : '')
  )
  // W174: the QA screen's MR, from the last listing when it is under a minute old.
  const qaPublish = createQaPublish({
    run,
    last: () => lastMrs,
    list: listAllMrs,
    post: (url, body) => threads.reply(url, 'general', body),
    ocr: (file) => ocrText(file, run),
    host: hostname(),
    user: basename(userHome()),
    hosting: createQaHosting({ store: secretStore }),
    target: guards.threadTarget,
    home: userHome(),
    ...(FAKE_QA_FORGE && fakeQaForge())
  })
  ipcMain.handle('atril:qa:mrFor', (_e, id: unknown) => qaPublish.mrFor(String(id)))
  const proofForge = /* W1131 */ FAKE_QA_FORGE ? fakeQaForge() : { hosting: createQaHosting({ store: secretStore }), target: guards.threadTarget }
  const proofCheck = createProofCheck({ mrFor: qaPublish.mrFor, target: proofForge.target, readMr: proofForge.hosting.readMr })
  ipcMain.handle('atril:flow:proof', (_e, id: unknown, fresh: unknown) => (typeof id === 'string' ? proofCheck.proof(id, fresh === true) : null))
  ipcMain.handle('atril:qa:preparePublish', (_e, id: unknown) => qaPublish.preparePublish(String(id)))
  ipcMain.handle('atril:qa:publish', (_e, id: unknown, token: unknown) => qaPublish.publish(String(id), typeof token === 'string' ? token : undefined))
  const lenses = createLenses({
    store: secretStore,
    run,
    queue,
    target: guards.scoreTarget,
    listed: (url) => guards.threadTarget(url) !== undefined,
    post: (url, body) => threads.reply(url, 'general', body),
    send: (id, text) => replyToAgent(id, text, run),
    workspaces: () => listWorkspaces(run), threads: threads.read
  })
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr-thread|mr-lens photographs two believable threads.
  const talked = SNAPSHOT && /^mr-(thread|lens)$/.test(process.env['ATRIL_SNAPSHOT_VIEW'] ?? '') ? { read: async () => fakeThreads() } : {}
  const waiting = serveTalk(ipcMain, { ...threads, ...talked, ...lenses, ...createActs({ run, queue, store: secretStore, list: (url) => latestMrs.get(url)?.list, target: guards.threadTarget }), suggest: createSuggest({ run, queue, title: (url) => latestMrs.get(url)?.title, threads: threads.read }) })
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr-lens photographs believable drafts without Claude or a forge.
  const fakeLens = SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'mr-lens'
  const text = (v: unknown): string => (typeof v === 'string' ? v : '')
  const refused = (): MrDraftsResult => ({ error: t('That draft is no longer open') })
  ipcMain.handle('atril:mr:review', (_e, url: unknown): Promise<MrDraftsResult> => (fakeLens ? Promise.resolve(fakeDrafts()) : lenses.review(text(url))))
  ipcMain.handle('atril:mr:draftsOf', (_e, url: unknown): Promise<MrDraftsResult> => (fakeLens ? Promise.resolve(fakeDrafts()) : lenses.draftsOf(text(url))))
  ipcMain.handle('atril:mr:publishDraft', (_e, url: unknown, id: unknown) => (fakeLens ? refused() : lenses.publish(text(url), text(id))))
  ipcMain.handle('atril:mr:sendDraft', (_e, url: unknown, id: unknown) => (fakeLens ? refused() : lenses.send(text(url), text(id))))
  ipcMain.handle('atril:mr:ciAgent', (_e, url: unknown) => lenses.ciAgent(text(url)))
  ipcMain.handle('atril:mr:fixCi', (_e, url: unknown) => lenses.fixCi(text(url)))
  ipcMain.handle('atril:mr:discardDraft', (_e, url: unknown, id: unknown) => (fakeLens ? refused() : lenses.discard(text(url), text(id))))
  ipcMain.handle('atril:forge:pickFolder', async () => {
    const picked = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    const folder = picked.canceled ? null : (picked.filePaths[0] ?? null)
    if (folder) guards.picked(folder)
    return folder
  })
  ipcMain.handle('atril:settings:forge:delete', (_e, f: unknown) => (isForge(f) ? forges.delete(f) : undefined))
  ipcMain.handle('atril:settings:forge:openTokenPage', async (_e, f: unknown, site: unknown) => {
    if (f === 'github') return shell.openExternal('https://github.com/settings/tokens/new?scopes=repo&description=Atril')
    const base = typeof site === 'string' && /^https:\/\//.test(site) ? new URL(site).origin : 'https://gitlab.com'
    if (f === 'gitlab') return shell.openExternal(`${base}/-/user_settings/personal_access_tokens?name=Atril&scopes=api`)
  })
  const savedJira = (): Promise<JiraCreds | null> => readJira(secretStore)
  serveSplit(ipcMain, createSplitter({ run, creds: savedJira }))
  let lastInbox: InboxResult | null = null
  let lastNext: NextItem[] = []
  // Defined below, once the status watcher exists; every path that changes its inputs calls it.
  let pushNext = async (): Promise<void> => {}
  const readInboxResult = async (): Promise<InboxResult> => {
    // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=tasks|tasks-board|tour|tourN (N = step)|palette photographs a believable list without Jira.
    const view = process.env['ATRIL_SNAPSHOT_VIEW'] ?? ''
    if (SNAPSHOT && /^(tasks|tour|palette)/.test(view)) {
      return fakeInbox(view === 'tasks-board', await listWorkspacesOrNone(run))
    }
    const creds = await savedJira()
    return readInbox(creds, fetch, await listWorkspacesOrNone(run), (await secretStore.hasSecret('jira')).board)
  }
  const finished = finishedBy(handlers, run)
  servePlaces(ipcMain, async () => markStacks(await readInboxResult(), run, finished), (list) => {
    lastInbox = list
    void pushNext()
  })
  serveStart(ipcMain, { run, creds: savedJira, finished, changed: () => void pushNext() })
  const flow = createFlowHub({
    run,
    find: (id) => flowWorkspace(id, run),
    emit: (id, stage) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:flow:changed', id, stage))
  })
  const repoPath = async (id: unknown): Promise<string | undefined> => (await readRepos()).find((r) => r.id === id)?.path
  const noRepo = (id: unknown): { error: string } => ({ error: t('There is no repo “{id}”', { id: String(id) }) })
  ipcMain.handle('atril:libretto:state', (_e, id: unknown) => librettoStateFor(String(id), run))
  ipcMain.handle('atril:libretto:queue', async (_e, id: unknown, text: unknown) => {
    const path = await repoPath(id)
    if (path === undefined) return noRepo(id)
    return typeof text === 'string' ? queueIdea(path, text, run) : { error: t('Write the idea before queueing it.') }
  })
  ipcMain.handle('atril:libretto:start', (_e, id: unknown, name: unknown) => startQueued(String(id), name as string, run))
  ipcMain.handle('atril:libretto:init', (_e, id: unknown) => initLibretto(String(id), run))
  ipcMain.handle('atril:libretto:lessons', async (_e, id: unknown) => {
    const path = await repoPath(id)
    return path === undefined ? noRepo(id) : readLessons(path, run)
  })
  ipcMain.handle('atril:libretto:retro', (_e, id: unknown) => startRetro(String(id), run))
  ipcMain.handle('atril:libretto:repos', async () =>
    Object.fromEntries(await Promise.all((await readRepos()).map(async (r) => [r.id, await librettoCounts(r.id)] as const)))
  )
  ipcMain.handle('atril:libretto:edit', async (_e, id: unknown, name: unknown, text: unknown) => {
    const path = await repoPath(id)
    return path === undefined ? noRepo(id) : editIdea(path, name as string, text as string, run)
  })
  ipcMain.handle('atril:libretto:drop', async (_e, id: unknown, name: unknown) => {
    const path = await repoPath(id)
    return path === undefined ? noRepo(id) : dropIdea(path, name as string, run)
  })
  ipcMain.handle('atril:libretto:jira', async (_e, id: unknown, name: unknown) => {
    const path = await repoPath(id)
    if (path === undefined) return noRepo(id)
    const board = (await secretStore.hasSecret('jira')).board ?? null
    const r = await ideaToJira(path, name as string, { run, creds: await savedJira(), board })
    void pushNext()
    return r
  })
  ipcMain.handle('atril:libretto:specs', async (_e, id: unknown) => {
    const path = await repoPath(id)
    return path === undefined ? noRepo(id) : checkSpecs(path, run)
  })
  ipcMain.handle('atril:libretto:open', async (_e, id: unknown, file: unknown) => {
    const path = await repoPath(id)
    const abs = path === undefined || typeof file !== 'string' ? undefined : revealablePath(path, file)
    if (abs === undefined) return false
    shell.showItemInFolder(abs)
    return true
  })
  ipcMain.handle('atril:flow:get', (_e, id: string | null) => flow.select(id))
  ipcMain.handle('atril:flow:docs', async (_e, id: string) => {
    const ws = await flowWorkspace(id, run)
    return ws ? readDocs(ws.path) : null
  })
  // The newest change folder is the one the panel shows (stageOf).
  const currentChange = async (ws: { path: string }): Promise<string | undefined> => (await changeFolders(join(ws.path, '.agents', 'changes')))[0]
  ipcMain.handle('atril:flow:boxes', async (_e, id: string) => {
    const ws = await flowWorkspace(id, run)
    return ws ? panelBoxes(ws, await currentChange(ws), run) : { boxes: [], total: 0 }
  })
  ipcMain.handle('atril:flow:boxdiff', async (_e, id: string, index: unknown, path: unknown) => {
    const ws = await flowWorkspace(id, run)
    return ws && Number.isInteger(index) && typeof path === 'string' ? panelBoxDiff(ws, await currentChange(ws), index as number, path, run) : ''
  })
  const report = createReport({ find: (id) => flowWorkspace(id, run), base: (ws) => workBase(ws, run), run, write: (text) => clipboard.writeText(text) })
  ipcMain.handle('atril:flow:report', (_e, id: unknown) => report.copy(String(id)))
  ipcMain.handle('atril:flow:review', (_e, id: unknown) => report.review(String(id)))
  serveJira(ipcMain, { find: (id) => flowWorkspace(id, run), creds: savedJira })
  ipcMain.handle('atril:flow:tests', (_e, id: unknown) => (typeof id === 'string' ? redGreen.tests(id, run) : null))
  ipcMain.handle('atril:flow:save', async (_e, id: string, change: unknown, name: unknown, text: unknown, mtimeMs: unknown) => {
    const ws = await flowWorkspace(id, run)
    if (!ws || typeof change !== 'string' || typeof name !== 'string' || typeof text !== 'string' || typeof mtimeMs !== 'number') {
      return { error: t('That file cannot be edited from Atril') }
    }
    return saveDoc(ws.path, await agentState(ws, run), change, name, text, mtimeMs)
  })
  // W84: only a press reaches launch; nothing here starts a QA on its own.
  serveQa(ipcMain, run, smallPicture)
  // W181: a launch arms one «QA terminada»; the report is looked at only while something is armed.
  const qaDone = createQaDone((id, p, f) => {
    void readRecordsOrNone().then((recs) => {
      const rec = recs.find((r) => r.id === id)
      if (rec) tell(notices.onAgent(rec, 'qa', undefined, { p, f }))
    })
  })
  setInterval(() => {
    if (qaDone.armed()) void qaDone.check().catch(() => undefined)
  }, 3000)
  const launch = async (id: string, key?: unknown, on?: unknown): Promise<QaLaunchResult> => {
    const at = Date.now()
    const r = await testOn(id, key, on, run)
    if ('ok' in r) qaDone.arm(id, at)
    return r
  }
  ipcMain.handle('atril:qa:launch', (_e, id: unknown, key: unknown, on: unknown) => launch(String(id), key, on))
  void createQaAsk((id, on) => launch(id, undefined, on)).start()
  ipcMain.handle('atril:qa:fix', (_e, id: unknown, fix: unknown) => runFix(String(id), fix, { run, open: (url) => shell.openExternal(url) }))
  ipcMain.handle('atril:qa:bug', async (_e, id: unknown, req: QaBugRequest) =>
    qaBug(String(id), req, { run, creds: await savedJira(), board: (await secretStore.hasSecret('jira')).board ?? null })
  )
  // W145: a damaged list is shown as such, never as a rejection or an empty list.
  ipcMain.handle('atril:ws:list', async () => {
    const listed = await orProblem(() => listWorkspaces(run))
    return Array.isArray(listed) ? listed : { problem: listed }
  })
  ipcMain.handle('atril:ws:open', async (_e, repoId: string, branch: string, agent: Agent, model?: Model, task?: unknown, auto?: unknown, worktree?: unknown, effort?: Effort) => {
    const badEffort = effortError(effort)
    if (badEffort) return { error: badEffort }
    return openWorktree(
      {
        repoId,
        branch,
        agent,
        ...(model && MODELS.includes(model) && { model }),
        ...(effort && { effort }),
        ...(task !== undefined && { task: task as string }),
        ...(typeof auto === 'boolean' && { auto }),
        ...(worktree === true && { worktree: true })
      },
      run
    ).finally(() => void pushNext())
  })
  // F44, F48: a closed or forgotten work keeps no cached box plans, no watcher and no saved answer.
  const dropPlans = async (id: string): Promise<void> => {
    const ws = (await listWorkspacesOrNone(run)).find((w) => w.id === id)
    if (!ws) return
    forgetPlans(ws.path)
    closeQuiet(ws.path)
  }
  // W178: between «Cerrar» and its record's removal, a stopped agent is not news.
  const pushHistory = (): void => void readHistory().then((h) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:history:changed', h)))
  const closer = createClosing({ before: async (id) => {
      pty.detach(id)
      flow.forget(id)
      await dropPlans(id)
    }, after: () => void pushNext(), changed: pushHistory }, run)
  sweep = closer.sweep
  ipcMain.handle('atril:ws:remove', (_e, id: string) => closer.close(id))
  ipcMain.handle('atril:ws:cleanup', (_e, id: unknown) => sweep(String(id)))
  serveTrees(ipcMain, run, (path) => shell.showItemInFolder(path))
  ipcMain.handle('atril:ws:forget', async (_e, id: unknown) => {
    pty.detach(String(id))
    flow.forget(String(id))
    await dropPlans(String(id))
    return forgetWorkspace(String(id), run).finally(() => void pushNext())
  })
  // The window sends the id and whether to go one effort up; main builds the command (W141).
  ipcMain.handle('atril:ws:reopen', (_e, id: unknown, more: unknown) => reopenWorkspace(String(id), { more: more === true }, run).finally(() => void pushNext()))
  ipcMain.handle('atril:ws:terminal', (_e, target: unknown) => terminalAt(target as { id: string }, run))
  ipcMain.handle('atril:history:list', () => readHistory())
  ipcMain.handle('atril:term:attach', async (e, id: string, cols: number, rows: number) => {
    // W160: a damaged list (W144) reads as no works, so this never rejects.
    const ws = (await listWorkspacesOrNone(run)).find((w) => w.id === id)
    if (!ws?.alive) return { ok: false }
    const r = pty.attach(id, ws.path, cols, rows, (d) => {
      if (!e.sender.isDestroyed()) e.sender.send('atril:term:data', id, d)
    })
    return 'ok' in r ? r : { error: t("I couldn't open {branch}'s terminal.", { branch: ws.branch }), detail: r.error }
  })
  ipcMain.on('atril:term:resize', (_e, id: string, c: number, r: number) => pty.resize(id, c, r))
  ipcMain.on('atril:term:detach', (_e, id: string) => pty.detach(id))
  ipcMain.handle('atril:snapshot-view', () => (SNAPSHOT ? (process.env['ATRIL_SNAPSHOT_VIEW'] ?? null) : null))
  // W48: main resolves Sistema once; the window takes `lang` from here.
  const applyLang = (ui: UiState): UiState => {
    setLang(resolveLang(ui.language, app.getPreferredSystemLanguages()[0]))
    return { ...ui, lang: getLang() }
  }
  applyLang(await readUi())
  ipcMain.handle('atril:ui:get', async () => {
    const before = getLang()
    const ui = applyLang(await readUi())
    // Sistema can resolve differently after a macOS language change: the menu follows too.
    if (getLang() !== before) refreshMenu()
    // ponytail: dev snapshots force the theme and skip the tutorial unless the view is the tour.
    if (!SNAPSHOT) return ui
    const theme = process.env['ATRIL_SNAPSHOT_THEME']
    return {
      ...ui,
      ...(theme === 'light' || theme === 'dark' ? { theme } : {}),
      tutorialSeen: !process.env['ATRIL_SNAPSHOT_VIEW']?.startsWith('tour')
    }
  })
  ipcMain.handle('atril:ui:set', async (_e, patch: unknown) => {
    const before = getLang()
    const ui = applyLang(await patchUi(patch))
    if (getLang() !== before) refreshMenu()
    return ui
  })
  ipcMain.handle('atril:snapshot-ws', () => Boolean(SNAPSHOT))
  ipcMain.handle('atril:crash:openLast', async () => {
    const last = (await readUi()).crashLast
    if (last && 'url' in last && [`https://github.com/${OFFICIAL_REPO}/issues/`, `https://github.com/${OFFICIAL_REPO}/pull/`].some((p) => last.url.startsWith(p))) await shell.openExternal(last.url)
  })
  const menu = { selected: null as string | null, count: 0, nextEnabled: false, focusOn: false, focusAvailable: false, overviewAvailable: false, bigAvailable: false }
  // Filled once status exists; the menu is first built before it.
  let states = (): Record<string, AgentState> => ({})
  let togglePause: (id: string) => void = () => undefined
  const refreshMenu = (): void =>
    installMenu({
      ...menu,
      selectedState: menu.selected ? states()[menu.selected] : undefined,
      togglePause: () => {
        if (menu.selected) togglePause(menu.selected)
      },
      send: (a) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:menu:action', a))
    })
  ipcMain.on('atril:menu:next', (_e, enabled: boolean) => {
    menu.nextEnabled = enabled === true
    refreshMenu()
  })
  ipcMain.on('atril:menu:focus', (_e, on: boolean, available: boolean) => {
    menu.focusOn = on === true
    menu.focusAvailable = available === true
    refreshMenu()
  })
  ipcMain.on('atril:menu:overview', (_e, available: boolean) => {
    menu.overviewAvailable = available === true
    refreshMenu()
  })
  ipcMain.on('atril:menu:big', (_e, available: boolean) => {
    menu.bigAvailable = available === true
    refreshMenu()
  })
  ipcMain.on('atril:menu:state', (_e, selected: string | null, count: number) => {
    menu.selected = selected
    menu.count = count
    refreshMenu()
  })
  refreshMenu()
  createWindow()

  const status = createStatus({
    run,
    onChange: (id, state) => {
      BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:status:change', id, state))
      // V11: leaving needs-you means its questions were answered.
      if (leftWait(state)) void notices.expire(id).catch(() => undefined)
      if (id === menu.selected) refreshMenu()
      void pushNext()
    },
    notify: (ws, kind, text) => tell(notices.onAgent(ws, kind, text)),
    stopped: (list) =>
      void Promise.all(list.map((w) => notices.onAgent(w, 'stopped')))
        .then((added) => notifier.stopped(added.flat()))
        .catch(() => undefined),
    idle: (ws, m) => tell(notices.onAgent(ws, 'idle', undefined, { m })),
    stuck: (ws, text) => tell(notices.onAgent(ws, 'stuck', text)),
    idleMinutes: async () => (await readNotifySettings()).idleMinutes,
    closing: (id) => closer.closing.has(id),
    left: (id) => void notices.expire(id).catch(() => undefined)
  })
  pushNext = async (): Promise<void> => {
    const states = status.snapshot()
    const works = await listWorkspacesOrNone(run)
    lastNext = nextUp(states, lastInbox, works, await atStop(states, works, run))
    BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:nextup:changed', lastNext))
  }
  ipcMain.handle('atril:nextup:get', () => pushNext().then(() => lastNext))
  const quota = createQuotaWatch()
  const usage = createUsage({
    run,
    emit: (u) => {
      BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:usage:changed', u))
      for (const c of quota(u)) tell(notices.onQuota({ window: c.window, pct: c.pct, resetsAt: c.resetsAt }))
      void spentShares(u).then((list) => list.forEach((w) => tell(notices.onQuota({ work: workName(w), share: w.permanent ?? null }, w.id))))
    }
  })
  serveTune(ipcMain, run, usage.last)
  servePods(ipcMain, run, (url) => shell.openExternal(url))
  servePodChange(ipcMain, run, async () => (await secretStore.hasSecret('gitlab')).site)
  startPodWatch(ipcMain, { run, tell: (news) => ((filed) => (tell(filed), filed))(notices.onPod(news)), explain: notices.podWhy, over: notices.podWell, changed: (now) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:pods:changed', now)) })
  // ponytail: dev-only, a snapshot or a driven launch never reads the person's real quota (each one was a call to api.anthropic.com).
  const fakeUsage = !(SNAPSHOT || CDP) ? null : { fiveHour: { pct: 34, resetsAt: null }, sevenDay: { pct: 41, resetsAt: '2026-11-12T11:00:00Z' } }
  ipcMain.handle('atril:usage:get', () => fakeUsage ?? usage.get())
  ipcMain.handle('atril:usage:last', () => fakeUsage ?? usage.last())
  ipcMain.handle('atril:usage:fix', () => inTerminal('claude', run))
  if (!fakeUsage) usage.start()
  const autos = startAutomations(ipcMain, {
    run, wake: startBots(ipcMain, { run, still: !!SNAPSHOT, browse: (url) => shell.openExternal(url), copy: (text) => clipboard.writeText(text), tell: (bot, text) => tell(notices.onBot(bot, text)), push: () => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:bots:changed')) }).wake,
    lists: async () => lastMrs?.lists ?? (await listAllMrs()),
    usage: () => fakeUsage ?? usage.last(),
    tell: (r) => tell(notices.onAuto(r)),
    changed: () => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:auto:changed'))
  })
  if (!SNAPSHOT) autos.start()
  const activity = createActivity({
    run,
    emit: (id, lines) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:activity:changed', id, lines))
  })
  ipcMain.handle('atril:activity:get', (_e, id: string) => activity.get(String(id)))
  ipcMain.handle('atril:activity:latest', () => activity.latest())
  const away = createAway({ run })
  ipcMain.handle('atril:away:visit', (_e, id: unknown) => away.visit(typeof id === 'string' ? id : null))
  ipcMain.handle('atril:away:last', (_e, ids: string[]) => away.last(ids))
  app.on('before-quit', () => away.stampNow())
  app.on('will-quit', () => autos.stop())
  void activity.start()
  const subagents = createSubagents({ emit: (id, entries) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:subagents:changed', id, entries)) })
  serveCode(ipcMain, codeOf, run)
  serveBack(ipcMain, run)
  serveChat(ipcMain, (url) => shell.openExternal(url))
  serveTrials(ipcMain, protocol)
  serveKeys(ipcMain, run)
  serveLinks(ipcMain, async () => ({
    mrs: lastMrs?.lists ?? null,
    issues: lastInbox && 'issues' in lastInbox ? lastInbox.issues : [],
    jira: (await secretStore.hasSecret('jira')).site, gitlab: (await secretStore.hasSecret('gitlab')).site
  }))
  serveOut(ipcMain, { find: async (id) => (await listWorkspaces(run)).find((w) => w.id === id), lists: () => lastMrs?.lists ?? null, run })
  const fakeSubs = SNAPSHOT && process.env['ATRIL_SNAPSHOT_VIEW'] === 'subagents'
  ipcMain.handle('atril:subagents:get', (_e, id: string) => (fakeSubs ? fakeSubagents() : subagents.get(String(id))))
  ipcMain.handle('atril:subagents:log', (_e, id: string, agentId: string) => (fakeSubs ? fakeSubagentLog() : subagents.log(String(id), String(agentId))))
  ipcMain.handle('atril:subagents:team', (_e, id: string) => subagents.team(String(id)))
  void subagents.start()
  const cost = createCost({
    emit: (id, c) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:cost:changed', id, c)),
    emitContext: (id, r) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('atril:context:changed', id, r))
  })
  serveSpend(ipcMain, cost)
  cost.start()
  serveRadar(ipcMain, run, (a, b, c) => tell(notices.onAgent(a, 'radar', undefined, { b: workName(b), file: c.file, more: c.more })))
  ipcMain.handle('atril:status:list', () => status.states())
  ipcMain.handle('atril:status:wait', async (_e, id: unknown) => {
    const ws = (await listWorkspacesOrNone(run)).find((w) => w.id === id)
    return ws ? waitWithStop(ws, run) : null
  })
  serveAnswers(ipcMain, run)
  // The mark is not watched: refresh at once so the row says «en pausa» without waiting for the poll.
  const paused = async (r: Promise<QuickAnswer>): Promise<QuickAnswer> => r.finally(() => void status.refresh())
  ipcMain.handle('atril:status:pause', (_e, id: unknown) => paused(pauseAgent(String(id), run)))
  ipcMain.handle('atril:status:resume', (_e, id: unknown) => paused(resumeAgent(String(id), run)))
  ipcMain.handle('atril:status:compact', (_e, id: unknown) => compactAgent(String(id), run))
  states = () => status.states()
  togglePause = (id) => void paused((status.states()[id] === 'paused' ? resumeAgent : pauseAgent)(id, run))
  void writeHooksFile().then(() => status.start())
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', pty.detachAll)
app.on('window-all-closed', () => {
  if (!starting) app.quit()
})
