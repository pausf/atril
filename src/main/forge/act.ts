import type { MrListName, MrMergeResult } from '../../preload/api'
import { FORGE_NAME, forgeApi, type ForgeId } from '../credentials/forge'
import type { SecretStore } from '../credentials/store'
import { t } from '../lang'
import { netProblem } from '../net-problem'

export type Refusal = Exclude<MrMergeResult, { merged: true }>

export interface ActDeps {
  store: SecretStore
  fetchImpl?: typeof fetch
  /** The list an MR of the latest listing is in, and where the forge has it. */
  list: (url: string) => MrListName | undefined
  target: (url: string) => { forge: ForgeId; ref: string } | undefined
}

export class Refused extends Error {
  constructor(readonly refusal: Refusal) {
    super(refusal.error)
  }
}
/** M50's sentence: what was on screen is not what the forge has. */
export const moved = (): Refused => new Refused({ error: t('The MR has changed since you opened it: refresh and look at it again.'), fix: 'retry' })

/** One request to the forge; a write it does not allow throws `no`, with its status for who can tell more. */
export type Call = <T>(path: string, write?: { method: 'POST' | 'PUT' | 'PATCH'; body: object }) => Promise<T>
export class NotAllowed extends Refused {
  constructor(
    refusal: Refusal,
    readonly status: number
  ) {
    super(refusal)
  }
}

/** M79, M81: something done in the forge in the person's name: confirmed, once at a time, in an MR of `list`. */
export function createAct({ store, fetchImpl = fetch, list: listOf, target }: ActDeps) {
  const busy = new Set<string>()
  return async (url: string, confirmed: boolean, list: MrListName, no: (forge: string) => string, work: (mr: { forge: ForgeId; ref: string }, call: Call) => Promise<void>): Promise<{ done: true } | Refusal> => {
    const e = target(url)
    if (confirmed !== true || !e || listOf(url) !== list) return { error: t('This MR is no longer in the list: refresh'), fix: 'retry' }
    if (busy.has(url)) return { error: t('Something is already being done in this MR'), fix: 'retry' }
    busy.add(url)
    try {
      const secret = await store.readSecret(e.forge).catch(() => undefined)
      if (!secret?.['token']) return { error: t('Connect GitHub or GitLab in Settings'), fix: 'settings' }
      const name = FORGE_NAME[e.forge]
      const { base, headers } = forgeApi(e.forge, secret['site'] ?? 'https://gitlab.com', secret['token'])
      const call: Call = async <T,>(path: string, write?: Parameters<Call>[1]) => {
        // A redirect would carry the token to another host.
        const res = await fetchImpl(new URL(`${base}${path}`), { headers: { ...headers, ...(write && { 'Content-Type': 'application/json' }) }, ...(write && { method: write.method, body: JSON.stringify(write.body) }), redirect: 'error', signal: AbortSignal.timeout(10_000) })
        if (write && res.status === 409) throw moved()
        if (write && [400, 401, 403, 404, 405, 422].includes(res.status)) throw new NotAllowed({ error: no(name), fix: 'forge' }, res.status)
        if (!res.ok) throw new Refused(netProblem(name, { status: res.status }))
        return (await res.json()) as T
      }
      try {
        await work(e, call)
        return { done: true }
      } catch (err) {
        return err instanceof Refused ? err.refusal : netProblem(name, { error: err })
      }
    } finally {
      busy.delete(url)
    }
  }
}
