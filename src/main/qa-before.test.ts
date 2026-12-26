import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { launchQa } from './qa'
import { beforeOf } from './qa-before'
import { serveQa } from './qa-ipc'
import { qaRetest } from './qa-report'
import type { Runner } from './run'
import { cleanTmp, tmp } from './test-helpers'
import { forgetWorkspace } from './workspaces'

let home: string
let path: string
let panes: string[]
let sent: string[]
/** What was kept when the agent was told something. */
let keptThen: string[]
const kept = (): string[] => {
  const dir = join(home, 'qa', 'w1.before')
  return lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.png')).sort() : []
}
const run: Runner = async (cmd, args) => {
  const said = (stdout = '') => ({ code: 0, stdout, stderr: '' })
  if (cmd !== 'tmux') return said('v1\n')
  if (args.includes('list-panes')) return said(['%1', ...panes].join('\n') + '\n')
  if (args.includes('split-window')) {
    keptThen = kept()
    panes = ['%7']
    return said('%7\n')
  }
  if (args.includes('send-keys') && args.includes('-l')) {
    keptThen = kept()
    sent.push(args.at(-1)!)
  }
  return said()
}
beforeEach(() => {
  home = tmp()
  path = tmp()
  panes = []
  sent = []
  keptThen = []
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(path, '.agents/changes/x'), { recursive: true })
  // An id that would climb out of a folder is a name like any other.
  writeFileSync(join(path, '.agents/changes/x/proposal.md'), '# x\n\n## Verification criteria\n\n- **W1** One.\n- **W2** Two.\n- **..** Three.\n')
  writeFileSync(join(path, 'package.json'), '{"scripts":{"dev":"x"}}')
  mkdirSync(join(home, 'qa', 'w1'), { recursive: true })
  const work = (id: string) => ({ id, repoId: 'demo', branch: 'feat/x', mode: 'worktree', path, baseCommit: 'abc', agent: 'claude', session: `atril-${id}`, paneId: '%1' })
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [work('w1'), work('w2')] }))
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

type Shot = [file: string, view: string | undefined, body: string]
function report(of: Record<string, Shot[]>): void {
  const dir = join(home, 'qa', 'w1')
  for (const [file, , body] of Object.values(of).flat()) writeFileSync(join(dir, file), body)
  writeFileSync(join(dir, 'report.json'), JSON.stringify({ criteria: Object.entries(of).map(([id, shots]) => ({ id, status: 'fail', note: '', steps: shots.map(([shot, view]) => ({ text: 's', shot, view })) })) }))
}
const url = (body: string): string => `data:image/png;base64,${Buffer.from(body).toString('base64')}`
const pair = (before: string, now: string) => ({ before: url(before), now: url(now) })

it('the captures of the run before are kept, one per criterion and screen', async () => {
  expect(await launchQa('w1', run)).toEqual({ ok: true })
  expect(kept()).toEqual([])

  const big: Shot = ['big.png', 'big', 'x'.repeat(2 * 1024 * 1024 + 1)]
  report({ W1: [['a.png', 'cart', 'empty'], ['b.png', 'cart', 'full'], ['c.png', undefined, 'nameless'], big, ['android-a.png', 'cart', 'phone']], W2: [['d.png', 'pay', 'pay']], '..': [['e.png', 'odd', 'odd']] })
  // One alone, in the pane there is: before it is told, and only that one.
  expect(await qaRetest('w1', 'W1', run)).toEqual({ ok: true })
  expect(sent).toHaveLength(1)
  expect(keptThen).toEqual(['c-W1/android.cart.png', 'c-W1/chrome.cart.png'])
  expect(readFileSync(join(home, 'qa', 'w1.before', 'c-W1', 'chrome.cart.png'), 'utf8')).toBe('full')
  await qaRetest('w1', '..', run)
  expect(kept()).toEqual(['c-../chrome.odd.png', 'c-W1/android.cart.png', 'c-W1/chrome.cart.png'])
  expect(existsSync(join(home, 'qa', 'w1', 'report.json'))).toBe(true)

  // One alone that has to launch it: the rest stay as they were.
  panes = []
  report({ W1: [['a.png', 'cart', 'other']], W2: [['d.png', 'paid', 'paid']] })
  // From before any was asked for by itself.
  utimesSync(join(home, 'qa', 'w1.live'), 1000, 1000)
  for (const f of ['a.png', 'd.png']) utimesSync(join(home, 'qa', 'w1', f), 2000, 2000)
  expect(await qaRetest('w1', 'W2', run)).toEqual({ ok: true })
  expect(keptThen).toEqual(['c-../chrome.odd.png', 'c-W1/android.cart.png', 'c-W1/chrome.cart.png', 'c-W2/chrome.paid.png'])
  expect(readFileSync(join(home, 'qa', 'w1.before', 'c-W1', 'chrome.cart.png'), 'utf8')).toBe('full')

  // Refused: nothing kept and nothing gone.
  expect(await launchQa('w1', run)).toHaveProperty('error')
  expect(await qaRetest('w1', 'W9', run)).toHaveProperty('error')
  expect(kept()).toEqual(keptThen)

  // All of them: what there was goes first.
  expect(await qaRetest('w1', null, run)).toEqual({ ok: true })
  expect(keptThen).toEqual(['c-W1/chrome.cart.png', 'c-W2/chrome.paid.png'])

  // It cannot be kept: the QA goes on.
  rmSync(join(home, 'qa', 'w1.before'), { recursive: true })
  writeFileSync(join(home, 'qa', 'w1.before'), 'a file')
  expect(await qaRetest('w1', 'W1', run)).toEqual({ ok: true })
  rmSync(join(home, 'qa', 'w1.before'))
  await qaRetest('w1', null, run)
  expect(kept()).not.toEqual([])
  expect(await forgetWorkspace('w1', run)).toEqual({ ok: true })
  expect(existsSync(join(home, 'qa', 'w1.before'))).toBe(false)
})

