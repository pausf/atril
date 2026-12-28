import type { UtilityProcess } from 'electron'
import type { Heard } from '../../preload/api'

export type Engine = Pick<UtilityProcess, 'once' | 'postMessage' | 'kill'>

const RATE = 16_000
export const LONGEST = 5 * 60 * RATE

/** What the models do not write well by themselves: with it «Work3» came out «Worktree». */
const TRADE = ['worktree', 'commit', 'merge request', 'pull request', 'branch', 'rebase', 'lint', 'pnpm test', 'namespace', 'pod', 'deploy', 'pipeline', 'endpoint', 'backend', 'frontend', 'main', 'GitHub', 'GitLab', 'Jira', 'Claude', 'Atril']

interface Deps {
  /** A process of its own for each time: only its end gives the memory back. */
  fork: () => Engine
  chosen: () => Promise<string | null>
  projects: () => Promise<string[]>
  limitMs?: number
}

/** DC4. */
export function createHear({ fork, chosen, projects, limitMs = 180_000 }: Deps) {
  const running = new Set<AbortController>()
  let hearing: { stop: AbortController; file: string | null } | null = null

  async function run(file: string, sound: Float32Array, vocabulary: string[], stop: AbortController): Promise<string> {
    stop.signal.throwIfAborted()
    const engine = fork()
    const timer = setTimeout(() => stop.abort(new Error('timeout')), limitMs)
    let over = false
    // One that had not begun yet cannot be ended: it is as it begins.
    engine.once('spawn', () => void (over && engine.kill()))
    running.add(stop)
    try {
      return await new Promise<string>((ok, no) => {
        engine.once('message', (said: { text: string } | { error: string }) => ('text' in said ? ok(said.text) : no(new Error(said.error))))
        engine.once('exit', (code) => no(new Error(`exit ${code}`)))
        stop.signal.addEventListener('abort', () => no(stop.signal.reason))
        engine.postMessage({ file, sound, vocabulary })
      })
    } finally {
      clearTimeout(timer)
      running.delete(stop)
      over = true
      engine.kill()
    }
  }

  const cancel = (stop: AbortController | undefined): void => stop?.abort(new Error('cancelled'))

  return {
    /** The file in use to hear, if any. */
    using: (): string | null => hearing?.file ?? null,
    async hear(sound: unknown): Promise<Heard> {
      if (!(sound instanceof Float32Array) || sound.length > LONGEST) return { refused: 'long' }
      if (hearing) return { refused: 'busy' }
      const mine = (hearing = { stop: new AbortController(), file: null as string | null })
      try {
        const words = [...new Set([...TRADE, ...(await projects())])]
        mine.file = await chosen()
        return mine.file ? { text: await run(mine.file, sound, words, mine.stop) } : { refused: 'none' }
      } catch (err) {
        return { failed: String(err) }
      } finally {
        hearing = null
      }
    },
    discard: (): void => cancel(hearing?.stop),
    /** The first load of a model takes seconds: it is had with silence, before anybody waits for it. */
    prepare: async (file: string): Promise<void> => void (await run(file, new Float32Array(RATE), [], new AbortController())),
    stopAll: (): void => running.forEach(cancel)
  }
}
