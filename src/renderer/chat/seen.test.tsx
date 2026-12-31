// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, ChatMessage, ChatStep, CodeChange, MrPageLine, SubagentEntry, WorkFile } from '../../preload/api'
import { asksOf } from '../code/asks'
import { CodeLinks } from '../code/useCode'
import { mockApi, mockSystemTheme } from '../mockApi'
import { Chat } from './Chat'
import { daysOf, turnsOf } from './turns'
import { placesOf } from './Seen'

const NOW = new Date(2026, 11, 26, 12, 0)
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  mockSystemTheme(false)
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = (h: number, m = 0, day = 26, month = 12, year = 2026): string => new Date(year, month - 1, day, h, m).toISOString()
let n = 0
const me = (when: string, text = 'haz', asked?: string): ChatMessage => ({ id: `m${++n}`, at: when, kind: 'person', text, ...(asked && { asked }) })
const says = (when: string, text = 'voy'): ChatMessage => ({ id: `m${++n}`, at: when, kind: 'agent', text })
const cut = (when: string): ChatMessage => ({ id: `m${++n}`, at: when, kind: 'cut' })
const step = (name: string, arg = '', failed = false): ChatStep => ({ name, arg, failed })
const did = (when: string, ...steps: ChatStep[]): ChatMessage => ({ id: `m${++n}`, at: when, kind: 'did', steps })
const file = (path: string, o: Partial<CodeChange> = {}): CodeChange => ({ path, status: 'M', added: 3, removed: 1, ...o })

interface Props {
  state?: AgentState
  doing?: string | null
  stopped?: boolean
  files?: CodeChange[] | null
  sent?: ComponentProps<typeof Chat>['sent']
}
async function chat(messages: ChatMessage[], first: Props = {}, more = false, codeFiles: Record<string, WorkFile> = {}) {
  mockApi({ codeFiles, chat: { w1: { messages, more, cursor: more ? 'c' : '' } } })
  const open = vi.fn()
  const el = ({ state = 'done', doing = null, stopped = false, files = [], sent = [] }: Props) => (
    <CodeLinks.Provider value={{ files, open }}>
      <Chat id="w1" doing={doing} state={state} stopped={stopped} sent={sent} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />
    </CodeLinks.Provider>
  )
  const { rerender } = render(el(first))
  await act(async () => undefined)
  const rows = (sel = '.ch-me, .md, .ch-cut, .ch-who, .ch-day, .ch-changed, .team'): (string | null)[] => [...document.querySelectorAll(sel)].map((e) => (e.classList.contains('team') ? 'EQUIPO' : e.classList.contains('ch-changed') ? 'ARCHIVOS' : e.textContent))
  return { rows, open, user: userEvent.setup(), set: (p: Props) => rerender(el(p)) }
}
const head = (): string => document.querySelector('.ch-changed header')!.textContent!
const cards = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.ch-changed summary')]

