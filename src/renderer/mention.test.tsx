// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { AgentWait, LinkCard } from '../preload/api'
import { App } from './App'
import { matching, matchingRef, wordAt } from './mention'
import { mockApi, mockSystemTheme, workspace } from './mockApi'
import { fold } from './palette/items'

vi.mock('./components/Terminal', () => ({ Terminal: () => null }))

let n = 0
let one = ''
const FILES = ['src/auth/session.ts', 'src/auth/session.test.ts', 'a/session.ts', 'docs/Sesión.md', 'src/possession.ts', 'sessions/x.ts', 'README.md', 'src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts']
async function boot(files = FILES, wait?: AgentWait) {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  n += 1
  one = `aaaaaaa${n}`
  const work = (id: string, branch: string, title?: string) => ({ ...workspace(`${id}${n}`, branch), ...(title && { title }) })
  mockApi({ workspaces: [work('aaaaaaa', 'PF-1'), work('bbbbbbb', 'fix/login', 'Sesión con Google'), work('ccccccc', 'session/two'), work('ddddddd', 'PF-4'), { ...work('eeeeeee', 'PF-5'), path: '/repos/shop' }, work('fffffff', 'PF-6')], states: { [one]: wait ? 'needs-you' : 'done' }, waits: wait ? { [one]: wait } : {}, names: { [one]: files }, chat: { [one]: { messages: [], more: false, cursor: '' } } })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await user.click(words())
  return user
}
const words = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const list = (): HTMLElement | null => screen.queryByRole('listbox', { name: 'Lo que puedes nombrar' })
const options = (): (string | null)[] => (list() ? within(list()!).getAllByRole('option') : []).map((o) => o.textContent)
const files = (): (string | null)[] => (list() ? within(list()!).getAllByRole('option') : []).filter((o) => FILES.includes(o.title)).map((o) => o.title)
const marked = (): string | undefined => (list() ? within(list()!).getAllByRole('option', { selected: true }) : []).map((o) => o.title).join()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('an at sign offers the files of the work', async () => {
  const user = await boot()
  await user.type(words(), 'mira @')
  await screen.findByRole('listbox')
  expect(files()).toEqual(['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts', 'src/e.ts', 'README.md', 'a/session.ts', 'sessions/x.ts'])
  await user.keyboard('SES')
  expect(files()).toEqual(['a/session.ts', 'docs/Sesión.md', 'src/auth/session.ts', 'src/auth/session.test.ts', 'src/possession.ts', 'sessions/x.ts'])
  expect(within(list()!).getAllByRole('option')[0]!.textContent).toBe('session.tsa/')
  expect(vi.mocked(window.atril.chat.names).mock.calls).toEqual([[one]])
  // The caret out of the word, at either side; back in it opens nothing.
  words().setSelectionRange(5, 5)
  fireEvent.select(words())
  expect(list()).toBeNull()
  words().setSelectionRange(7, 7)
  fireEvent.select(words())
  expect(list()).toBeNull()

  await user.clear(words())
  await user.type(words(), '@ses')
  expect(list()).not.toBeNull()
  await user.keyboard(' ')
  expect(list()).toBeNull()
  // After a line break, and before one.
  await user.clear(words())
  await user.type(words(), 'uno{Enter}{Enter}dos')
  words().setSelectionRange(4, 4)
  await user.keyboard('@read')
  expect([words().value, files()]).toEqual(['uno\n@read\ndos', ['README.md']])
  await user.keyboard('zzz')
  expect(list()).toBeNull()
  await user.keyboard('{Backspace>3/}')
  expect(files()).toEqual(['README.md'])
  // Escape: not again for this one.
  const out = vi.fn()
  window.addEventListener('keydown', out)
  await user.keyboard('{Escape}')
  expect(out).not.toHaveBeenCalled()
  await user.keyboard('m')
  window.removeEventListener('keydown', out)
  expect(out).toHaveBeenCalledTimes(1)
  expect([words().value, list(), document.activeElement === words()]).toEqual(['uno\n@readm\ndos', null, true])
  // The focus out of the box.
  await user.clear(words())
  await user.type(words(), '@re')
  expect(list()).not.toBeNull()
  fireEvent.blur(words())
  expect(list()).toBeNull()
  // Inside a word, and pasted.
  await user.clear(words())
  await user.type(words(), 'pau@re')
  expect(list()).toBeNull()
  await user.clear(words())
  await user.type(words(), '@a pau@')
  expect(list()).toBeNull()
  await user.clear(words())
  await user.paste('@')
  await user.keyboard('re')
  expect([words().value, list()]).toEqual(['@re', null])

  // Words that waited for their work.
  await user.clear(words())
  await user.type(words(), '@re')
  expect(list()).not.toBeNull()
  await user.click(screen.getByRole('button', { name: /^PF-4/ }))
  await user.click(screen.getByRole('button', { name: /^PF-1/ }))
  await user.click(words())
  await user.keyboard('a')
  expect([words().value, list()]).toEqual(['@rea', null])

  vi.mocked(window.atril.chat.names).mockRejectedValueOnce(new Error('ipc'))
  vi.spyOn(window.atril.workspaces, 'list').mockRejectedValueOnce(new Error('ipc'))
  await user.clear(words())
  await user.type(words(), '@')
  expect(list()).toBeNull()
})

