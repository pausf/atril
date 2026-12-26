// @vitest-environment jsdom
import { act, cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { AgentWait, ChatMessage, Given, QuickAnswer, WorkMedia } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    open(): void {}
    loadAddon(): void {}
    write(): void {}
    dispose(): void {}
  }
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))

let n = 0
let one = ''
let two = ''
async function boot(o: { wait?: AgentWait; stopped?: boolean; messages?: ChatMessage[]; media?: Record<string, WorkMedia> } = {}) {
  mockSystemTheme(false, true)
  n += 1
  one = `aaaaaaa${n}`
  two = `bbbbbbb${n}`
  const waits: Record<string, AgentWait> = o.wait ? { [one]: o.wait } : {}
  const first = { ...workspace(one, 'PF-1'), alive: !o.stopped }
  mockApi({ workspaces: [first, workspace(two, 'PF-2')], states: { [one]: o.wait ? 'needs-you' : o.stopped ? 'stopped' : 'done', [two]: 'done' }, waits, chat: { [one]: { messages: o.messages ?? [], more: false, cursor: '' } }, media: o.media ?? {} })
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { constructor(private readonly seen: (e: { isIntersecting: boolean }[]) => void) {} observe(): void { this.seen([{ isIntersecting: true }]) } disconnect(): void {} })
  const user = userEvent.setup()
  render(<App />)
  await go(user, 1)
  return { user, waits, folder: first.path, chat: vi.mocked(window.atril.chat), compose: vi.mocked(window.atril.status.compose) }
}
const go = (user: ReturnType<typeof userEvent.setup>, i: 1 | 2): Promise<void> => screen.findByRole('button', { name: new RegExp(`^PF-${i}`) }).then((b) => user.click(b))
const words = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const send = (): HTMLButtonElement => screen.getByRole('button', { name: 'Enviar' })
const list = (): HTMLElement | null => screen.queryByRole('list', { name: 'Archivos del mensaje' })
const items = (): (string | null | undefined)[] => (list() ? within(list()!).getAllByRole('listitem') : []).map((l) => l.querySelector('img')?.getAttribute('alt') ?? l.textContent)
const file = (name: string, type = ''): File => new File(['x'], name, { type })
const col = (): HTMLElement => document.querySelector('main')!
const files = (...f: File[]) => ({ dataTransfer: { files: f, types: ['Files'] } })
const drop = (...f: File[]): Promise<void> => act(async () => void fireEvent.drop(col(), files(...f)))
// jsdom has no DragEvent, so where it goes has to be put in by hand.
const leave = (to: HTMLElement): void => void fireEvent(col(), Object.defineProperty(createEvent.dragLeave(col()), 'relatedTarget', { value: to }))
const note = (): string | undefined => document.querySelector('.given-note')?.textContent
const picker = (): HTMLInputElement => document.querySelector('.composer input[type="file"]')!

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('files come into the message', async () => {
  const { user, chat } = await boot()
  expect(items()).toEqual([])
  await drop(file('notas.txt', 'text/plain'), file('foto.png', 'image/png'), file('carpeta'))
  await waitFor(() => expect(items()).toEqual(['notas.txt', 'foto.png', 'carpeta']))
  const img = within(list()!).getByRole('img')
  expect([img.getAttribute('src'), within(list()!).getAllByRole('listitem').map((l) => l.title)]).toEqual([`data:image/png;base64,${btoa('x')}`, ['notas.txt', 'foto.png', 'carpeta']])
  expect(chat.give.mock.calls).toEqual([[one, new Uint8Array([120])]])

  // Out one, and on writing.
  await user.click(screen.getByRole('button', { name: 'Quitar notas.txt' }))
  expect([items(), document.activeElement === words()]).toEqual([['foto.png', 'carpeta'], true])

  // Pasted: files are taken; text goes on into the box.
  const paste = (f: File[], ...types: string[]): boolean => fireEvent.paste(words(), { clipboardData: { files: f, types } })
  let went = true
  await act(async () => void (went = paste([file('b.jpg', 'image/jpeg')])))
  expect([went, paste([])]).toEqual([false, true])
  await waitFor(() => expect(items()).toEqual(['foto.png', 'carpeta', 'b.jpg']))
  // The other two kinds the agent can see are kept too.
  await drop(file('c.gif', 'image/gif'), file('d.webp', 'image/webp'))
  expect(chat.give).toHaveBeenCalledTimes(4)
  for (const name of ['c.gif', 'd.webp']) await user.click(await screen.findByRole('button', { name: `Quitar ${name}` }))
  // A spreadsheet's cells bring a picture of themselves: they are text. A file copied brings its name: it is a file.
  expect(paste([file('celdas.png', 'image/png')], 'text/plain', 'Files')).toBe(true)
  await act(async () => void (went = paste([file('copiado.txt')], 'text/plain', 'Files')))
  expect([went, items()]).toEqual([false, ['foto.png', 'carpeta', 'b.jpg', 'copiado.txt']])
  await user.click(screen.getByRole('button', { name: 'Quitar copiado.txt' }))
  chat.pathOf.mockReturnValueOnce('').mockReturnValueOnce('/disk/b.txt').mockReturnValueOnce('').mockReturnValueOnce('/disk/b.txt')
  await act(async () => void (went = paste([file('a.txt'), file('b.txt')], 'text/plain', 'Files')))
  expect([went, items().at(-1), note()]).toEqual([false, 'b.txt', 'No he podido coger: a.txt'])
  await user.click(screen.getByRole('button', { name: 'Quitar b.txt' }))
  expect(note()).toBeUndefined()

  // Picked with the button, twice the same.
  const press = vi.spyOn(picker(), 'click').mockImplementation(() => undefined)
  const add = screen.getByRole('button', { name: 'Añadir archivos' })
  await user.click(add)
  expect([add.getAttribute('aria-label'), add.title]).toEqual(['Añadir archivos', 'Añadir archivos'])
  expect([press.mock.calls.length, picker().multiple, picker().hidden]).toEqual([1, true, true])
  await user.upload(picker(), file('c.txt'))
  expect([items().at(-1), picker().value]).toEqual(['c.txt', ''])

  // Held over the column, and over what is in it, it says so; out of it, not.
  const row = (): string => document.querySelector('.composer')!.firstElementChild!.className
  const says = (): boolean => screen.queryByText('Suelta para dárselo a Claude') !== null
  const over = createEvent.dragOver(col(), files())
  fireEvent(col(), over)
  expect([says(), over.defaultPrevented, row()]).toEqual([true, true, 'composer-row over'])
  leave(words())
  expect(says()).toBe(true)
  leave(document.body)
  expect([says(), row()]).toEqual([false, 'composer-row'])
  const text = createEvent.dragOver(col(), { dataTransfer: { files: [], types: ['text/plain'] } })
  fireEvent(col(), text)
  const dropped = createEvent.drop(col(), { dataTransfer: { files: [], types: ['text/plain'] } })
  fireEvent(col(), dropped)
  expect([says(), text.defaultPrevented, dropped.defaultPrevented]).toEqual([false, false, false])
  fireEvent.dragOver(col(), files())
  const none = createEvent.drop(col(), files())
  fireEvent(col(), none)
  expect([says(), none.defaultPrevented]).toEqual([false, true])

  // What the agent could not be told where it is.
  chat.pathOf.mockImplementation((f) => (f.name === 'raro' ? '/a\nb' : f.name === 'nada.pdf' ? '' : `/disk/${f.name}`))
  await drop(file('raro'), file('d.svg', 'image/svg+xml'), file('nada.pdf', 'application/pdf'))
  expect(items()).toEqual(['foto.png', 'carpeta', 'b.jpg', 'c.txt', 'd.svg'])
  expect(screen.getByText('No he podido coger: raro, nada.pdf')).toBeTruthy()
  // Twenty, and no more.
  const full = 'En un mensaje caben 20 archivos: el resto se ha quedado fuera.'
  await drop(file('nada.pdf'), ...Array.from({ length: 15 }, (_, i) => file(`f${i}`)))
  expect([items().length, items().at(-1), note()]).toEqual([19, 'f13', `No he podido coger: nada.pdf. ${full}`])
  await drop(file('f14'))
  expect([items().length, note()]).toEqual([20, undefined])
  await drop(file('f15'))
  expect([items().length, items().at(-1), note()]).toEqual([20, 'f14', full])
  await user.click(screen.getByRole('button', { name: 'Quitar f14' }))
  expect(screen.queryByText(/caben 20/)).toBeNull()

  // In the terminal's view too.
  await user.click(screen.getByRole('button', { name: 'Terminal' }))
  await drop(file('ultimo'))
  expect(items().at(-1)).toBe('ultimo')
  cleanup()

  // With no work chosen there is no box.
  mockApi({ workspaces: [workspace(two, 'PF-2')] })
  render(<App />)
  await screen.findByRole('heading', { name: 'Elige un trabajo' })
  const held = createEvent.dragOver(col(), files())
  fireEvent(col(), held)
  expect(held.defaultPrevented).toBe(false)
})

