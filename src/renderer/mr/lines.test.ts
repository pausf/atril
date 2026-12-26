// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrItem, MrLists, MrPageFile, MrThread } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const URL_ = 'https://git.example.com/acme/web/-/merge_requests/7'
const mr: MrItem = { forge: 'gitlab', url: URL_, title: 'Envío con IVA', project: 'acme/web', author: 'pau', branch: 'feat/x', target: 'main', updatedAt: new Date().toISOString() }
const lists = (o: Partial<MrLists>): MrLists => ({ connected: ['gitlab'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })
const FILES: MrPageFile[] = [
  {
    path: 'src/b.ts',
    oldPath: 'src/a.ts',
    added: 3,
    removed: 1,
    lines: [
      { kind: 'context', old: 10, new: 12, text: 'const a = 1' },
      { kind: 'removed', old: 11, text: 'gone' },
      { kind: 'added', new: 13, text: 'use(`a`)' },
      { kind: 'context', old: 12, new: 14, text: 'tail' },
      { kind: 'added', new: 40, text: 'lejos' }
    ]
  },
  { path: 'big.json', oldPath: 'big.json', added: 9, removed: 0, lines: [], cut: true },
  { path: 'z.ts', oldPath: 'z.ts', added: 1, removed: 1, lines: [{ kind: 'removed', old: 1, text: 'fuera' }, { kind: 'added', new: 1, text: 'zeta' }, { kind: 'added', new: 2, text: 'eta' }] }
]

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

async function code(o: Parameters<typeof mockApi>[0] & { list?: 'mine' | 'review'; head?: string | null; slow?: true } = {}) {
  const { list = 'review', head = 'h1', slow, ...rest } = o
  const api = mockApi({ mrs: lists({ [list]: [mr] }), pages: { [URL_]: { files: FILES, reviewers: [], ...(head && { head }) } }, threads: { [URL_]: { threads: [], more: false } }, ...rest })
  if (slow) {
    vi.mocked(api.mrApi.workFor).mockReturnValue(new Promise(() => undefined))
    vi.mocked(api.ui.get).mockReturnValue(new Promise(() => undefined))
  }
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  await user.click(await screen.findByRole('tab', { name: /^Código/ }))
  const file = await screen.findByRole('region', { name: 'src/b.ts' })
  const line = (n: number) => within(file).getByRole('button', { name: `Comentar la línea ${n}` })
  const shift = async (n: number) => {
    await user.keyboard('{Shift>}')
    await user.click(line(n))
    await user.keyboard('{/Shift}')
  }
  const box = (at: string) => screen.getByRole('textbox', { name: `Comentar src/b.ts:${at}` }) as HTMLTextAreaElement
  const marked = () => [...file.querySelectorAll('.mr-ln.on')].map((x) => x.querySelector('code')!.textContent)
  return { api, user, file, line, shift, box, marked, note: vi.mocked(api.mrApi.commentLine), fix: vi.mocked(api.mrApi.fixLines) }
}

it('a line takes a comment', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const s = await code()
  // Only the lines the file still has, one tab stop, the arrows moving through them.
  expect(within(s.file).getAllByRole('button', { name: /^Comentar la línea/ }).map((b) => [b.textContent, b.tabIndex])).toEqual([['12', 0], ['13', -1], ['14', -1], ['40', -1]])
  // A file that starts with a line it has lost: the first one it has is where the tab stops.
  const other = screen.getByRole('region', { name: 'z.ts' })
  expect(within(other).getAllByRole('button', { name: /^Comentar la línea/ }).map((b) => b.tabIndex)).toEqual([0, -1])
  expect([...document.querySelectorAll('.mr-ln')].map((x) => x.className)).toEqual(['mr-ln context', 'mr-ln removed', 'mr-ln added', 'mr-ln context', 'mr-ln added gap', 'mr-ln removed', 'mr-ln added', 'mr-ln added'])
  expect(fireEvent.keyDown(s.line(12), { key: 'ArrowUp' })).toBe(false)
  s.line(12).focus()
  await s.user.keyboard('{ArrowUp}{ArrowDown}{ArrowDown}')
  expect([document.activeElement, s.line(14).tabIndex, s.line(12).tabIndex]).toEqual([s.line(14), 0, -1])
  await s.user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{ArrowUp}{Enter}')

  // The box opens under its line, focused, and offers no AI on someone else's MR.
  expect(document.activeElement === s.box('13')).toBe(true)
  expect(s.box('13').closest('.mr-onl')!.previousElementSibling!.textContent).toContain('use(`a`)')
  expect(screen.queryByRole('button', { name: 'Que lo haga la IA' })).toBeNull()
  const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Comentar' })
  await s.user.type(s.box('13'), ' ')
  expect([send.disabled, send.className]).toEqual([true, 'btn p'])
  // Only spaces are no words: it closes without asking.
  await s.user.keyboard('{Escape}')
  expect([confirm.mock.calls.length, document.activeElement === s.line(13)]).toEqual([0, true])
  await s.user.keyboard('{Enter}')
  await s.user.type(s.box('13'), 'Mejor así')

  // ⇧ takes them all, upwards too; past a hunk, only the new one; no ⇧ moves it. The words stay.
  await s.shift(12)
  expect([s.box('12-13').value, s.marked()]).toEqual(['Mejor así', ['const a = 1', 'gone', 'use(`a`)']])
  await s.shift(14)
  expect(s.marked()).toEqual(['use(`a`)', 'tail'])
  await s.shift(40)
  expect([s.box('40').value, s.marked()]).toEqual(['Mejor así', ['lejos']])
  await s.user.click(s.line(12))
  await s.shift(14)
  expect(s.box('12-14').closest('.mr-onl')!.previousElementSibling!.textContent).toContain('tail')
  expect([document.activeElement === s.box('12-14'), document.querySelectorAll('.mr-ln.on').length]).toEqual([true, 4])

  // Its words are unsent: leaving asks; Escape and «Cancelar» ask too.
  await s.user.click(screen.getByRole('button', { name: '‹ Tus MR' }))
  s.box('12-14').focus()
  await s.user.keyboard('{Escape}')
  await s.user.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(confirm.mock.calls).toEqual(Array(3).fill(['Tienes una respuesta sin enviar. ¿Salir y descartarla?']))
  expect(s.box('12-14').value).toBe('Mejor así')

  // Refused, thrown: the words stay, with the reason.
  s.note.mockResolvedValueOnce({ error: 'La forja no aceptó un comentario en esa línea' }).mockRejectedValueOnce(new Error('ipc'))
  for (const why of ['La forja no aceptó un comentario en esa línea', 'Atril no ha podido hacerlo. Prueba otra vez.']) {
    await s.user.click(screen.getByRole('button', { name: 'Comentar' }))
    expect(within(s.file).getByRole('alert').textContent).toContain(why)
    expect(s.box('12-14').value).toBe('Mejor así')
  }
  // Posted once: the lines quoted on top, a fence their backticks cannot close, the old number of an untouched line.
  const said: MrThread = { id: '9', forge: 'gitlab', file: 'src/b.ts', line: 14, comments: [{ id: '9', author: 'pau', at: new Date().toISOString(), body: 'ya está puesto' }], yourTurn: false }
  let post: (r: { posted: true }) => void = () => undefined
  s.note.mockReturnValueOnce(new Promise((r) => (post = r)))
  vi.mocked(s.api.mrApi.threads).mockResolvedValueOnce({ threads: [said], more: false })
  await s.user.dblClick(screen.getByRole('button', { name: 'Comentar' }))
  // While it is on its way the box stays where it is.
  await s.user.click(s.line(40))
  expect(s.box('12-14').readOnly).toBe(true)
  post({ posted: true })
  expect(await screen.findByText('ya está puesto')).toBeTruthy()
  expect(s.note.mock.calls.slice(2)).toEqual([[URL_, { head: 'h1', file: 'src/b.ts', oldFile: 'src/a.ts', line: 14, old: 12, body: '```\nconst a = 1\nuse(`a`)\ntail\n```\n\nMejor así' }]])
  expect([screen.queryByRole('textbox', { name: /^Comentar src/ }), s.marked()]).toEqual([null, []])

  // One added line goes as it is, with no old number; threads that cannot be read again say so and keep the ones there.
  await s.user.click(s.line(13))
  await s.user.type(s.box('13'), 'Una')
  vi.mocked(s.api.mrApi.threads).mockResolvedValueOnce({ error: 'sin red' })
  await s.user.click(screen.getByRole('button', { name: 'Comentar' }))
  expect(s.note.mock.lastCall).toEqual([URL_, { head: 'h1', file: 'src/b.ts', oldFile: 'src/a.ts', line: 13, body: 'Una' }])
  expect((await within(s.file).findByRole('status')).textContent).toBe('Publicado. Lo verás aquí cuando vuelvas a abrir la MR.')
  expect(screen.getByText('ya está puesto')).toBeTruthy()
  expect(screen.getAllByRole('status').filter((x) => x.textContent!.startsWith('Publicado'))).toHaveLength(1)

  // Empty, Escape closes it and only it, back on its line.
  confirm.mockClear()
  await s.user.click(s.line(13))
  expect(screen.queryByText(/^Publicado/)).toBeNull()
  await s.user.click(s.line(13))
  expect(document.activeElement === s.box('13')).toBe(true)
  await s.user.keyboard('{Escape}')
  expect([screen.queryByRole('textbox', { name: /^Comentar src/ }), document.activeElement === s.line(13)]).toEqual([null, true])
  expect(screen.getByRole('region', { name: 'Envío con IVA' })).toBeTruthy()
  // «Descartar» agreed, the words go.
  confirm.mockReturnValue(true)
  await s.user.click(s.line(13))
  await s.user.type(s.box('13'), 'x')
  await s.user.click(screen.getByRole('button', { name: 'Cancelar' }))
  await s.user.click(s.line(13))
  expect([s.box('13').value, confirm.mock.calls.length]).toEqual(['', 1])
})

