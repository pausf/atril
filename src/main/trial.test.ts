import { readFileSync } from 'node:fs'
import type { IpcMain, Protocol } from 'electron'
import { expect, it, vi } from 'vitest'
import { claimTrials, serveTrials } from './trial'

const window = { mainFrame: {} }
function served() {
  let give!: (e: object, page: unknown) => string
  let answer!: (r: { url: string }) => Response
  serveTrials({ handle: (c: string, h: never) => void (c === 'atril:chat:trial' && (give = h)) } as unknown as IpcMain, { handle: (s: string, h: never) => void (s === 'atril-trial' && (answer = h)) } as unknown as Protocol)
  return { give: (page: unknown, e: object = { sender: window, senderFrame: window.mainFrame }) => give(e, page), get: (url: string) => answer({ url }) }
}

it('a page is served with nothing but itself', async () => {
  const { give, get } = served()
  const url = give('<b>Hi</b>')
  expect(url).toMatch(/^atril-trial:\/\/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\/$/)
  expect(give('<b>Hi</b>')).not.toBe(url)
  const r = get(url)
  expect(r.status).toBe(200)
  expect(Object.fromEntries(r.headers)).toEqual({
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-dns-prefetch-control': 'off',
    'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types default; sandbox allow-scripts"
  })
  // Its kind first, then what is taken away, then the page.
  const first = /^<!doctype html><style>html\{background:#fff;color:#000\}<\/style><script>(.*?)<\/script><b>Hi<\/b>$/s.exec(await r.text())
  const world: Record<string, unknown> = { RTCPeerConnection: 1, webkitRTCPeerConnection: 1, XSLTProcessor: 1, other: 1 }
  const createPolicy = vi.fn()
  new Function('globalThis', 'trustedTypes', first![1]!)(world, { createPolicy })
  expect(world).toEqual({ other: 1 })
  // Nor a frame inside it, that would have them again: neither in its text nor in what it writes later.
  const [name, rule] = createPolicy.mock.calls[0]!
  expect(name).toBe('default')
  expect(['Element innerHTML', 'HTMLIFrameElement srcdoc', 'Document write', 'Document writeln', 'Element setHTMLUnsafe'].map((to) => rule.createHTML('<b>a</b><IFRAME srcdoc=x></iframe>', 'TrustedHTML', to))).toEqual(['<b>a</b>&lt;IFRAME srcdoc=x>&lt;/iframe>', '', '', '', '<b>a</b>&lt;IFRAME srcdoc=x>&lt;/iframe>'])
  expect([rule.createScript('x()'), rule.createScriptURL('y')]).toEqual(['x()', 'y'])
  expect(await get(give('<p>a</p><iframe srcdoc="b"></iframe><fencedframe>')).text()).toMatch(/<p>a<\/p>&lt;iframe srcdoc="b">&lt;\/iframe>&lt;fencedframe>$/)
  expect(await get(give('\n<!DOCTYPE html PUBLIC "x"><p>one<!doctype html>')).text()).toMatch(/^\n<!DOCTYPE html PUBLIC "x"><style>.*<\/script><p>one<!doctype html>$/s)
  expect((await get(give('<p>one</p><!doctype html>')).text()).startsWith('<!doctype html><style>')).toBe(true)
  for (const blank of ['', '  \n']) expect(await get(give(`${blank}<!DOCTYPE html><b>`)).text()).toMatch(/^\s*<!DOCTYPE html><style>/)
  expect(await get(give('one<!doctype html>two')).text()).toMatch(/^<!doctype html><style>[^]*<\/script>one<!doctype html>two$/)
  expect(get('atril-trial://nobody/').status).toBe(404)
})

it('only the last twenty are kept', () => {
  const { give, get } = served()
  const urls = Array.from({ length: 21 }, (_, i) => give(`p${i}`))
  expect(urls.map((u) => get(u).status)).toEqual([404, ...Array.from({ length: 20 }, () => 200)])
})

it('what is too large or not from the window is refused', () => {
  const { give } = served()
  expect(give('é'.repeat(100 * 1024))).toBeTruthy()
  for (const page of [`${'é'.repeat(100 * 1024)}a`, '', ' \n', undefined, ['<b>']]) expect(() => give(page)).toThrow('empty or too large')
  for (const e of [{ sender: window, senderFrame: {} }, { sender: window, senderFrame: null }, { sender: {} }]) expect(() => give('<b>', e)).toThrow('only the window')
})

it('the window lets its frames go nowhere else', () => {
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(readFileSync('src/renderer/index.html', 'utf8'))![1]!
  expect(policy.split(';').map((d) => d.trim())).toContain('frame-src atril-trial:')
  expect(policy).toMatch(/^default-src 'self';/)
  expect(policy).not.toContain('script-src')
  const claim = vi.fn()
  claimTrials({ registerSchemesAsPrivileged: claim })
  // Neither its policy skipped nor its address asked for by others.
  expect(claim.mock.calls).toEqual([[[{ scheme: 'atril-trial', privileges: { standard: true, secure: true } }]]])
})