it('who speaks and when is seen', async () => {
  const { rows } = await chat([says(at(9, 5), 'de antes'), me(at(10, 41)), says(at(10, 42), 'uno'), says(at(10, 50), 'dos'), cut(at(11)), did(at(11, 1), step('Read')), me(at(11, 2), 'esta', '¿Cuál?'), says(at(11, 3), 'tres'), me(at(11, 9))])
  // Once before each stretch of the agent's, with the hour of what follows; none after the last thing the person says.
  expect(rows('.ch-me, .md, .ch-cut, .ch-who, .ch-did')).toEqual(['Claude09:05', 'de antes', 'haz', 'Claude10:42', 'uno', 'dos', 'Aquí se resumió la conversación', 'Claude11:01', expect.stringContaining('1 archivo leído'), '¿Cuál?esta', 'Claude11:03', 'tres', 'haz'])
  cleanup()

  // The subagents that come before anything is said go under the line too.
  const entry = { id: 'a', type: 'Explore', startedAt: Date.parse(at(10, 1)) / 1000, endedAt: Date.parse(at(10, 2)) / 1000 } as unknown as SubagentEntry
  const messages = [me(at(10)), says(at(10, 5), 'ya')]
  mockApi({ chat: { w1: { messages, more: false, cursor: '' } }, subagents: { w1: [entry] } })
  render(<Chat id="w1" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />)
  await vi.waitFor(() => expect(document.querySelector('.team')).not.toBeNull())
  expect([...document.querySelectorAll('.ch-me, .ch-who, .team, .md')].map((e) => e.classList[0])).toEqual(['ch-me', 'ch-who', 'team', 'md'])

  cleanup()

  // What ran yesterday goes before today starts; what ran today, after.
  for (const [ran, order] of [[at(23, 0, 25), ['ch-day', 'ch-me', 'ch-who', 'team', 'ch-day', 'ch-me']], [at(9), ['ch-day', 'ch-me', 'ch-day', 'ch-who', 'team', 'ch-me']], [at(0), ['ch-day', 'ch-me', 'ch-day', 'ch-who', 'team', 'ch-me']]] as const) {
    const started = Date.parse(ran) / 1000
    mockApi({ chat: { w1: { messages: [me(at(22, 0, 25)), me(at(10))], more: false, cursor: '' } }, subagents: { w1: [{ ...entry, startedAt: started, endedAt: started + 9 }] } })
    render(<Chat id="w1" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />)
    await vi.waitFor(() => expect(document.querySelector('.team')).not.toBeNull())
    expect([...document.querySelectorAll('.ch-me, .ch-who, .team, .ch-day')].map((e) => e.classList[0])).toEqual(order)
    cleanup()
  }

  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
  // On the bubble, what is in it wears its text's colour, the ring of the focus too.
  expect(css).toMatch(/\n\.ch-me :focus-visible \{\s+outline-color: var\(--card\);/)
  expect(css).toMatch(/\n\.ch-me \.shots-more,\n\.ch-me \.shots p \{\s+color: inherit;/)
  expect(css).toMatch(/\n\.ch-in > :is\(\.ch-did, \.ch-end, \.team, \.qrun\)::before \{/)
  expect(css).toMatch(/\n\.ch-me \{[^}]*background: var\(--run-text\);[^}]*color: var\(--card\);/)
  // The line of the agent's: every row of the conversation but these, and up over the gap to the one before.
  expect(css).toMatch(/\n\.ch-in > :not\(\.ch-me, \.ch-back, \.ch-moved, \.ch-cut, \.ch-day, \.ch-older, \.ch-none, \.problem\) \{[^}]*position: relative;/)
  expect(css).toMatch(/\n\.ch-in > :not\([^)]*\)::before \{[^}]*top: -16px;[^}]*bottom: 0;/)
})

it('the steps leave out the folder of the work', async () => {
  mockApi({ chat: { w1: { messages: [did(at(10), step('Read', '/wt/shop/src/a.ts'), step('Grep', '/wt/shop /wt/shopping/c'), { ...step('Bash'), command: 'cd /wt/shop && node /wt/shop/b.mjs' })], more: false, cursor: '' } } })
  render(<Chat id="w1" folder="/wt/shop" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />)
  await vi.waitFor(() => expect([...document.querySelectorAll('.ch-did li code, .con code')].map((c) => c.textContent)).toEqual(['src/a.ts', '. /wt/shopping/c', 'cd . && node ./b.mjs']))
})

it('only the last commands go on, and they are copied', async () => {
  const ran = (command: string): ChatStep => ({ ...step('Bash'), command })
  const { set } = await chat([did(at(10), ran('a')), me(at(10, 1)), did(at(10, 2), ran('b')), says(at(10, 3))], { state: 'working' })
  const going = (): boolean[] => [...document.querySelectorAll('.con-one')].map((e) => e.querySelector('.con-going') !== null)
  expect(going()).toEqual([false, true])
  set({ state: 'done' })
  expect(going()).toEqual([false, false])
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValueOnce().mockRejectedValueOnce(new Error('no'))
  const copy = document.querySelector<HTMLElement>('.con-one button')!
  await act(async () => fireEvent.click(copy))
  expect([copy.textContent, write.mock.calls]).toEqual(['Copiado', [['a']]])
  await act(async () => fireEvent.click(copy))
  expect(copy.textContent).toBe('No se ha copiado')
})

