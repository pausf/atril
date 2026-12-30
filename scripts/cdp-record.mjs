// Records a drive of the real app to <out>.mp4 and <out>.gif (W1136–W1138), inside the safe launch CLAUDE.md asks for:
//
//   import { launch, record } from './scripts/cdp-record.mjs'
//   const app = await launch({ root: process.cwd(), seed: (home, socket) => { /* repos.json, workspaces.json, panes */ } })
//   try { await record(app.page, '/abs/out/demo', async (page) => { /* clicks */ }) } finally { await app.stop() }
//
// seed writes ui.json ({ tutorialSeen: true }), repos.json and workspaces.json, and starts each work's pane on `socket`
// running `<home>/fake/doubles/claude`, with `tmux -L <socket> set -g status off` (its status line shows the Mac's name).
// ATRIL_FAKE_QA_FORGE=1 in the env gives every work MR 41, its description in <home>/fake-mr.md.
import { Buffer } from 'node:buffer'
import { execFileSync, spawn as nodeSpawn } from 'node:child_process'
import { randomBytes, randomInt } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { clearTimeout, setTimeout } from 'node:timers'
import { setTimeout as sleep } from 'node:timers/promises'
import { attachVerified, connectOverCdp } from './cdp-drive.mjs'

const FFMPEG = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg'
const quiet = (cmd, args) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
  } catch {
    // pkill finding nothing, a tmux server already gone: nothing left to end.
  }
}

/** ffmpeg concat input: each frame lasts until the next one; the last until `end`, at least a second. */
export function concatList(frames, end) {
  if (frames.length === 0) throw new Error('no frames: the page never painted during the drive')
  // ffmpeg gives a picture 0.04 s at least: one that comes sooner takes the place of the one before, or the video runs slow.
  const kept = []
  for (const f of frames) {
    const last = kept.at(-1)
    if (last && f.ts - last.ts < 0.04) last.file = f.file
    else kept.push({ ...f })
  }
  const out = []
  kept.forEach((f, i) => {
    const next = kept[i + 1]
    const d = next ? next.ts - f.ts : Math.max(end - f.ts, 1)
    out.push(`file '${f.file}'`, `duration ${d.toFixed(3)}`)
  })
  out.push(`file '${kept.at(-1).file}'`)
  return out.join('\n') + '\n'
}

export function ffmpegArgs(list, out) {
  return [
    ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_range=tv,format=yuv420p', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}.mp4`],
    ['-y', '-loglevel', 'error', '-i', `${out}.mp4`, '-vf', 'fps=12,scale=min(iw\\,960):-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', `${out}.gif`]
  ]
}