it('nothing is taken by a box that is not for the agent', async () => {
  const cannot = async (): Promise<void> => {
    fireEvent.dragOver(col(), files())
    await drop(file('a.txt'))
    if (!words().disabled) await act(async () => void fireEvent.paste(words(), { clipboardData: { files: [file('a.txt')], types: ['Files'] } }))
    expect([items(), screen.queryByText('Suelta para dárselo a Claude'), screen.getByRole<HTMLButtonElement>('button', { name: 'Añadir archivos' }).disabled]).toEqual([[], null, true])
    cleanup()
  }
  await boot({ stopped: true })
  await cannot()
  const ask = (multiSelect: boolean): AgentWait => ({ kind: 'question', questions: [{ question: '¿Color?', header: 'Color', multiSelect, options: [{ label: 'Rojo', description: '' }] }], next: 0, idle: false })
  await boot({ wait: ask(false) })
  await waitFor(() => expect(words().placeholder).toContain('escribe tu respuesta'))
  await cannot()

  // Over a permission it is a message, with its files; an answer that comes after goes without them.
  const { user, waits } = await boot({ wait: { kind: 'permission', questions: [], next: 0, idle: false, permission: { tool: 'Bash', summary: 'ls' } } })
  await waitFor(() => expect(words().placeholder).toContain('en su lugar'))
  await drop(file('a.txt'))
  expect(items()).toEqual(['a.txt'])
  waits[one] = ask(false)
  await go(user, 2)
  await go(user, 1)
  await waitFor(() => expect(words().placeholder).toContain('escribe tu respuesta'))
  const answered = vi.spyOn(window.atril.status, 'answer')
  expect(send().disabled).toBe(true)
  await user.type(words(), 'azul{Meta>}{Enter}{/Meta}')
  expect(answered.mock.calls).toEqual([[one, { question: 0, other: 'azul' }]])
  await waitFor(() => expect([words().value, items()]).toEqual(['', ['a.txt']]))
})

