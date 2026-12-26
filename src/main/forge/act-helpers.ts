import { vi } from 'vitest'
import type { MrListName } from '../../preload/api'
import { createSecretStore, type Encryptor } from '../credentials/store'
import type { ActDeps } from './act'

export const GL = 'https://git.example.com'
export const GH_URL = 'https://github.com/acme/api/pull/7'
export const GL_URL = `${GL}/grp/shop/-/merge_requests/5`
const enc: Encryptor = { isAvailable: () => true, encrypt: (s) => Buffer.from(Buffer.from([...s].reverse().join('')).toString('base64')), decrypt: (b) => [...Buffer.from(b.toString(), 'base64').toString()].reverse().join('') }

/** What each forge answers by «METHOD path»: a body, a status, an error, or a function of the calls so far. */
export type Answers = Record<string, unknown>

/** Both forges connected and answering only what the test says; anything else is a 500 nobody expected. */
export async function forges(list: MrListName, answers: Answers, tokens = true) {
  const store = createSecretStore(enc)
  if (tokens) for (const [f, site] of [['github', 'https://github.com'], ['gitlab', GL]] as const) await store.saveSecret(f, { token: 'tok', site }, { account: 'pau' })
  const calls: Array<{ what: string; origin: string; query: string; body?: unknown; init: RequestInit }> = []
  const fetchImpl = vi.fn(async (input: URL | string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input))
    const what = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v4', '')}`
    calls.push({ what, origin: url.origin, query: url.search, init, ...(init.body ? { body: JSON.parse(String(init.body)) } : {}) })
    const found = answers[what]
    const a: unknown = typeof found === 'function' ? await (found as (n: number) => unknown)(calls.filter((c) => c.what === what).length) : found
    if (a instanceof Error) throw a
    return typeof a === 'number' ? new Response('{}', { status: a }) : new Response(JSON.stringify(a ?? {}), { status: a === undefined ? 500 : 200 })
  }) as unknown as typeof fetch
  const refs = { [GH_URL]: { forge: 'github' as const, ref: '/repos/acme/api/pulls/7' }, [GL_URL]: { forge: 'gitlab' as const, ref: '/projects/10/merge_requests/5' } }
  const deps: ActDeps = { store, fetchImpl, list: (url) => (url in refs ? list : undefined), target: (url) => refs[url as keyof typeof refs] }
  return { deps, calls, writes: () => calls.filter((c) => !c.what.startsWith('GET')).map(({ what, body }) => [what, body]) }
}
