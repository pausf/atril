import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loginPath, useBundledLibretto } from './login-path'
import { run, type Runner } from './run'

const env = { SHELL: '/bin/zsh', HOME: '/Users/ana', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' }
const usual = ['/Users/ana/.local/bin', '/opt/homebrew/bin', '/usr/local/bin']

describe('login path', () => {
  it("the shell's path comes first and nothing repeats", async () => {
    const calls: Array<[string, string[], number | undefined]> = []
    const run: Runner = async (cmd, args, opts) => {
      calls.push([cmd, args, opts?.timeoutMs])
      // A chatty .zshrc prints before the markers.
      return { code: 0, stdout: 'Welcome!\n__ATRIL_PATH__/Users/ana/.asdf/shims:/opt/homebrew/bin:/usr/bin__ATRIL_PATH__', stderr: '' }
    }
    const path = await loginPath(run, env)
    expect(path.split(':')).toEqual(['/Users/ana/.asdf/shims', '/opt/homebrew/bin', '/usr/bin', '/Users/ana/.local/bin', '/usr/local/bin', '/bin', '/usr/sbin', '/sbin'])
    expect(calls).toEqual([['/bin/zsh', ['-ilc', 'printf "__ATRIL_PATH__%s__ATRIL_PATH__" "$PATH"'], 3000]])
  })

  it('a silent or slow shell still adds the usual folders', async () => {
    for (const answer of [{ code: 124, stdout: '', stderr: '' }, { code: 0, stdout: '/garbage', stderr: '' }, { code: 1, stdout: '', stderr: 'boom' }]) {
      const path = await loginPath(async () => answer, env)
      expect(path.split(':')).toEqual([...usual, '/usr/bin', '/bin', '/usr/sbin', '/sbin'])
    }
  })
})

describe('bundled libretto', () => {
  const made: string[] = []
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
  })
  /** A folder with a `libretto` that answers its own name. */
  const cli = (name: string): string => {
    const d = join(realpathSync(mkdtempSync(join(tmpdir(), 'atril-lb-'))), name)
    made.push(join(d, '..'))
    mkdirSync(d)
    writeFileSync(join(d, 'libretto'), `#!/bin/sh\necho ${name}\n`)
    chmodSync(join(d, 'libretto'), 0o755)
    return d
  }

  it('a bundled libretto runs before the one on the PATH', async () => {
    const own = cli('own')
    const bundled = cli('bundled')
    const env: NodeJS.ProcessEnv = { PATH: [own, bundled, '/usr/bin', '/bin'].join(':'), HOME: '/Users/ana' }
    useBundledLibretto(env, bundled)
    expect(env.PATH!.split(':')).toEqual([bundled, own, '/usr/bin', '/bin'])
    expect(env).toEqual({ PATH: env.PATH, HOME: '/Users/ana' })
    expect((await run('libretto', ['--version'], { env })).stdout.trim()).toBe('bundled')
  })

  it('without a bundled libretto the one on the PATH runs', async () => {
    const own = cli('own')
    const empty = join(own, '..', 'empty-bin')
    mkdirSync(empty)
    const env: NodeJS.ProcessEnv = { PATH: [own, '/usr/bin', '/bin'].join(':') }
    useBundledLibretto(env, empty)
    expect(env).toEqual({ PATH: [own, '/usr/bin', '/bin'].join(':') })
    expect((await run('libretto', ['--version'], { env })).stdout.trim()).toBe('own')
  })
})
