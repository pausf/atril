import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hooksSettings } from './agent'
import { createDiagnostics } from './diagnostics'
import type { Runner } from './run'
import { dropPanes } from './tmux'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
  dropPanes()
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const TOKEN = 'ghp_FAKEtoken1234567890abcdefXYZ'
const EMAIL = 'pau.fake@example.com'
const ACCOUNT = 'Pau Fake Account'
const SITE = 'https://user:hunter2@shop.atlassian.net'

const write = (name: string, body: unknown): void => writeFileSync(join(home, name), typeof body === 'string' ? body : JSON.stringify(body))
const record = (id: string, extra: Record<string, unknown> = {}) => ({ id, repoId: 'demo', branch: `feat/${id}`, mode: 'worktree', path: join(home, 'wt', id), baseCommit: 'abc', agent: 'claude', session: `atril-${id}`, paneId: '%1', ...extra })

/** A runner: every tool answers `tools[tool]`, tmux lists `panes`. */
function fake(tools: Record<string, { code: number; stdout?: string; stderr?: string }>, panes: string | Error): Runner {
  return async (cmd, args) => {
    if (cmd === 'tmux' && args.includes('list-panes')) {
      if (panes instanceof Error) throw panes
      return { code: 0, stdout: panes, stderr: '' }
    }
    const r = tools[cmd] ?? { code: 0, stdout: `${cmd} 1.0\n` }
    return { code: r.code, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
  }
}

const saved = (v: boolean) => async () => ({ saved: v })
const make = (run: Runner, over: Partial<Parameters<typeof createDiagnostics>[0]> = {}) =>
  createDiagnostics({ run, versions: { atril: '0.4.2', macos: '15.3.1' }, status: { jira: saved(true), forge: async (f) => ({ saved: f === 'github' }) }, write: vi.fn(), ...over })

const seed = (): void => {
  write('workspaces.json', { workspaces: [record('aaaaaaa1'), record('bbbbbbb2')] })
  write('ui.json', { language: 'system', theme: 'dark' })
  write('hooks.json', hooksSettings())
}

describe('diagnostics', () => {
  it('the report lists versions, tools, hooks, sessions, works and connections', async () => {
    seed()
    const run = fake(
      { git: { code: 0, stdout: 'git version 2.45.1\n' }, tmux: { code: 0, stdout: 'tmux next-3.5a\n' }, claude: { code: 0, stdout: 'Claude Code\n' }, jira: { code: 127, stderr: 'jira: command not found' }, libretto: { code: 0, stdout: 'libretto-automata v0.46.1-10-g312891b\n' } },
      // aaaaaaa1 alive (two panes, one session), a stray atril- session of no work, a session of the person's own
      'atril-aaaaaaa1 %1 0\natril-aaaaaaa1 %2 0\natril-zzzzzzz9 %3 0\nmain %4 0\n'
    )
    expect(await make(run).diagnose()).toBe(
      [
        'Atril diagnostics',
        'Atril: 0.4.2',
        'macOS: 15.3.1',
        'Language: es (system)',
        'Theme: dark',
        'Tools:',
        '  git: 2.45.1',
        '  tmux: 3.5',
        '  claude: ok',
        '  jira: not responding',
        '  libretto: 0.46.1',
        'Hooks: registered',
        'tmux sessions: 2',
        'Works:',
        '  atril-aaaaaaa1: alive',
        '  atril-bbbbbbb2: stopped',
        'Connections:',
        '  Jira: yes',
        '  GitHub: yes',
        '  GitLab: no'
      ].join('\n') + '\n'
    )

    // A hooks file lacking one event, and none at all.
    const { hooks } = hooksSettings()
    delete hooks['Stop']
    write('hooks.json', { hooks })
    expect(await make(run).diagnose()).toContain('Hooks: not registered\n')
    write('hooks.json', '{not json')
    expect(await make(run).diagnose()).toContain('Hooks: not registered\n')

    // No records at all, and a work that is stopped when tmux has no server.
    write('workspaces.json', { workspaces: [] })
    expect(await make(fake({}, '')).diagnose()).toContain('tmux sessions: 0\nWorks:\n  (none)\nConnections:')
    // The report has no errors section.
    expect((await make(run).diagnose()).toLowerCase()).not.toContain('error')
  })

  it('no token, e-mail, address or path can reach the report', async () => {
    write('workspaces.json', {
      workspaces: [
        record('aaaaaaa1', { branch: `${EMAIL}/${TOKEN}`, jiraKey: `${TOKEN}`, path: `/Users/${ACCOUNT}/${TOKEN}`, repoId: EMAIL }),
        // an id that is no name (a token-shaped one) is not printed
        record(TOKEN)
      ]
    })
    write('ui.json', { language: 'system', theme: 'dark', crashLast: { at: 1, url: SITE, error: `${EMAIL} ${TOKEN}` } })
    write('hooks.json', hooksSettings())
    const rich = async () => ({ saved: true, account: ACCOUNT, email: EMAIL, token: TOKEN, site: SITE, avatar: SITE, board: { id: 1, name: TOKEN } })
    const run = fake(
      {
        git: { code: 0, stdout: `git version 2.45.1 ${EMAIL} ${TOKEN}\n` },
        tmux: { code: 1, stderr: `${EMAIL} ${TOKEN} ${SITE} ${home}` },
        claude: { code: 0, stdout: `${TOKEN} ${EMAIL}\n` },
        jira: { code: 0, stdout: `jira version 1.5.0 ${SITE}\n` }
      },
      `atril-aaaaaaa1 %1 0\natril-${TOKEN} %2 0\n`
    )
    const text = await make(run, { versions: { atril: `0.4.2 ${TOKEN}`, macos: `${EMAIL}` }, status: { jira: rich, forge: rich } }).diagnose()

    for (const secret of [TOKEN, EMAIL, ACCOUNT, SITE, 'hunter2', 'atlassian', 'feat/', 'demo', home, '@', '://', '/Users', 'crashLast']) expect(text).not.toContain(secret)
    const line =
      /^(Atril diagnostics|Atril: [\d.]+|macOS: unknown|Language: (es|en) \((system|es|en)\)|Theme: (light|dark|auto)|Tools:|Tools: unavailable| {2}(git|tmux|claude|jira|libretto): ([\d.]+|ok|not responding)|Hooks: (not )?registered|tmux sessions: \d+|Works:| {2}atril-[A-Za-z0-9]{1,16}: (alive|stopped)| {2}\(unnamed\): (alive|stopped)|Connections:| {2}(Jira|GitHub|GitLab): (yes|no)|)$/
    for (const l of text.split('\n')) expect(l, l).toMatch(line)
    // The seeded strings were really there to be copied: the work and its session are listed.
    expect(text).toContain('  atril-aaaaaaa1: alive')
    expect(text).toContain('  (unnamed): alive')
  })

  it('copy writes the clipboard once and answers copied', async () => {
    seed()
    const clip = vi.fn()
    const d = make(fake({}, 'atril-aaaaaaa1 %1 0\n'), { write: clip })
    const r = await d.copy()
    expect(r).toEqual({ copied: true })
    expect(clip).toHaveBeenCalledTimes(1)
    expect(clip.mock.calls[0]![0]).toBe(await d.diagnose())
    // Neither answer carries the report.
    expect(JSON.stringify(r)).not.toContain('Atril diagnostics')

    // The clipboard refusing is an answer, with its message folded as detail.
    const bad = vi.fn(() => {
      throw new Error('pasteboard busy')
    })
    const failed = await make(fake({}, ''), { write: bad }).copy()
    expect(failed).toEqual({ error: 'No he podido copiar el diagnóstico.', detail: 'pasteboard busy' })
    expect(bad).toHaveBeenCalledTimes(1)
  })

  it('a failing source reads unavailable and the rest stays', async () => {
    seed()
    const fine = fake({}, 'atril-aaaaaaa1 %1 0\n')

    // The doctor: its runner rejects for every tool but tmux's listing.
    const noDoctor: Runner = async (cmd, args) => {
      if (cmd === 'tmux' && args.includes('list-panes')) return fine(cmd, args)
      throw new Error('spawn failed')
    }
    const a = await make(noDoctor).diagnose()
    expect(a).toContain('Tools: unavailable\nHooks: registered\ntmux sessions: 1\nWorks:\n  atril-aaaaaaa1: alive')

    // The tmux listing: the count and the works cannot know.
    const b = await make(fake({}, new Error('tmux gone'))).diagnose()
    expect(b).toContain('tmux sessions: unavailable\nWorks: unavailable\nConnections:')
    expect(b).toContain('  git: 1.0')

    // workspaces.json damaged: the works only.
    write('workspaces.json', '{not json')
    const c = await make(fine).diagnose()
    expect(c).toContain('tmux sessions: 1\nWorks: unavailable\n')

    // A status that rejects: that service only.
    const d = await make(fine, { status: { jira: async () => Promise.reject(new Error(`boom ${TOKEN}`)), forge: saved(false) } }).diagnose()
    expect(d).toContain('Connections:\n  Jira: unavailable\n  GitHub: no\n  GitLab: no')
    expect(d).not.toContain(TOKEN)
    expect(d).toContain('Atril: 0.4.2')
  })
})