/** A login shell whose PATH starts with a doubles folder holding a fake `claude` (Atril puts the login PATH first). */
export function fakeShell(dir) {
  const doubles = join(dir, 'doubles')
  mkdirSync(doubles, { recursive: true })
  const claude = join(doubles, 'claude')
  writeFileSync(claude, '#!/bin/sh\necho "fake claude $*"\nexec sleep 86400\n')
  chmodSync(claude, 0o755)
  // The Pods screen asks as soon as it opens: never the clusters of whoever records.
  const kubectl = join(doubles, 'kubectl')
  writeFileSync(kubectl, '#!/bin/sh\necho "fake kubectl: no clusters here" >&2\nexit 1\n')
  chmodSync(kubectl, 0o755)
  const shell = join(dir, 'shell')
  const q = doubles.replace(/'/g, `'\\''`)
  writeFileSync(shell, `#!/bin/sh\nPATH='${q}':"$PATH"; export PATH\ncase "$1" in -*c) shift; exec /bin/sh -c "$@";; esac\nexec /bin/sh "$@"\n`)
  chmodSync(shell, 0o755)
  return { shell, doubles }
}

export function checkFake(shell, doubles) {
  let got = ''
  try {
    got = execFileSync(shell, ['-ilc', 'command -v claude'], { encoding: 'utf8' }).trim()
  } catch {
    // No claude at all on that PATH: refused below like any other.
  }
  if (got !== join(doubles, 'claude')) throw new Error(`${shell} -ilc finds ${got || 'no claude'}, not the fake in ${doubles}: refusing to launch`)
}

/** A fresh worktree has no Electron binary until it is installed: refuse before anything is made (W1310). */
export function checkElectron(root) {
  const dir = join(root, 'node_modules/electron')
  let bin = ''
  try {
    bin = readFileSync(join(dir, 'path.txt'), 'utf8').trim()
  } catch {
    // No path.txt: Electron was never installed here.
  }
  if (!bin || !existsSync(join(dir, 'dist', bin)))
    throw new Error(`${root} has no Electron installed: run node node_modules/electron/install.js && pnpm -s run rebuild there first`)
}

const tail = (file) => {
  try {
    return readFileSync(file, 'utf8').split('\n').slice(-15).join('\n')
  } catch {
    return ''
  }
}

/** A dev Atril in `root` with its own temp ATRIL_HOME, tmux socket, CDP port + token and fake shell; `stop()` ends it. */
export async function launch({ root, seed, spawn = nodeSpawn, attach = (port, token) => attachVerified(connectOverCdp, port, token), exec = quiet, kill = process.kill.bind(process), everyMs = 1000, timeoutMs = 90_000, settleMs = 3000 }) {
  checkElectron(root)
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'atril-rec-')))
  const socket = `atril-rec-${randomBytes(4).toString('hex')}`
  const port = 40000 + randomInt(20000)
  const token = randomBytes(16).toString('hex')
  const { shell, doubles } = fakeShell(join(home, 'fake'))
  checkFake(shell, doubles)
  // A recording is published: Atril reads an empty Claude folder, never that of whoever records.
  const claude = join(home, 'claude')
  mkdirSync(claude)
  // Atril writes there each folder it opens a work in: the person's is never touched.
  const claudeJson = join(home, 'claude.json')
  writeFileSync(claudeJson, '{}')
  await seed?.(home, socket)
  const log = join(home, 'dev.log')
  const fd = openSync(log, 'a')
  const env = { ...process.env, ATRIL_CLAUDE_DIR: process.env.ATRIL_CLAUDE_DIR ?? claude, ATRIL_CLAUDE_JSON: claudeJson, ATRIL_HOME: home, ATRIL_TMUX_SOCKET: socket, ATRIL_CDP_PORT: String(port), ATRIL_LAUNCH_TOKEN: token, SHELL: shell }
  const child = spawn('pnpm', ['-s', 'dev'], { cwd: root, env, detached: true, stdio: ['ignore', fd, fd] })
  let exited = null
  child.on('exit', (code) => (exited = code ?? 'a signal'))
  let page = null
  // 300 MB each: what a drive wants to keep it copies out before `stop()`. Atril may still be writing as it goes.
  const clean = () => rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  const stop = async () => {
    await page?.context().browser()?.close().catch(() => undefined)
    try {
      kill(-child.pid, 'SIGTERM')
    } catch {
      // Already gone.
    }
    exec('pkill', ['-f', `${root}/node_modules`])
    exec('tmux', ['-L', socket, 'kill-server'])
    clean()
  }
  const until = Date.now() + timeoutMs
  let last
  while (!page) {
    if (exited !== null) {
      const said = tail(log)
      clean()
      throw new Error(`dev Atril exited with code ${exited} before a page answered:\n${said}`)
    }
    if (Date.now() > until) {
      const said = tail(log)
      await stop()
      throw new Error(`no page carried this launch's token after ${timeoutMs} ms: ${last?.message ?? ''}\n${said}`)
    }
    try {
      page = await attach(port, token)
    } catch (err) {
      last = err
      await sleep(everyMs)
    }
  }
  // The dev window can reload once while Vite settles, leaving the first page object dead: attach again after it.
  await sleep(settleMs)
  await page.context().browser()?.close().catch(() => undefined)
  page = await attach(port, token)
  return { page, home, socket, port, token, shell, doubles, stop }
}

/** Screencast frames of `page` while `drive(page)` runs, encoded with their real timing to `<out>.mp4` and `<out>.gif`. */
export async function record(page, out, drive, { exec = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' }), tmpRoot = tmpdir(), stillMs = 200 } = {}) {
  const dir = mkdtempSync(join(tmpRoot, 'frames-'))
  try {
    const cdp = await page.context().newCDPSession(page)
    const frames = []
    const acks = []
    let stopped = false
    let quiet
    const keep = (data, ts) => {
      const file = join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`)
      writeFileSync(file, Buffer.from(data, 'base64'))
      frames.push({ file, ts })
    }
    // Chrome drops a change that lands while the frame before it waits for its ack, and says nothing more until the
    // next one: a screen that goes still is photographed, so the video holds how it ended.
    const still = async () => {
      const [seen, ts] = [frames.length, Date.now() / 1000]
      const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }).catch(() => undefined)
      if (shot?.data && !stopped && frames.length === seen) keep(shot.data, ts)
    }
    cdp.on('Page.screencastFrame', (f) => {
      // Frames still in flight after the stop would land in a folder about to go.
      if (stopped) return
      keep(f.data, f.metadata?.timestamp ?? Date.now() / 1000)
      clearTimeout(quiet)
      quiet = setTimeout(still, stillMs)
      acks.push(cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined))
    })
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 })
    let end
    try {
      await drive(page)
      end = Date.now() / 1000
    } finally {
      await cdp.send('Page.stopScreencast').catch(() => undefined)
      stopped = true
      clearTimeout(quiet)
      await Promise.all(acks)
    }
    const list = join(dir, 'list.txt')
    writeFileSync(list, concatList(frames, end))
    for (const args of ffmpegArgs(list, out)) exec(FFMPEG, args)
    return { mp4: `${out}.mp4`, gif: `${out}.gif` }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