it('the message says where its files are', async () => {
  const { user, chat, compose, folder } = await boot()
  let kept!: (r: Given) => void
  chat.give.mockReturnValueOnce(new Promise((r) => (kept = r)))
  chat.pathOf.mockImplementation((f) => (f.name === 'dentro.ts' ? `${folder}/src/dentro.ts` : `/disk/${f.name}`))
  await drop(file('foto.png', 'image/png'), file('dentro.ts'), file('con espacio.pdf'))
  // Not until the picture is there.
  await user.type(words(), ' mira ')
  expect(send().disabled).toBe(true)
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(compose).not.toHaveBeenCalled()
  await act(async () => kept({ path: '/given/1.png' }))
  let answer!: (r: QuickAnswer) => void
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(send())
  const said = 'mira\n\n- /given/1.png\n- ./src/dentro.ts\n- /disk/con espacio.pdf'
  expect(compose.mock.calls).toEqual([[one, said]])
  // Refused all stays; accepted, what came meanwhile.
  await act(async () => answer({ error: 'Ese agente ya no está', fix: 'reopen' }))
  expect([words().value, items(), screen.getByText('Ese agente ya no está').tagName]).toEqual([' mira ', ['foto.png', 'dentro.ts', 'con espacio.pdf'], 'B'])
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(send())
  chat.pathOf.mockReturnValueOnce('/disk/luego').mockReturnValueOnce('')
  await drop(file('luego'), file('otro'))
  await act(async () => answer({ ok: true }))
  expect([words().value, items(), screen.queryByText('Ese agente ya no está'), note()]).toEqual(['', ['luego'], null, 'No he podido coger: otro'])
  // Its picture was not drawn yet when it left: it goes all the same, and so does what was said of others.
  await user.click(screen.getByRole('button', { name: 'Quitar luego' }))
  let draw!: () => void
  const Reader = window.FileReader
  vi.stubGlobal('FileReader', class { result = 'data:,x'; onload = (): void => undefined; readAsDataURL(): void { draw = () => this.onload() } })
  chat.pathOf.mockReturnValueOnce('').mockReturnValueOnce('')
  await drop(file('tarde.png', 'image/png'), file('nada'))
  chat.pathOf.mockReset()
  chat.pathOf.mockImplementation((f) => `/disk/${f.name}`)
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(send())
  await act(async () => draw())
  expect(screen.getByText('No he podido coger: nada')).toBeTruthy()
  await act(async () => answer({ ok: true }))
  expect([items(), screen.queryByText('No he podido coger: nada')]).toEqual([[], null])
  vi.stubGlobal('FileReader', Reader)
  await drop(file('luego'))
  // With no words.
  expect(send().disabled).toBe(false)
  await user.click(send())
  expect([compose.mock.lastCall, items(), send().disabled, note()]).toEqual([[one, 'Mira esto:\n\n- /disk/luego'], [], true, undefined])

  // A picture that could not be kept is taken out, and why.
  const why = { gone: 'ese trabajo ya no existe', kind: 'no es una imagen que Atril sepa leer', big: 'pasa de 25 MB', disk: 'el disco no ha dejado guardarla' } as const
  for (const refused of ['gone', 'kind', 'big', 'disk'] as const) {
    chat.give.mockResolvedValueOnce({ refused })
    await drop(file('mal.png', 'image/png'))
    expect(await screen.findByText(`No he podido coger mal.png: ${why[refused]}`)).toBeTruthy()
    expect(items()).toEqual([])
  }
  chat.give.mockImplementationOnce(() => Promise.reject(new Error('ipc')))
  await drop(file('mal.png', 'image/png'))
  await waitFor(() => expect([items(), note()]).toEqual([[], 'No he podido coger: mal.png']))
  // Taken out while it was being kept, it does not come back.
  chat.give.mockReturnValueOnce(new Promise((r) => (kept = r)))
  await drop(file('ida.png', 'image/png'))
  await user.click(await screen.findByRole('button', { name: 'Quitar ida.png' }))
  await act(async () => kept({ path: '/given/2.png' }))
  expect(items()).toEqual([])
  // A call that breaks says so too.
  compose.mockImplementationOnce(() => Promise.reject(new Error('ipc')))
  await user.type(words(), 'x{Meta>}{Enter}{/Meta}')
  expect([await screen.findByText('Atril no ha podido hacerlo. Prueba otra vez.').then((e) => e.tagName), words().value, send().disabled]).toEqual(['B', 'x', false])
})