it('an answer names nothing', async () => {
  const user = await boot(FILES, { kind: 'question', questions: [{ question: '¿Color?', header: 'Color', multiSelect: false, options: [{ label: 'Rojo', description: '' }] }], next: 0, idle: false })
  await screen.findByPlaceholderText(/escribe tu respuesta/)
  await user.type(words(), '@ses')
  expect(list()).toBeNull()
  expect(window.atril.chat.names).not.toHaveBeenCalled()
})

it('what is chosen is written in its place', async () => {
  const user = await boot()
  expect([words().getAttribute('aria-haspopup'), words().getAttribute('aria-autocomplete'), words().getAttribute('aria-controls'), words().getAttribute('aria-activedescendant')]).toEqual(['listbox', 'list', null, null])
  await user.type(words(), 'mira gracias')
  words().setSelectionRange(5, 5)
  await user.keyboard('@ ')
  words().setSelectionRange(6, 6)
  await user.keyboard('{Backspace}@session')
  const option = (): Element | null => document.getElementById(words().getAttribute('aria-activedescendant')!)
  expect([marked(), words().getAttribute('aria-controls'), option()?.getAttribute('title')]).toEqual(['a/session.ts', list()!.id, 'a/session.ts'])
  const seen = vi.spyOn(Element.prototype, 'scrollIntoView')
  await user.keyboard('{ArrowDown}')
  expect([marked(), option()?.getAttribute('title')]).toEqual(['src/auth/session.ts', 'src/auth/session.ts'])
  expect([seen.mock.contexts.map((e) => (e as HTMLElement).title), seen.mock.lastCall]).toEqual([['src/auth/session.ts'], [{ block: 'nearest' }]])
  // The caret moved within the word keeps the one marked.
  words().setSelectionRange(8, 8)
  fireEvent.select(words())
  expect(marked()).toBe('src/auth/session.ts')
  words().setSelectionRange(13, 13)
  await user.keyboard('{ArrowUp}{ArrowUp}')
  expect(marked()).toBe('session/two')
  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
  expect(marked()).toBe('src/auth/session.test.ts')
  // Other words, from the first again.
  await user.keyboard('.')
  expect(marked()).toBe('a/session.ts')
  await user.keyboard('{ArrowDown}{Enter}')
  expect([words().value, words().selectionStart, words().selectionEnd, list()]).toEqual(['mira `src/auth/session.ts` gracias', 27, 27, null])

  await user.clear(words())
  await user.type(words(), '@read{Tab}y')
  expect([words().value, document.activeElement === words()]).toEqual(['`README.md` y', true])
  await user.type(words(), ' @a.ts')
  fireEvent.mouseDown(within(list()!).getAllByRole('option')[0]!)
  expect([words().value, document.activeElement === words()]).toEqual(['`README.md` y `src/a.ts` ', true])
  // The first at first, each time, whatever was marked in the one before.
  for (const end of ['{Escape}', '{Enter}']) {
    await user.clear(words())
    await user.type(words(), `@{ArrowDown}{ArrowDown}${end} @`)
    await screen.findByRole('listbox')
    expect(marked()).toBe('src/a.ts')
  }
  // Before a line break, on its line.
  await user.clear(words())
  await user.type(words(), 'uno{Enter}dos')
  words().setSelectionRange(3, 3)
  await user.keyboard(' @read{Enter}y')
  expect(words().value).toBe('uno `README.md` y\ndos')
  // Fewer than there were.
  await user.clear(words())
  await user.type(words(), '@{ArrowUp}')
  vi.mocked(window.atril.chat.names).mockResolvedValue(['solo.ts'])
  vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue([])
  await user.clear(words())
  await user.type(words(), '@')
  await waitFor(() => expect(marked()).toBe('solo.ts'))
  await user.keyboard('{ArrowUp}{Enter}')
  expect(words().value).toBe('`solo.ts` ')
  // Late, and shorter than what it takes the place of: the last one is marked.
  let late!: (names: string[]) => void
  vi.mocked(window.atril.chat.names).mockReturnValueOnce(new Promise((r) => (late = r))).mockResolvedValueOnce(FILES)
  await user.clear(words())
  await user.type(words(), '@')
  await user.clear(words())
  await user.type(words(), '@')
  await waitFor(() => expect(files()).toHaveLength(8))
  await user.keyboard('{ArrowUp}')
  await act(async () => late(['x.ts', 'yy.ts']))
  expect(marked()).toBe('yy.ts')
  await user.clear(words())
  // Its own scroll bar takes nothing away.
  await user.type(words(), '@')
  await screen.findByRole('listbox')
  expect(fireEvent.mouseDown(list()!)).toBe(false)
  // With another key held they are what they were.
  await user.clear(words())
  await user.type(words(), '@read{Shift>}{Enter}{/Shift}')
  expect(words().value).toBe('@read\n')
  await user.clear(words())
  await user.type(words(), '@read{Meta>}{Enter}{/Meta}')
  expect(vi.mocked(window.atril.status.compose).mock.calls).toEqual([[one, '@read']])
})

