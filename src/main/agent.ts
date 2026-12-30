import { lstat, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Effort, Model } from '../preload/api'
import { t } from './lang'
import { atrilHome, givenDir, resourcesDir } from './paths'

export const librettoDir = (): string => join(resourcesDir(), 'libretto')
export const hooksFile = (): string => join(atrilHome(), 'hooks.json')

const HOOK_EVENTS = ['Notification', 'PermissionRequest', 'Stop', 'StopFailure', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'SubagentStart', 'SubagentStop'] as const

/** Atril's own binary runs the hook as Node (ELECTRON_RUN_AS_NODE): a Finder-launched app has no node on PATH. */
export function hooksSettings(): { permissions: { additionalDirectories: string[] }; hooks: Record<string, { hooks: { type: 'command'; command: string }[] }[]> } {
  const script = join(resourcesDir(), 'claude-hook.mjs')
  return {
    // W1607: read without asking, or each picture given would stop the agent.
    permissions: { additionalDirectories: [givenDir()] },
    hooks: Object.fromEntries(
      HOOK_EVENTS.map((event) => [
        event,
        [{ hooks: [{ type: 'command', command: `ELECTRON_RUN_AS_NODE=1 "${process.execPath}" "${script}" ${event}` }] }]
      ])
    )
  }
}

export async function writeHooksFile(): Promise<void> {
  await mkdir(givenDir(), { recursive: true })
  await writeFile(hooksFile(), JSON.stringify(hooksSettings(), null, 2) + '\n')
}

export const MODELS: readonly Model[] = ['default', 'opus', 'sonnet', 'haiku']
export const EFFORTS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']

/** W137: null for no effort, 'default' or a level from the list; the refusal otherwise. */
export const effortError = (effort: unknown): string | null =>
  effort === undefined || effort === 'default' || EFFORTS.includes(effort as Effort) ? null : t('«{effort}» is not an available effort', { effort: String(effort) })

/**
 * `prompt` goes last: claude takes it as its positional argument. 'default' adds no flag.
 * `hooks: false` (the QA agent): the hook reports by session, so a second claude in the same session would
 * speak for the work's own agent. `mcpConfig` loads only that file's MCP servers, never the person's.
 */
/** W169: a fixed sentence from main, never the person's text. */
export const LESSONS_NOTE = 'Este repo guarda en .agents/lessons.md los errores que ya se pagaron aquí. Léelo antes de empezar y no los repitas.' // i18n-ignore: a prompt to the model, never shown

/** W175: `.agents` a real folder and `lessons.md` a regular file in it; a link never counts. */
export async function hasLessons(folder: string): Promise<boolean> {
  const dir = await lstat(join(folder, '.agents')).catch(() => null)
  if (!dir?.isDirectory()) return false
  return (await lstat(join(folder, '.agents', 'lessons.md')).catch(() => null))?.isFile() === true
}

export const TALK_NOTE = 'Esta conversación es sobre el proyecto y no tiene tarea: solo puedes leer. Si hay que cambiar algo, explica qué y dónde; la persona lo convertirá en una tarea desde Atril.' // i18n-ignore: a prompt to the model, never shown

export const agentArgv = (opts: { model?: Model; effort?: Effort; prompt?: string; mcpConfig?: string; hooks?: false; /** `true`: the folder's last conversation; a name: that one (W1531). */ resume?: true | string; lessons?: boolean; talk?: boolean; /** AU46 */ asks?: boolean; /** W1898 */ tone?: string } = {}): string[] => [
  'claude',
  ...(opts.hooks === false ? [] : ['--settings', hooksFile()]),
  '--plugin-dir',
  librettoDir(),
  // W141: the last conversation of the work's folder.
  ...(opts.resume === true ? ['--continue'] : opts.resume ? ['--resume', opts.resume] : []),
  ...(opts.model && opts.model !== 'default' ? ['--model', opts.model] : []),
  ...(opts.effort && EFFORTS.includes(opts.effort) ? ['--effort', opts.effort] : []),
  // Said twice, the flag keeps only the last one.
  ...(opts.lessons === true || opts.talk === true || opts.tone ? ['--append-system-prompt', [opts.talk === true && TALK_NOTE, opts.lessons === true && LESSONS_NOTE, opts.tone].filter(Boolean).join(' ')] : []),
  // W1556: only tools that read, and neither an MCP server nor the browser, which could act anywhere. One element: a list would take the prompt too.
  ...(opts.talk === true ? ['--tools', 'Read,Glob,Grep,WebFetch,WebSearch,AskUserQuestion', '--strict-mcp-config', '--no-chrome'] : []),
  // `default` is what every version calls it.
  ...(opts.asks === true ? ['--permission-mode', 'default'] : []),
  ...(opts.mcpConfig ? ['--mcp-config', opts.mcpConfig, '--strict-mcp-config'] : []),
  ...(opts.prompt ? [opts.prompt] : [])
]
