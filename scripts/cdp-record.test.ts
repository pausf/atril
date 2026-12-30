import { EventEmitter } from 'node:events'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { until } from '../test/wait'
import { checkFake, concatList, fakeShell, ffmpegArgs, launch, record } from './cdp-record.mjs'

const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-rec-t-')))
  made.push(d)
  return d
}
/** A worktree whose Electron binary is installed, as `launch` requires (W1310). */
const withElectron = (): string => {
  const root = tmp()
  const dist = join(root, 'node_modules/electron/dist/Electron.app/Contents/MacOS')
  mkdirSync(dist, { recursive: true })
  writeFileSync(join(dist, 'Electron'), '')
  writeFileSync(join(root, 'node_modules/electron/path.txt'), 'Electron.app/Contents/MacOS/Electron')
  return root
}
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})

describe('cdp-record', () => {
  it('frames last until the next one and encode to mp4 and gif', () => {
    const list = concatList(
      [
        { file: '/f/a.jpg', ts: 100 },
        { file: '/f/b.jpg', ts: 100.5 },
        { file: '/f/c.jpg', ts: 100.51 }
      ],
      103
    )
    expect(list.trim().split('\n')).toEqual(["file '/f/a.jpg'", 'duration 0.500', "file '/f/c.jpg'", 'duration 2.500', "file '/f/c.jpg'"])
    // The last frame is held at least a second.
    expect(concatList([{ file: '/f/a.jpg', ts: 100 }], 100.2)).toContain('duration 1.000')
    expect(() => concatList([], 1)).toThrow(/no frames/)
    // Something that moves paints sixty times a second: two seconds of it last two seconds, and end as the page did.
    const spun = concatList(Array.from({ length: 121 }, (_, i) => ({ file: `/f/${i}.jpg`, ts: 100 + i / 60 })), 103)
    const each = [...spun.matchAll(/^duration (.+)$/gm)].map((m) => Number(m[1]))
    expect([each.reduce((sum, d) => sum + d, 0).toFixed(1), Math.min(...each) >= 0.04, spun.trimEnd().split('\n').at(-1)]).toEqual(['3.0', true, "file '/f/120.jpg'"])

    const [mp4, gif] = ffmpegArgs('/f/list.txt', '/out/demo')
    expect(mp4.join(' ')).toContain('-f concat -safe 0 -i /f/list.txt')
    expect(mp4.join(' ')).toMatch(/scale=trunc\(iw\/2\)\*2:trunc\(ih\/2\)\*2/)
    expect(mp4).toContain('libx264')
    expect(mp4.join(' ')).toContain('yuv420p')
    expect(mp4.at(-1)).toBe('/out/demo.mp4')
    expect(gif.slice(gif.indexOf('-i'), gif.indexOf('-i') + 2)).toEqual(['-i', '/out/demo.mp4'])
    expect(gif.join(' ')).toMatch(/palettegen.*paletteuse/)
    expect(gif.at(-1)).toBe('/out/demo.gif')
  })

  it('the fake shell puts the fake claude first', () => {
    const dir = tmp()
    const { shell, doubles } = fakeShell(dir)
    expect(doubles).toBe(join(dir, 'doubles'))
    for (const f of [shell, join(doubles, 'claude'), join(doubles, 'kubectl')]) expect(statSync(f).mode & 0o111).toBeTruthy()
    expect(execFileSync(shell, ['-ilc', 'command -v claude'], { encoding: 'utf8' }).trim()).toBe(join(doubles, 'claude'))
    expect(execFileSync(shell, ['-c', 'command -v claude'], { encoding: 'utf8' }).trim()).toBe(join(doubles, 'claude'))
    // Nor the clusters of whoever records: the Pods screen asks as soon as it opens.
    expect(execFileSync(shell, ['-ilc', 'command -v kubectl'], { encoding: 'utf8' }).trim()).toBe(join(doubles, 'kubectl'))
    expect(() => execFileSync(shell, ['-c', 'kubectl config get-contexts'], { stdio: 'pipe' })).toThrow(expect.objectContaining({ status: 1, message: expect.stringContaining('no clusters here') }))
    expect(() => checkFake(shell, doubles)).not.toThrow()
    // A shell that does not put the doubles first is refused, naming what it found.
    const plain = join(dir, 'plain')
    writeFileSync(plain, '#!/bin/sh\nPATH=/usr/bin:/bin; export PATH\nshift; exec /bin/sh -c "$@"\n', { mode: 0o755 })
    expect(() => checkFake(plain, doubles)).toThrow(/not the fake/)
  })

  it('launch starts a dev atril only inside the safe setup', async () => {
    const root = withElectron()
    const close = vi.fn(async () => undefined)
    const page = { context: () => ({ browser: () => ({ close }) }) }
    const calls: Array<{ cmd: string; args: string[]; opts: { cwd: string; env: NodeJS.ProcessEnv; detached: boolean } }> = []
    const child = Object.assign(new EventEmitter(), { pid: 4242 })
    const spawn = vi.fn((cmd: string, args: string[], opts: { cwd: string; env: NodeJS.ProcessEnv; detached: boolean }) => {
      calls.push({ cmd, args, opts })
      return child
    })
    let tries = 0
    const attach = vi.fn(async () => {
      if (++tries < 2) throw new Error('no page on port yet')
      return page
    })
    const exec = vi.fn()
    const kill = vi.fn()
    const order: string[] = []
    const seed = vi.fn((home: string, socket: string) => {
      order.push('seed')
      expect(existsSync(home)).toBe(true)
      expect(socket).toMatch(/^atril-rec-/)
    })
    spawn.mockImplementationOnce((cmd, args, opts) => {
      order.push('spawn')
      calls.push({ cmd, args, opts })
      return child
    })
    const got = await launch({ root, seed, spawn, attach, exec, kill, everyMs: 1, settleMs: 1 })
    made.push(got.home)
    expect(order).toEqual(['seed', 'spawn'])
    expect(got.page).toBe(page)
    const [{ cmd, args, opts }] = calls
    expect([cmd, ...args]).toEqual(['pnpm', '-s', 'dev'])
    expect(opts.cwd).toBe(root)
    expect(opts.detached).toBe(true)
    const env = opts.env
    expect(env['ATRIL_HOME']).toBe(got.home)
    // A recording is published: the skills and conversations of whoever records are never in it.
    expect(env['ATRIL_CLAUDE_DIR']).toBe(join(got.home, 'claude'))
    // Opening a work writes its folder in it: never the person's.
    expect(env['ATRIL_CLAUDE_JSON']).toBe(join(got.home, 'claude.json'))
    expect(got.home.startsWith(realpathSync(tmpdir()))).toBe(true)
    expect(env['ATRIL_TMUX_SOCKET']).toMatch(/^atril-rec-/)
    const port = Number(env['ATRIL_CDP_PORT'])
    expect(port).toBeGreaterThanOrEqual(40000)
    expect(port).toBeLessThanOrEqual(59999)
    expect(env['ATRIL_LAUNCH_TOKEN']).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(env['SHELL']).toBe(join(got.home, 'fake', 'shell'))
    expect(attach).toHaveBeenLastCalledWith(port, env['ATRIL_LAUNCH_TOKEN'])
    // Attached again once the window settled, the first connection closed.
    expect(attach).toHaveBeenCalledTimes(3)
    expect(close).toHaveBeenCalledTimes(1)

    await got.stop()
    expect(kill).toHaveBeenCalledWith(-4242, 'SIGTERM')
    expect(exec.mock.calls).toEqual([
      ['pkill', ['-f', `${root}/node_modules`]],
      ['tmux', ['-L', env['ATRIL_TMUX_SOCKET'], 'kill-server']]
    ])

    expect(existsSync(got.home)).toBe(false)

    // A child that exits before a page answers: rejected at once with its code and its last output.
    const dead = Object.assign(new EventEmitter(), { pid: 77 })
    const dies = vi.fn((_c: string, _a: string[], o: { env: NodeJS.ProcessEnv }) => {
      made.push(o.env['ATRIL_HOME']!)
      writeFileSync(join(o.env['ATRIL_HOME']!, 'dev.log'), 'atril: ATRIL_CDP_PORT 41234 is busy\n')
      setTimeout(() => dead.emit('exit', 1), 5)
      return dead
    })
    const never = vi.fn(async () => {
      throw new Error('no page')
    })
    await expect(launch({ root, spawn: dies, attach: never, exec: vi.fn(), kill: vi.fn(), everyMs: 1 })).rejects.toThrow(/exited with code 1[\s\S]*is busy/)

    // A page that never answers: rejected after the timeout, the child stopped.
    const slow = Object.assign(new EventEmitter(), { pid: 88 })
    const kill2 = vi.fn()
    const spawn3 = vi.fn((_c: string, _a: string[], o: { env: NodeJS.ProcessEnv }) => {
      made.push(o.env['ATRIL_HOME']!)
      return slow
    })
    await expect(launch({ root, spawn: spawn3, attach: never, exec: vi.fn(), kill: kill2, everyMs: 1, timeoutMs: 30 })).rejects.toThrow(/no page/)
    expect(kill2).toHaveBeenCalledWith(-88, 'SIGTERM')
    // Its folder goes with it, however it ends.
    expect(made.filter((d) => /atril-rec-(?!t-)/.test(d) && existsSync(d))).toEqual([])
  })

  it('launch refuses a worktree whose Electron is not installed', async () => {
    const spawn = vi.fn()
    const seed = vi.fn()
    const fresh = tmp()
    const half = tmp()
    mkdirSync(join(half, 'node_modules/electron'), { recursive: true })
    writeFileSync(join(half, 'node_modules/electron/path.txt'), 'Electron.app/Contents/MacOS/Electron')
    for (const root of [fresh, half])
      await expect(launch({ root, seed, spawn, attach: vi.fn(), exec: vi.fn(), kill: vi.fn() })).rejects.toThrow(
        'node node_modules/electron/install.js && pnpm -s run rebuild'
      )
    expect(seed).not.toHaveBeenCalled()
    expect(spawn).not.toHaveBeenCalled()
  })

  it('a screen that goes still is recorded as it ended', async () => {
    const b64 = (s: string) => Buffer.from(s).toString('base64')
    const cdp = Object.assign(new EventEmitter(), {
      send: vi.fn(async (method: string) => {
        // The compositor's last change never arrives as a frame: only a photo has it.
        if (method === 'Page.startScreencast') cdp.emit('Page.screencastFrame', { data: b64('halfway'), sessionId: 1, metadata: { timestamp: Date.now() / 1000 } })
        return method === 'Page.captureScreenshot' ? { data: b64('ended') } : {}
      })
    })
    const page = { context: () => ({ newCDPSession: async () => cdp }) }
    const photos = (): number => cdp.send.mock.calls.filter((c) => c[0] === 'Page.captureScreenshot').length
    let files: string[] = []
    const exec = vi.fn((_c: string, args: string[]) => {
      const from = args[args.indexOf('-i') + 1]!
      if (!from.endsWith('list.txt')) return
      const list = readFileSync(from, 'utf8')
      files = [...list.matchAll(/^file '(.*)'$/gm)].map((m) => readFileSync(m[1]!, 'utf8'))
    })
    await record(page, join(tmp(), 'demo'), () => until(() => photos() === 1), { exec, tmpRoot: tmp(), stillMs: 100 })
    expect(files).toEqual(['halfway', 'ended', 'ended'])
    expect(photos()).toBe(1)
  })

  it('record acks frames stops on failure and encodes', async () => {
    const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')
    const fakePage = () => {
      const cdp = Object.assign(new EventEmitter(), {
        send: vi.fn(async (method: string) => {
          if (method === 'Page.startScreencast') {
            cdp.emit('Page.screencastFrame', { data: JPEG, sessionId: 1, metadata: { timestamp: 10 } })
            cdp.emit('Page.screencastFrame', { data: JPEG, sessionId: 2, metadata: { timestamp: 10.5 } })
          }
          return {}
        })
      })
      return { page: { context: () => ({ newCDPSession: vi.fn(async () => cdp) }) }, cdp }
    }
    const root = tmp()
    const out = join(tmp(), 'demo')
    const { page, cdp } = fakePage()
    const exec = vi.fn()
    const drive = vi.fn(async () => undefined)
    expect(await record(page, out, drive, { exec, tmpRoot: root })).toEqual({ mp4: `${out}.mp4`, gif: `${out}.gif` })
    expect(drive).toHaveBeenCalledWith(page)
    const sent = cdp.send.mock.calls.map((c) => c[0])
    expect(sent[0]).toBe('Page.startScreencast')
    expect(cdp.send).toHaveBeenCalledWith('Page.screencastFrameAck', { sessionId: 1 })
    expect(cdp.send).toHaveBeenCalledWith('Page.screencastFrameAck', { sessionId: 2 })
    expect(sent).toContain('Page.stopScreencast')
    expect(exec).toHaveBeenCalledTimes(2)
    const list = exec.mock.calls[0]![1][exec.mock.calls[0]![1].indexOf('-i') + 1]
    expect(exec.mock.calls.map((c) => c[1])).toEqual(ffmpegArgs(list, out))
    expect(exec.mock.calls[0]![0]).toBe(process.env['FFMPEG'] || '/opt/homebrew/bin/ffmpeg')
    expect(readdirSync(root)).toEqual([])

    // A drive that throws: the screencast still stops, nothing is encoded, the error comes back, nothing is left.
    const failing = fakePage()
    const exec2 = vi.fn()
    await expect(record(failing.page, out, async () => { throw new Error('the button is gone') }, { exec: exec2, tmpRoot: root })).rejects.toThrow('the button is gone')
    expect(failing.cdp.send.mock.calls.map((c) => c[0])).toContain('Page.stopScreencast')
    expect(exec2).not.toHaveBeenCalled()
    expect(readdirSync(root)).toEqual([])
  })
})
