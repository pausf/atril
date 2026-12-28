import { randomUUID } from 'node:crypto'
import { t } from './lang'
import { run as defaultRun, type Runner } from './run'

export const sessionName = (id: string): string => `atril-${id}`

/** Args to prefix every tmux call: a private socket when ATRIL_TMUX_SOCKET is set (tests, snapshots). */
export function tmuxArgs(): string[] {
  const sock = process.env['ATRIL_TMUX_SOCKET']
  return sock ? ['-L', sock] : []
}

// W163: each spawn costs ~125 ms on the person's Mac, so readers that only show state share one listing per second.
let snapshot: { sock: string; at: number; rows: Promise<PaneRow[]> } | undefined

// Commands that add, remove or restart a pane: the snapshot is stale once any of them ran.
const CHANGES = new Set(['new-session', 'kill-session', 'kill-pane', 'respawn-pane', 'split-window', 'kill-server'])

async function tmux(run: Runner, args: string[]) {
  const ask = () => run('tmux', [...tmuxArgs(), ...args])
  let r = await ask()
  // A busy Mac may have no terminal to give for a moment.
  for (let left = 2; left > 0 && r.code !== 0 && r.stderr.includes('fork failed'); left--) {
    await new Promise((done) => setTimeout(done, 200))
    r = await ask()
  }
  if (CHANGES.has(args[0]!)) snapshot = undefined
  return r
}

export interface PaneRow {
  session: string
  pane: string
  dead: boolean
}

export function dropPanes(): void {
  snapshot = undefined
}

/** Every pane of every session, at most a second old; no server lists nothing. */
export function panes(run: Runner = defaultRun): Promise<PaneRow[]> {
  const sock = tmuxArgs().join(' ')
  const now = Date.now()
  if (snapshot && snapshot.sock === sock && now - snapshot.at < 1000) return snapshot.rows
  const rows = run('tmux', [...tmuxArgs(), 'list-panes', '-a', '-F', '#{session_name} #{pane_id} #{pane_dead}']).then((r) =>
    r.code !== 0
      ? []
      : r.stdout
          .split('\n')
          .filter(Boolean)
          .map((line): PaneRow => {
            // The session name may hold spaces; the last two fields never do.
            const [dead, pane, ...name] = line.split(' ').reverse()
            return { session: name.reverse().join(' '), pane: pane ?? '', dead: dead === '1' }
          })
  )
  snapshot = { sock, at: now, rows }
  return rows
}

/** For readers that only show state; acting paths ask tmux with hasSession. */
export async function sessionListed(id: string, run: Runner = defaultRun): Promise<boolean> {
  return (await panes(run)).some((p) => p.session === sessionName(id))
}

/** For readers that only show state; acting paths ask tmux with paneDead. */
export async function paneListedDead(paneId: string, run: Runner = defaultRun): Promise<boolean> {
  const row = (await panes(run)).find((p) => p.pane === paneId)
  return !row || row.dead
}

/** Starts the agent detached and returns its pane id. */
export async function newSession(id: string, cwd: string, argv: string[], run: Runner = defaultRun): Promise<string> {
  const s = sessionName(id)
  // The pane starts idle so the options exist before the agent does: an agent that exits at once
  // (claude missing, a crash) would otherwise take the session with it before remain-on-exit is set.
  const r = await tmux(run, ['new-session', '-d', '-s', s, '-c', cwd, '-P', '-F', '#{pane_id}', 'sleep', '86400'])
  if (r.code !== 0) throw new Error(t('tmux new-session failed: {detail}', { detail: r.stderr.trim() }))
  const pane = r.stdout.trim()
  // remain-on-exit keeps a crashed agent's pane readable; window-size latest stops two clients fighting over size.
  for (const [opt, val] of [['remain-on-exit', 'on'], ['window-size', 'latest']] as const) {
    const o = await tmux(run, ['set-option', '-t', s, opt, val])
    if (o.code !== 0) throw new Error(t('tmux set-option {opt} failed: {detail}', { opt, detail: o.stderr.trim() }))
  }
  await respawn(pane, cwd, argv, run)
  return pane
}

/** Another process in the same pane: its session, its other panes and whoever watches it stay. */
export async function respawn(pane: string, cwd: string, argv: string[], run: Runner = defaultRun): Promise<void> {
  const go = await tmux(run, ['respawn-pane', '-k', '-t', pane, '-c', cwd, ...argv])
  if (go.code !== 0) throw new Error(t('tmux respawn-pane failed: {detail}', { detail: go.stderr.trim() }))
}

export async function hasSession(id: string, run: Runner = defaultRun): Promise<boolean> {
  return (await tmux(run, ['has-session', '-t', `=${sessionName(id)}`])).code === 0
}

export async function killSession(id: string, run: Runner = defaultRun): Promise<void> {
  await tmux(run, ['kill-session', '-t', `=${sessionName(id)}`])
}

/** Adds a shell pane in the workspace directory: a split never starts another agent. */
export async function splitPane(id: string, direction: 'h' | 'v', cwd: string, run: Runner = defaultRun): Promise<void> {
  const shell = process.env['SHELL'] || '/bin/zsh'
  const r = await tmux(run, ['split-window', `-${direction}`, '-t', `=${sessionName(id)}:`, '-c', cwd, shell, '-l'])
  if (r.code !== 0) throw new Error(t('tmux split-window failed: {detail}', { detail: r.stderr.trim() }))
}

