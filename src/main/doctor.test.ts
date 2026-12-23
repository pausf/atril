import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Runner } from './run'

// The tool list is read when the module loads: a fresh one per test, or a broken list would pass unseen.
let doctor: typeof import('./doctor').doctor
let installTool: typeof import('./doctor').installTool
let quoteAppleScript: typeof import('./doctor').quoteAppleScript
beforeEach(async () => {
  vi.resetModules()
  ;({ doctor, installTool, quoteAppleScript } = await import('./doctor'))
})

const INSTALL = {
  git: 'xcode-select --install',
  tmux: 'brew install tmux',
  claude: 'curl -fsSL https://claude.ai/install.sh | bash',
  jira: 'brew install ankitpokhrel/jira-cli/jira-cli',
  libretto: 'go install github.com/pausf/libretto-automata/cmd/libretto@latest && mkdir -p ~/.local/bin && ln -sf "$(go env GOPATH)/bin/libretto" ~/.local/bin/libretto'
}

const HOMEBREW = '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'

describe('doctor', () => {
  it('names each missing tool with its install command', async () => {
    const fake: Runner = async (cmd) => {
      if (cmd === 'tmux') return { code: 1, stdout: '', stderr: 'spawn tmux ENOENT' }
      if (cmd === 'jira') return { code: 127, stdout: '', stderr: 'command not found' }
      return { code: 0, stdout: `${cmd} version 1.2.3\n`, stderr: '' }
    }

    const report = await doctor(fake)

    expect(report.map((r) => r.tool)).toEqual(['git', 'tmux', 'claude', 'jira', 'libretto'])
    const bad = report.filter((r) => !r.ok)
    expect(bad.map((r) => r.tool)).toEqual(['tmux', 'jira'])
    for (const r of bad) {
      expect(r.install).toBe(INSTALL[r.tool as keyof typeof INSTALL])
      expect(r.problem).toBeTruthy()
    }
    const good = report.filter((r) => r.ok)
    expect(good.map((r) => r.tool)).toEqual(['git', 'claude', 'libretto'])
    expect(good.every((r) => r.problem === undefined && r.version)).toBe(true)
  })

  it('asks each tool for its version the way that tool understands', async () => {
    const calls: string[] = []
    const fake: Runner = async (cmd, args) => {
      calls.push([cmd, ...args].join(' '))
      return { code: 0, stdout: 'v\n', stderr: '' }
    }

    await doctor(fake)

    expect(calls).toEqual(['git --version', 'tmux -V', 'claude --version', 'jira version', 'libretto --version', 'claude auth status --json'])
  })

  it('without Homebrew the install brings it first', async () => {
    const calls: string[] = []
    const mac = (missing: string[], brew = 1): Runner => async (cmd, _args, opts) => {
      calls.push(cmd)
      expect(opts?.timeoutMs).toBe(5000)
      if (cmd === 'brew') return { code: brew, stdout: '', stderr: 'spawn brew ENOENT' }
      return missing.includes(cmd) ? { code: 1, stdout: '', stderr: 'ENOENT' } : { code: 0, stdout: 'v 1\n', stderr: '' }
    }
    const installs = async (run: Runner) => Object.fromEntries((await doctor(run)).map((r) => [r.tool, r.install]))

    const bare = await installs(mac(['git', 'tmux', 'claude', 'jira']))
    expect(bare['tmux']).toBe(`${HOMEBREW} && /opt/homebrew/bin/brew install tmux`)
    expect(bare['jira']).toBe(`${HOMEBREW} && /opt/homebrew/bin/brew install ankitpokhrel/jira-cli/jira-cli`)
    // Only what Homebrew installs is changed.
    expect(bare['git']).toBe(INSTALL.git)
    expect(bare['claude']).toBe(INSTALL.claude)

    // A slow brew is there: it is not installed again.
    expect((await installs(mac(['tmux'], 124)))['tmux']).toBe(INSTALL.tmux)

    // Nothing of its own missing: brew is not asked.
    calls.length = 0
    await doctor(mac(['claude']))
    expect(calls).not.toContain('brew')

    const opened: string[] = []
    const none = mac([])
    await installTool('rg', async (cmd, args, opts) => (cmd === 'osascript' ? (opened.push(args[3]!), { code: 0, stdout: '', stderr: '' }) : none(cmd, args, opts)))
    expect(opened).toEqual([`tell application "Terminal" to do script "${quoteAppleScript(`${HOMEBREW} && /opt/homebrew/bin/brew install ripgrep`)}"`])
  })

  it("claude's row says whether it is signed in and nothing else", async () => {
    const claude = async (auth: { code: number; stdout: string }) => {
      const limits: Array<number | undefined> = []
      const report = await doctor(async (cmd, args, opts) => {
        if (cmd !== 'claude' || args[0] !== 'auth') return { code: 0, stdout: `${cmd} 1\n`, stderr: '' }
        limits.push(opts?.timeoutMs)
        return { ...auth, stderr: '' }
      })
      expect(limits).toEqual([5000])
      return report.find((r) => r.tool === 'claude')
    }
    const row = { tool: 'claude', ok: true, version: 'claude 1', install: INSTALL.claude }

    expect(await claude({ code: 0, stdout: '{"loggedIn":true,"email":"you@acme.dev","orgName":"acme"}' })).toEqual({ ...row, signedIn: true })
    expect(await claude({ code: 1, stdout: '{"loggedIn":false}' })).toEqual({ ...row, signedIn: false })
    for (const stdout of ['', "error: unknown command 'auth'", 'null', '{"loggedIn":"no"}']) {
      const unknown = await claude({ code: 1, stdout })
      expect(unknown).toEqual(row)
      expect(unknown).not.toHaveProperty('signedIn')
    }
  })

  it('a version and a problem are one clean line', async () => {
    const report = await doctor(async (cmd) => {
      if (cmd === 'git') return { code: 0, stdout: '\n git version 2\nmore', stderr: '' }
      if (cmd === 'tmux') return { code: 1, stdout: '', stderr: '\n ENOENT\nmore' }
      return { code: 3, stdout: '', stderr: '' }
    })
    expect(report.map((r) => r.version ?? r.problem)).toEqual([
      'git version 2',
      'no responde a -V: ENOENT',
      '--version falló con código 3',
      'version falló con código 3',
      '--version falló con código 3'
    ])
  })

  it('a hung tool is reported after 5 s', async () => {
    const limits: Array<number | undefined> = []
    // The runner's own timeout answers 124 once timeoutMs passes: a hung claude looks like that.
    const fake: Runner = async (cmd, _args, opts) => {
      limits.push(opts?.timeoutMs)
      return cmd === 'claude' ? { code: 124, stdout: '', stderr: '' } : { code: 0, stdout: `${cmd} 1\n`, stderr: '' }
    }

    const report = await doctor(fake)

    expect(limits).toEqual([5000, 5000, 5000, 5000, 5000])
    const claude = report.find((r) => r.tool === 'claude')!
    expect(claude.ok).toBe(false)
    expect(claude.problem).toBe('no responde en 5 s')
    expect(claude.install).toBe(INSTALL.claude)
    expect(report.filter((r) => r.ok).map((r) => r.tool)).toEqual(['git', 'tmux', 'jira', 'libretto'])
  })
})