it('a narrower window keeps the end in sight', async () => {
  let resized = (): void => undefined
  vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { resized = f } observe(): void {} disconnect(): void {} })
  await chat([me(at(10)), says(at(10, 1))])
  vi.unstubAllGlobals()
  const el = document.querySelector<HTMLElement>('.ch-box')!
  const size = (clientWidth: number, clientHeight: number, scrollHeight: number): void => {
    for (const [k, value] of Object.entries({ clientWidth, clientHeight, scrollHeight })) Object.defineProperty(el, k, { configurable: true, value })
  }
  const told = (scrollTop: number): void => {
    el.scrollTop = scrollTop
    fireEvent.scroll(el)
  }
  size(500, 400, 1000)
  resized()
  // The browser tells the scroll before the change of size: nobody has scrolled.
  size(300, 400, 1500)
  told(600)
  resized()
  expect(el.scrollTop).toBe(1500)
  size(300, 200, 1500)
  told(1100)
  resized()
  expect(el.scrollTop).toBe(1500)
  // Whoever reads further up stays there.
  told(300)
  size(200, 200, 1900)
  resized()
  expect(el.scrollTop).toBe(300)
})

it('each day says where it starts', async () => {
  const { rows } = await chat([me(at(10, 0, 30, 12, 2025), 'a'), says(at(10, 1, 30, 12, 2025), 'b'), me(at(10, 0, 21), 'c'), me(at(23, 59, 25), 'd'), says(at(0, 1), 'e'), me(at(0, 2), 'f')])
  expect(rows()).toEqual(['martes, 30 de diciembre de 2025', 'a', 'Claude10:01', 'b', 'lunes, 21 de diciembre', 'c', 'Ayer', 'd', 'Hoy', 'Claude00:01', 'e', 'f'])
  cleanup()
  // With an earlier page nobody knows yet whether the day starts here.
  expect((await chat([me(at(10), 'a'), me(at(11), 'b')], {}, true)).rows()).toEqual(['a', 'b'])
  cleanup()
  // An hour that is none is not told.
  expect((await chat([me('', 'a'), says('no', 'b'), me(at(9), 'c')])).rows()).toEqual(['a', 'Claude', 'b', 'Hoy', 'c'])
})

it('the files of a turn are one card', async () => {
  const W = '/Users/x/w/'
  const files = [file('src/a.ts'), file('a.ts', { status: 'A', added: 18, removed: 0 }), file('old.ts', { status: 'D', added: 0, removed: 9 }), file('nb.ipynb')]
  const messages = [
    me(at(9)),
    did(at(9, 1), step('Edit', `${W}src/a.ts`), step('Read', `${W}nb.ipynb`), step('Write', `${W}old.ts`, true)),
    me(at(9, 2), 'la primera', '¿Cuál?'),
    did(at(9, 3), step('Write', `${W}a.ts`), step('MultiEdit', `${W}src/a.ts`), step('Edit', '/otro/sitio/z.ts'), step('Edit', 'xa.ts')),
    says(at(9, 4), 'hecho'),
    me(at(9, 5)),
    did(at(9, 6), step('NotebookEdit', `${W}nb.ipynb`)),
    says(at(9, 7), 'ya')
  ]
  const { rows, set } = await chat(messages, { files, state: 'working', doing: 'Leyendo' })
  const order = ['Hoy', 'haz', 'Claude09:01', '¿Cuál?la primera', 'Claude09:03', 'hecho', 'ARCHIVOS', 'haz', 'Claude09:06', 'ya']
  expect(rows()).toEqual(order)
  expect(cards().map((e) => [e.textContent, e.title])).toEqual([
    ['a.tssrc+3−1', 'Lo que la rama lleva cambiado en src/a.ts'],
    ['a.tsnuevo+18', 'Lo que la rama lleva cambiado en a.ts']
  ])
  // The folder is told apart only where there is one, and what is told of a file only when there is something.
  expect(cards().map((e) => e.querySelector('bdi')?.textContent)).toEqual(['src', undefined])
  expect(head()).toBe('2 archivos cambiados+21−1')
  // The last turn's come when it is over, and not while it waits for the person.
  for (const state of ['needs-you', 'paused'] as const) {
    set({ files, state })
    expect(rows()).toEqual(order)
  }
  for (const state of ['done', 'idle', 'stopped'] as const) {
    set({ files, state })
    expect(rows()).toEqual([...order, 'ARCHIVOS'])
  }
  set({ files, state: 'working', stopped: true })
  expect(rows()).toEqual([...order, 'ARCHIVOS'])
  set({ files: null, state: 'done' })
  expect(rows()).not.toContain('ARCHIVOS')
  cleanup()

  // Inside the work's folder only the very file will do.
  const inside = [did(at(9, 1), step('Edit', '/w/.agents/x/a.ts')), says(at(9, 2)), me(at(9, 3)), did(at(9, 4), step('Edit', '/w/a.ts'))]
  mockApi({ chat: { w1: { messages: inside, more: false, cursor: '' } } })
  render(
    <CodeLinks.Provider value={{ files: [file('a.ts')], open: () => undefined }}>
      <Chat id="w1" folder="/w" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />
    </CodeLinks.Provider>
  )
  await vi.waitFor(() => expect(document.querySelectorAll('.ch-changed')).toHaveLength(1))
  // One alone is not added up.
  expect(head()).toBe('1 archivo cambiado')
  // Only the choice of what to see is under it.
  expect(document.querySelector('.ch-in')!.lastElementChild!.previousElementSibling!.className).toBe('ch-changed')
  cleanup()

  // Deleted, and more than fit.
  const eight = ['old.ts', ...[1, 2, 3, 4, 5, 6, 7].map((i) => `f${i}.ts`)]
  const many = await chat([me(at(9)), did(at(9, 1), ...eight.map((f) => step('Edit', W + f)))], { files: [...files, ...eight.slice(1).map((f) => file(f))] })
  expect(cards().map((e) => e.textContent)).toEqual(['old.tsborrado−9', 'f1.ts+3−1', 'f2.ts+3−1', 'f3.ts+3−1', 'f4.ts+3−1', 'f5.ts+3−1'])
  expect(cards().map((e) => e.querySelector('small') !== null)).toEqual([true, false, false, false, false, false])
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  await many.user.click(screen.getByRole('button', { name: '2 más' }))
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  focus.mockRestore()
  expect([cards().length, cards().at(-1)!.textContent, document.activeElement!.textContent]).toEqual([8, 'f7.ts+3−1', 'f6.ts+3−1'])
  cleanup()
  const six = eight.slice(1, 7)
  await chat([me(at(9)), did(at(9, 1), ...six.map((f) => step('Edit', W + f)))], { files: six.map((f) => file(f)) })
  expect(cards()).toHaveLength(6)
  expect(screen.queryByRole('button', { name: /más$/ })).toBeNull()
})

