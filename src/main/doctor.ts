import type { DoctorReport, ToolReport } from '../preload/api'
import type { Runner } from './run'
import { t } from './lang'

export type { DoctorReport, ToolReport }

const TOOLS: ReadonlyArray<{ tool: string; versionArgs: string[]; install: string }> = [
  { tool: 'git', versionArgs: ['--version'], install: 'xcode-select --install' },
  { tool: 'tmux', versionArgs: ['-V'], install: 'brew install tmux' },
  { tool: 'claude', versionArgs: ['--version'], install: 'curl -fsSL https://claude.ai/install.sh | bash' },
  { tool: 'jira', versionArgs: ['version'], install: 'brew install ankitpokhrel/jira-cli/jira-cli' },
  // W1143: ~/.local/bin is always on Atril's PATH (W128); Go's own bin folder is not.
  {
    tool: 'libretto',
    versionArgs: ['--version'],
    install: 'go install github.com/pausf/libretto-automata/cmd/libretto@latest && mkdir -p ~/.local/bin && ln -sf "$(go env GOPATH)/bin/libretto" ~/.local/bin/libretto'
  }
]

/** Installable from the app but not a doctor row: only the spec check needs it (W960). */
const INSTALL_ONLY: ReadonlyArray<{ tool: string; install: string }> = [
  { tool: 'rg', install: 'brew install ripgrep' },
  // A claude installed a moment ago is in ~/.local/bin, which a new Mac's Terminal does not look in.
  { tool: 'claude-login', install: 'PATH="$HOME/.local/bin:$PATH" claude auth login' }
]

/** What an agent cannot start without, in the order «missing» installs it (W1439). */
const REQUIRED = ['tmux', 'claude', 'git']

const HOMEBREW = '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'

/** W1437: on a Mac without Homebrew, `brew install …` brings it first. The app is arm64 only, so it lands in /opt/homebrew. */
async function withHomebrew(install: string, run: Runner): Promise<string> {
  if (!install.startsWith('brew ')) return install
  const { code } = await run('brew', ['--version'], { timeoutMs: 5000 })
  return code === 0 || code === 124 ? install : `${HOMEBREW} && /opt/homebrew/bin/${install}`
}

/** W1438: undefined when this claude cannot say. The answer also carries the person's email: only this boolean leaves. */
async function signedIn(run: Runner): Promise<boolean | undefined> {
  const r = await run('claude', ['auth', 'status', '--json'], { timeoutMs: 5000 })
  try {
    const { loggedIn } = JSON.parse(r.stdout) as { loggedIn?: unknown }
    return typeof loggedIn === 'boolean' ? loggedIn : undefined
  } catch {
    return undefined
  }
}

async function check({ tool, versionArgs, install }: (typeof TOOLS)[number], run: Runner): Promise<ToolReport> {
  const r = await run(tool, versionArgs, { timeoutMs: 5000 })
  if (r.code === 0) {
    return { tool, ok: true, version: r.stdout.trim().split('\n')[0], install }
  }
  // W127: the runner kills a hung tool and answers 124.
  if (r.code === 124) return { tool, ok: false, problem: t('no answer in 5 s'), install }
  const detail = r.stderr.trim().split('\n')[0]
  return {
    tool,
    ok: false,
    problem: detail
      ? t('does not respond to {args}: {detail}', { args: versionArgs.join(' '), detail })
      : t('{args} failed with code {code}', { args: versionArgs.join(' '), code: r.code }),
    install
  }
}

export async function doctor(run: Runner): Promise<DoctorReport> {
  const report = await Promise.all(TOOLS.map((t) => check(t, run)))
  return Promise.all(
    report.map(async (r) => {
      if (!r.ok) return { ...r, install: await withHomebrew(r.install, run) }
      const signed = r.tool === 'claude' ? await signedIn(run) : undefined
      return signed === undefined ? r : { ...r, signedIn: signed }
    })
  )
}

export const quoteAppleScript = (c: string): string => c.replace(/\\/g, '\\\\').replace(/"/g, '\\"')

/** Opens Terminal running `command`; callers pass only fixed commands. */
export async function inTerminal(command: string, run: Runner): Promise<{ ok: true } | { error: string }> {
  const r = await run('osascript', ['-e', 'tell application "Terminal" to activate', '-e', `tell application "Terminal" to do script "${quoteAppleScript(command)}"`])
  if (r.code === 0) return { ok: true }
  return { error: r.stderr.trim().split('\n')[0] || t('{args} failed with code {code}', { args: 'osascript', code: r.code }) }
}

async function installMissing(run: Runner): Promise<{ ok: true } | { error: string }> {
  const report = await doctor(run)
  const commands = REQUIRED.map((name) => report.find((r) => r.tool === name && !r.ok)?.install).filter((c) => c !== undefined)
  // Homebrew's installer brings git with Apple's command line tools: asking for them twice opens a second window.
  const needed = commands[0]?.startsWith(HOMEBREW) ? commands.filter((c) => !c.startsWith('xcode-select')) : commands
  return needed.length > 0 ? inTerminal(needed.join(' && '), run) : { ok: true }
}

/** Only fixed commands reach osascript: the window sends a name, never a command (W70). */
export async function installTool(tool: unknown, run: Runner): Promise<{ ok: true } | { error: string }> {
  if (tool === 'missing') return installMissing(run)
  const found = [...TOOLS, ...INSTALL_ONLY].find((x) => x.tool === tool)
  if (!found) return { error: t('unknown tool: {tool}', { tool: String(tool) }) }
  return inTerminal(await withHomebrew(found.install, run), run)
}
