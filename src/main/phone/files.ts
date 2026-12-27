import type { IpcMain } from 'electron'
import { readFile, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import type { FileFound, FileRead } from '../../preload/api'
import { t } from '../lang'
import { userHome } from '../paths'
import type { Runner } from '../run'

const MOST = 50
/** ponytail: of so many with that name, the last changed; past it they come as Spotlight says. */
const LOOKED = 5000
const TEXT = 200 * 1024
const PICTURE = 3 * 1024 * 1024

/** PH45: a name that says it holds keys, passwords or secrets. */
const holdsSecrets = (name: string): boolean =>
  /^([Cc]laves?|CLAVES?)(?![a-záéíóúñ])/.test(name) || // i18n-ignore
  /secret|credential|passw(or)?d|contraseña|^tokens?(\.(txt|json))?$|^id_(rsa|dsa|ecdsa|ed25519)|\.env(?![a-z])|\.(pem|key|p12|pfx|jks|keystore|keychain(-db)?|kdbx|ppk|gpg|asc|ovpn|tfstate|tfvars)$/i.test(name.normalize('NFC')) // i18n-ignore
/** `path`, from the home. */
const left = (path: string): boolean => {
  const parts = path.split('/')
  return parts[0] === 'Library' || parts.some((p) => p.startsWith('.') || p === 'node_modules' || holdsSecrets(p))
}

/** What it is by its first bytes, whatever its name says. */
function pictureOf(b: Buffer): string | undefined {
  const at = (from: number, to: number): string => b.toString('latin1', from, to)
  if (at(0, 4) === '\x89PNG') return 'image/png'
  if (at(0, 3) === '\xff\xd8\xff') return 'image/jpeg'
  if (at(0, 4) === 'GIF8') return 'image/gif'
  return at(0, 4) === 'RIFF' && at(8, 12) === 'WEBP' ? 'image/webp' : undefined
}

async function read(path: string, was: string): Promise<FileRead | null> {
  try {
    if ((await realpath(path)) !== was) return null
    const { size } = await stat(path)
    if (size > PICTURE) return { not: 'large' }
    const all = await readFile(path)
    const type = pictureOf(all)
    if (type) return { picture: `data:${type};base64,${all.toString('base64')}` }
    if (all.includes(0)) return { not: 'kind' }
    return size > TEXT ? { not: 'large' } : { text: all.toString() }
  } catch (e) {
    const { code } = e as NodeJS.ErrnoException
    if (code === 'ENOENT') return { not: 'gone' }
    if (code === 'EPERM' || code === 'EACCES') return { not: 'denied' }
    throw e
  }
}

/** PH45, PH46: the files of the person's home by their name, and what is in those that were shown. */
export function serveFiles(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  /** Each with its real path then: a link that leads elsewhere by now is another file. */
  const shown = new Map<string, string>()
  ipc.handle('atril:files:find', async (_e, text: unknown): Promise<FileFound[]> => {
    const name = String(text).trim()
    if (name.length < 2) return []
    const home = userHome()
    const { code, stdout } = await run('mdfind', ['-0', '-onlyin', home, `kMDItemFSName == "*${name.replace(/["\\*]/g, '\\$&')}*"cd`], { timeoutMs: 20_000 })
    if (code !== 0) throw new Error(t('Your Mac could not look for files: its search, Spotlight, did not answer.'))
    const paths = stdout.split('\0').filter((p) => p.startsWith(`${home}/`)).map((p) => relative(home, p)).filter((p) => !left(p))
    const all = await Promise.all(
      paths.slice(0, LOOKED).map(async (path) => {
        const s = await stat(join(home, path)).catch(() => null)
        return s?.isFile() ? { path: `~/${path}`, name: basename(path), folder: dirname(`~/${path}`), at: Math.floor(s.mtimeMs / 1000) } : null
      })
    )
    const real = await realpath(home)
    const found: FileFound[] = []
    for (const f of all.filter((a) => a !== null).sort((a, b) => b.at - a.at)) {
      if (found.length === MOST) break
      const to = await realpath(join(home, f.path.slice(2))).catch(() => null)
      if (!to || left(relative(real, to))) continue
      shown.set(f.path, to)
      found.push(f)
    }
    return found
  })
  ipc.handle('atril:files:read', async (_e, path: unknown): Promise<FileRead | { error: string }> => {
    const refused = { error: t('Atril only opens the files that its search has shown.') }
    const was = typeof path === 'string' && shown.get(path)
    if (!was) return refused
    return (await read(join(userHome(), String(path).slice(2)), was)) ?? refused
  })
}
