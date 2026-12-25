// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CodeChange, FlowBoxes, FlowStage, MrPageLine, WorkFile } from '../preload/api'
import { App } from './App'
import { folded } from './code/Code'
import { named } from './code/useCode'
import { menuTemplate } from '../main/menu'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

const same = (n: number, from = 1): MrPageLine[] => Array.from({ length: n }, (_, i) => ({ kind: 'context', old: from + i, new: from + i, text: `igual ${from + i}` }))
const change = (path: string, at: number | undefined, added = 1, removed = 0): CodeChange => ({ path, status: at === undefined ? 'D' : 'M', added, removed, ...(at !== undefined && { at }) })
const session: WorkFile = { path: 'auth/session.ts', lines: [...same(12), { kind: 'removed', old: 13, text: 'sameSite: "strict"' }, { kind: 'added', new: 13, text: 'sameSite: "lax"' }, ...same(5, 14)] }
const files = [change('auth/session.ts', 20, 1, 1), change('docs/README.md', 10, 3), change('gone.ts', undefined, 0, 4)]
const codeFiles: Record<string, WorkFile> = {
  'auth/session.ts': session,
  // Two places that change, far from each other and from both ends.
  'docs/README.md': {
    path: 'docs/README.md',
    lines: [
      { kind: 'removed', old: 1, text: '# Antes' },
      { kind: 'removed', old: 2, text: 'viejo' },
      { kind: 'added', new: 1, text: '# Tienda' },
      { kind: 'added', new: 2, text: 'nuevo' },
      ...same(11, 3),
      { kind: 'added', new: 14, text: 'en medio' },
      ...same(8, 14).map((l) => ({ ...l, new: l.new! + 1 }))
    ]
  },
  'gone.ts': { path: 'gone.ts', lines: [{ kind: 'removed', old: 1, text: 'adiós' }] }
}

