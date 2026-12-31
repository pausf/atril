import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { endScripts, runScript } from './automations-script'
import { setLang } from './lang'
import { cleanTmp, tmp } from './test-helpers'

vi.mock('node:child_process', async (real) => {
  const actual = await real<typeof import('node:child_process')>()
  return { ...actual, spawn: vi.fn(actual.spawn) }
})

let cwd: string
beforeEach(() => {
  cwd = realpathSync(tmp())
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  vi.restoreAllMocks()
  setLang('es')
  cleanTmp()
})
// Linux gives a child sockets for pipes, and its bash cannot open one by its name; atril is only for the Mac.
const onMac = { skip: process.platform !== 'darwin' }
const run = (text: string, more: { url?: string; limitMs?: number } = {}) => runScript({ cwd, text, ...more })
const alive = (pid: number): boolean => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}
const pidIn = (name: string): number => Number(readFileSync(join(cwd, name), 'utf8'))

it('what it prints is what it found', onMac, async () => {
  expect(await run('echo uno; echo; printf "  \\n"; echo "dos  "; printf tres')).toEqual({ found: ['uno', 'dos', 'tres'], unread: [] })
  expect(await run('true')).toEqual({ found: [], unread: [] })
  expect(await run('printf "\\033[31mrojo\\033[0m\\r\\n"')).toEqual({ found: ['rojo'], unread: [] })
  // Accents cut in two by the pipe, and what goes to the other output of one that went well.
  expect(await run('printf "\\303"; sleep 0.1; printf "\\261\\n"; echo no >&2')).toEqual({ found: ['ñ'], unread: [] })
  // No character that a command line cannot carry.
  expect((await run('printf "a\\000b\\007c\\td\\n"')).found).toEqual(['a b c d'])
  const many = await run('for i in $(seq 1 53); do echo "l$i"; done; printf "%0400d\\n" 7')
  expect([many.found.length, many.found[0], many.found[49], many.found[50]]).toEqual([51, 'l1', 'l50', 'y 4 más'])
  expect((await run('printf "%0400d\\n" 7')).found[0]).toHaveLength(300)
  expect((await run('seq 1 50')).found).toHaveLength(50)
  const bad = await run('echo visto; for i in 1 2 3 4 5 6; do echo "e$i" >&2; done; exit 3')
  expect(bad).toEqual({ found: [], unread: [], failed: ['e2', 'e3', 'e4', 'e5', 'e6'] })
  // Where in the text, not in the pipe it came by.
  expect((await run('true\nif then')).failed?.[0]).toMatch(/^Línea 2: syntax error/)
  expect(await run('exit 4')).toEqual({ found: [], unread: [], failed: ['Terminó con el código 4 y sin decir por qué.'] })
  expect((await run('kill -9 $$')).failed).toEqual(['Terminó con el código — y sin decir por qué.'])
  // Line numbers of any length, and only where bash puts them.
  expect((await run(`${'true\n'.repeat(11)}if then`)).failed?.[0]).toMatch(/^Línea 12: /)
  expect((await run('echo "ver /dev/fd/3: line 9: x" >&2; exit 1')).failed).toEqual(['ver /dev/fd/3: line 9: x'])
  expect((await run('printf "%0400d\\n" 7 >&2; exit 1')).failed?.[0]).toHaveLength(300)
})

it('what is kept of an output has an end', onMac, async () => {
  // Of a line that does not end, its beginning; of the errors, their last.
  expect((await run('printf "%5000s" lost; sleep 0.2; echo fin')).found).toEqual(['fin'])
  expect((await run('printf "far%5000s\\n" near >&2; exit 1')).failed).toEqual(['near'])
  // One that ends before it has been read in whole breaks nothing.
  expect((await run(`echo ya; exit 0\n${'#'.repeat(1_000_000)}`)).found).toEqual(['ya'])
})

it('a script runs apart and is cut on time', onMac, async () => {
  vi.stubEnv('ATRIL_SECRET_THING', 'x')
  vi.stubEnv('PATH', `/opt/mine:${process.env['PATH']}`)
  const env = await run('pwd; env')
  expect(env.found[0]).toBe(cwd)
  // What bash itself adds goes apart.
  expect(env.found.slice(1).map((l) => l.split('=')[0]).filter((k) => !['PWD', 'SHLVL', '_', 'OLDPWD'].includes(k!)).sort()).toEqual(['HOME', 'LANG', 'PATH'])
  expect(env.found).toContain('LANG=es_ES.UTF-8')
  setLang('en')
  expect((await run('echo $LANG')).found).toEqual(['en_US.UTF-8'])
  setLang('es')
  expect(env.found.find((l) => l.startsWith('PATH='))).toMatch(/^PATH=\/opt\/mine:/)
  expect((await run('echo "$ATRIL_MR_URL"', { url: 'https://forge.test/mr/1' })).found).toEqual(['https://forge.test/mr/1'])
  // One that reads its input does not eat the lines that follow.
  expect((await run('cat\necho sigue')).found).toEqual(['sigue'])
  // What it leaves behind ends with it.
  await run('sleep 60 & echo $! > left')
  await vi.waitFor(() => expect(alive(pidIn('left'))).toBe(false))
  // One in a group of its own does not keep the run waiting.
  const early = Date.now()
  expect((await run('set -m; sleep 6 & echo hi')).found).toEqual(['hi'])
  expect(Date.now() - early).toBeLessThan(4000)
  // One that ended in time is not late, however long its pipes take.
  expect((await run('set -m; sleep 6 & echo hi', { limitMs: 600 })).found).toEqual(['hi'])
  const began = Date.now()
  expect(await run('(trap "" TERM; sleep 60) & echo $! > child; echo algo; wait', { limitMs: 400 })).toEqual({ found: [], unread: [], failed: ['Tardaba más de 5 minutos y lo he parado.'] })
  expect(Date.now() - began).toBeLessThan(5000)
  await vi.waitFor(() => expect(alive(pidIn('child'))).toBe(false))
})

it('a script ends when atril closes', onMac, async () => {
  const going = run('echo $$ > mine; sleep 60')
  await vi.waitFor(() => expect(existsSync(join(cwd, 'mine')) && pidIn('mine') > 0).toBe(true))
  endScripts()
  await going
  await vi.waitFor(() => expect(alive(pidIn('mine'))).toBe(false))
})

it('one that has ended is not ended again with atril', async () => {
  await run('true')
  const kill = vi.spyOn(process, 'kill')
  endScripts()
  expect(kill).not.toHaveBeenCalled()
})

it('one that cannot begin says why', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  expect((await runScript({ cwd: join(cwd, 'gone'), text: 'true' })).failed?.[0]).toMatch(/ENOENT/)
  expect(vi.getTimerCount()).toBe(0)
  // With no file left to open there is neither a process nor its pipes.
  const none = new EventEmitter()
  vi.mocked(spawn).mockImplementationOnce(() => (process.nextTick(() => none.emit('error', new Error('spawn EMFILE'))), none as never))
  expect((await run('true')).failed).toEqual(['spawn EMFILE'])
})