it('a page with no head offers no line', async () => {
  await code({ head: null })
  expect(screen.queryByRole('button', { name: /^Comentar la línea/ })).toBeNull()
})

it('a note on a line goes to the ai', async () => {
  const s = await code({ list: 'mine', work: { [URL_]: { kind: 'continue' } } })
  await s.user.click(s.line(12))
  await s.shift(13)
  await s.user.type(s.box('12-13'), 'Ponle otro nombre')
  expect(within(s.box('12-13').closest('.mr-onl') as HTMLElement).getAllByRole('button').map((b) => [b.textContent, b.className])).toEqual([['Que lo haga la IA', 'btn p'], ['Comentar', 'btn'], ['Cancelar', 'linklike']])
  s.fix.mockResolvedValueOnce({ error: 'No hay un único trabajo de esta MR abierto en Atril.', none: true })
  const ask = () => s.user.click(screen.getByRole('button', { name: 'Que lo haga la IA' }))
  await ask()
  const why = () => within(s.file).getByRole('alert')
  expect(why().textContent).toBe('No hay un único trabajo de esta MR abierto en Atril. Seguir en Atril')
  // Asked again, what it said goes and nothing can be pressed twice.
  let answer: (r: { error: string }) => void = () => undefined
  s.fix.mockReset().mockReturnValueOnce(new Promise((r) => (answer = r))).mockResolvedValueOnce({ sent: 'feat/x' })
  await ask()
  expect([within(s.file).queryByRole('alert'), s.box('12-13').readOnly, screen.getByRole<HTMLButtonElement>('button', { name: 'Que lo haga la IA' }).disabled]).toEqual([null, true, true])
  await act(async () => answer({ error: 'Ese trabajo ya no está' }))
  expect([why().textContent!.trim(), s.box('12-13').value]).toEqual(['Ese trabajo ya no está', 'Ponle otro nombre'])
  await ask()
  expect(within(s.file).getByRole('status').textContent).toBe('Enviado a feat/x')
  expect(within(s.file).getByRole('status').previousElementSibling!.textContent).toContain('use(`a`)')
  expect(s.fix.mock.lastCall).toEqual([URL_, { file: 'src/b.ts', from: 12, to: 13, code: 'const a = 1\nuse(`a`)', words: 'Ponle otro nombre' }])
  expect([s.note.mock.calls.length, screen.queryByRole('textbox', { name: /^Comentar src/ })]).toEqual([0, null])
})