const line = (kind: MrPageLine['kind'], text: string, n: { old?: number; new?: number }): MrPageLine => ({ kind, text, ...n })
/** Ten lines as they were, the last one changed and one more after it. */
const TEN: MrPageLine[] = [...Array.from({ length: 9 }, (_, i) => line('context', `l${i + 1}`, { old: i + 1, new: i + 1 })), line('removed', 'vieja', { old: 10 }), line('added', 'nueva', { new: 10 }), line('added', 'otra', { new: 11 })]
/** A turn that has just changed those files, and what main answers of each. */
async function changed(files: CodeChange[], codeFiles: Record<string, WorkFile>) {
  const c = await chat([me(at(9)), did(at(9, 1), ...files.map((f) => step('Edit', `/w/${f.path}`)))], { files }, false, codeFiles)
  const read = vi.mocked(window.atril.code.file)
  const row = (name: string): HTMLDetailsElement => cards().find((e) => e.textContent.startsWith(name))!.closest('details')!
  const unfold = async (name: string): Promise<HTMLDetailsElement> => {
    await c.user.click(row(name).querySelector('summary')!)
    return row(name)
  }
  return { ...c, read, row, unfold }
}

it('a file of a turn unfolds its change', async () => {
  const [a, bin, big, link, none] = [file('src/a.ts', { at: 1 }), file('p.png'), file('big.txt'), file('link'), file('none.py')]
  const { read, unfold, set } = await changed([a, bin, big, link, none], {
    'src/a.ts': { path: 'src/a.ts', lines: TEN },
    'p.png': { path: 'p.png', lines: [], binary: true },
    'big.txt': { path: 'big.txt', lines: [], cut: true },
    'none.py': { path: 'none.py', lines: [] }
  })
  expect(read).not.toHaveBeenCalled()
  expect(document.querySelector('.ch-changed s')).toBeNull()
  expect(within(screen.getByRole('region', { name: 'Archivos cambiados' })).getAllByRole('button').map((b) => b.textContent)).toEqual(Array(5).fill('Abrir archivo'))
  const open = await unfold('a.ts')
  expect(read.mock.calls).toEqual([['w1', 'src/a.ts']])
  const region = within(open).getByRole('region', { name: 'Lo que la rama lleva cambiado en src/a.ts' })
  expect(region.tabIndex).toBe(0)
  expect([...region.children].map((e) => [e.className, e.textContent])).toEqual([
    ['', '6 líneas sin cambios'],
    ['code-l context', '7l7'],
    ['code-l context', '8l8'],
    ['code-l context', '9l9'],
    ['code-l removed', '10−vieja'],
    ['code-l added', '10+nueva'],
    ['code-l added', '11+otra']
  ])
  // Where in the file they are: nine of its twelve lines come before.
  expect([...open.querySelectorAll<HTMLElement>('s i')].map((e) => [e.className, e.style.left, parseFloat(e.style.width).toFixed(2)])).toEqual([
    ['removed', '75%', '8.33'],
    ['added', expect.stringMatching(/^83\.33/), '16.67']
  ])
  // Written again, it is read again; folded, it is not.
  set({ files: [{ ...a, at: 2 }, bin, big, link, none] })
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2))
  // Folded, where the changes are may be old.
  expect((await unfold('a.ts')).querySelector('s')).toBeNull()
  set({ files: [{ ...a, at: 3 }, bin, big, link, none] })
  await act(async () => undefined)
  expect(read).toHaveBeenCalledTimes(2)

  for (const [name, why] of [['p.png', 'No es texto: no hay nada que leer.'], ['big.txt', 'Pasa de 1 MB: ábrelo en el editor.'], ['link', 'Este archivo no se puede ver aquí: es un enlace o ya no está.'], ['none.py', 'Está vacío.']] as const) {
    const el = await unfold(name)
    expect([el.querySelector('.ch-none')?.textContent, el.querySelector('.ch-diff'), el.querySelector('s')]).toEqual([why, null, null])
  }
  cleanup()

  const bad = await changed([file('src/a.ts')], { 'src/a.ts': { path: 'src/a.ts', lines: TEN } })
  bad.read.mockRejectedValueOnce(new Error('EIO')).mockRejectedValueOnce(new Error('EIO'))
  const el = await bad.unfold('a.ts')
  await bad.user.click(within(el).getByRole('button', { name: 'Volver a intentar' }))
  await vi.waitFor(() => expect(bad.read).toHaveBeenCalledTimes(2))
  expect(within(el).getByRole('alert').textContent).toContain('No he podido leer este fichero.')
  expect(el.querySelector('.ch-none')).toBeNull()
  await bad.user.click(within(el).getByRole('button', { name: 'Volver a intentar' }))
  expect(document.activeElement).toBe(el.querySelector('summary'))
  await vi.waitFor(() => expect(el.querySelectorAll('.code-l')).toHaveLength(6))
  expect(within(el).queryByRole('alert')).toBeNull()
})

