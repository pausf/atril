// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { AgentWait, ChatMessage, WorkMedia } from '../../preload/api'
import { turn } from '../../../test/wait'
import { App } from '../App'
import { draftOf } from '../given'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

const ANSWER = '# Hecho\n\n```\nf() {\n  return x\n}\n```\n\nHe tocado **dos** cosas:\n\n- una\n- otra'
const MINE = 'Hazlo así\n\ny ya\n\n- /home/given/w/1.png\n- ./docs/a.pdf'
const MESSAGES: ChatMessage[] = [
  { kind: 'person', id: 'p', at: '2026-12-26T10:00:00.000Z', text: MINE },
  { kind: 'agent', id: 'a', at: '2026-12-26T10:01:00.000Z', text: ANSWER },
  { kind: 'did', id: 'd', at: '2026-12-26T10:02:00.000Z', steps: [{ name: 'Read', arg: 'a', failed: false }] },
  { kind: 'person', id: 'q', at: '2026-12-26T10:03:00.000Z', text: 'Rojo', asked: '¿Color?' },
  { kind: 'agent', id: 'b', at: '2026-12-26T10:04:00.000Z', text: 'Vale.' }
]
let n = 0
let id = ''
let push: ReturnType<typeof mockApi>['pushChat']
async function boot(o: { wait?: AgentWait; stopped?: boolean; media?: Record<string, WorkMedia>; messages?: ChatMessage[] } = {}) {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  id = `aaaaaaa${++n}`
  ;({ pushChat: push } = mockApi({ workspaces: [{ ...workspace(id, 'PF-1'), alive: !o.stopped }], states: { [id]: o.wait ? 'needs-you' : o.stopped ? 'stopped' : 'done' }, waits: o.wait ? { [id]: o.wait } : {}, chat: { [id]: { messages: o.messages ?? MESSAGES, more: false, cursor: '' } }, media: o.media ?? {} }))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await waitFor(() => expect(all('Copiar el mensaje').length).toBeGreaterThan(0))
  return user
}
const all = (name: string): HTMLButtonElement[] => screen.queryAllByRole<HTMLButtonElement>('button', { name })
const words = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const caret = (): [boolean, number, number] => [document.activeElement === words(), words().selectionStart, words().selectionEnd]

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('a message is copied as it was written', async () => {
  const user = await boot()
  const write = vi.spyOn(navigator.clipboard, 'writeText')
  expect(all('Copiar el mensaje')).toHaveLength(4)
  for (const i of [0, 1, 2]) await user.click(all('Copiar el mensaje')[i]!)
  expect(write.mock.calls).toEqual([['Hazlo así\n\ny ya'], [ANSWER], ['Rojo']])
  const said = (): (string | null)[] => screen.queryAllByRole('status').map((s) => s.textContent).filter((s) => /copiado/i.test(s!))
  await waitFor(() => expect(said()).toEqual(['Copiado', 'Copiado', 'Copiado']))
  await waitFor(() => expect(said()).toEqual([]), { timeout: 3500 })
  write.mockRejectedValueOnce(new Error('no'))
  await user.click(all('Copiar el mensaje')[1]!)
  await waitFor(() => expect(said()).toEqual(['No se ha copiado']))

  vi.useFakeTimers({ shouldAdvanceTime: true })
  // An answer that ends with a list of paths is copied with it.
  act(() => push(id, { messages: [{ kind: 'agent', id: 'c', at: '2026-12-26T10:05:00.000Z', text: 'Hecho:\n\n- ./a.png' }] }))
  await waitFor(() => expect(all('Copiar el mensaje')).toHaveLength(5))
  await user.click(all('Copiar el mensaje').at(-1)!)
  expect(write.mock.lastCall).toEqual(['Hecho:\n\n- ./a.png'])
  // On its way it has none; when it has not come in ten seconds, it does.
  await user.type(words(), 'nuevo{Meta>}{Enter}{/Meta}')
  const last = (): HTMLElement => screen.getAllByRole('article', { name: 'Tú' }).at(-1)!
  expect([last().textContent, within(last()).queryAllByRole('button').length]).toEqual(['nuevoEnviando…', 0])
  await act(async () => void vi.advanceTimersByTime(10_100))
  expect(within(last()).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Copiar el mensaje', 'Escribir otra vez'])

  // Pressed again it starts to count again.
  const pass = (ms: number): Promise<void> => act(async () => void vi.advanceTimersByTime(ms))
  await pass(3000)
  await user.click(all('Copiar el mensaje')[1]!)
  await pass(1500)
  await user.click(all('Copiar el mensaje')[1]!)
  await pass(1000)
  expect(said()).toEqual(['Copiado'])
  await pass(1100)
  expect(said()).toEqual([])

  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
  expect(css).toMatch(/\n\.ch-acts > button \{[^}]*opacity: 0;/)
  expect(css).toMatch(/\n:is\(\.ch-me, \.ch-acts\):hover > \.ch-acts > button,\n\.md:hover \+ \.ch-acts > button,\n\.ch-acts:is\(:hover, :focus-within\) > button \{\n {2}opacity: 1;/)
})

it('a message still arriving has no buttons', async () => {
  await boot({ messages: MESSAGES.slice(0, 1) })
  expect([all('Copiar el mensaje').length, all('Citar').length]).toEqual([1, 0])
  const long = 'Voy a contarlo despacio, palabra por palabra. '.repeat(20)
  await act(async () => push(id, { messages: [{ kind: 'agent', id: 'z', at: '2026-12-26T10:05:00.000Z', text: long }] }))
  expect(document.querySelector('.md')).not.toBeNull()
  expect(all('Citar')).toHaveLength(0)
})

it('an answer is quoted in the message box', async () => {
  const user = await boot()
  expect(all('Citar')).toHaveLength(2)
  window.getSelection()!.removeAllRanges()
  await user.click(all('Citar')[1]!)
  expect([words().value, ...caret()]).toEqual(['> Vale.\n\n', true, 9, 9])
  expect(draftOf(id).files).toEqual([])
  await user.type(words(), 'No.{Enter}  {Enter}')
  await user.click(all('Citar')[0]!)
  expect(words().value).toBe('> Vale.\n\nNo.\n\n> # Hecho\n> \n> ```\n> f() {\n>   return x\n> }\n> ```\n> \n> He tocado **dos** cosas:\n> \n> - una\n> - otra\n\n')
  await user.clear(words())

  // While one is on its way: what is sent goes, what comes stays.
  let answer: (r: { ok: true }) => void = () => undefined
  vi.mocked(window.atril.status.compose).mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.type(words(), 'hola ')
  await user.click(screen.getByRole('button', { name: 'Enviar' }))
  await user.click(all('Citar')[1]!)
  await act(async () => answer({ ok: true }))
  expect(words().value).toBe('> Vale.\n\n')
  await user.clear(words())

  const md = document.querySelectorAll('.md')
  const select = (from: Node, a: number, to: Node, b: number): void => window.getSelection()!.setBaseAndExtent(from, a, to, b)
  const bold = md[0]!.querySelector('strong')!.firstChild!
  select(bold, 0, bold, 3)
  await user.click(all('Citar')[0]!)
  expect(words().value).toBe('> dos\n\n')
  // Three clicks on the last paragraph: the browser ends them at the start of what comes next.
  const last = md[0]!.querySelectorAll('li')[1]!.firstChild!
  await user.clear(words())
  select(last, 0, document.querySelector('.ch-did')!, 0)
  await user.click(all('Citar')[0]!)
  expect(words().value).toBe('> otra\n\n')
  // Its indentation is part of it.
  const code = md[0]!.querySelector('code')!.firstChild!
  await user.clear(words())
  select(code, code.textContent!.indexOf('  return'), code, code.textContent!.length)
  await user.click(all('Citar')[0]!)
  expect(words().value).toBe('>   return x\n> }\n\n')
  // The browser puts blank lines around what is selected across blocks.
  await user.clear(words())
  select(bold, 0, bold, 3)
  vi.spyOn(window.getSelection()!, 'toString').mockReturnValueOnce('\n\n  uno\n\n')
  await user.click(all('Citar')[0]!)
  expect(words().value).toBe('>   uno\n\n')
  // It starts in this one and ends in the next.
  await user.clear(words())
  select(bold, 0, md[1]!.querySelector('p')!.firstChild!, 2)
  await user.click(all('Citar')[0]!)
  expect(words().value).toMatch(/^> # Hecho\n/)
  // What is selected in another, or that goes out of this one either way, is none of it.
  for (const [a, b] of [[bold, bold], [bold, md[1]!.querySelector('p')!.firstChild!], [md[1]!.querySelector('p')!.firstChild!, bold]] as const) {
    await user.clear(words())
    select(a, 0, b, 2)
    await user.click(all('Citar')[1]!)
    expect(words().value).toBe('> Vale.\n\n')
  }
})

it('what was said comes back to the box', async () => {
  const picture: WorkMedia = { kind: 'image', src: 'data:image/png;base64,QQ==' }
  const user = await boot({ media: { '/home/given/w/1.png': picture, './docs/a.pdf': { big: true } } })
  // Not an answer to a question.
  expect(all('Escribir otra vez')).toHaveLength(1)
  await user.click(all('Escribir otra vez')[0]!)
  expect([words().value, ...caret()]).toEqual(['Hazlo así\n\ny ya', true, 15, 15])
  const list = screen.getByRole('list', { name: 'Archivos del mensaje' })
  await waitFor(() => expect(within(list).getByRole('img', { name: '1.png' }).getAttribute('src')).toBe('data:image/png;base64,QQ=='))
  expect(within(list).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['', 'a.pdf'])
  expect(draftOf(id).note).toBe('')
  await user.click(all('Escribir otra vez')[0]!)
  expect(words().value).toBe('Hazlo así\n\ny ya\n\nHazlo así\n\ny ya')
  for (let i = 0; i < 9; i++) await user.click(all('Escribir otra vez')[0]!)
  expect(within(list).getAllByRole('listitem')).toHaveLength(20)
  expect(screen.getByText('En un mensaje caben 20 archivos: el resto se ha quedado fuera.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Enviar' }))
  expect(vi.mocked(window.atril.status.compose).mock.lastCall![1].split('\n').slice(-2)).toEqual(['- /home/given/w/1.png', '- ./docs/a.pdf'])
  cleanup()
  // Only a picture is shown: a video and a file that is gone keep their names.
  const again = await boot({ media: { './v.mp4': { kind: 'video', src: 'data:video/mp4;base64,QQ==' } }, messages: [{ kind: 'person', id: 'v', at: '2026-12-26T10:00:00.000Z', text: 'mira\n\n- ./v.mp4\n- ./gone.png' }] })
  await again.click(all('Escribir otra vez')[0]!)
  await act(turn)
  expect(draftOf(id).files.map((f) => [f.name, f.src])).toEqual([['v.mp4', undefined], ['gone.png', undefined]])
})

it('nothing comes to a box that takes no message', async () => {
  const names = ['Copiar el mensaje', 'Citar', 'Escribir otra vez']
  const disabled = (): boolean[] => names.map((b) => all(b)[0]!.disabled)
  await boot()
  expect(names.map((b) => [all(b)[0]!.title, all(b)[0]!.ariaLabel])).toEqual(names.map((n) => [n, n]))
  expect(disabled()).toEqual([false, false, false])
  cleanup()
  await boot({ stopped: true })
  expect(disabled()).toEqual([false, true, true])
  cleanup()
  await boot({ wait: { kind: 'question', questions: [{ question: '¿Color?', header: 'Color', multiSelect: false, options: [{ label: 'Rojo', description: '' }] }], next: 0, idle: false } })
  await waitFor(() => expect(disabled()).toEqual([false, true, true]))
})
