// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CodeChange, MrPageLine, WorkFile } from '../preload/api'
import { App } from './App'
import { folded } from './code/Code'
import { named } from './code/useCode'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

const same = (n: number, from = 1): MrPageLine[] => Array.from({ length: n }, (_, i) => ({ kind: 'context', old: from + i, new: from + i, text: `igual ${from + i}` }))
const change = (path: string, at: number | undefined, added = 1, removed = 0): CodeChange => ({ path, status: at === undefined ? 'D' : 'M', added, removed, ...(at !== undefined && { at }) })
const session: WorkFile = { path: 'auth/session.ts', lines: [...same(12), { kind: 'removed', old: 13, text: 'sameSite: "strict"' }, { kind: 'added', new: 13, text: 'sameSite: "lax"' }, ...same(5, 14)] }
const files = [change('auth/session.ts', 20, 1, 1), change('docs/README.md', 10, 3), change('gone.ts', undefined, 0, 4)]
const codeFiles: Record<string, WorkFile> = {
  'auth/session.ts': session,
  'docs/README.md': { path: 'docs/README.md', lines: [{ kind: 'added', new: 1, text: '# Tienda' }] },
  'gone.ts': { path: 'gone.ts', lines: [{ kind: 'removed', old: 1, text: 'adiós' }] }
}