it('code read again lets go of the line and keeps the words', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const was = { files: FILES, head: 'h1', reviewers: { error: 'GitHub no responde', fix: 'retry' as const } }
  const s = await code({ pages: { [URL_]: was } })
  await s.user.click(s.line(14))
  await s.user.type(s.box('14'), 'Sobre tail')
  // Fewer lines, then none, then as many with other code: never on what was not pointed at.
  const first = FILES[0]!
  const others: MrPageFile[] = [{ ...first, lines: first.lines.slice(0, 1) }, { ...first, lines: [], cut: true }, { ...first, lines: first.lines.map((l) => ({ ...l, text: `otro ${l.text}` })) }]
  for (const f of others) {
    vi.mocked(s.api.mrApi.page).mockResolvedValueOnce({ ...was, head: 'h2', files: [f] })
    await s.user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Volver a comprobar' }))
    expect((await screen.findByText('El código se ha vuelto a leer: señala la línea otra vez. Tus palabras siguen ahí.')).getAttribute('role')).toBe('status')
    expect([screen.queryByRole('textbox', { name: /^Comentar src/ }), document.querySelectorAll('.mr-ln.on').length]).toEqual([null, 0])
  }
  // With no code to point at, there is nothing to say about it.
  vi.mocked(s.api.mrApi.page).mockResolvedValueOnce({ ...was, files: [] })
  await s.user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Archivos' })).toBeNull())
  expect(screen.queryByText(/se ha vuelto a leer/)).toBeNull()
  vi.mocked(s.api.mrApi.page).mockResolvedValueOnce({ ...was, head: 'h2', files: [others[2]!] })
  await s.user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Volver a comprobar' }))
  await screen.findByText(/se ha vuelto a leer/)
  // The words are still unsent.
  await s.user.click(screen.getByRole('button', { name: '‹ Tus MR' }))
  expect(confirm).toHaveBeenCalledOnce()
  await s.user.click(screen.getByRole('button', { name: 'Comentar la línea 12' }))
  expect([s.box('12').value, screen.queryByText(/se ha vuelto a leer/)]).toEqual(['Sobre tail', null])
  await s.user.click(screen.getByRole('button', { name: 'Comentar' }))
  expect(s.note.mock.calls).toEqual([[URL_, { head: 'h2', file: 'src/b.ts', oldFile: 'src/a.ts', line: 12, old: 10, body: 'Sobre tail' }]])
})

