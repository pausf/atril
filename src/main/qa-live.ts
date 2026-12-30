import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { QaLive, QaPlace, QaPlatform, QaPointed, QaResult, QaTouch } from '../preload/api'
import { saveGiven } from './given'
import { t } from './lang'
import { paneFile, qaPane, which } from './qa'
import { atPoint } from './qa-page'
import { emptyProfile, profileDir, readRunning, type QaRunning } from './qa-profile'
import type { Runner } from './run'
import { CONTROL, pressKey, sendText } from './tmux'
import { readRecords } from './workspaces'

const LIMIT_MS = 5000
const MAX_WRITE = 500
/** What is seen around what is pointed at. */
const AROUND = 24
const MAX_SAID = 120
const MAX_SELECTOR = 300

type Send = (method: string, params?: object) => Promise<Record<string, unknown>>

// W1623: a hold is of one pane, so another QA of the same work starts without it.
const holds = new Map<string, string>()

/** W1629: the person has that work's screen. */
export async function isHeld(id: string, run: Runner): Promise<boolean> {
  return holds.get(id) === (await qaPane(id, run))
}

/** W1622: the browser is reached by the path it wrote in its own profile: any other browser on that port refuses it. */
async function onPage<T>(id: string, limit: number, use: (send: Send) => Promise<T>): Promise<T> {
  const [port, path] = (await readFile(join(profileDir(id), 'DevToolsActivePort'), 'utf8')).split('\n')
  if (!/^\d+$/.test(port!) || !/^\/devtools\/browser\/[\w-]+$/.test(path!)) throw new Error()
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
  const waiting = new Map<number, (r: { result?: Record<string, unknown>; error?: unknown }) => void>()
  let last = 0
  let session: string | undefined
  let gone: (e: Error) => void = () => undefined
  const closed = new Promise<never>((_, no) => (gone = no))
  const timer = setTimeout(() => gone(new Error()), limit)
  ws.onerror = ws.onclose = () => gone(new Error())
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data)) as { id?: number; result?: Record<string, unknown> }
    waiting.get(m.id!)?.(m)
  }
  const send: Send = (method, params = {}) =>
    Promise.race([
      closed,
      new Promise<Record<string, unknown>>((ok, no) => {
        last++
        waiting.set(last, (r) => (r.result ? ok(r.result) : no(new Error(method))))
        ws.send(JSON.stringify({ id: last, method, params, ...(session && { sessionId: session }) }))
      })
    ])
  try {
    await Promise.race([closed, new Promise((ok) => (ws.onopen = ok))])
    const { targetInfos } = (await send('Target.getTargets')) as { targetInfos: Array<{ type: string; targetId: string }> }
    const mine = targetInfos.filter((x) => x.type === 'page').map((x) => x.targetId)
    // Only this list has the tab in front first (measured); the ids say that it is this browser's.
    const list = (await (await Promise.race([closed, fetch(`http://127.0.0.1:${port}/json/list`)])).json()) as Array<{ id: string }>
    // With none, the next line fails, as it should.
    const page = list.find((x) => mine.includes(x.id))!
    session = (await send('Target.attachToTarget', { targetId: page.id, flatten: true }))['sessionId'] as string
    return await use(send)
  } finally {
    clearTimeout(timer)
    ws.close()
  }
}

/** Asks the page in a world of its own: its code cannot change what it is asked with. */
async function asker(send: Send): Promise<(expression: string) => Promise<unknown>> {
  const { frameTree } = (await send('Page.getFrameTree')) as { frameTree: { frame: { id: string } } }
  const { executionContextId: contextId } = await send('Page.createIsolatedWorld', { frameId: frameTree.frame.id })
  return async (expression) => ((await send('Runtime.evaluate', { expression, contextId, returnByValue: true })) as { result: { value?: unknown } }).result.value
}

/** What the picture shows: the page and its scrollbar, which `Page.getLayoutMetrics` leaves out. */
async function seenSize(ask: (expression: string) => Promise<unknown>): Promise<{ w: number; h: number }> {
  return (await ask('({ w: innerWidth, h: innerHeight })')) as { w: number; h: number }
}