it('another work can be named', async () => {
  const user = await boot()
  await user.type(words(), '@ses')
  expect(within(list()!).getAllByRole('option').slice(6).map((o) => o.lastChild?.textContent)).toEqual(['web', 'web'])
  expect(options().slice(6)).toEqual([expect.stringMatching(/^Sesión con Google/), expect.stringMatching(/^session\/two/)])
  await user.keyboard('{ArrowUp}{ArrowUp}{Enter}')
  expect(words().value).toBe(`«Sesión con Google» (\`fix/login\`, \`../bbbbbbb${n}\`) `)
  await user.type(words(), '@pf')
  expect(within(list()!).getAllByRole('option').map((o) => o.title)).toEqual(['PF-4', 'PF-5', 'PF-6'])
  await user.keyboard('{ArrowDown}{Enter}')
  expect(words().value).toMatch(/«PF-5» \(`PF-5`, `\/repos\/shop`\) $/)
  await user.type(words(), '@')
  expect(within(list()!).getAllByRole('option')).toHaveLength(12)
  cleanup()
  const again = await boot()
  vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue({ problem: { error: 'x', fix: 'reveal' } } as never)
  await again.type(words(), '@ses')
  expect(within(list()!).getAllByRole('option')).toHaveLength(6)
})

it('the word is the one at its place, and the best name goes first', () => {
  expect([wordAt('a @talmente', 0, 3), wordAt('nada', 0, 3), wordAt('@tal', 0, 3)]).toEqual([null, null, 'tal'])
  expect(fold('SESIÓN')).toBe('sesion')
  const [starts, holds] = [{ name: 'abc', path: 'long/abc' }, { name: 'xab', path: 'xab' }]
  expect([matching([starts, holds], 'ab', 9), matching([holds, starts], 'ab', 9)]).toEqual([[starts, holds], [starts, holds]])
})