it('only spaces are no words when the code is read again', async () => {
  const was = { files: FILES, head: 'h1', reviewers: { error: 'GitHub no responde', fix: 'retry' as const } }
  // Neither its work nor what was seen is known yet: the page does not wait for them.
  const s = await code({ pages: { [URL_]: was }, list: 'mine', slow: true })
  await s.user.click(s.line(14))
  await s.user.type(s.box('14'), ' ')
  vi.mocked(s.api.mrApi.page).mockResolvedValueOnce({ ...was, files: [{ ...FILES[0]! }] })
  await s.user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Comentar src/ })).toBeNull())
  expect(screen.queryByText(/se ha vuelto a leer/)).toBeNull()
})

it('a comment on a line leaves what is half written elsewhere', async () => {
  const s = await code()
  await s.user.click(screen.getByRole('tab', { name: /^Conversación/ }))
  const words = () => within(screen.getByRole('tabpanel')).getAllByRole<HTMLTextAreaElement>('textbox').at(-1)!
  await s.user.type(words(), 'a medias')
  await s.user.click(screen.getByRole('tab', { name: /^Código/ }))
  await s.user.click(screen.getByRole('button', { name: 'Comentar la línea 13' }))
  await s.user.type(s.box('13'), 'Una')
  await s.user.click(screen.getByRole('button', { name: 'Comentar' }))
  expect(screen.queryByRole('textbox', { name: /^Comentar src/ })).toBeNull()
  await s.user.click(screen.getByRole('tab', { name: /^Conversación/ }))
  expect(words().value).toBe('a medias')
})