describe('install', () => {
  it('one Terminal installs everything an agent needs', async () => {
    const asked = async (name: string, missing: string[], brew = true): Promise<string[]> => {
      const opened: string[] = []
      const answer = await installTool(name, async (cmd, args) => {
        if (cmd === 'osascript') opened.push(args[3]!)
        const gone = cmd === 'brew' ? !brew : missing.includes(cmd)
        return gone ? { code: 1, stdout: '', stderr: 'ENOENT' } : { code: 0, stdout: 'v 1\n', stderr: '' }
      })
      expect(answer).toEqual({ ok: true })
      return opened
    }
    const script = (command: string) => [`tell application "Terminal" to do script "${quoteAppleScript(command)}"`]

    expect(await asked('missing', ['git', 'tmux', 'claude', 'jira', 'libretto'])).toEqual(script(`${INSTALL.tmux} && ${INSTALL.claude} && ${INSTALL.git}`))
    expect(await asked('missing', ['git', 'tmux', 'claude'], false)).toEqual(script(`${HOMEBREW} && /opt/homebrew/bin/brew install tmux && ${INSTALL.claude}`))
    // git alone, on a Mac without Homebrew: nothing brings Homebrew, so git's own command stays.
    expect(await asked('missing', ['git'], false)).toEqual(script(INSTALL.git))
    expect(await asked('missing', ['jira'])).toEqual([])
    expect(await asked('claude-login', [])).toEqual(script('PATH="$HOME/.local/bin:$PATH" claude auth login'))
  })

  it('opens the terminal with the listed command only', async () => {
    const calls: Array<[string, string[]]> = []
    const ok: Runner = async (cmd, args) => {
      calls.push([cmd, args])
      return { code: 0, stdout: '', stderr: '' }
    }

    expect(await installTool('tmux', ok)).toEqual({ ok: true })
    expect(calls).toEqual([
      ['brew', ['--version']],
      ['osascript', ['-e', 'tell application "Terminal" to activate', '-e', 'tell application "Terminal" to do script "brew install tmux"']]
    ])

    calls.length = 0
    expect(await installTool('tmux; rm -rf /', ok)).toEqual({ error: 'herramienta desconocida: tmux; rm -rf /' })
    expect(await installTool('', ok)).toHaveProperty('error')
    expect(calls).toEqual([])

    const denied: Runner = async () => ({ code: 1, stdout: '', stderr: '\nnot allowed\nsecond line' })
    expect(await installTool('git', denied)).toEqual({ error: 'not allowed' })
    expect(await installTool('git', async () => ({ code: 7, stdout: '', stderr: '' }))).toEqual({ error: 'osascript falló con código 7' })

    expect(quoteAppleScript('echo "a\\b"')).toBe('echo \\"a\\\\b\\"')
  })
})

