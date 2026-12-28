import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { join } from 'node:path'
import { createServer as createTls } from 'node:tls'
import { afterEach, expect, it, vi } from 'vitest'
import { certEnds } from './podahead'
import { cleanTmp, tmp } from './test-helpers'

const open: { close: () => void }[] = []
afterEach(() => {
  for (const s of open.splice(0)) s.close()
  cleanTmp()
})
const listen = async (s: ReturnType<typeof createServer>): Promise<number> => {
  open.push(s)
  await new Promise<void>((done) => s.listen(0, '127.0.0.1', done))
  return (s.address() as AddressInfo).port
}

it('the date is read off what the host shows', async () => {
  const dir = tmp()
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '3', '-subj', '/CN=shop.example.com', '-keyout', join(dir, 'k'), '-out', join(dir, 'c')], { stdio: 'ignore' })
  const heard: string[] = []
  const names: string[] = []
  const tls = createTls({ key: readFileSync(join(dir, 'k')), cert: readFileSync(join(dir, 'c')), SNICallback: (name, done) => (names.push(name), done(null)) }, (s) => {
    s.on('data', (d) => heard.push(String(d)))
    s.on('error', () => undefined)
  })
  const port = await listen(tls)
  // Nobody trusts it, and its date is as good.
  const ends = (await certEnds('localhost', port))!
  expect(Math.round((ends - Date.now()) / 3_600_000)).toBe(72)
  expect([names, heard]).toEqual([['localhost'], []])
  // One that says nothing, one that is not there, one that does not speak it.
  let hung: Promise<unknown> | undefined
  const mute = await listen(createServer((s) => void ((hung = new Promise((closed) => s.once('close', closed))), s.on('error', () => undefined).resume())))
  const plain = await listen(createServer((s) => void s.on('error', () => undefined).end('hello\n')))
  expect(await Promise.all([certEnds('localhost', mute, 50), certEnds('localhost', 1, 600_000), certEnds('localhost', plain, 600_000)])).toEqual([undefined, undefined, undefined])
  // The one that was waited for is hung up on.
  await hung
  // Nothing is left waiting for one that has answered.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await certEnds('localhost', port, 600_000)
  expect(vi.getTimerCount()).toBe(0)
  vi.useRealTimers()
})
