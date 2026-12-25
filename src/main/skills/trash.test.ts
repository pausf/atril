import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { IpcMain, Shell } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerSkills } from './ipc'
import { createBin } from './trash'

vi.mock('node:fs/promises', async (real) => {
  const all = await real<typeof import('node:fs/promises')>()
  return { ...all, cp: vi.fn(all.cp) }
})

const MB = 1024 * 1024
const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'atril-trash-')))
  made.push(d)
  return d
}
const put = (root: string, rel: string, text: string): string => {
  const file = join(root, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
  return file
}
let claude: string
let repo: string
let libretto: string
let home: string
beforeEach(() => {
  ;[claude, repo, libretto, home] = [tmp(), tmp(), tmp(), tmp()] as [string, string, string, string]
  vi.stubEnv('ATRIL_CLAUDE_DIR', claude)
  vi.stubEnv('ATRIL_HOME', home)
})
afterEach(() => {
  vi.unstubAllEnvs()
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})
// Stands for the Mac's Trash: the path is gone, what a link points to is not.
const toss = vi.fn(async (p: string) => rm(p, { recursive: true }))
const bin = (trash: (p: string) => Promise<void> = toss) => createBin({ trash, repos: async () => [{ id: 'shop-web', path: repo }], libretto })
const deleted = (): string[] => (existsSync(join(home, 'deleted')) ? readdirSync(join(home, 'deleted')) : [])

describe('skills trash', () => {
  it('a skill goes to the trash and comes back', async () => {
    const text = '---\nname: uno\n---\nHaz esto.'
    const path = put(claude, 'skills/uno/SKILL.md', text)
    put(claude, 'skills/uno/scripts/a.sh', 'echo a')
    const cmd = put(repo, '.claude/commands/probar.md', 'Prueba.')
    const b = bin()
    const r = await b.trash({ path })
    expect(r.list.items).toEqual([])
    expect(toss).toHaveBeenLastCalledWith(join(claude, 'skills/uno'))
    expect(existsSync(join(claude, 'skills/uno'))).toBe(false)
    expect(deleted()).toHaveLength(1)

    // Only the last one is kept.
    const two = await b.trash({ path: cmd, repoId: 'shop-web' })
    expect(toss).toHaveBeenLastCalledWith(cmd)
    expect(deleted()).toHaveLength(1)
    await expect(b.untrash(r.undo!)).rejects.toThrow('Ya no puedo deshacerlo.')
    expect(existsSync(join(claude, 'skills/uno'))).toBe(false)
    const back = await b.untrash(two.undo!)
    expect(back.items.map((i) => [i.name, i.origin])).toEqual([['probar', 'project']])
    expect(readFileSync(cmd, 'utf8')).toBe('Prueba.')
    // Once: the same token does not work twice.
    await expect(b.untrash(two.undo!)).rejects.toThrow('Ya no puedo deshacerlo.')

    put(claude, 'skills/uno/SKILL.md', text)
    put(claude, 'skills/uno/scripts/a.sh', 'echo a')
    const again = await b.trash({ path })
    await b.untrash(again.undo!)
    expect(readFileSync(path, 'utf8')).toBe(text)
    expect(readFileSync(join(claude, 'skills/uno/scripts/a.sh'), 'utf8')).toBe('echo a')
    expect(readdirSync(join(claude, 'skills'))).toEqual(['uno'])

    // What is not listed, not one's own, or the Trash refuses, stays.
    const own = put(libretto, 'skills/evidence/SKILL.md', text)
    for (const p of [own, join(claude, 'settings.json'), join(claude, 'skills/uno')]) await expect(b.trash({ path: p })).rejects.toThrow('no está en tu lista')
    await expect(b.trash({} as { path: string })).rejects.toThrow()
    await expect(b.untrash(undefined as unknown as string)).rejects.toThrow()
    await expect(bin(async () => Promise.reject(new Error('no hay papelera'))).trash({ path })).rejects.toThrow('no hay papelera')
    expect(readFileSync(path, 'utf8')).toBe(text)
    expect(deleted()).toEqual([])

    // A launch forgets what was kept.
    await b.trash({ path })
    expect(deleted()).toHaveLength(1)
    const channels = new Map<string, unknown>()
    const shell = { trashItem: toss } as unknown as Shell
    registerSkills({ ipcMain: { handle: (c: string, f: unknown) => channels.set(c, f) } as unknown as IpcMain, shell, run: vi.fn(), repos: async () => [] })
    await vi.waitFor(() => expect(deleted()).toEqual([]))
    expect(channels.has('atril:skills:trash')).toBe(true)
  })

  it('a link, a big folder and an occupied path', async () => {
    const real = tmp()
    put(real, 'SKILL.md', 'Enlazada.')
    mkdirSync(join(claude, 'skills'), { recursive: true })
    symlinkSync(real, join(claude, 'skills/dos'))
    const b = bin()
    const r = await b.trash({ path: join(claude, 'skills/dos/SKILL.md') })
    expect(existsSync(join(claude, 'skills/dos'))).toBe(false)
    expect(readFileSync(join(real, 'SKILL.md'), 'utf8')).toBe('Enlazada.')
    await b.untrash(r.undo!)
    expect(lstatSync(join(claude, 'skills/dos')).isSymbolicLink()).toBe(true)
    expect(readlinkSync(join(claude, 'skills/dos'))).toBe(real)

    // 50 MB comes back; a byte more is deleted with no way back.
    const path = put(claude, 'skills/gorda/SKILL.md', 'x')
    const fat = put(claude, 'skills/gorda/datos/a.bin', '')
    truncateSync(fat, 50 * MB - 1)
    const fits = await b.trash({ path })
    expect(fits.undo).toBeTruthy()
    await b.untrash(fits.undo!)
    truncateSync(fat, 50 * MB)
    const over = await b.trash({ path })
    expect(over).not.toHaveProperty('undo')
    expect(existsSync(join(claude, 'skills/gorda'))).toBe(false)
    expect(deleted()).toEqual([])

    // The same with 5000 things in it, itself included.
    const many = put(claude, 'skills/muchas/SKILL.md', 'x')
    for (let i = 0; i < 4998; i++) writeFileSync(join(dirname(many), `f${i}`), '')
    const full = await b.trash({ path: many })
    expect(full.undo).toBeTruthy()
    await b.untrash(full.undo!)
    writeFileSync(join(dirname(many), 'una-mas'), '')
    expect(await b.trash({ path: many })).not.toHaveProperty('undo')

    // Nor when it cannot be copied.
    const p2 = put(claude, 'skills/tres/SKILL.md', 'x')
    writeFileSync(join(home, 'archivo'), '')
    vi.stubEnv('ATRIL_HOME', join(home, 'archivo'))
    expect(await b.trash({ path: p2 })).not.toHaveProperty('undo')
    expect(existsSync(p2)).toBe(false)
    vi.stubEnv('ATRIL_HOME', home)

    // Something took its place: nothing is written, and it can still come back later.
    const p3 = put(claude, 'commands/ir.md', 'antes')
    const t3 = await b.trash({ path: p3 })
    writeFileSync(p3, 'otro')
    await expect(b.untrash(t3.undo!)).rejects.toThrow('Ya hay algo en su sitio')
    expect(readFileSync(p3, 'utf8')).toBe('otro')
    rmSync(p3)
    await b.untrash(t3.undo!)
    expect(readFileSync(p3, 'utf8')).toBe('antes')
    // 5000 files, written and moved four times: slow on a busy disk.
    // Some fifteen thousand files made and copied: seconds alone, a minute with every other test beside it.
  }, 180_000)

  it("a copy is one's own and keeps the rest", async () => {
    const b = bin()
    const names = (): string[] => [...readdirSync(join(claude, 'skills')), ...(existsSync(join(claude, 'commands')) ? readdirSync(join(claude, 'commands')) : [])].sort()
    const src = '---\r\ndescription: a\r\nname: Otro Nombre\r\nmodel: opus\r\n---\r\nname: no me toques\r\n'
    put(libretto, 'skills/Revisar  ÑU/SKILL.md', src)
    put(libretto, 'skills/Revisar  ÑU/ref/b.md', 'B')
    const outside = put(tmp(), 'c.md', 'C')
    symlinkSync(outside, join(libretto, 'skills/Revisar  ÑU/ref/c.md'))
    const req = { path: join(libretto, 'skills/Revisar  ÑU/SKILL.md') }
    const r = await b.copy(req)
    const at = join(claude, 'skills/revisar-u-copia')
    expect(r.path).toBe(join(at, 'SKILL.md'))
    expect(r.list.items.find((i) => i.path === r.path)).toMatchObject({ origin: 'personal', name: 'revisar-u-copia' })
    expect(readFileSync(r.path, 'utf8')).toBe(src.replace('Otro Nombre', 'revisar-u-copia'))
    expect(readFileSync(join(at, 'ref/b.md'), 'utf8')).toBe('B')
    expect(lstatSync(join(at, 'ref/c.md')).isFile()).toBe(true)
    expect(readFileSync(join(at, 'ref/c.md'), 'utf8')).toBe('C')

    // The next free name, also when a command has it.
    put(claude, 'commands/revisar-u-copia-2.md', 'x')
    expect((await b.copy(req)).path).toBe(join(claude, 'skills/revisar-u-copia-3/SKILL.md'))

    // A command copies its file; with no name in its header nothing changes.
    put(repo, '.claude/commands/probar.md', '---\ndescription: d\n---\nname: x')
    const c = await b.copy({ path: join(repo, '.claude/commands/probar.md'), repoId: 'shop-web' })
    expect(c.path).toBe(join(claude, 'commands/probar-copia.md'))
    expect(readFileSync(c.path, 'utf8')).toBe('---\ndescription: d\n---\nname: x')
    // A name over several lines goes whole; nothing usable in the folder's name is «skill», and a long one is cut.
    put(claude, 'skills/123/SKILL.md', '---\nname: >\n  largo\n  largo\ndescription: d\n---\nz')
    const n = await b.copy({ path: join(claude, 'skills/123/SKILL.md') })
    expect(readFileSync(n.path, 'utf8')).toBe('---\nname: skill-copia\ndescription: d\n---\nz')
    put(claude, `skills/${'a'.repeat(90)}/SKILL.md`, 'z')
    expect((await b.copy({ path: join(claude, `skills/${'a'.repeat(90)}/SKILL.md`) })).path).toBe(join(claude, `skills/${'a'.repeat(50)}-copia/SKILL.md`))

    // Two with the same name: the one asked for. A mark before the header does not hide its name.
    put(claude, 'skills/uno/SKILL.md', '---\nname: uno\n---\nprimera')
    put(claude, 'skills/uno-v2/SKILL.md', '\uFEFF---\nname: uno\n---\nsegunda')
    const v2 = await b.copy({ path: join(claude, 'skills/uno-v2/SKILL.md') })
    expect(readFileSync(v2.path, 'utf8')).toBe('\uFEFF---\nname: uno-v2-copia\n---\nsegunda')

    // Refused, with nothing written.
    put(claude, 'skills/rota/SKILL.md', '---\nname: rota\n')
    const loop = put(claude, 'skills/vueltas/SKILL.md', 'v')
    symlinkSync(dirname(loop), join(dirname(loop), 'otra'))
    truncateSync(put(claude, 'skills/gorda/a.bin', ''), 50 * MB)
    put(claude, 'skills/gorda/SKILL.md', 'x')
    const before = names()
    const own = (name: string) => b.copy({ path: join(claude, `skills/${name}/SKILL.md`) })
    await expect(own('nadie')).rejects.toThrow('no está en tu lista')
    await expect(b.copy(null as never)).rejects.toThrow()
    await expect(own('rota')).rejects.toThrow('no se entiende')
    await expect(own('vueltas')).rejects.toThrow()
    await expect(own('gorda')).rejects.toThrow('50 MB')
    expect(names()).toEqual(before)
  })
  it('what comes back is what was there, or nothing is written', async () => {
    const b = bin()
    // The first delete makes its own folder; links come back as they were, even one that leads nowhere.
    vi.stubEnv('ATRIL_HOME', join(home, 'nueva'))
    const path = put(claude, 'skills/uno/SKILL.md', 'x')
    symlinkSync('SKILL.md', join(claude, 'skills/uno/ref.md'))
    symlinkSync('no-esta', join(claude, 'skills/uno/roto.md'))
    const r = await b.trash({ path })
    await b.untrash(r.undo!)
    expect(readlinkSync(join(claude, 'skills/uno/ref.md'))).toBe('SKILL.md')
    expect(readlinkSync(join(claude, 'skills/uno/roto.md'))).toBe('no-esta')
    vi.stubEnv('ATRIL_HOME', home)

    // A copy that fails half way is not kept, and nothing can be undone with it.
    const shut = put(claude, 'skills/uno/z/cerrado', 'x')
    chmodSync(shut, 0)
    const half = await b.trash({ path })
    expect(half).not.toHaveProperty('undo')
    expect(deleted()).toEqual([])
    await expect(b.untrash(undefined as unknown as string)).rejects.toThrow('Ya no puedo deshacerlo.')

    // Something takes its place while it comes back: it stays, and nothing half made does.
    const { cp: real } = await vi.importActual<typeof import('node:fs/promises')>('node:fs/promises')
    const late = async (target: string, during: () => void) => {
      const { undo } = await b.trash({ path: target })
      vi.mocked(cp).mockImplementationOnce(async (from, to, o) => (await real(from, to, o), during()))
      await expect(b.untrash(undo!)).rejects.toThrow(/EEXIST|ENOTEMPTY/)
      expect(readdirSync(claude).filter((f) => f.startsWith('.'))).toEqual([])
    }
    const cmd = put(claude, 'commands/ir.md', 'antes')
    await late(cmd, () => writeFileSync(cmd, 'otro'))
    expect(readFileSync(cmd, 'utf8')).toBe('otro')
    const dos = put(claude, 'skills/dos/SKILL.md', 'antes')
    await late(dos, () => put(claude, 'skills/dos/SKILL.md', 'otro'))
    expect(readFileSync(dos, 'utf8')).toBe('otro')

    // What stops it is what is told, with the place it was going to.
    const again = await b.trash({ path: cmd })
    writeFileSync(cmd, 'otro')
    await expect(b.untrash(again.undo!)).rejects.toThrow(cmd)
    rmSync(join(claude, 'commands'), { recursive: true })
    writeFileSync(join(claude, 'commands'), '')
    await expect(b.untrash(again.undo!)).rejects.toThrow('EEXIST')
  })

  it('a copy changes the name in the header and not one byte more', async () => {
    const b = bin()
    const command = async (name: string, text: string | Buffer) => {
      const path = join(claude, `commands/${name}.md`)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, text)
      return readFileSync((await b.copy({ path })).path)
    }
    // No header: three dashes further down are text.
    expect((await command('a', 'Texto\n---\nname: x\n---\n')).toString()).toBe('Texto\n---\nname: x\n---\n')
    expect((await command('b', '--- \nnickname: z\nname: uno\n ---\n')).toString()).toBe('--- \nnickname: z\nname: b-copia\n ---\n')
    // Not UTF-8, and with no name to change: as it was.
    const latin = Buffer.from([0x61, 0xf1, 0x6f])
    expect((await command('c', latin)).equals(latin)).toBe(true)

    // A folder keeps its dots, a name does not end in a hyphen, and a linked folder is copied as a folder.
    const out = tmp()
    put(out, 'dentro.md', 'D')
    symlinkSync(out, join(dirname(put(claude, 'skills/notas.md/SKILL.md', 'x')), 'enlace'))
    const notas = await b.copy({ path: join(claude, 'skills/notas.md/SKILL.md') })
    expect(notas.path).toBe(join(claude, 'skills/notas-md-copia/SKILL.md'))
    expect(lstatSync(join(dirname(notas.path), 'enlace')).isSymbolicLink()).toBe(false)
    expect(readFileSync(join(dirname(notas.path), 'enlace/dentro.md'), 'utf8')).toBe('D')
    const rara = { path: put(claude, 'skills/rara!/SKILL.md', 'x') }
    expect((await b.copy({ ...rara, repoId: 7 as never })).list.warnings).toEqual([])
    expect(existsSync(join(claude, 'skills/rara-copia'))).toBe(true)

    // Refused or cut short: said, and nothing half made stays.
    await expect(b.copy(null as never)).rejects.toThrow('no está en tu lista')
    const pipe = join(dirname(put(claude, 'skills/tubo/SKILL.md', 'x')), 'tubo')
    symlinkSync('/dev/null', pipe)
    await expect(b.copy({ path: join(claude, 'skills/tubo/SKILL.md') })).rejects.toThrow(`${pipe} no es un archivo que se pueda copiar`)
    chmodSync(put(claude, 'skills/uno/z/cerrado', 'x'), 0)
    await expect(b.copy({ path: put(claude, 'skills/uno/SKILL.md', 'x') })).rejects.toThrow('EACCES')
    expect(readdirSync(claude).filter((f) => f.startsWith('.'))).toEqual([])
    const theirs = put(repo, '.claude/commands/probar.md', 'x')
    rmSync(join(claude, 'commands'), { recursive: true })
    writeFileSync(join(claude, 'commands'), '')
    await expect(b.copy({ path: theirs, repoId: 'shop-web' })).rejects.toThrow('EEXIST')
  })
})
