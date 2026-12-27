import { createHash } from 'node:crypto'
import { mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { DictationAnswer, DictationId, DictationModel, DictationState } from '../../preload/api'
import { t } from '../lang'
import { modelsDir } from '../paths'
import { patchUi, readUi } from '../ui'

export interface Known {
  id: DictationId
  name: string
  file: string
  url: string
  size: number
  sha: string
}

const at = (repo: string, revision: string, file: string): Pick<Known, 'file' | 'url'> => ({ file, url: `https://huggingface.co/handy-computer/${repo}/resolve/${revision}/${file}` })
/** DC1: the first is the one recommended. */
export const MODELS: Known[] = [
  { id: 'parakeet', name: 'Parakeet v3', size: 739_508_576, sha: '5859f77944efcd8eafa23a6350731960b2b55b2203df51f319665c807d802cc7', ...at('parakeet-tdt-0.6b-v3-gguf', 'd8d8c32cb2017c57e5307767343e97870f8a7f53', 'parakeet-tdt-0.6b-v3-Q8_0.gguf') },
  { id: 'whisper-small', name: 'Whisper small', size: 269_751_136, sha: '9b9c8811bbcc82a7766f0fb0925614bdacb0923b2cc630daeac17108b655b860', ...at('whisper-small-gguf', '4afdc7942ecf1997f359deae48a63506b062eac4', 'whisper-small-Q8_0.gguf') },
  { id: 'whisper-turbo', name: 'Whisper turbo', size: 886_381_728, sha: '257aa7ec9121c22c167d5e2c49e3e76b4ba0e6e27ebc13074eba0a80f8190220', ...at('whisper-large-v3-turbo-gguf', '18ada752005f5fddef499256f9a458d0b37a203a', 'whisper-large-v3-turbo-Q8_0.gguf') }
]
const good = (id: DictationId): string =>
  ({
    parakeet: t('The fastest one, and it understands 25 languages'),
    'whisper-small': t('The lightest one, and it makes more mistakes'),
    'whisper-turbo': t('The one with fewest mistakes, and it takes longer')
  })[id]

interface Deps {
  fetch: typeof fetch
  /** Has the engine load it once (DC2). */
  prepare: (file: string) => Promise<void>
  /** The file being used to hear (DC3). */
  using: () => string | null
  changed: (state: DictationState) => void
  known?: Known[]
}

class Wrong extends Error {}

/** DC1, DC2, DC3. */
export function createModels({ fetch, prepare, using, changed, known = MODELS }: Deps) {
  let coming: { id: DictationId; have: number; ready: boolean; stop: AbortController } | null = null
  let failed: { id: DictationId; is: NonNullable<DictationModel['failed']> } | null = null
  const fileOf = (m: Known): string => join(modelsDir(), m.file)
  const partOf = (m: Known): string => `${fileOf(m)}.part`
  // It has this name only once its hash was right.
  const here = (m: Known): boolean => statSync(fileOf(m), { throwIfNoEntry: false })?.size === m.size
  const drop = (m: Known): void => rmSync(partOf(m), { force: true })
  // What was coming when Atril closed.
  known.forEach(drop)

  async function chosenOne(): Promise<Known | undefined> {
    const { dictation } = await readUi()
    return known.find((m) => m.id === dictation && here(m))
  }
  async function state(): Promise<DictationState> {
    const chosen = (await chosenOne())?.id ?? null
    const models = known.map((m): DictationModel => ({
      id: m.id,
      name: m.name,
      good: good(m.id),
      ...(m.id === 'parakeet' && { by: 'NVIDIA · CC BY 4.0' }),
      size: m.size,
      ...(coming?.id === m.id ? { state: coming.ready ? 'preparing' : 'coming', have: coming.have } : { state: here(m) ? 'here' : 'missing' }),
      ...(failed?.id === m.id && { failed: failed.is })
    }))
    return { models, chosen }
  }
  // One after another, so that the last told is how it stands.
  let telling: Promise<unknown> = Promise.resolve()
  const tell = (): Promise<DictationState> => {
    const now = telling.then(state)
    telling = now.then(changed).catch(() => undefined)
    return now
  }
  const refuse = async (refused: DictationAnswer['refused']): Promise<DictationAnswer> => ({ ...(await state()), refused })
  const choose = (id: DictationId | undefined): Promise<unknown> => patchUi({ dictation: id })

  async function bring(m: Known, mine: NonNullable<typeof coming>): Promise<void> {
    const { signal } = mine.stop
    const res = await fetch(m.url, { signal })
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
    const hash = createHash('sha256')
    mkdirSync(modelsDir(), { recursive: true })
    // Open before anything can fail: a stream that opens it late would leave it there again.
    const part = await open(partOf(m), 'w')
    await pipeline(
      res.body,
      async function* (pieces: AsyncIterable<Uint8Array>) {
        let told = 0
        for await (const piece of pieces) {
          hash.update(piece)
          mine.have += piece.length
          if (mine.have > m.size) throw new Wrong('longer than it should be')
          // Each piece is some kB: one in every MB is enough to see it move.
          if (mine.have - told >= 1e6) {
            told = mine.have
            void tell()
          }
          yield piece
        }
      },
      part.createWriteStream(),
      { signal }
    )
    const sha = hash.digest('hex')
    if (sha !== m.sha) throw new Wrong(`SHA-256 ${sha}`)
    signal.throwIfAborted()
    renameSync(partOf(m), fileOf(m))
  }

  async function get(m: Known, use: boolean, mine: NonNullable<typeof coming>): Promise<void> {
    try {
      if (!here(m)) {
        await bring(m, mine)
        mine.ready = true
        void tell()
        await prepare(fileOf(m)).catch(() => undefined)
      }
      if (use || !(await chosenOne())) await choose(m.id)
    } catch (err) {
      drop(m)
      failed = { id: m.id, is: { why: mine.stop.signal.aborted ? 'cancelled' : err instanceof Wrong ? 'wrong' : 'broken', detail: String(err) } }
    } finally {
      coming = null
      void tell()
    }
  }

  const find = (id: unknown): Known | undefined => known.find((m) => m.id === id)
  return {
    state,
    chosen: async (): Promise<string | null> => {
      const m = await chosenOne()
      return m ? fileOf(m) : null
    },
    async download(id: unknown, use: unknown): Promise<DictationAnswer> {
      const m = find(id)
      if (!m) return refuse('missing')
      if (coming) return refuse('busy')
      failed = null
      coming = { id: m.id, have: 0, ready: here(m), stop: new AbortController() }
      void get(m, use === true, coming)
      return tell()
    },
    async cancel(): Promise<DictationAnswer> {
      if (!coming) failed = null
      else if (!coming.ready) coming.stop.abort()
      return tell()
    },
    async use(id: unknown): Promise<DictationAnswer> {
      const m = find(id)
      if (!m || !here(m)) return refuse('missing')
      await choose(m.id)
      return tell()
    },
    async remove(id: unknown): Promise<DictationAnswer> {
      const m = find(id)
      if (!m) return refuse('missing')
      if (coming?.id === m.id) return refuse('busy')
      if (using() === fileOf(m)) return refuse('using')
      rmSync(fileOf(m), { force: true })
      if ((await readUi()).dictation === m.id) await choose(undefined)
      return tell()
    }
  }
}