it('a late answer about a file does not take the place of the newer one', async () => {
  const a = file('src/a.ts', { at: 1 })
  const { read, unfold, set } = await changed([a], {})
  const go: ((f: WorkFile) => void)[] = []
  read.mockImplementation(() => new Promise((r) => go.push(r)))
  const el = await unfold('a.ts')
  set({ files: [{ ...a, at: 2 }] })
  await vi.waitFor(() => expect(go).toHaveLength(2))
  const says = (text: string): WorkFile => ({ path: 'src/a.ts', lines: [line('added', text, { new: 1 })] })
  await act(async () => go[1]!(says('new')))
  await act(async () => go[0]!(says('old')))
  expect(el.querySelector('.code-l')!.textContent).toBe('1+new')
})

it('the places of the changes in a file', () => {
  const kinds = (...k: MrPageLine['kind'][]): MrPageLine[] => k.map((kind) => line(kind, '', {}))
  expect(placesOf([])).toEqual([])
  // From the very first line, and each run as long as it is.
  expect(placesOf(kinds('added', 'context', 'removed', 'added', 'added', 'context', 'context', 'context', 'context', 'removed'))).toEqual([
    { from: 0, long: 10, kind: 'added' },
    { from: 20, long: 10, kind: 'removed' },
    { from: 30, long: 20, kind: 'added' },
    { from: 90, long: 10, kind: 'removed' }
  ])
})

