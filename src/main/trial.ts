import { randomUUID } from 'node:crypto'
import type { IpcMain, IpcMainInvokeEvent, Protocol } from 'electron'
import { MAX_TRIAL, TRIAL_SCHEME } from '../preload/trial'

const KEPT = 20
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-dns-prefetch-control': 'off',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types default; sandbox allow-scripts"
}
/**
 * The policy says nothing of a call between two browsers, which reaches any place with what is typed. It goes, and so
 * does every way to a frame with its text in it, where the call would be back: those words of the page are only words,
 * and what a script writes later passes by the browser's own gate, `trustedTypes`, whose one rule is made here first.
 */
const FRAMES = /<(?=\/?(?:i|fenced)frame)/gi
const FIRST = `<style>html{background:#fff;color:#000}</style><script>
for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'XSLTProcessor']) delete globalThis[k]
trustedTypes.createPolicy('default', {
  createHTML: (s, _, to) => /srcdoc|^Document write/.test(to) ? '' : s.replace(${FRAMES}, '&lt;'),
  createScript: (s) => s,
  createScriptURL: (s) => s
})</script>`
const withFirst = (page: string): string => {
  const type = /^\s*<!doctype[^>]*>/i.exec(page)?.[0] ?? ''
  return `${type || '<!doctype html>'}${FIRST}${page.slice(type.length).replace(FRAMES, '&lt;')}`
}

/** Before the app is ready: an address of its own, so that Atril's own policy stays shut. */
export function claimTrials(protocol: Pick<Protocol, 'registerSchemesAsPrivileged'>): void {
  protocol.registerSchemesAsPrivileged([{ scheme: TRIAL_SCHEME, privileges: { standard: true, secure: true } }])
}

/** W1928: the pages an agent proposes, each at an address nobody can guess, with nothing but themselves. */
export function serveTrials(ipc: Pick<IpcMain, 'handle'>, protocol: Pick<Protocol, 'handle'>): void {
  const pages = new Map<string, string>()
  ipc.handle('atril:chat:trial', ({ sender, senderFrame }: IpcMainInvokeEvent, page: unknown) => {
    if (!senderFrame || senderFrame !== sender.mainFrame) throw new Error('only the window tries a page')
    if (typeof page !== 'string' || !page.trim() || Buffer.byteLength(page) > MAX_TRIAL) throw new Error('empty or too large')
    const name = randomUUID()
    pages.set(name, page)
    if (pages.size > KEPT) pages.delete(pages.keys().next().value!)
    return `${TRIAL_SCHEME}://${name}/`
  })
  protocol.handle(TRIAL_SCHEME, ({ url }) => {
    const page = pages.get(new URL(url).hostname)
    return page === undefined ? new Response(null, { status: 404 }) : new Response(withFirst(page), { headers: HEADERS })
  })
}
