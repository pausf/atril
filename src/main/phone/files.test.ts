import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import * as fs from 'node:fs/promises'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileFound, FileRead } from '../../preload/api'
import { serveFiles } from './files'

vi.mock('node:fs/promises', async (real) => {
  const all = await real<typeof fs>()
  return { ...all, stat: vi.fn(all.stat) }
})

let home: string
let listed: string[]
let code = 0
const run = vi.fn(async () => ({ code, stdout: listed.map((p) => `${p}\0`).join(''), stderr: '' }))
const put = (path: string, what: string | Buffer = 'x', at = 1000): void => {
  mkdirSync(dirname(join(home, path)), { recursive: true })
  writeFileSync(join(home, path), what)
  utimesSync(join(home, path), at, at)
}
const show = (...paths: string[]): void => void (listed = paths.map((p) => join(home, p)))
function served() {
  const kept = new Map<string, (e: unknown, a: unknown) => Promise<unknown>>()
  serveFiles({ handle: (c: string, f: never) => void kept.set(c, f) } as never, run as never)
  return {
    find: (text: unknown) => kept.get('atril:files:find')!(null, text) as Promise<FileFound[]>,
    read: (path: unknown) => kept.get('atril:files:read')!(null, path) as Promise<FileRead | { error: string }>
  }
}
beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'atril-files-')))
  vi.stubEnv('HOME', home)
  listed = []
  code = 0
  run.mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(home, { recursive: true, force: true })
})

it('files are found by name, never the private ones', async () => {
  const fine = ['Documents/cart.md', 'cart.txt', 'work/shop/tokens.css', 'work/shop/keys.ts', 'work/Library/cart.md', 'work/monkey.txt', 'work/environment.ts', 'work/app.environment.ts', 'clavel.txt', 'enclaves.md', 'design-tokens.json', 'paid_rsa.md', 'talk.keynote', 'two\nlines.md']
  const kept = ['.ssh/cart', 'work/.git/cart', 'work/.env', 'Library/Mail/cart', 'work/node_modules/cart.js', 'work/id_rsa', 'id_ed25519.pub', 'cart.pem', 'cart.KEY', 'cart.p12', 'cart.kdbx', 'prod.env', 'prod.env.local', 'secrets/cart.md', 'My Secret plan.txt', 'aws-credentials.csv', 'passwords.txt', 'passwd', 'contrasen\u0303as.txt', 'claves.txt', 'claves_banco.txt', 'clave-wifi.txt', 'clavesBanco.txt', 'CLAVES.txt', 'CLAVE.txt', 'login.keychain', 'prod.env-backup', 'app.env_old', 'prod.env~', 'token.txt', 'tokens', 'terraform.tfstate']
  fine.forEach((p, i) => put(p, 'x', 1000 + i))
  kept.forEach((p) => put(p))
  mkdirSync(join(home, 'cart folder'))
  show(...fine, ...kept, 'cart folder', 'gone.md')
  listed.push('/etc/cart', `${home}-other/cart`)
  const { find } = served()
  const found = await find('cart')
  expect(found.map((f) => f.path)).toEqual(fine.map((p) => `~/${p}`).reverse())
  expect(found.at(-1)).toEqual({ path: '~/Documents/cart.md', name: 'cart.md', folder: '~/Documents', at: 1000 })
  expect(found.at(-2)).toEqual({ path: '~/cart.txt', name: 'cart.txt', folder: '~', at: 1001 })

  // The fifty last changed.
  const many = Array.from({ length: 60 }, (_, i) => `many/${i}.md`)
  many.forEach((p, i) => put(p, 'x', 5000 + i))
  show(...many)
  expect((await find('md')).map((f) => f.at)).toEqual(Array.from({ length: 50 }, (_, i) => 5059 - i))
  // Of too many, those that Spotlight says first.
  show(...Array.from({ length: 5000 }, (_, i) => `gone/${i}`), 'cart.txt')
  expect(await find('cart')).toEqual([])
  show(...Array.from({ length: 4999 }, (_, i) => `gone/${i}`), 'cart.txt')
  expect(await find('cart')).toHaveLength(1)
})

it('what is typed is never read as anything but a name', async () => {
  const { find } = served()
  await find('  cart  ')
  await find('a"b\\c*d\'$(e)')
  expect(run.mock.calls).toEqual([
    ['mdfind', ['-0', '-onlyin', home, 'kMDItemFSName == "*cart*"cd'], { timeoutMs: 20_000 }],
    ['mdfind', ['-0', '-onlyin', home, 'kMDItemFSName == "*a\\"b\\\\c\\*d\'$(e)*"cd'], { timeoutMs: 20_000 }]
  ])
  run.mockClear()
  expect([await find('a'), await find(' a '), await find('')]).toEqual([[], [], []])
  expect(run).not.toHaveBeenCalled()
  await find('ab')
  expect(run).toHaveBeenCalledTimes(1)
  code = 1
  await expect(find('ab')).rejects.toThrow('Spotlight')
})