/** The app on its first work; what it has changed can grow between ticks. */
async function boot({ wide = true, code = files, said = 'hola', more = {} }: { wide?: boolean; code?: CodeChange[]; said?: string; more?: Parameters<typeof mockApi>[0] } = {}) {
  mockSystemTheme(false, wide)
  const changed: Record<string, CodeChange[]> = { aaaaaaa1: code }
  const api = mockApi({
    ...more,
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
    const errors = vi.spyOn(console, 'error')
    const { user, changed } = await boot()
    // Asked at once, for the work chosen and no other; the message box takes no focus by itself.
    expect(vi.mocked(window.atril.code.list).mock.calls).toEqual([['aaaaaaa1']])
    expect(document.activeElement).not.toBe(box())
    await waitFor(() => expect(tab().textContent).toBe('Código 3'))
    await user.click(tab())
    await screen.findByText('sameSite: "lax"')
    const names = within(screen.getByRole('group', { name: 'Archivos cambiados' })).getAllByRole('button')
    expect(names.map((b) => b.textContent)).toEqual(['session.ts+1 −1', 'README.md+3 ', 'gone.ts −4'])
    // The one written last, while the agent works.
    expect(names.map((b) => within(b).queryByRole('img', { name: 'Lo está tocando ahora' }) !== null)).toEqual([true, false, false])
    expect(within(names[0]!).getByRole('img').title).toBe('Lo está tocando ahora')
    expect(screen.getByRole('region', { name: 'Código de auth/session.ts' }).parentElement!.className).toBe('code')
    expect(document.querySelector('.code .empty')).toBeNull()
    expect([...document.querySelectorAll('.code-l')].slice(2, 5).map((l) => l.className)).toEqual(['code-l context', 'code-l removed', 'code-l added'])
    expect(path()).toBe('auth/session.ts')
    expect(rows()).toEqual(['10 igual 10', '11 igual 11', '12 igual 12', '13 − sameSite: "strict"', '13 + sameSite: "lax"', '14 igual 14', '15 igual 15', '16 igual 16', '17 igual 17', '18 igual 18'])
    await user.click(press('Archivo entero'))
    expect([rows().length, press('Archivo entero').getAttribute('aria-pressed')]).toEqual([19, 'true'])
    await user.click(press('Cambios'))
    expect([rows().length, press('Cambios').getAttribute('aria-pressed')]).toEqual([10, 'true'])
    // The arrows are for the lines.
    press('9 líneas sin cambios').focus()
    expect(fireEvent.keyDown(press('9 líneas sin cambios'), { key: 'ArrowDown' })).toBe(true)
    expect(document.activeElement).toBe(press('9 líneas sin cambios'))
    await user.click(press('9 líneas sin cambios'))
    expect(rows()).toHaveLength(19)
    expect(rows()[0]).toBe('1 igual 1')
    expect(document.activeElement).toBe(press('Pedir algo sobre la línea 1'))
    expect(press('Pedir algo sobre la línea 1').title).toBe('Pedir algo sobre la línea 1')
    // Three lines or fewer are not worth a button.
    const kinds = (n: number): (string | number)[] => folded([...same(n), { kind: 'added', new: n + 1, text: '' }]).map((p) => ('hidden' in p ? p.hidden.length : p.kind))
    expect(kinds(6)).toEqual([...Array(6).fill('context'), 'added'])
    expect(kinds(7)).toEqual([4, 'context', 'context', 'context', 'added'])
    expect(folded([{ kind: 'added', new: 1, text: '' }, ...same(7)]).map((p) => ('hidden' in p ? p.hidden.length : p.kind))).toEqual(['added', 'context', 'context', 'context', 4])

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
      expect(screen.queryByRole('region', { name: /^Código de/ })).toBeNull()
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
    await user.click(press('Abrir en el editor'))
    expect(screen.queryByText(/No he podido abrirlo/)).toBeNull()
    vi.mocked(window.atril.code.edit).mockResolvedValueOnce(false)
    await user.click(press('Abrir en el editor'))
    await screen.findByText(/No he podido abrirlo/)
    await user.click(press(/^gone/))
    expect(screen.queryByText(/No he podido abrirlo/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abrir en el editor' })).toBeNull()

    // Each fold opens alone, and Tab stops at the first line there is something to ask about.
    await user.click(press(/^README/))
    await screen.findByText('# Tienda')
    expect(document.querySelectorAll('.code-l.here')).toHaveLength(0)
    expect([...document.querySelectorAll<HTMLElement>('.code-l button')].filter((b) => b.tabIndex === 0).map((b) => b.dataset['ask'])).toEqual(['1'])
    const folds = (): (string | null)[] => screen.queryAllByRole('button', { name: /líneas sin cambios$/ }).map((b) => b.textContent)
    expect(folds()).toEqual(['5 líneas sin cambios', '5 líneas sin cambios'])
    await user.click(screen.getAllByRole('button', { name: '5 líneas sin cambios' })[0]!)
    expect(folds()).toEqual(['5 líneas sin cambios'])
    // Pressing the tab one is on keeps the file.
    await user.click(tab())
    expect(chosen()).toEqual(['docs/README.md'])
    // Two lines never go under one key.
    expect(errors.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([])
    errors.mockRestore()

    reads.mockClear()
    changed['aaaaaaa1'] = []
    await later()
    expect(screen.getByText('Todavía no hay cambios').parentElement!.textContent).toBe('Todavía no hay cambiosVerás aquí el código en cuanto el agente toque un archivo.')
    expect(reads).not.toHaveBeenCalled()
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
    // Nothing of the one before under its name.
    expect([path(), rows()]).toEqual(['gone.ts', []])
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
    // Written at the same time, the first one listed.
    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    changed['aaaaaaa1'] = [change('auth/session.ts', 50), change('docs/README.md', 50, 3)]
    await later()
    await user.click(tab())
    expect(chosen()).toEqual(['auth/session.ts'])
    await user.click(press(/session\.ts/))
    changed['aaaaaaa1'] = [change('docs/README.md', 50, 3)]
    await later()
    expect(chosen()).toEqual(['docs/README.md'])
    changed['aaaaaaa1'] = files
    changed['aaaaaaa2'] = files
    await later()
    await user.click(press(/^gone/))
    // Until the other work answers there is nothing to say, and what comes late from the first is not its own.
    const lists = vi.mocked(window.atril.code.list)
    let first!: (files: CodeChange[]) => void
    let second!: (files: CodeChange[]) => void
    lists.mockImplementationOnce(() => new Promise((r) => (first = r)))
    await later()
    lists.mockImplementationOnce(() => new Promise((r) => (second = r)))
    await pick('PF-2')
    expect([tab().textContent, screen.queryByText('Todavía no hay cambios'), path()]).toEqual(['Código', null, undefined])
    await act(async () => second(files))
    await waitFor(() => expect(chosen()).toEqual(['auth/session.ts']))
    await act(async () => first([]))
    expect(chosen()).toEqual(['auth/session.ts'])
    lists.mockClear()
    await later(6000)
    expect(lists.mock.calls).toEqual([['aaaaaaa2'], ['aaaaaaa2']])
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
    Element.prototype.scrollIntoView = function (this: Element, how) {
      expect(how).toEqual({ block: 'center' })
      scrolled.push(this.getAttribute('data-line'))
    }
    const { user, changed } = await boot({ said: 'He tocado `session.ts:2`, **`docs/README.md`** y `otro.ts`. Más en [`session.ts`](https://example.com) y `session.ts:999`.' })
    expect((await screen.findByRole('button', { name: 'session.ts:2' })).title).toBe('Ver su código')
    await user.click(press('session.ts:2'))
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
    // With the tab open too, and a line that is not there moves nothing.
    await user.click(press('Cambios'))
    await user.click(press('session.ts:999'))
    expect(press('Archivo entero').getAttribute('aria-pressed')).toBe('true')
    await screen.findByText('sameSite: "lax"')
    expect(scrolled).toEqual(['2'])
    // The file goes: its line is not another file's.
    await user.click(press('session.ts:2'))
    await waitFor(() => expect(document.querySelectorAll('.code-l.here')).toHaveLength(1))
    changed['aaaaaaa1'] = files.slice(1)
    await later()
    await screen.findByText('# Tienda')
    expect(document.querySelectorAll('.code-l.here')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'otro.ts' })).toBeNull()
    expect(screen.getByText('otro.ts').tagName).toBe('CODE')
    // Inside a link it stays the link's: one button is not put in another.
    expect(document.querySelector('.md-a .code-name')).toBeNull()
    expect(document.querySelector('.md-a code')?.textContent).toBe('session.ts')

    const two = [...files, change('README.md', 1), change('a:7', 1)]
    expect(named(two, 'auth/session.ts')).toEqual({ file: 'auth/session.ts' })
    expect(named(two, 'auth/session.ts:120')).toEqual({ file: 'auth/session.ts', line: 120 })
    expect(named(two, 'a:7')).toEqual({ file: 'a:7' })
    for (const not of ['README.md', 'README.md:3', 'ession.ts', 'auth', '', ':3', 'session.ts:x', 'session.ts:3x', 'npm test']) expect(named(two, not), not).toBeNull()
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

    // Out of the work, the key does nothing there nor on coming back.
    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    await user.click(press('Ajustes'))
    key()
    await user.click(press(/^PF-1/))
    expect(seen()).toBe('Libretto')

    const sent = vi.fn()
    const item = (bigAvailable?: boolean) =>
      (menuTemplate({ selected: null, count: 0, nextEnabled: false, focusOn: false, focusAvailable: false, overviewAvailable: false, ...(bigAvailable !== undefined && { bigAvailable }), send: sent })[2]!.submenu as { label: string; accelerator?: string; enabled?: boolean; click(): void }[]).find((i) => i.accelerator === 'CmdOrCtrl+E')!
    expect([item(true).label, item(true).enabled, item(false).enabled, item().enabled]).toEqual(['Código del trabajo', true, false, false])
    item(true).click()
    expect(sent.mock.calls).toEqual([[{ kind: 'code' }]])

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
    expect(fireEvent.keyDown(plus(10), { key: 'ArrowDown' })).toBe(false)
    expect(document.activeElement).toBe(plus(11))
    expect(fireEvent.keyDown(plus(11), { key: 'a' })).toBe(true)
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
    // Written on in the middle, the cursor stays there.
    await user.type(box(), 'ab', { initialSelectionStart: 0, initialSelectionEnd: 0 })
    expect(box().value).toBe('abauth/session.ts:13 ¿por qué? auth/session.ts:14 ')
    await user.type(box(), '{Backspace}{Backspace}', { initialSelectionStart: 2, initialSelectionEnd: 2 })
    // The line itself is not a button.
    await user.click(screen.getByText('sameSite: "lax"'))
    expect(box().value).toBe('auth/session.ts:13 ¿por qué? auth/session.ts:14 ')

    // With a part's code enlarged there is no message box: the conversation comes back first.
    cleanup()
    const flow: FlowStage = { stage: 'construir', change: 'pay', others: [], checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'one' } }
    const boxes: FlowBoxes = { boxes: [{ index: 0, text: 'one', state: 'current', files: [{ path: 'a.ts', status: 'M', added: 1, removed: 0 }] }], total: 1 }
    const big = await boot({ more: { flows: { aaaaaaa1: flow }, boxes, boxDiff: '--- a/a.ts\n+++ b/a.ts\n@@ -0,0 +1 @@\n+x\n' } })
    await waitFor(() => expect(document.querySelector('.dadd')).not.toBeNull())
    act(() => big.api.menu({ kind: 'bigCode' }))
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Escribe al agente' })).toBeNull())
    await big.user.click(tab())
    await big.user.click(await screen.findByRole('button', { name: 'Pedir algo sobre la línea 13' }))
    expect(box().value).toBe('auth/session.ts:13 ')

    cleanup()
    const narrow = await boot({ wide: false })
    act(() => narrow.api.menu({ kind: 'code' }))
    await user.click(await screen.findByRole('button', { name: 'Pedir algo sobre la línea 13' }))
    expect(document.querySelector('.body.panel-open')).toBeNull()
    expect(document.activeElement).toBe(box())
  })
})