it('what is half written waits for its work', async () => {
  const { user, compose } = await boot()
  await user.type(words(), 'a medias')
  await drop(file('a.txt'))
  await go(user, 2)
  expect([words().value, items()]).toEqual(['', []])
  await user.type(words(), 'otra')
  await go(user, 1)
  expect([words().value, items()]).toEqual(['a medias', ['a.txt']])

  // On its way when they left.
  let answer!: (r: QuickAnswer) => void
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(send())
  await go(user, 2)
  expect([words().value, send().disabled]).toEqual(['otra', false])
  await go(user, 1)
  expect([words().value, send().disabled]).toEqual(['a medias', true])
  await go(user, 2)
  await act(async () => answer({ error: 'Ese agente ya no está', fix: 'reopen' }))
  expect(screen.queryByText('Ese agente ya no está')).toBeNull()
  await go(user, 1)
  expect([words().value, items(), screen.getByText('Ese agente ya no está').tagName]).toEqual(['a medias', ['a.txt'], 'B'])
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(send())
  await go(user, 2)
  await act(async () => answer({ ok: true }))
  await go(user, 1)
  expect([words().value, items()]).toEqual(['', []])
})

it('why it did not go is kept for a message, and not for an answer', async () => {
  const gone = { error: 'Ese agente ya no está', fix: 'reopen' } as const
  const why = (): boolean => screen.queryByText('Ese agente ya no está') !== null
  // Over a permission: a message, whose box is made again before its card says what it waits for.
  const over: AgentWait = { kind: 'permission', questions: [], next: 0, idle: false, permission: { tool: 'Bash', summary: 'ls' } }
  const { user, waits, compose } = await boot({ wait: over })
  await waitFor(() => expect(words().placeholder).toContain('en su lugar'))
  compose.mockResolvedValueOnce(gone)
  await user.type(words(), 'no{Meta>}{Enter}{/Meta}')
  await waitFor(() => expect(why()).toBe(true))
  await go(user, 2)
  expect(why()).toBe(false)
  await go(user, 1)
  await waitFor(() => expect(words().placeholder).toContain('en su lugar'))
  expect([why(), words().value]).toEqual([true, 'no'])
  // Nor is it said of a question that came after.
  const ask: AgentWait = { kind: 'question', questions: [{ question: '¿Color?', header: 'Color', multiSelect: false, options: [{ label: 'Rojo', description: '' }] }], next: 0, idle: false }
  waits[one] = ask
  await go(user, 2)
  await go(user, 1)
  await waitFor(() => expect(words().placeholder).toContain('escribe tu respuesta'))
  expect(why()).toBe(false)
  cleanup()

  // An answer: its question may be over by the time they come back.
  const again = await boot({ wait: ask })
  await waitFor(() => expect(words().placeholder).toContain('escribe tu respuesta'))
  vi.spyOn(window.atril.status, 'answer').mockResolvedValueOnce(gone)
  await again.user.type(words(), 'azul{Meta>}{Enter}{/Meta}')
  await waitFor(() => expect(why()).toBe(true))
  await go(again.user, 2)
  await go(again.user, 1)
  expect([why(), words().value]).toEqual([false, 'azul'])
})