it('only what a search showed is read', async () => {
  put('notes.md', 'mine')
  put('.ssh/id_rsa', 'KEY')
  put('work/secrets/a.md', 'KEY')
  const outside = realpathSync(mkdtempSync(join(tmpdir(), 'atril-files-')))
  writeFileSync(join(outside, 'a.md'), 'OUT')
  symlinkSync(join(home, '.ssh/id_rsa'), join(home, 'one.md'))
  symlinkSync(join(home, 'work/secrets'), join(home, 'two'))
  symlinkSync(join(outside, 'a.md'), join(home, 'three.md'))
  symlinkSync(join(home, 'notes.md'), join(home, 'four.md'))
  symlinkSync(join(home, 'notes.md'), join(home, 'my passwords.md'))
  const { find, read } = served()
  const no = { error: expect.stringMatching(/./) }
  for (const p of ['~/notes.md', join(home, 'notes.md'), '~/.ssh/id_rsa', '/etc/passwd', 3, undefined]) expect(await read(p)).toEqual(no)
  show('notes.md', 'one.md', 'two/a.md', 'three.md', 'four.md', 'my passwords.md')
  // A link to what is private or out of the home, or with such a name, is not even shown.
  expect((await find('md')).map((f) => f.name).sort()).toEqual(['four.md', 'notes.md'])
  expect(await read('~/notes.md')).toEqual({ text: 'mine' })
  expect(await read('~/four.md')).toEqual({ text: 'mine' })
  for (const p of ['~/one.md', '~/two/a.md', '~/three.md', '~/../notes.md', '~/.ssh/id_rsa']) expect(await read(p), p).toEqual(no)
  // One that leads elsewhere since it was shown.
  rmSync(join(home, 'four.md'))
  put('other.md', 'other')
  symlinkSync(join(home, 'other.md'), join(home, 'four.md'))
  expect(await read('~/four.md')).toEqual(no)
  // Another search does not take away what the one before showed.
  show()
  await find('zz')
  expect(await read('~/notes.md')).toEqual({ text: 'mine' })
  // Nor does another Atril know of it.
  expect(await served().read('~/notes.md')).toEqual(no)
  rmSync(outside, { recursive: true })
})

it('what a file is decides what is given of it', async () => {
  const K = 1024
  const bytes = (head: string, size: number): Buffer => Buffer.concat([Buffer.from(head, 'latin1'), Buffer.alloc(size - head.length, 0)])
  const files: [string, string | Buffer, FileRead | string][] = [
    ['text.md', 'a'.repeat(200 * K), { text: 'a'.repeat(200 * K) }],
    ['long.md', 'a'.repeat(200 * K + 1), { not: 'large' }],
    ['a.png', bytes('\x89PNG', 3 * K * K), 'data:image/png;base64,iVBORw'],
    ['big.png', bytes('\x89PNG', 3 * K * K + 1), { not: 'large' }],
    ['a.md', bytes('\xff\xd8\xff', 9), 'data:image/jpeg;base64,'],
    ['a.gif', bytes('GIF89a', 9), 'data:image/gif;base64,'],
    ['a.webp', bytes('RIFF1234WEBP', 20), 'data:image/webp;base64,'],
    ['a.wav', bytes('RIFF1234WAVE', 20), { not: 'kind' }],
    ['a.bin', bytes('____1234WEBP', 20), { not: 'kind' }],
    ['ñ.txt', 'año', { text: 'año' }],
    ['shut.md', 'x', { not: 'denied' }],
    ['closed/a.md', 'x', { not: 'denied' }],
    ['gone.md', 'x', { not: 'gone' }]
  ]
  for (const [name, what] of files) put(name, what)
  show(...files.map(([name]) => name))
  const { find, read } = served()
  await find('md')
  chmodSync(join(home, 'shut.md'), 0)
  chmodSync(join(home, 'closed'), 0)
  rmSync(join(home, 'gone.md'))
  for (const [name, , gives] of files) {
    const got = await read(`~/${name}`)
    if (typeof gives === 'string') expect((got as { picture: string }).picture.slice(0, gives.length), name).toBe(gives)
    else expect(got, name).toEqual(gives)
  }
  chmodSync(join(home, 'closed'), 0o700)
  // What macOS says of a folder it was not let into; anything else is told as it is.
  const fails = (code: string): void => void vi.mocked(fs.stat).mockRejectedValueOnce(Object.assign(new Error(code), { code }))
  fails('EPERM')
  expect(await read('~/text.md')).toEqual({ not: 'denied' })
  fails('EIO')
  await expect(read('~/text.md')).rejects.toThrow('EIO')
})