/** Splits the workspace's pane to the right with `argv` running in the new pane; returns its pane id. */
export async function splitCommand(id: string, cwd: string, argv: string[], run: Runner = defaultRun): Promise<string> {
  const r = await tmux(run, ['split-window', '-h', '-t', `=${sessionName(id)}:`, '-c', cwd, '-P', '-F', '#{pane_id}', ...argv])
  if (r.code !== 0) throw new Error(t('tmux split-window failed: {detail}', { detail: r.stderr.trim() }))
  return r.stdout.trim()
}

/** Pane ids are reused after a server restart: only a pane listed in this workspace's session counts. */
export async function hasPane(id: string, paneId: string, run: Runner = defaultRun): Promise<boolean> {
  const r = await tmux(run, ['list-panes', '-s', '-t', `=${sessionName(id)}`, '-F', '#{pane_id}'])
  return r.code === 0 && r.stdout.split('\n').includes(paneId)
}

// Only the agent's own pane counts (W16); a failing display means the pane or the server is gone.
export async function paneDead(paneId: string, run: Runner = defaultRun): Promise<boolean> {
  const r = await tmux(run, ['display', '-p', '-t', paneId, '#{pane_dead}'])
  return r.code !== 0 || r.stdout.trim() === '1'
}

/** W339: what the pane shows now; '' when tmux cannot say. */
export async function paneText(paneId: string, run: Runner = defaultRun): Promise<string> {
  const r = await tmux(run, ['capture-pane', '-p', '-t', paneId])
  return r.code === 0 ? r.stdout : ''
}

export async function killPane(paneId: string, run: Runner = defaultRun): Promise<void> {
  await tmux(run, ['kill-pane', '-t', paneId])
}

// eslint-disable-next-line no-control-regex
export const CONTROL = /[\x00-\x08\x0b-\x1f\x7f]/g
const BYTES: Record<string, string> = { Enter: '\r', Escape: '\x1b' }

/**
 * W196: while Atril's read-only terminal is attached, tmux 3.7 refuses send-keys to that session («client is
 * read-only»). The same bytes then go as an unbracketed paste, which reaches the pane as if typed.
 */
async function keys(run: Runner, paneId: string, args: string[], bytes: string): Promise<boolean> {
  const r = await tmux(run, ['send-keys', '-t', paneId, ...args])
  if (r.code === 0) return true
  if (!/read-only/.test(r.stderr)) return false
  const buffer = `atril-${randomUUID().slice(0, 8)}`
  if ((await run('tmux', [...tmuxArgs(), 'load-buffer', '-b', buffer, '-'], { input: bytes })).code !== 0) return false
  // -r: no line-ending translation; no -p: typed, not a bracketed paste.
  return (await tmux(run, ['paste-buffer', '-d', '-r', '-b', buffer, '-t', paneId])).code === 0
}

/** Types `text` into one pane as literal characters, then Enter. `-l` keeps `C-c` or `Enter` from being read as key names. */
export async function sendText(paneId: string, text: string, run: Runner = defaultRun): Promise<boolean> {
  // `-l` sends an ESC or a ^C as it is: a program would act on it before the Enter.
  const clean = text.replace(CONTROL, '')
  // `--` so text that starts with a dash is not parsed as a flag.
  return (await keys(run, paneId, ['-l', '--', clean], clean)) && keys(run, paneId, ['Enter'], BYTES['Enter']!)
}

/** Presses one key in one pane, then Enter: how Claude Code's selector takes an option's number (W75). */
export async function sendKey(paneId: string, key: string, run: Runner = defaultRun): Promise<boolean> {
  return (await keys(run, paneId, [key], BYTES[key] ?? key)) && keys(run, paneId, ['Enter'], BYTES['Enter']!)
}

/** Presses one key in one pane and nothing else: Escape interrupts Claude Code's turn without closing it (W86). */
export async function pressKey(paneId: string, key: string, run: Runner = defaultRun): Promise<boolean> {
  return keys(run, paneId, [key], BYTES[key] ?? key)
}

/** Pastes `text` into one pane as a bracketed paste (line breaks do not send), then Enter. Escapes are dropped so the text cannot close the paste early. */
export async function pasteText(paneId: string, text: string, run: Runner = defaultRun): Promise<boolean> {
  const buffer = `atril-${randomUUID().slice(0, 8)}`
  // Only \n and \t survive: no ESC to close the paste early, no ^C/^D/\r to act before Enter.
  const loaded = await run('tmux', [...tmuxArgs(), 'load-buffer', '-b', buffer, '-'], { input: text.replace(CONTROL, '') })
  if (loaded.code !== 0) return false
  // -d drops the buffer after the paste, -p brackets it when the pane asked for bracketed paste.
  return (await tmux(run, ['paste-buffer', '-d', '-p', '-b', buffer, '-t', paneId])).code === 0 && keys(run, paneId, ['Enter'], BYTES['Enter']!)
}
