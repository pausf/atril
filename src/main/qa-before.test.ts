import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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
  expect(keptThen).toEqual(['c-W1/android.cart.png', 'c-W1/cart.png'])
  expect(readFileSync(join(home, 'qa', 'w1.before', 'c-W1', 'cart.png'), 'utf8')).toBe('full')
  await qaRetest('w1', '..', run)
  expect(kept()).toEqual(['c-../odd.png', 'c-W1/android.cart.png', 'c-W1/cart.png'])
  expect(existsSync(join(home, 'qa', 'w1', 'report.json'))).toBe(true)

  // One alone that has to launch it: the rest stay as they were.
  panes = []
  report({ W1: [['a.png', 'cart', 'other']], W2: [['d.png', 'paid', 'paid']] })
  expect(await qaRetest('w1', 'W2', run)).toEqual({ ok: true })
  expect(keptThen).toEqual(['c-../odd.png', 'c-W1/android.cart.png', 'c-W1/cart.png', 'c-W2/paid.png'])
  expect(readFileSync(join(home, 'qa', 'w1.before', 'c-W1', 'cart.png'), 'utf8')).toBe('full')

  // Refused: nothing kept and nothing gone.
  expect(await launchQa('w1', run)).toHaveProperty('error')
  expect(await qaRetest('w1', 'W9', run)).toHaveProperty('error')
  expect(kept()).toEqual(keptThen)

  // All of them: what there was goes first.
  expect(await qaRetest('w1', null, run)).toEqual({ ok: true })
  expect(keptThen).toEqual(['c-W1/cart.png', 'c-W2/paid.png'])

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
  report({ W1: [['a.png', 'cart', 'one'], ['b.png', 'pay', 'two']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toBeNull()
  await launchQa('w1', run)
  expect(await ask('w1', 'W1')).toBeNull()

  // The last screen that changed, each by its own last capture.
  report({ W1: [['a.png', 'cart', 'ONE'], ['x.png', 'pay', 'other'], ['b.png', 'pay', 'two']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toEqual(pair('one', 'ONE'))
  report({ W1: [['a.png', 'cart', 'ONE'], ['b.png', 'pay', 'TWO']], W2: [['d.png', 'pay', 'same']] })
  expect(await ask('w1', 'W1')).toEqual(pair('two', 'TWO'))
  report({ W1: [['b.png', 'pay', 'TWO'], ['a.png', 'cart', 'ONE']] })
  expect(await ask('w1', 'W1')).toEqual(pair('one', 'ONE'))
  // Another device, another screen, one with no name.
  report({ W1: [['ios-a.png', 'cart', 'ONE'], ['n.png', undefined, 'x'], ['z.png', 'new', 'x']] })
  expect(await ask('w1', 'W1')).toBeNull()
  expect([await ask('w1', 'W2'), await ask('w2', 'W1'), await ask('../w1', 'W1'), await ask('w1', 'W9'), await ask('w1', 5)]).toEqual([null, null, null, null, null])

  // Only plain files of the two folders.
  report({ W1: [['a.png', 'cart', 'ONE']] })
  const old = join(home, 'qa', 'w1.before', 'c-W1', 'cart.png')
  rmSync(old)
  symlinkSync(join(path, 'package.json'), old)
  expect(await beforeOf('w1', 'W1')).toBeNull()
})