it('a slash at the start offers what can be asked for', async () => {
  const user = await boot()
  const skill = (name: string, more = {}) => ({ name, kind: 'skill', origin: 'personal', path: `/s/${name}`, description: `Hace ${name}`, body: '', state: 'on', ...more })
  vi.spyOn(window.atril.skills, 'list').mockResolvedValue({ warnings: [], items: [skill('revisar'), skill('review-work', { plugin: 'libretto@market', enabled: true }), skill('nueva', { description: undefined, state: 'user-invocable-only' }), skill('a', { userInvocable: false }), skill('b', { enabled: false }), skill('c', { state: 'off' }), skill('d', { shadowedBy: 'personal' }), skill('e', { broken: true })] as never })
  const asks = (): HTMLElement | null => screen.queryByRole('listbox', { name: 'Lo que puedes pedir' })
  const rows = (): (string | null)[] => (asks() ? within(asks()!).getAllByRole('option') : []).map((o) => o.textContent)
  await user.type(words(), '/')
  await waitFor(() => expect(rows()).toEqual(['/aparteUna pregunta sin que se entere el agente ni entre en la conversación', '/nueva', '/compactAcorta la conversación para seguir con sitio', '/revisarHace revisar', '/libretto:review-workHace review-work']))
  expect(within(asks()!).getAllByRole('option').map((o) => o.title)).toEqual(['Una pregunta sin que se entere el agente ni entre en la conversación', '', 'Acorta la conversación para seguir con sitio', 'Hace revisar', 'Hace review-work'])
  expect(vi.mocked(window.atril.skills.list).mock.calls).toEqual([[workspace(one, 'x').repoId]])
  await user.keyboard('rev')
  expect(rows()).toEqual(['/revisarHace revisar', '/libretto:review-workHace review-work'])
  await user.keyboard('{ArrowDown}{Enter}')
  expect([words().value, asks()]).toEqual(['/libretto:review-work ', null])

  // Anywhere else it is only a slash, and the «@» has its own list after it.
  await user.type(words(), '/')
  expect([words().value, asks()]).toEqual(['/libretto:review-work /', null])
  await user.type(words(), ' @read')
  await waitFor(() => expect(files()).toEqual(['README.md']))
  await user.clear(words())
  await user.type(words(), '/')
  await waitFor(() => expect(rows()).toHaveLength(5))
  await user.keyboard('{Escape}')
  expect([words().value, asks()]).toEqual(['/', null])

  // With no list of skills there is still the one of Claude Code.
  vi.mocked(window.atril.skills.list).mockRejectedValue(new Error('x'))
  await user.clear(words())
  await user.type(words(), '/')
  await waitFor(() => expect(rows()).toEqual(['/aparteUna pregunta sin que se entere el agente ni entre en la conversación', '/compactAcorta la conversación para seguir con sitio']))
})

it('the list has the question apart', async () => {
  const user = await boot()
  const skill = (name: string) => ({ name, kind: 'skill', origin: 'personal', path: `/s/${name}`, description: '', body: '', state: 'on' })
  vi.spyOn(window.atril.skills, 'list').mockResolvedValue({ warnings: [], items: ['ap', 'btw', 'Aside', 'aparte', 'apart-two'].map(skill) as never })
  const rows = (): (string | null)[] => screen.queryAllByRole('option').map((o) => o.querySelector('b')!.textContent)
  // First of those that match, though another is shorter; and those of the work with its names are not reached.
  await user.type(words(), '/ap')
  await waitFor(() => expect(rows()).toEqual(['/aparte', '/ap', '/apart-two']))
  await user.keyboard('{Enter}')
  expect(words().value).toBe('/aparte ')
  await user.clear(words())
  await user.type(words(), '/comp')
  await waitFor(() => expect(rows()).toEqual(['/compact']))
})

it('the skills asked for are those of the repo of the work, or of none when the works cannot be read', async () => {
  const user = await boot()
  const list = vi.spyOn(window.atril.skills, 'list').mockResolvedValue({ warnings: [], items: [{ name: 'archco', kind: 'skill', origin: 'personal', path: '/s/archco', description: 'Hace archco', body: '', state: 'on' }] as never })
  const [mine] = [workspace(one, 'PF-1')]
  const all = vi.spyOn(window.atril.workspaces, 'list').mockResolvedValue([{ ...mine, id: 'other', repoId: 'first' }, { ...mine, repoId: 'mine' }])
  const rows = (): (string | null)[] => screen.queryAllByRole('option').map((o) => o.querySelector('b')!.textContent)
  await user.type(words(), '/co')
  await waitFor(() => expect(rows()).toEqual(['/compact', '/archco']))
  expect(list).toHaveBeenLastCalledWith('mine')
  await user.clear(words())
  all.mockResolvedValue({ problem: 'x' } as never)
  await user.type(words(), '/')
  await waitFor(() => expect(rows()).toEqual(['/aparte', '/archco', '/compact']))
  expect(list).toHaveBeenLastCalledWith(undefined)
  // Nor is a work that is no longer listed a reason to say nothing.
  await user.clear(words())
  list.mockClear()
  all.mockResolvedValueOnce([{ ...mine, id: 'other', repoId: 'first' }])
  await user.type(words(), '/')
  await waitFor(() => expect(rows().sort()).toEqual(['/aparte', '/archco', '/compact']))
  expect(list).toHaveBeenLastCalledWith(undefined)
})