async function touchPage(send: Send, act: QaTouch): Promise<void> {
  if ('write' in act) return void (await send('Input.insertText', { text: act.write }))
  if ('enter' in act) {
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
    await send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key })
    return void (await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key }))
  }
  const { w, h } = await seenSize(await asker(send))
  if ('scroll' in act) return void (await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: w / 2, y: h / 2, deltaX: 0, deltaY: act.scroll === 'down' ? h / 2 : -h / 2 }))
  const at = { x: act.press[0] * w, y: act.press[1] * h, button: 'left', clickCount: 1 }
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at })
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at })
}

/** W1624: only what is one of the four, whole. */
export function touchOf(v: unknown): QaTouch | null {
  const a = v as { press?: unknown; write?: unknown; enter?: unknown; scroll?: unknown } | null
  if (!a || Object.keys(a).length !== 1) return null
  if (Array.isArray(a.press)) return a.press.length === 2 && a.press.every((n) => typeof n === 'number' && n >= 0 && n <= 1) ? { press: [a.press[0], a.press[1]] } : null
  if (typeof a.write === 'string') return a.write !== '' && a.write.length <= MAX_WRITE && a.write.search(CONTROL) < 0 && !/[\n\t]/.test(a.write) ? { write: a.write } : null
  if (a.enter === true) return { enter: true }
  return a.scroll === 'up' || a.scroll === 'down' ? { scroll: a.scroll } : null
}

