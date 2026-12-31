import type { Session } from 'electron'
import { expect, it, vi } from 'vitest'
import { guardPermissions } from './permissions'

type Ask = (contents: object | null, permission: string, done: (ok: boolean) => void, details: object) => void
type Check = (contents: object | null, permission: string, origin: string, details: object) => boolean

const own = { its: 'window' }
function guarded(mac: () => Promise<boolean> = async () => true) {
  let ask!: Ask
  let check!: Check
  const session = { setPermissionRequestHandler: (f: Ask) => void (ask = f), setPermissionCheckHandler: (f: Check) => void (check = f) }
  const microphone = vi.fn(mac)
  guardPermissions(session as unknown as Session, (c) => c === (own as unknown), microphone)
  return { microphone, asked: (c: object | null, permission: string, details = {}) => new Promise<boolean>((done) => ask(c, permission, done, { isMainFrame: true, ...details })), check: (c: object | null, permission: string, details = {}) => check(c, permission, 'file:///', { isMainFrame: true, ...details }) }
}

it("only sound and only to Atril's window", async () => {
  const { asked, check, microphone } = guarded()
  expect(await asked(own, 'media', { mediaTypes: ['audio'] })).toBe(true)
  expect(microphone).toHaveBeenCalledTimes(1)
  for (const mediaTypes of [['video'], ['audio', 'video'], [], undefined]) expect(await asked(own, 'media', { mediaTypes })).toBe(false)
  expect(['audio', 'video', 'unknown', undefined].map((mediaType) => check(own, 'media', { mediaType }))).toEqual([true, false, false, false])
  // What the window already did goes on.
  for (const p of ['clipboard-sanitized-write', 'fullscreen']) expect([await asked(own, p), check(own, p)]).toEqual([true, true])
  for (const p of ['geolocation', 'display-capture', 'clipboard-read', 'notifications', 'openExternal', 'midi']) expect([await asked(own, p), check(own, p)]).toEqual([false, false])
  for (const who of [{}, null]) {
    expect(await asked(who, 'media', { mediaTypes: ['audio'] })).toBe(false)
    expect([await asked(who, 'fullscreen'), check(who, 'fullscreen'), check(who, 'media', { mediaType: 'audio' })]).toEqual([false, false, false])
  }
  expect(microphone).toHaveBeenCalledTimes(1)
  // macOS has the last word.
  expect(await guarded(async () => false).asked(own, 'media', { mediaTypes: ['audio'] })).toBe(false)
  expect(await guarded(() => Promise.reject(new Error('no'))).asked(own, 'media', { mediaTypes: ['audio'] })).toBe(false)
})

it('a frame is given nothing', async () => {
  const { asked, check, microphone } = guarded()
  for (const p of ['media', 'clipboard-sanitized-write', 'fullscreen']) expect([await asked(own, p, { isMainFrame: false, mediaTypes: ['audio'] }), check(own, p, { isMainFrame: false, mediaType: 'audio' })], p).toEqual([false, false])
  expect(microphone).not.toHaveBeenCalled()
})