/** The app on its first work; what it has changed can grow between ticks. */
async function boot({ wide = true, code = files, said = 'hola' }: { wide?: boolean; code?: CodeChange[]; said?: string } = {}) {
  mockSystemTheme(false, wide)
  const changed: Record<string, CodeChange[]> = { aaaaaaa1: code }
  const api = mockApi({
    workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')],
    states: { aaaaaaa1: 'working', aaaaaaa2: 'done' },
    code: changed,
    codeFiles: { ...codeFiles },
    chat: { aaaaaaa1: { messages: [{ id: 'm', at: '', kind: 'agent', text: said }], more: false, cursor: '' } }
  })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(createElement(App))
  const pick = async (b: string): Promise<void> => user.click(await screen.findByRole('button', { name: new RegExp(`^${b}`) }))
  await pick('PF-1')
  return { api, user, pick, changed }
}
const tab = (): HTMLElement => screen.getByRole('tab', { name: /^Código/ })
const press = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name })
const chosen = (): string[] => within(screen.getByRole('group', { name: 'Archivos cambiados' })).getAllByRole('button', { pressed: true }).map((b) => b.title)
const path = (): string | null | undefined => document.querySelector('.code-path')?.textContent
const rows = (): string[] => [...document.querySelectorAll('.code-l')].map((r) => [...r.querySelectorAll('i, u, span')].map((x) => x.textContent).filter(Boolean).join(' '))
const later = (ms = 3000): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('the code of a work', () => {
  it('the changed files and their lines show in the panel', async () => {
    const { user, changed } = await boot()
    await waitFor(() => expect(tab().textContent).toBe('Código 3'))
    await user.click(tab())
    await screen.findByText('sameSite: "lax"')
    const names = within(screen.getByRole('group', { name: 'Archivos cambiados' })).getAllByRole('button')
    expect(names.map((b) => b.textContent)).toEqual(['session.ts+1 −1', 'README.md+3 ', 'gone.ts −4'])
    // The one written last, while the agent works.
    expect(names.map((b) => within(b).queryByRole('img', { name: 'Lo está tocando ahora' }) !== null)).toEqual([true, false, false])
    expect(path()).toBe('auth/session.ts')
    expect(rows()).toEqual(['10 igual 10', '11 igual 11', '12 igual 12', '13 − sameSite: "strict"', '13 + sameSite: "lax"', '14 igual 14', '15 igual 15', '16 igual 16', '17 igual 17', '18 igual 18'])
    await user.click(press('9 líneas sin cambios'))
    expect(rows()).toHaveLength(19)
    expect(rows()[0]).toBe('1 igual 1')
    expect(document.activeElement).toBe(press('Pedir algo sobre la línea 1'))
    // Three lines or fewer are not worth a button.
    const kinds = (n: number): (string | number)[] => folded([...same(n), { kind: 'added', new: n + 1, text: '' }]).map((p) => ('hidden' in p ? p.hidden.length : p.kind))
    expect(kinds(6)).toEqual([...Array(6).fill('context'), 'added'])
    expect(kinds(7)).toEqual([4, 'context', 'context', 'context', 'added'])

    // Written again, read again; the same answer reads nothing.
    const reads = vi.mocked(window.atril.code.file)
    reads.mockClear()
    await later()
    expect(reads).not.toHaveBeenCalled()
    changed['aaaaaaa1'] = [change('auth/session.ts', 30, 1, 1), ...files.slice(1)]
    await later()
    expect(reads.mock.calls).toEqual([['aaaaaaa1', 'auth/session.ts']])

    // Not twice at once, nor for nobody.
    const lists = vi.mocked(window.atril.code.list)
    let answer!: (files: CodeChange[]) => void
    lists.mockClear()
    lists.mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await later(9000)
    expect(lists).toHaveBeenCalledTimes(1)
    await act(async () => answer(files))
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    await later(9000)
    expect(lists).toHaveBeenCalledTimes(1)
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    // One that fails leaves what there was, and asks again.
    lists.mockRejectedValueOnce(new Error('git'))
    await later(6000)
    expect(lists).toHaveBeenCalledTimes(3)
    expect(path()).toBe('auth/session.ts')

    // What cannot be shown says why.
    for (const [file, text] of [[{ binary: true }, /No es texto/], [{ cut: true }, /Pasa de 1 MB/], [null, /no se puede ver aquí/]] as const) {
      reads.mockResolvedValueOnce(file && { path: 'docs/README.md', lines: [], ...file })
      await user.click(press(/^README/))
      expect(await screen.findByText(text)).toBeTruthy()
      await user.click(press(/session\.ts/))
      await screen.findByText('sameSite: "lax"')
    }
    reads.mockRejectedValueOnce(new Error('ipc'))
    await user.click(press(/^README/))
    expect(await screen.findByText(/no se puede ver aquí/)).toBeTruthy()

    // The editor, for what is there.
    await user.click(press('Abrir en el editor'))
    expect(window.atril.code.edit).toHaveBeenCalledWith('aaaaaaa1', 'docs/README.md')
    expect(screen.queryByText(/No he podido abrirlo/)).toBeNull()
    vi.mocked(window.atril.code.edit).mockResolvedValueOnce(false)
    await user.click(press('Abrir en el editor'))
    expect(await screen.findByText(/No he podido abrirlo/)).toBeTruthy()
    await user.click(press(/^gone/))
    expect(screen.queryByText(/No he podido abrirlo/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abrir en el editor' })).toBeNull()

    changed['aaaaaaa1'] = []
    await later()
    expect(screen.getByText('Todavía no hay cambios')).toBeTruthy()
    expect(tab().textContent).toBe('Código')
  })

  it('the code follows the agent until the person chooses', async () => {
    const { user, pick, changed } = await boot()
    await user.click(tab())
    await waitFor(() => expect(chosen()).toEqual(['auth/session.ts']))
    changed['aaaaaaa1'] = [files[0]!, change('docs/README.md', 40, 3), files[2]!]
    await later()
    expect(chosen()).toEqual(['docs/README.md'])
    await screen.findByText('# Tienda')
    // Chosen, it stays; an answer for the one left behind is dropped.
    let late!: (file: WorkFile) => void
    vi.mocked(window.atril.code.file).mockImplementationOnce(() => new Promise((r) => (late = r)))
    await user.click(press(/^gone/))
    await user.click(press(/session\.ts/))
    await screen.findByText('sameSite: "lax"')
    await act(async () => late(codeFiles['gone.ts']!))
    expect(screen.queryByText('adiós')).toBeNull()
    expect(screen.getByText('sameSite: "lax"')).toBeTruthy()
    changed['aaaaaaa1'] = [files[0]!, change('docs/README.md', 50, 3)]
    await later()
    expect(chosen()).toEqual(['auth/session.ts'])
    // Until the tab is left, the file goes, or the work changes.
    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    await user.click(tab())
    expect(chosen()).toEqual(['docs/README.md'])
    await user.click(press(/session\.ts/))
    changed['aaaaaaa1'] = [change('docs/README.md', 50, 3)]
    await later()
    expect(chosen()).toEqual(['docs/README.md'])
    changed['aaaaaaa1'] = files
    changed['aaaaaaa2'] = files
    await later()
    await user.click(press(/^gone/))
    await pick('PF-2')
    await waitFor(() => expect(chosen()).toEqual(['auth/session.ts']))
    // Nobody works there.
    expect(screen.queryByRole('img', { name: 'Lo está tocando ahora' })).toBeNull()
  })

  it('the code can be seen large and gives the chat back', async () => {
    const { user, pick, changed } = await boot()
    changed['aaaaaaa2'] = files
    const large = (): boolean => document.querySelector('.code.large') !== null
    const open = async (): Promise<void> => {
      await user.click(tab())
      await user.click(await screen.findByRole('button', { name: 'Verlo a lo grande' }))
      expect(large()).toBe(true)
    }
    await open()
    await user.click(press('Volver al chat'))
    expect(large()).toBe(false)
    await open()
    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    expect(large()).toBe(false)
    await open()
    await pick('PF-2')
    await waitFor(() => expect(large()).toBe(false))
    expect(css).toMatch(/@media \(min-width: 1240px\) \{\s+\.body:not\(\.no-panel\):has\(\[id='panel-code'\]\) \{\s+grid-template-columns: 288px 1fr minmax\(420px, 46%\);/)
    expect(css).toMatch(/\.body:not\(\.no-panel\):has\(\.code\.large\) \.center \{\s+display: none;/)
    // As a class the tab weighs what «large» does, so the later rule wins; as an id it never would.
    expect(css).not.toContain('#panel-code')
    expect(css.indexOf('has(.code.large)')).toBeGreaterThan(css.lastIndexOf("minmax(420px, 46%)"))
    expect(css).toMatch(/@media \(max-width: 1239px\) \{\s+\.body\.panel-open:has\(\[id='panel-code'\]\) \.col\.right \{\s+width: min\(100vw - 48px, 100%\);/)

    // The drawer already covers the chat.
    cleanup()
    const narrow = await boot({ wide: false })
    act(() => narrow.api.menu({ kind: 'code' }))
    await screen.findByRole('group', { name: 'Qué se ve' })
    expect(screen.queryByRole('button', { name: 'Verlo a lo grande' })).toBeNull()
  })

  it('a name in the conversation opens its code', async () => {
    const scrolled: (string | null)[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.getAttribute('data-line'))
    }
    const { user, changed } = await boot({ said: 'He tocado `session.ts:2`, **`docs/README.md`** y `otro.ts`. Más en [`session.ts`](https://example.com).' })
    await user.click(await screen.findByRole('button', { name: 'session.ts:2' }))
    expect(tab().getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tab())
    await waitFor(() => expect(scrolled).toEqual(['2']))
    expect(press('Archivo entero').getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.code-l.here')?.textContent).toContain('igual 2')
    // The agent writing again does not move whoever reads.
    changed['aaaaaaa1'] = [change('auth/session.ts', 60, 1, 1), ...files.slice(1)]
    await later()
    expect(scrolled).toEqual(['2'])
    await user.click(press('docs/README.md'))
    expect(path()).toBe('docs/README.md')
    expect(screen.queryByRole('button', { name: 'otro.ts' })).toBeNull()
    expect(screen.getByText('otro.ts').tagName).toBe('CODE')
    // Inside a link it stays the link's: one button is not put in another.
    expect(document.querySelector('.md-a .code-name')).toBeNull()
    expect(document.querySelector('.md-a code')?.textContent).toBe('session.ts')

    const two = [...files, change('README.md', 1), change('a:7', 1)]
    expect(named(two, 'auth/session.ts')).toEqual({ file: 'auth/session.ts' })
    expect(named(two, 'auth/session.ts:120')).toEqual({ file: 'auth/session.ts', line: 120 })
    expect(named(two, 'a:7')).toEqual({ file: 'a:7' })
    for (const not of ['README.md', 'README.md:3', 'ession.ts', 'auth', '', ':3', 'session.ts:x', 'npm test']) expect(named(two, not), not).toBeNull()
    expect(named(null, 'session.ts')).toBeNull()
  })

  it('the code is one key away', async () => {
    const { api, user } = await boot()
    const key = (): void => act(() => api.menu({ kind: 'code' }))
    const seen = (): string | null => screen.getByRole('tab', { selected: true }).textContent
    await waitFor(() => expect(tab().textContent).toBe('Código 3'))
    key()
    expect(seen()).toBe('Código 3')
    expect(document.activeElement).toBe(tab())
    key()
    expect([seen(), document.activeElement?.textContent]).toEqual(['Libretto', 'Libretto'])
    key()
    // Folded with the code chosen: it is not in sight, so it comes back.
    await user.click(press('Panel de Libretto'))
    expect(document.querySelector('.body.no-panel')).not.toBeNull()
    key()
    expect([seen(), document.querySelector('.body.no-panel')]).toEqual(['Código 3', null])

    cleanup()
    const narrow = await boot({ wide: false })
    act(() => narrow.api.menu({ kind: 'code' }))
    expect(document.querySelector('.body.panel-open')).not.toBeNull()
    expect(seen()).toMatch(/^Código/)
  })

  it('a line of code starts a message', async () => {
    const { user } = await boot()
    await user.click(tab())
    await user.click(await screen.findByRole('button', { name: 'Verlo a lo grande' }))
    const plus = (n: number): HTMLElement => press(`Pedir algo sobre la línea ${n}`)
    // Not on a removed line; one stop for Tab, and the arrows from line to line.
    expect(document.querySelector('.code-l.removed button')).toBeNull()
    expect([...document.querySelectorAll('.code-l button')].map((b) => (b as HTMLElement).tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1])
    plus(10).focus()
    fireEvent.keyDown(plus(10), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(plus(10))
    fireEvent.keyDown(plus(10), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(plus(11))
    fireEvent.keyDown(plus(11), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(plus(10))

    await user.click(plus(13))
    expect(box().value).toBe('auth/session.ts:13 ')
    expect(document.activeElement).toBe(box())
    expect([box().selectionStart, box().selectionEnd]).toEqual([19, 19])
    expect(document.querySelector('.code.large')).toBeNull()
    await user.type(box(), '¿por qué?')
    await user.click(plus(14))
    expect(box().value).toBe('auth/session.ts:13 ¿por qué? auth/session.ts:14 ')
    // The line itself is not a button.
    await user.click(screen.getByText('sameSite: "lax"'))
    expect(box().value).toBe('auth/session.ts:13 ¿por qué? auth/session.ts:14 ')

    cleanup()
    const narrow = await boot({ wide: false })
    act(() => narrow.api.menu({ kind: 'code' }))
    await user.click(await screen.findByRole('button', { name: 'Pedir algo sobre la línea 13' }))
    expect(document.querySelector('.body.panel-open')).toBeNull()
    expect(document.activeElement).toBe(box())
  })
})