it('a message shows its files and not their paths', async () => {
  const img = (src: string): WorkMedia => ({ kind: 'image', src })
  const said = (id: string, text: string): ChatMessage => ({ kind: 'person', id, at: '', text })
  const { compose, user } = await boot({
    messages: [
      said('a', 'Como aquí\n\n- /home/given/w/1.png\n- ./docs/plano.png\n- /disk/con espacio.pdf\n- /disk/borrada.png\n- /disk/carpeta'),
      said('b', 'Haz:\n\n- primero esto\n- luego /disk/x'),
      said('c', 'Uno:\n- /disk/pegado.txt'),
      said('d', 'Orden:\n\n- /compact'),
      said('e', '- ./a.ts\n\nfin'),
      said('f', 'Mira:\n\n- ./a.ts\n\nfin')
    ],
    media: { '/home/given/w/1.png': img('data:image/png;base64,QQ=='), './docs/plano.png': img('data:image/png;base64,Qg==') }
  })
  const mine = await screen.findAllByRole('article', { name: 'Tú' })
  const a = within(mine[0]!)
  await waitFor(() => expect(a.getAllByRole('button').map((b) => [b.getAttribute('aria-label'), b.querySelector('img')?.src])).toEqual([['Captura 1 de 5', 'data:image/png;base64,QQ=='], ['Captura 2 de 5', 'data:image/png;base64,Qg==']]))
  expect(mine[0]!.firstChild?.textContent).toBe('Como aquí')
  expect([...mine[0]!.querySelectorAll('.shots-name')].map((e) => [e.textContent, e.getAttribute('title')])).toEqual([
    ['con espacio.pdf', '/disk/con espacio.pdf'],
    ['borrada.png', '/disk/borrada.png'],
    ['carpeta', '/disk/carpeta']
  ])
  expect(mine.slice(1).map((m) => m.textContent)).toEqual(['Haz:\n\n- primero esto\n- luego /disk/x', 'Uno:\n- /disk/pegado.txt', 'Orden:\n\n- /compact', '- ./a.ts\n\nfin', 'Mira:\n\n- ./a.ts\n\nfin'])
  // The one just sent, the same.
  compose.mockReturnValueOnce(new Promise(() => undefined))
  await drop(file('nuevo.txt'))
  await user.click(send())
  const last = screen.getAllByRole('article', { name: 'Tú' }).at(-1)!
  expect([last.firstChild?.textContent, last.querySelector('.shots-name')?.textContent]).toEqual(['Mira esto:', 'nuevo.txt'])
})