it('a file of a turn opens beside the chat', async () => {
  const { open, unfold, user } = await changed([file('src/a.ts')], { 'src/a.ts': { path: 'src/a.ts', lines: TEN } })
  await user.click(screen.getByRole('button', { name: 'Abrir archivo src/a.ts' }))
  expect(open.mock.calls).toEqual([['src/a.ts']])
  // It is not inside the row: pressing it unfolds nothing.
  expect(document.querySelector('.ch-changed details[open]')).toBeNull()
  const el = await unfold('a.ts')
  const numbers = [...el.querySelectorAll<HTMLElement>('.code-l button')]
  // The line that is gone has none.
  expect(numbers.map((b) => [b.textContent, b.tabIndex, b.ariaLabel, b.title])).toEqual(['7', '8', '9', '10', '11'].map((n) => [n, -1, `Pedir algo sobre la línea ${n}`, `Pedir algo sobre la línea ${n}`]))
  await user.click(numbers[4]!)
  expect(open.mock.calls.slice(1)).toEqual([['src/a.ts', 11]])
  expect(asksOf('w1').open).toMatchObject({ path: 'src/a.ts', from: 11, to: 11, code: 'otra', words: '' })
})

it('a turn is what is said from one request to the next', () => {
  const [short, long] = [file('a.ts'), file('src/a.ts')]
  const of = (arg: string, files: CodeChange[], folder?: string): string[] | undefined => turnsOf([did(at(9), step('Edit', arg))], files, true, folder).cards.get(0)?.map((f) => f.path)
  // By the end of the path the longest one wins, in whatever order they come.
  for (const files of [[short, long], [long, short]]) expect(of('/x/src/a.ts', files)).toEqual(['src/a.ts'])
  // The same folder by another name.
  expect(of('/private/w/a.ts', [short], '/w')).toEqual(['a.ts'])
  expect([of('/w/b/a.ts', [short], '/w'), of('/w/a.ts', [short], '/w')]).toEqual([undefined, ['a.ts']])

  expect(turnsOf([], [], true)).toEqual({ cards: new Map(), last: { ms: NaN, files: 0, steps: 0 } })
  // Under way, only what a request closed has its cards; two requests in a row are two turns.
  const all = [did(at(9), step('Edit', '/x/a.ts')), me(at(9, 1)), me(at(9, 2)), did(at(9, 3), step('Edit', '/x/a.ts'))]
  expect(turnsOf(all, [short], false)).toEqual({ cards: new Map([[0, [short]]]), last: { ms: 60_000, files: 1, steps: 1 } })
  expect([...turnsOf(all, [short], true).cards.keys()]).toEqual([0, 3])

  const days = [me(at(9, 0, 25)), me(at(9))]
  expect([[...daysOf(days, false).keys()], [...daysOf(days, true).keys()]]).toEqual([[1], [0, 1]])
})

it('the end says how long, how many files and steps', async () => {
  const end = (): string | null | undefined => document.querySelector('.ch-end')?.textContent
  const turn = (minutes: number, ...steps: ChatStep[]): ChatMessage[] => [me(at(8)), did(at(8, 30), step('Read')), me(at(9)), ...(steps.length ? [did(at(9, 1), ...steps)] : []), says(new Date(Date.parse(at(9)) + minutes * 60_000).toISOString())]
  const seen = async (messages: ChatMessage[], files: CodeChange[] = [], more = false) => {
    const { set } = await chat(messages, { state: 'working', files }, more)
    set({ state: 'done', files })
    const text = end()
    cleanup()
    return text
  }
  // What is said after it goes after it.
  const { set } = await chat([me(at(9)), says(at(9, 1))], { state: 'working' })
  set({ sent: [{ key: 1, text: 'y ahora', at: Date.now() }] })
  expect([...document.querySelectorAll('.ch-end, .ch-me')].map((e) => e.className)).toEqual(['ch-me', 'ch-end', 'ch-me'])
  cleanup()
  const a = [file('a.ts'), file('b.ts')]
  expect(await seen(turn(4.9, step('Edit', '/w/a.ts'), step('Edit', '/w/b.ts'), step('Bash', 'x')), a)).toBe('Ha terminado4 min · 2 archivos · 3 pasos')
  expect(await seen(turn(65, step('Edit', '/w/a.ts')), a)).toBe('Ha terminado1 h 5 min · 1 archivo · 1 paso')
  expect(await seen(turn(120))).toBe('Ha terminado2 h')
  expect(await seen(turn(0.9))).toBe('Ha terminado')
  // The person's message is further up: how long is not known.
  expect(await seen([did(at(9), step('Read'), step('Read'))], [], true)).toBe('Ha terminado2 pasos')
  expect(await seen([me('no'), says(at(9))])).toBe('Ha terminado')
})