it('a criterion answers its screen before and now only when it changed', async () => {
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>()
  serveQa({ handle: (ch: string, h: never) => void handlers.set(ch, h) }, run, () => ({ jpeg: Buffer.from(''), w: 1, h: 1 }))
  const ask = (...a: unknown[]) => handlers.get('atril:qa:before')!(null, ...a)
  await launchQa('w1', run)
  report({ W1: [['a.png', 'cart', 'one'], ['b.png', 'pay', 'two']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toBeNull()
  await qaRetest('w1', null, run)
  expect(await ask('w1', 'W1')).toBeNull()

  // The last screen that changed, each by its own last capture.
  report({ W1: [['a.png', 'cart', 'ONE'], ['x.png', 'pay', 'other'], ['b.png', 'pay', 'two']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toEqual(pair('one', 'ONE'))
  report({ W1: [['a.png', 'cart', 'ONE'], ['b.png', 'pay', 'TWO']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toEqual(pair('two', 'TWO'))
  report({ W1: [['b.png', 'pay', 'TWO'], ['a.png', 'cart', 'ONE']] })
  expect(await ask('w1', 'W1')).toEqual(pair('one', 'ONE'))
  // Gone back to, it is the last one.
  report({ W1: [['a.png', 'cart', 'ONE'], ['b.png', 'pay', 'TWO'], ['a.png', 'cart', 'ONE']] })
  expect(await ask('w1', 'W1')).toEqual(pair('one', 'ONE'))
  // What is left of a work that is no more is nobody's.
  for (const part of ['', '.before', '.live']) cpSync(join(home, 'qa', `w1${part}`), join(home, 'qa', `w9${part}`), { recursive: true, preserveTimestamps: true })
  expect(await ask('w9', 'W1')).toBeNull()
  // Up to two megabytes.
  report({ W1: [['a.png', 'cart', 'x'.repeat(2 * 1024 * 1024)]] })
  expect(await ask('w1', 'W1')).not.toBeNull()
  report({ W1: [['a.png', 'cart', 'x'.repeat(2 * 1024 * 1024 + 1)]] })
  expect(await ask('w1', 'W1')).toBeNull()
  // Another device, another screen, one with no name.
  report({ W1: [['ios-a.png', 'cart', 'ONE'], ['n.png', undefined, 'x'], ['z.png', 'new', 'x']] })
  expect(await ask('w1', 'W1')).toBeNull()
  expect([await ask('w1', 'W2'), await ask('w2', 'W1'), await ask('../w1', 'W1'), await ask('w1', 'W9'), await ask('w1', 5)]).toEqual([null, null, null, null, null])

  // Only plain files of the two folders.
  report({ W1: [['a.png', 'cart', 'ONE']] })
  const old = join(home, 'qa', 'w1.before', 'c-W1', 'chrome.cart.png')
  rmSync(old)
  symlinkSync(join(path, 'package.json'), old)
  expect(await beforeOf('w1', 'W1')).toBeNull()
})

it('no pair is of two devices nor of two criteria', async () => {
  const ago = (file: string, s: number) => utimesSync(join(home, 'qa', file), new Date(Date.now() - s * 1000), new Date(Date.now() - s * 1000))
  const on = (...platforms: string[]) => writeFileSync(join(home, 'qa', 'w1.live'), JSON.stringify(platforms.map((platform) => ({ platform }))))
  // On an Android, and then on an iPhone, with the same names.
  on('android')
  report({ W1: [['a.png', 'cart', 'android']] })
  panes = ['%7']
  writeFileSync(join(home, 'qa', 'w1.pane'), '%7\n')
  await qaRetest('w1', null, run)
  expect(kept()).toEqual(['c-W1/android.cart.png'])
  on('ios')
  report({ W1: [['a.png', 'cart', 'iphone']] })
  expect(await beforeOf('w1', 'W1')).toBeNull()
  // On several, one that does not say which is of none.
  on('android', 'ios')
  report({ W1: [['android-b.png', 'cart', 'ANDROID'], ['a.png', 'cart', 'who']] })
  expect(await beforeOf('w1', 'W1')).toEqual(pair('android', 'ANDROID'))

  // Nor is it kept, and a name says its device only at its start.
  await qaRetest('w1', null, run)
  expect(kept()).toEqual(['c-W1/android.cart.png'])
  on('ios')
  report({ W1: [['my-android-a.png', 'cart', 'IPHONE']] })
  await qaRetest('w1', null, run)
  expect(kept()).toEqual(['c-W1/ios.cart.png'])
  on('android')
  report({ W1: [['android-b.png', 'cart', 'android']] })
  await qaRetest('w1', null, run)

  // One from before the device there is now is of none; the same device again is the same.
  on('android')
  report({ W1: [['android-b.png', 'cart', 'ANDROID']] })
  ago('w1/android-b.png', 60)
  expect(await beforeOf('w1', 'W1')).toBeNull()
  ago('w1.live', 90)
  expect(await beforeOf('w1', 'W1')).toEqual(pair('android', 'ANDROID'))

  // At the very moment it still counts, at both ends.
  const same = (file: string) => utimesSync(join(home, 'qa', file), 2000, 2000)
  mkdirSync(join(home, 'qa', 'w1.before', 'c-W1'), { recursive: true })
  writeFileSync(join(home, 'qa', 'w1.before', 'c-W1', 'end'), '')
  for (const f of ['w1/android-b.png', 'w1.live', 'w1.before/c-W1/end']) same(f)
  expect(await beforeOf('w1', 'W1')).toEqual(pair('android', 'ANDROID'))

  // W1 again: what is written from then on under a name of W2's is W1's.
  report({ W1: [['1.png', 'cart', 'one']], W2: [['2.png', 'pay', 'two']] })
  await qaRetest('w1', null, run)
  report({ W1: [['1.png', 'cart', 'ONE']], W2: [['2.png', 'pay', 'TWO']] })
  ago('w1/2.png', 30)
  await qaRetest('w1', 'W1', run)
  expect(await beforeOf('w1', 'W2')).toEqual(pair('two', 'TWO'))
  ago('w1.before/c-W2/end', 10)
  report({ W1: [['2.png', 'cart', 'W1 here']], W2: [['2.png', 'pay', 'W1 here']] })
  await qaRetest('w1', '..', run)
  expect(await beforeOf('w1', 'W2')).toBeNull()
  // Nor is it kept as W2's.
  await qaRetest('w1', 'W2', run)
  expect(kept()).toEqual(['c-W1/android.cart.png'])
})

it('a launch on the same device leaves since when as it was', async () => {
  const live = join(home, 'qa', 'w1.live')
  await launchQa('w1', run)
  utimesSync(live, 1000, 1000)
  panes = []
  await launchQa('w1', run)
  expect(lstatSync(live).mtimeMs).toBe(1_000_000)
  writeFileSync(live, '[{"platform":"android"}]')
  panes = []
  await launchQa('w1', run)
  expect(readFileSync(live, 'utf8')).toBe('[{"platform":"chrome"}]')
})