/** W1657: the answer comes from a page, so it is only words. */
export function placeOf(v: unknown): QaPlace & { x: number; y: number } {
  const p = v as Record<'path' | 'selector' | 'words', unknown>
  const said = (s: unknown): string => String(s).replace(/[\p{C}\s`\u00ab\u00bb]+/gu, ' ').trim()
  const cut = (s: string): string => ([...s].length > MAX_SAID ? `${[...s].slice(0, MAX_SAID - 1).join('')}…` : s)
  const { x, y, w, h, tag } = v as { x: number; y: number; w: number; h: number; tag: string }
  if (![x, y, w, h].every(Number.isFinite) || !/^[a-z0-9-]{1,60}$/i.test(tag)) throw new Error()
  const selector = [...said(p.selector)]
  return { path: cut(said(p.path)), selector: selector.length > MAX_SELECTOR ? `…${selector.slice(1 - MAX_SELECTOR).join('')}` : selector.join(''), tag, words: cut(said(p.words)), w: Math.round(w), h: Math.round(h), x, y }
}

/** W1656: what is at that point, and its picture. */
async function pointOn(send: Send, [px, py]: [number, number]): Promise<{ picture: Buffer; place: QaPlace }> {
  const ask = await asker(send)
  const size = await seenSize(ask)
  const { x, y, ...place } = placeOf(await ask(`(${atPoint})(${px * size.w}, ${py * size.h})`))
  const v = (await send('Page.getLayoutMetrics'))['cssVisualViewport'] as { clientWidth: number; clientHeight: number; pageX: number; pageY: number }
  const [left, top] = [Math.max(x - AROUND, 0), Math.max(y - AROUND, 0)]
  const clip = { x: v.pageX + left, y: v.pageY + top, width: Math.min(x + place.w + AROUND, v.clientWidth) - left, height: Math.min(y + place.h + AROUND, v.clientHeight) - top, scale: 1 }
  return { picture: Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip }))['data'] as string, 'base64'), place }
}

interface Deps {
  run: Runner
  /** The picture as a small JPEG, and its size before that. */
  shrink: (picture: Buffer) => { jpeg: Buffer; w: number; h: number }
  limitMs?: number
}

export function createQaLive({ run, shrink, limitMs = LIMIT_MS }: Deps) {
  const opts = { timeoutMs: limitMs }
  const taking = new Map<string, Promise<string | undefined>>()
  const keyOf = (id: string, platform: QaPlatform): string => `${id}/${platform}`
  /** Each screen's own size, that its last picture told: turned, it is another. */
  const sizes = new Map<string, { w: number; h: number }>()
  let adb: string | null = null

  const ok = async (cmd: string, args: string[], o: object = opts): Promise<string> => {
    const r = await run(cmd, args, o)
    if (r.code !== 0) throw new Error()
    return r.stdout
  }

  /** W1622: the one emulator on that says it is that AVD. */
  async function serialOf(avd: string): Promise<string[]> {
    adb ??= await which('adb', run)
    const on = [...(await ok(adb!, ['devices'])).matchAll(/^(emulator-\d+)\tdevice$/gm)].map((m) => m[1]!)
    const names = await Promise.all(on.map((s) => run(adb!, ['-s', s, 'emu', 'avd', 'name'], opts)))
    const mine = on.filter((_, i) => names[i]!.stdout.split(/\r?\n/)[0] === avd)
    if (mine.length !== 1) throw new Error()
    return ['-s', mine[0]!, 'shell']
  }

  /** W1627: `take` leaves the picture in the file it is given. */
  async function throughFile(take: (file: string) => Promise<unknown>): Promise<Buffer> {
    const dir = await mkdtemp(join(tmpdir(), 'atril-live-'))
    try {
      await take(join(dir, 'screen.png'))
      return await readFile(join(dir, 'screen.png'))
    } finally {
      await rm(dir, { recursive: true })
    }
  }

  async function picture(id: string, r: QaRunning): Promise<Buffer> {
    if (r.platform === 'chrome') return onPage(id, limitMs, async (send) => Buffer.from((await send('Page.captureScreenshot', { format: 'png' }))['data'] as string, 'base64'))
    if (r.platform === 'ios') return throughFile((file) => ok('xcrun', ['simctl', 'io', r.device!.id, 'screenshot', '--type=png', file]))
    const shell = await serialOf(r.device!.id)
    const there = `/data/local/tmp/atril-${randomUUID()}.png`
    return throughFile(async (file) => {
      try {
        await ok(adb!, [...shell, 'screencap', '-p', there])
        await ok(adb!, [shell[0]!, shell[1]!, 'pull', there, file])
      } finally {
        await run(adb!, [...shell, 'rm', '-f', there], opts)
      }
    })
  }

  /** The pane and what runs in it; null when nothing of this work can be looked at. */
  async function running(id: string): Promise<{ pane: string; all: QaRunning[] } | null> {
    // The id names files under qa/: only a recorded work's gets that far.
    if (!(await readRecords()).some((w) => w.id === id)) return null
    const [pane, places] = await Promise.all([qaPane(id, run), readRunning(id)])
    // tmux starts its ids again with a new server: a hold goes with its pane.
    if (holds.get(id) !== pane) holds.delete(id)
    // Nor does what the person signed into outlive its QA.
    if (!pane) await emptyProfile(id)
    const all = places.filter((r) => r.platform !== 'safari')
    return pane && all.length > 0 ? { pane, all } : null
  }

  /** Each step of a picture has its limit, and so has the whole. */
  async function soon(id: string, r: QaRunning): Promise<Buffer> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error()), limitMs)))
    return Promise.race([picture(id, r), late]).finally(() => clearTimeout(timer))
  }

  async function look(id: string, r: QaRunning): Promise<string | undefined> {
    try {
      const small = shrink(await soon(id, r))
      sizes.set(keyOf(id, r.platform), { w: small.w, h: small.h })
      return `data:image/jpeg;base64,${small.jpeg.toString('base64')}`
    } catch {
      // Still starting, or not surely this work's: there is no picture, and the QA goes on.
      return undefined
    }
  }

  /** Two questions at once share the picture. */
  function shot(id: string, r: QaRunning): Promise<string | undefined> {
    const key = keyOf(id, r.platform)
    const now = taking.get(key) ?? look(id, r).finally(() => taking.delete(key))
    taking.set(key, now)
    return now
  }

  async function touchPhone(id: string, avd: string, act: QaTouch): Promise<void> {
    const shell = await serialOf(avd)
    const input = (args: string, secret = false): Promise<string> => ok(adb!, [...shell, `input ${args}`], { ...opts, secret })
    // W1628: one word between single quotes; `input` reads %s as a space.
    if ('write' in act) return void (await input(`text '${act.write.replaceAll("'", "'\\''").replaceAll(' ', '%s')}'`, true))
    if ('enter' in act) return void (await input('keyevent 66'))
    // Where nobody has seen the screen there is nothing to press on.
    const { w, h } = sizes.get(keyOf(id, 'android'))!
    const px = (part: number, of: number): number => Math.min(Math.round(part * of), of - 1)
    if ('press' in act) return void (await input(`tap ${px(act.press[0], w)} ${px(act.press[1], h)}`))
    const [from, to] = act.scroll === 'down' ? [0.7, 0.3] : [0.3, 0.7]
    await input(`swipe ${px(0.5, w)} ${px(from, h)} ${px(0.5, w)} ${px(to, h)} 300`)
  }

  const gone = (): Exclude<QaResult, { ok: true }> => ({ error: t('There is no QA running in this work') })

  return {
    /** W1633: `only` is the one platform to look at; all of them without it. */
    async live(id: string, only?: unknown): Promise<QaLive | null> {
      const on = await running(id)
      if (!on) return null
      // Stopped meanwhile: the file is gone with it.
      const since = (await stat(paneFile(id)).catch(() => null))?.mtimeMs
      if (since === undefined) return null
      const screens = await Promise.all(
        on.all.map(async (r) => {
          const src = only === undefined || only === r.platform ? await shot(id, r) : undefined
          return { platform: r.platform, ...(r.device && { device: r.device.name }), ...(src && { src }) }
        })
      )
      return { run: on.pane, since, held: holds.get(id) === on.pane, screens }
    },
    async take(id: string): Promise<QaResult> {
      const on = await running(id)
      if (!on) return gone()
      if (holds.get(id) === on.pane) return { ok: true }
      // Held before the key goes: a second press meanwhile sends no second Escape.
      holds.set(id, on.pane)
      if (await pressKey(on.pane, 'Escape', run)) return { ok: true }
      holds.delete(id)
      return { error: t('Could not write to the QA pane') }
    },
    async give(id: string): Promise<QaResult> {
      const on = await running(id)
      if (!on) return gone()
      if (holds.get(id) !== on.pane) return { ok: true }
      if (!(await sendText(on.pane, t('I have used the screen myself. Look at it again and go on where you were.'), run))) return { error: t('Could not write to the QA pane') }
      holds.delete(id)
      return { ok: true }
    },
    async touch(id: string, platform: unknown, what: unknown): Promise<QaResult> {
      const act = touchOf(what)
      const on = await running(id)
      if (!on) return gone()
      const cannot = { error: t('That could not be done on the screen') }
      const r = on.all.find((x) => x.platform === platform)
      if (!act || !r || r.platform === 'ios') return cannot
      if (holds.get(id) !== on.pane) return { error: t('Take the screen first') }
      if (r.platform === 'android' && 'write' in act && (/[^\x20-\x7e]/.test(act.write) || act.write.includes('%s'))) return { error: t('Android cannot write that from here: write it on the emulator') }
      try {
        if (r.platform === 'chrome') await onPage(id, limitMs, (send) => touchPage(send, act))
        else await touchPhone(id, r.device!.id, act)
        return { ok: true }
      } catch {
        // W1628: nothing of what was written is said.
        return cannot
      }
    },
    /** W1656, W1658: it only looks, so whoever has the screen keeps it. */
    async point(id: string, platform: unknown, at: unknown): Promise<QaPointed> {
      const act = touchOf({ press: at }) as { press: [number, number] } | null
      const on = await running(id)
      if (!on) return gone()
      const cannot = { error: t('That could not be pointed at') }
      const r = on.all.find((x) => x.platform === platform)
      if (!act || !r) return cannot
      try {
        const { picture: seen, place } = r.platform === 'chrome' ? await onPage(id, limitMs, (send) => pointOn(send, act.press)) : { picture: await soon(id, r), place: undefined }
        const kept = await saveGiven(id, seen, run)
        return 'path' in kept ? { picture: kept.path, ...(place && { place }) } : cannot
      } catch {
        return cannot
      }
    },
    /** W1626: Apple gives no way to press from outside. */
    async simulator(id: string): Promise<QaResult> {
      if (!(await running(id))?.all.some((r) => r.platform === 'ios')) return gone()
      return (await run('open', ['-a', 'Simulator'])).code === 0 ? { ok: true } : { error: t('The Simulator could not be opened') }
    }
  }
}
