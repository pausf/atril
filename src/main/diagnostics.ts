import { readFile } from 'node:fs/promises'
import { hooksFile, hooksSettings } from './agent'
import { doctor } from './doctor'
import { getLang, t } from './lang'
import type { Runner } from './run'
import { dropPanes, panes, sessionName } from './tmux'
import { readUi } from './ui'
import { readRecords } from './workspaces'
import { LANG_CHOICES } from '../preload/i18n'

export interface DiagnosticsDeps {
  run: Runner
  versions: { atril: string; macos: string }
  /** Only `saved` is read: the account, site and token of a status never reach the report. */
  status: { jira(): Promise<{ saved: boolean }>; forge(forge: 'github' | 'gitlab'): Promise<{ saved: boolean }> }
  write(text: string): void
}

// The report is built from booleans, counts, fixed words and these two pattern-checked cuts, never from free text:
// a tool's stderr, a record's branch or a credential's account cannot reach it, so there is nothing to scrub.
const versionOf = (s: string, none = 'unknown'): string => /\d+(?:\.\d+)*/.exec(s)?.[0] ?? none
const nameOf = (s: string): string => (/^atril-[A-Za-z0-9]{1,16}$/.test(s) ? s : '(unnamed)')
const known = (v: unknown, list: readonly string[]): string => (typeof v === 'string' && list.includes(v) ? v : 'unknown')

async function part<T>(read: () => Promise<T>): Promise<T | undefined> {
  try {
    return await read()
  } catch {
    return undefined
  }
}

async function hooksRegistered(): Promise<boolean> {
  try {
    const parsed = JSON.parse(await readFile(hooksFile(), 'utf8')) as { hooks?: Record<string, unknown> }
    return Object.keys(hooksSettings().hooks).every((event) => parsed.hooks?.[event] !== undefined)
  } catch {
    return false
  }
}

// ponytail: the lines are plain English on purpose: the person pastes them to a helper whose language is unknown.
export function createDiagnostics(d: DiagnosticsDeps) {
  const yesNo = async (read: () => Promise<{ saved: boolean }>): Promise<string> => {
    const s = await part(read)
    return s === undefined ? 'unavailable' : s.saved === true ? 'yes' : 'no'
  }

  async function diagnose(): Promise<string> {
    dropPanes()
    const [tools, rows, records, hooks, ui, jira, github, gitlab] = await Promise.all([
      part(() => doctor(d.run)),
      part(() => panes(d.run)),
      part(() => readRecords()),
      hooksRegistered(),
      readUi(),
      yesNo(d.status.jira),
      yesNo(() => d.status.forge('github')),
      yesNo(() => d.status.forge('gitlab'))
    ])
    const live = new Set((rows ?? []).map((r) => r.session))
    const lines = [
      'Atril diagnostics',
      `Atril: ${versionOf(d.versions.atril)}`,
      `macOS: ${versionOf(d.versions.macos)}`,
      `Language: ${known(getLang(), ['es', 'en'])} (${known(ui.language, LANG_CHOICES)})`,
      `Theme: ${known(ui.theme, ['light', 'dark', 'auto'])}`,
      ...(tools ? ['Tools:', ...tools.map((r) => `  ${r.tool}: ${r.ok ? versionOf(r.version ?? '', 'ok') : 'not responding'}`)] : ['Tools: unavailable']),
      `Hooks: ${hooks ? 'registered' : 'not registered'}`,
      `tmux sessions: ${rows ? [...live].filter((s) => s.startsWith('atril-')).length : 'unavailable'}`,
      ...(rows && records
        ? ['Works:', ...(records.length ? records.map((r) => `  ${nameOf(sessionName(r.id))}: ${live.has(sessionName(r.id)) ? 'alive' : 'stopped'}`) : ['  (none)'])]
        : ['Works: unavailable']),
      'Connections:',
      `  Jira: ${jira}`,
      `  GitHub: ${github}`,
      `  GitLab: ${gitlab}`
    ]
    return lines.join('\n') + '\n'
  }

  async function copy(): Promise<{ copied: true } | { error: string; detail: string }> {
    try {
      d.write(await diagnose())
      return { copied: true }
    } catch (e) {
      return { error: t('I could not copy the diagnostics.'), detail: e instanceof Error ? e.message : String(e) }
    }
  }

  return { diagnose, copy }
}
