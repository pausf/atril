import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const NONCE = 12
const TAG = 16

/** PH4: `nonce ‖ ciphertext ‖ tag`, the same bytes as the page's `ask.ts` makes; `about` ties it to who and to what it answers. */
export function seal(key: Buffer, about: string, value: unknown): Buffer {
  const nonce = randomBytes(NONCE)
  const c = createCipheriv('aes-256-gcm', key, nonce).setAAD(Buffer.from(about))
  return Buffer.concat([nonce, c.update(JSON.stringify(value)), c.final(), c.getAuthTag()])
}

export const nonceOf = (sealed: Buffer): string => sealed.subarray(0, NONCE).toString('hex')

/** Undefined when it was not sealed with this key and about this. */
export function unseal(key: Buffer, about: string, sealed: Buffer): unknown {
  try {
    const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, NONCE), { authTagLength: TAG }).setAAD(Buffer.from(about)).setAuthTag(sealed.subarray(-TAG))
    return JSON.parse(Buffer.concat([d.update(sealed.subarray(NONCE, -TAG)), d.final()]).toString())
  } catch {
    // Forged, cut short or for another.
  }
  return undefined
}
