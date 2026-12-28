import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { allowed } from './allowed'
import { cleanTmp, killTmux, makeRegisteredRepo, tmp, tmuxSock } from './test-helpers'
import { forgetWorkspace, openWorktree, removeWorkspace } from './workspaces'

let sock: string
let home: string
beforeEach(() => {
  sock = tmuxSock()
  home = tmp()
  process.env['ATRIL_TMUX_SOCKET'] = sock
  process.env['ATRIL_HOME'] = home
  makeRegisteredRepo(home)
})
afterEach(() => {
  killTmux(sock)
  delete process.env['ATRIL_TMUX_SOCKET']
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('closing a work forgets what it was always allowed', async () => {
  const open = async (branch: string) => {
    const r = await openWorktree({ repoId: 'demo', branch, agent: 'claude', argv: ['sh', '-c', 'sleep 300'] })
    if (!('workspace' in r)) throw new Error(r.error)
    return r.workspace
  }
  const [closed, forgotten, other] = [await open('feat/a'), await open('feat/b'), await open('feat/c')]
  mkdirSync(join(home, 'allowed'))
  for (const w of [closed, forgotten, other]) writeFileSync(join(home, 'allowed', w.session), 'pnpm test\n')
  expect(await allowed(closed.id)).toEqual(['pnpm test'])

  expect(await removeWorkspace(closed.id)).toEqual({ ok: true })
  expect(await forgetWorkspace(forgotten.id)).toEqual({ ok: true })
  expect(readdirSync(join(home, 'allowed'))).toEqual([other.session])
  // Opened again on the same branch, it starts with none.
  const again = await open('feat/a')
  expect(existsSync(join(home, 'allowed', again.session))).toBe(false)
  expect(await allowed(again.id)).toEqual([])
  expect(await allowed(other.id)).toEqual(['pnpm test'])
}, 60_000)