describe('libretto row', () => {
  it('a missing libretto is a doctor problem with its install command', async () => {
    // The real runner answers 127 for a command it cannot find: neither bundled nor on the PATH.
    const fake: Runner = async (cmd) => (cmd === 'libretto' ? { code: 127, stdout: '', stderr: 'spawn libretto ENOENT' } : { code: 0, stdout: `${cmd} 1\n`, stderr: '' })
    const row = (await doctor(fake)).find((r) => r.tool === 'libretto')!
    expect(row.ok).toBe(false)
    expect(row.problem).toContain('spawn libretto ENOENT')
    expect(row.install).toBe(INSTALL.libretto)

    const calls: string[][] = []
    const ok: Runner = async (_cmd, args) => {
      calls.push(args)
      return { code: 0, stdout: '', stderr: '' }
    }
    expect(await installTool('libretto', ok)).toEqual({ ok: true })
    expect(calls[0]![3]).toBe(`tell application "Terminal" to do script "${quoteAppleScript(INSTALL.libretto)}"`)
  })
})

describe('rg install', () => {
  it('rg installs from Terminal', async () => {
    const calls: string[][] = []
    const ok: Runner = async (_cmd, args) => {
      calls.push(args)
      return { code: 0, stdout: '', stderr: '' }
    }
    expect(await installTool('rg', ok)).toEqual({ ok: true })
    expect(calls.at(-1)![3]).toBe('tell application "Terminal" to do script "brew install ripgrep"')
    calls.length = 0
    expect(await installTool('ripgrep', ok)).toHaveProperty('error')
    expect(await installTool('rg; ls', ok)).toHaveProperty('error')
    expect(calls).toEqual([])
  })

  it('rg is not a doctor row', async () => {
    const seen: string[] = []
    const ok: Runner = async (cmd) => {
      seen.push(cmd)
      return { code: 0, stdout: `${cmd} 1\n`, stderr: '' }
    }
    expect((await doctor(ok)).map((r) => r.tool)).toEqual(['git', 'tmux', 'claude', 'jira', 'libretto'])
    expect(seen).not.toContain('rg')
  })
})