it('a hash offers the requests and the tasks', async () => {
  const user = await boot()
  const mr = (n: number, title: string, ref = `acme/shop#${n}`): LinkCard => ({ url: `https://github.com/acme/shop/pull/${n}`, kind: 'mr', ref, title })
  const task = (n: number, title: string): LinkCard => ({ url: `https://acme.atlassian.net/browse/SHOP-${n}`, kind: 'task', ref: `SHOP-${n}`, title })
  const known = vi.mocked(window.atril.chat.known).mockResolvedValue([mr(9, 'Fotos'), mr(41, 'Págo en Safari'), mr(4, 'Tazas'), mr(12, 'Shop 41'), mr(5, 'E', 'web/shop!5'), mr(6, 'F'), task(41, 'El carrito'), task(7, 'Pagos'), ...[1, 2, 3, 8].map((n) => task(n, `T${n}`))])
  const refs = (): (string | null)[] => (list() ? within(list()!).getAllByRole('option') : []).map((o) => o.querySelector('span')!.textContent)
  await user.type(words(), 'mira #')
  await screen.findByRole('listbox')
  expect(refs()).toEqual(['acme/shop#9', 'acme/shop#41', 'acme/shop#4', 'acme/shop#12', 'web/shop!5', 'SHOP-41', 'SHOP-7', 'SHOP-1', 'SHOP-2', 'SHOP-3'])
  expect(options()[1]).toBe('Págo en Safariacme/shop#41')
  expect(window.atril.chat.names).not.toHaveBeenCalled()
  // Its number or its key, its title, its reference.
  await user.keyboard('4')
  expect(refs()).toEqual(['acme/shop#41', 'acme/shop#4', 'acme/shop#12', 'SHOP-41'])
  await user.keyboard('1')
  expect(refs()).toEqual(['acme/shop#41', 'acme/shop#12', 'SHOP-41'])
  await user.keyboard('{Backspace>2/}pago')
  expect(refs()).toEqual(['acme/shop#41', 'SHOP-7'])
  await user.keyboard('{Enter}')
  expect(words().value).toBe('mira «Págo en Safari» (https://github.com/acme/shop/pull/41) ')
  expect(list()).toBeNull()
  // A title comes before the project it is of.
  await user.keyboard('#shop')
  expect(refs().slice(0, 3)).toEqual(['acme/shop#12', 'acme/shop#9', 'acme/shop#41'])
  await user.keyboard('-7')
  expect(refs()).toEqual(['SHOP-7'])
  await user.keyboard('{Tab}')
  expect(words().value).toMatch(/«Pagos» \(https:\/\/acme\.atlassian\.net\/browse\/SHOP-7\) $/)
  // A heading, the middle of a word, and the other lists after it.
  await user.clear(words())
  await user.type(words(), '# uno a#')
  expect([list(), known.mock.calls.length]).toEqual([null, 3])
  await user.type(words(), ' @')
  await waitFor(() => expect(files().length).toBe(8))
  expect(refs()).not.toContain('acme/shop#9')
  // Nothing read, or not to be asked.
  for (const no of [() => known.mockResolvedValueOnce([]), () => known.mockRejectedValueOnce(new Error('ipc'))]) {
    no()
    await user.clear(words())
    await user.type(words(), '#')
    expect([words().value, list()]).toEqual(['#', null])
  }
})

it('a request is matched by what one remembers of it', () => {
  const refs = (word: string, most = 9): string[] => matchingRef([{ name: 'Órden 3', path: 'a/b#12' }, { name: 'X', path: 'a/orden!3' }, { name: 'Y', path: 'OPS2-31' }], word, most).map((r) => r.path)
  expect([refs('3'), refs('ORD'), refs('ops'), refs('2'), refs('a/'), refs('z'), refs('', 2)]).toEqual([['a/orden!3', 'OPS2-31', 'a/b#12'], ['a/b#12', 'a/orden!3'], ['OPS2-31'], ['a/b#12', 'OPS2-31'], ['a/b#12', 'a/orden!3'], [], ['a/b#12', 'a/orden!3']])
})

it('a task whose key starts with the word goes before one that has it in its title', () => {
  const tasks = [{ name: 'Como SHOP-1', path: 'SHOP-9' }, { name: 'Pagos', path: 'SHOP-12' }]
  expect(matchingRef(tasks, 'shop-1', 9).map((x) => x.path)).toEqual(['SHOP-12', 'SHOP-9'])
})
