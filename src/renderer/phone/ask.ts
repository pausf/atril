import { gcm } from '@noble/ciphers/aes.js'
import { bytesToHex, hexToBytes, randomBytes } from '@noble/ciphers/utils.js'

/** PH14: what is after the `#` of the address, that the browser sends to nobody; `code` only serves to say hello. */
export interface Key {
  id: string
  key: Uint8Array
  code: boolean
}
export function keyIn(hash: string): Key | null {
  const [, code, id, key] = /^#(c\.)?([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(hash) ?? []
  return id && key ? { id, key: hexToBytes(key), code: !!code } : null
}

/** `out`: this phone is not connected. `silent`: nobody answered, or nobody that has the key. `late`: the Mac's time. */
export type Said<R> = { ok: R } | { error: string } | { late: number } | { out: true } | { silent: true }

const text = new TextEncoder()
const NONCE = 12
/** PH4: the door of the Mac as it last opened: it only runs what is for this one. */
let door = ''

/** PH22: the answer is only believed when it was sealed with this key as the answer to this very request. */
export async function ask<R>(key: Key, op: string, args: unknown[] = [], wait = 10_000): Promise<Said<R>> {
  const r = await once<R>(key, op, args, wait)
  if (!('door' in r)) return r
  // It opened again since: nothing was run, so it is asked once more.
  door = r.door
  const again = await once<R>(key, op, args, wait)
  return 'door' in again ? { silent: true } : again
}
async function once<R>({ id, key }: Key, op: string, args: unknown[], wait: number): Promise<Said<R> | { door: string }> {
  const nonce = randomBytes(NONCE)
  const sealed = gcm(key, nonce, text.encode(id)).encrypt(text.encode(JSON.stringify({ at: Date.now(), door, op, args })))
  try {
    const r = await fetch('/ask', { method: 'POST', body: new Blob([`${id}\n`, nonce, new Uint8Array(sealed)]), signal: AbortSignal.timeout(wait) })
    if (r.status === 401) return { out: true }
    const got = new Uint8Array(await r.arrayBuffer())
    return JSON.parse(new TextDecoder().decode(gcm(key, got.subarray(0, NONCE), text.encode(`${id}\n${bytesToHex(nonce)}`)).decrypt(got.subarray(NONCE)))) as Said<R> | { door: string }
  } catch {
    return { silent: true }
  }
}
