// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentWait, CodeChange, MrPageLine, QuickAnswer, WorkFile } from '../../preload/api'
import { App } from '../App'
import { Chat } from '../chat/Chat'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { change, point } from './asks'
import { Code } from './Code'

const same = (n: number, from = 1): MrPageLine[] => Array.from({ length: n }, (_, i) => ({ kind: 'context', old: from + i, new: from + i, text: `igual ${from + i}` }))
const file = (path: string): CodeChange => ({ path, status: 'M', added: 1, removed: 1, at: path === 'src/a.ts' ? 20 : 10 })
const A: MrPageLine[] = [...same(12), { kind: 'removed', old: 13, text: 'viejo' }, { kind: 'added', new: 13, text: 'usa ```` y `x`' }, ...same(5, 14)]
const FILES = [file('src/a.ts'), file('b.ts')]

let work = 0
let id = ''
async function boot(o: { wide?: boolean; wait?: AgentWait } = {}) {
  mockSystemTheme(false, o.wide ?? true)
  id = `aaaaaaa${++work}`
  const codeFiles: Record<string, WorkFile> = { 'src/a.ts': { path: 'src/a.ts', lines: A }, 'b.ts': { path: 'b.ts', lines: [{ kind: 'added', new: 1, text: 'uno' }] } }
  const code: Record<string, CodeChange[]> = { [id]: FILES }
  const waits: Record<string, AgentWait> = {}
  if (o.wait) waits[id] = o.wait
  const api = mockApi({ workspaces: [workspace(id, 'PF-1'), workspace('bbbbbbb1', 'PF-2')], states: { [id]: 'done', bbbbbbb1: 'done' }, code, codeFiles, waits, chat: { [id]: { messages: [], more: false, cursor: '' } } })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  if (o.wide !== false) await user.click(tab())
  return { api, user, code, codeFiles, waits, compose: vi.mocked(window.atril.status.compose) }
}
const tab = (): HTMLElement => screen.getByRole('tab', { name: /^Código/ })
const btn = (name: string | RegExp, on: HTMLElement = document.body): HTMLButtonElement => within(on).getByRole('button', { name })
const plus = (n: number): HTMLElement => btn(`Pedir algo sobre la línea ${n}`)
const box = (name: string): HTMLElement => screen.getByRole('group', { name })
const words = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Qué pedirle a Claude' })
const open = (): boolean => screen.queryByRole('textbox', { name: 'Qué pedirle a Claude' }) !== null
const marked = (): (string | null)[] => [...document.querySelectorAll('.code-l.on > span:last-child')].map((x) => x.textContent)
const above = (el: HTMLElement): string | null => el.previousElementSibling!.closest('.code-l')!.textContent
const shift = async (user: ReturnType<typeof userEvent.setup>, n: number): Promise<void> => {
  await user.keyboard('{Shift>}')
  await user.click(plus(n))
  await user.keyboard('{/Shift}')
}
const later = (ms = 3000): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  cleanup()
  change(id, { open: null, kept: [], going: [], problem: null, sent: false })
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('a line takes a request', async () => {
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
  const { user, code, codeFiles } = await boot()
  await screen.findByText('viejo')
  const tip = (): Element | null => document.querySelector('.code-tip')
  expect(tip()?.textContent).toContain('arrastra por los números de varias')
  await shift(user, 13)
  // Whoever is writing one already knows.
  expect(tip()).toBeNull()
  expect([document.activeElement === words(), marked(), above(box('a.ts, línea 13')), words().placeholder]).toEqual([true, ['usa ```` y `x`'], expect.stringContaining('usa'), 'Pídele a Claude qué cambiar aquí'])
  // Nothing written: Escape closes it without a word, back on its line.
  await user.type(words(), '  ')
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  await user.keyboard('{Escape}')
  expect([open(), document.activeElement === plus(13), ask.mock.calls.length, marked(), focus.mock.lastCall]).toEqual([false, true, 0, [], [{ preventScroll: true }]])

  // With ⇧ both ways, from the one pressed first; the removed one and the folded ones between do not matter.
  await user.click(plus(13))
  await user.type(words(), 'mejor así')
  await shift(user, 15)
  expect([marked(), above(box('a.ts, líneas 13-15')), words().value]).toEqual([['usa ```` y `x`', 'igual 14', 'igual 15'], expect.stringContaining('igual 15'), 'mejor así'])
  await shift(user, 11)
  expect(marked()).toEqual(['igual 11', 'igual 12', 'usa ```` y `x`'])
  expect(above(box('a.ts, líneas 11-13'))).toContain('usa')
  // Without it, that line alone, by its number too; the text of a line is only to be read.
  await user.click(screen.getByText('igual 16'))
  expect(marked()).toHaveLength(3)
  await user.click(screen.getByText('16', { selector: 'i' }))
  expect([marked(), words().value, document.activeElement === words()]).toEqual([['igual 16'], 'mejor así', true])
  await user.click(screen.getByText('13', { selector: '.removed i' }))
  expect(marked()).toEqual(['igual 16'])

  // Dragged over, they are marked, and taken on letting go anywhere.
  const num = (n: number): HTMLElement => screen.getByText(String(n), { selector: '.context i' })
  fireEvent.pointerDown(num(17))
  fireEvent.pointerOver(screen.getByText('igual 14'))
  fireEvent.pointerOver(screen.getByText('viejo'))
  expect([marked(), document.querySelector('.code-box')!.className]).toEqual([['igual 14', 'igual 15', 'igual 16', 'igual 17'], 'code-box dragging'])
  expect(box('a.ts, línea 16')).toBeTruthy()
  fireEvent.pointerUp(document.body)
  expect([box('a.ts, líneas 14-17').contains(document.activeElement), document.querySelector('.code-box')!.className]).toEqual([true, 'code-box'])
  // Let go where it began it is a press, and going over the lines afterwards is nothing.
  fireEvent.pointerDown(num(15))
  fireEvent.pointerUp(document.body)
  fireEvent.pointerOver(screen.getByText('igual 18'))
  expect(marked()).toHaveLength(4)
  // From the text, or with ⇧, there is no drag.
  fireEvent.pointerDown(screen.getByText('igual 15'))
  fireEvent.pointerDown(num(15), { shiftKey: true })
  fireEvent.pointerOver(screen.getByText('igual 18'))
  expect(document.querySelector('.dragging')).toBeNull()

  // Its words are asked about first.
  await user.click(btn('Cancelar'))
  words().focus()
  await user.keyboard('{Escape}')
  expect(ask.mock.calls).toEqual(Array(2).fill(['Tienes una petición sin enviar. ¿Descartarla?']))
  expect(words().value).toBe('mejor así')

  // Another file, tab or work leaves it where it was, and coming back does not take the focus.
  await user.click(btn(/^b\.ts/))
  await screen.findByText('uno')
  expect(open()).toBe(false)
  await user.click(screen.getByRole('tab', { name: 'Libretto' }))
  await user.click(btn(/^PF-2/))
  await user.click(btn(/^PF-1/))
  await user.click(tab())
  await user.click(btn(/^a\.ts/))
  await screen.findByText('viejo')
  expect([box('a.ts, líneas 14-17').contains(document.activeElement), words().value]).toEqual([false, 'mejor así'])
  // It moves to the other file with its words; ⇧ there takes nothing of this one.
  await user.click(btn(/^b\.ts/))
  await screen.findByText('uno')
  await shift(user, 1)
  expect([box('b.ts, línea 1').tagName, words().value]).toEqual(['DIV', 'mejor así'])
  // Its line, and then its file, go: it is at the end.
  codeFiles['b.ts'] = { path: 'b.ts', lines: [{ kind: 'removed', old: 1, text: 'uno' }] }
  code[id] = [file('src/a.ts'), { ...file('b.ts'), at: 90 }]
  await later()
  await waitFor(() => expect(box('b.ts, línea 1').closest('.code-box')).toBeNull())
  code[id] = [file('src/a.ts')]
  await later()
  await screen.findByText('viejo')
  expect([box('b.ts, línea 1').closest('.code-box'), words().value]).toEqual([null, 'mejor así'])
  code[id] = []
  await later()
  expect([screen.getByText('Todavía no hay cambios').tagName, words().value]).toEqual(['B', 'mejor así'])
  ask.mockReturnValue(true)
  await user.click(btn('Cancelar'))
  expect(open()).toBe(false)
})

it('the code written again leaves the person writing', async () => {
  const { user, code, codeFiles } = await boot()
  await screen.findByText('viejo')
  await user.click(plus(15))
  await user.type(words(), 'una cosa')
  words().setSelectionRange(3, 3)
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  codeFiles['src/a.ts'] = { path: 'src/a.ts', lines: [{ kind: 'added', new: 1, text: 'de antes' }, ...A.map((l) => (l.new === undefined ? l : { ...l, new: l.new + 1 }))] }
  code[id] = [{ ...file('src/a.ts'), at: 90 }, file('b.ts')]
  await later()
  await screen.findByText('de antes')
  await user.keyboard(' y')
  // It follows its code to where it is now.
  expect([words().value, box('a.ts, línea 16').contains(document.activeElement), marked()]).toEqual(['una y cosa', true, ['igual 15']])
  expect(focus.mock.lastCall).toEqual([{ preventScroll: true }])
  await user.click(btn('Añadir otra'))
  // With several alike, the nearest; changed or gone, it stays at its number.
  const rows = (...texts: string[]): void => {
    codeFiles['src/a.ts'] = { path: 'src/a.ts', lines: texts.map((text, i) => ({ kind: 'added', new: i + 1, text })) }
    code[id] = [{ ...file('src/a.ts'), at: (code[id]![0]!.at ?? 0) + 1 }, file('b.ts')]
  }
  const twelve = Array.from({ length: 12 }, (_, i) => `x${i}`)
  rows('igual 15', ...twelve, 'igual 15', 'y', 'z', 'igual 15', 'fin')
  await later()
  expect(await screen.findByRole('group', { name: 'línea 17' })).toBeTruthy()
  rows(...twelve, ...twelve)
  await later()
  await waitFor(() => expect(screen.queryByText('igual 15')).toBeNull())
  expect(box('línea 17')).toBeTruthy()
  // Nobody was in the code: it takes no focus.
  act(() => (document.activeElement as HTMLElement).blur())
  rows('nueva', ...twelve, 'igual 15')
  await later()
  expect(await screen.findByText('nueva')).toBeTruthy()
  rows('otra', 'nueva', ...twelve, 'igual 15')
  await later()
  expect(await screen.findByText('otra')).toBeTruthy()
  expect(document.activeElement === document.body).toBe(true)
  rows(...twelve, ...twelve)
  await later()
  await waitFor(() => expect(screen.queryByText('otra')).toBeNull())
  // One on several lines, and what is first of them with it.
  await user.click(plus(3))
  await shift(user, 2)
  await user.type(words(), 'dos')
  rows('nueva', ...twelve, ...twelve)
  await later()
  expect(await screen.findByRole('group', { name: 'a.ts, líneas 3-4' })).toBeTruthy()
  await shift(user, 5)
  expect(marked()).toEqual(['x2', 'x3'])
  act(() => words().blur())
  rows('otra', 'nueva', ...twelve, ...twelve)
  await later()
  expect(await screen.findByRole('group', { name: 'a.ts, líneas 5-6' })).toBeTruthy()
  expect(document.activeElement === document.body).toBe(true)
})

it('a line come to with its box open is written at once', async () => {
  id = 'aaaaaaa0'
  mockSystemTheme(false, true)
  mockApi({ codeFiles: { 'src/a.ts': { path: 'src/a.ts', lines: A } } })
  const come = async (line: number): Promise<void> => {
    render(<Code workspaceId={id} files={FILES} working={false} pick={{ n: line, file: 'src/a.ts', line }} onPick={() => undefined} inTab />)
    await screen.findByText('viejo')
  }
  point(id, 'src/a.ts', A, 14, 14)
  const focus = vi.spyOn(HTMLTextAreaElement.prototype, 'focus')
  await come(14)
  expect(document.activeElement).toBe(words())
  // Its line is already in the middle.
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  cleanup()
  // Come to another line, the box that was open does not take whoever comes.
  await come(16)
  expect([open(), document.activeElement]).toEqual([true, document.body])
})

it('escape in the box is not the drawer’s', async () => {
  const { api, user } = await boot({ wide: false })
  act(() => api.menu({ kind: 'code' }))
  await screen.findByText('viejo')
  await user.click(plus(13))
  const out = vi.fn()
  window.addEventListener('keydown', out)
  await user.keyboard('a{Backspace}')
  expect(out).toHaveBeenCalledTimes(2)
  await user.keyboard('{Escape}')
  window.removeEventListener('keydown', out)
  expect([open(), document.querySelector('.body.panel-open') !== null, out.mock.calls.length]).toEqual([false, true, 2])
})

const FENCE = '`````'
it('a request goes to the agent with its lines', async () => {
  const { user, compose } = await boot()
  await screen.findByText('viejo')
  await user.click(plus(13))
  const acts = (): [string | null, boolean][] => within(box('a.ts, línea 13')).getAllByRole<HTMLButtonElement>('button').map((b) => [b.textContent, b.disabled])
  expect(acts()).toEqual([['Explícame esto', false], ['Hazlo más simple', false], ['Quítalo', false], ['Cancelar', false], ['Añadir otra', true], ['Pedírselo a Claude', true]])
  await user.keyboard('  {Meta>}{Enter}{/Meta}')
  expect(compose).not.toHaveBeenCalled()
  expect(acts().at(-1)).toEqual(['Pedírselo a Claude', true])
  // Enter alone is a new line, and ⌘ with another key nothing.
  await user.keyboard('a{Enter}b{Meta>}j{/Meta}')
  expect([compose.mock.calls.length, words().value]).toEqual([0, expect.stringMatching(/^ {2}a\nb/)])
  await user.clear(words())

  // Ready made: on its way it shows in the conversation, and nothing can be pressed again.
  let answer!: (r: QuickAnswer) => void
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.dblClick(btn('Hazlo más simple'))
  const text = `src/a.ts:13\n${FENCE}\nusa \`\`\`\` y \`x\`\n${FENCE}\nHazlo más simple`
  expect(compose.mock.calls).toEqual([[id, text]])
  expect(document.querySelector('.ch-in')!.textContent).toContain('Hazlo más simpleEnviando…')
  // Its code as code, there and once it is in the conversation.
  expect([...document.querySelectorAll('.ch-me')].map((m) => [m.firstChild!.textContent, m.querySelector('pre')!.textContent])).toEqual([['src/a.ts:13', 'usa ```` y `x`']])
  expect([acts(), words().readOnly]).toEqual([[['Cancelar', true], ['Añadir otra', true], ['Pedírselo a Claude', true]], true])
  expect([document.activeElement === words(), screen.queryByText('Enviado a Claude')]).toEqual([true, null])
  // Nor can it be moved nor thrown away: a refusal would have nowhere to say it.
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(true)
  await user.click(plus(14))
  words().focus()
  await user.keyboard('{Escape}')
  expect([box('a.ts, línea 13').tagName, ask.mock.calls.length]).toEqual(['DIV', 0])
  await act(async () => answer({ ok: true }))
  expect([open(), screen.getAllByRole('status').map((x) => x.textContent), document.activeElement === plus(13)]).toEqual([false, ['Enviado a Claude'], true])
  await user.click(plus(12))
  expect(screen.queryByText('Enviado a Claude')).toBeNull()

  cleanup()
  const text2 = `mira:\n\`\`\`js\nuno\n  dos\n\`\`\`\ny\n\`\`\`\n\`\`\`\ny esto\n\`\`\`ts\ntres\n\`\`\`  \nfin\n\`\`\`\nsin cerrar`
  mockApi({ chat: { w1: { messages: [{ id: 'm1', at: '', kind: 'person', text: text2 }], more: false, cursor: '' } } })
  render(<Chat id="w1" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />)
  await screen.findByText(/sin cerrar/)
  expect([...document.querySelector('.ch-me')!.childNodes].slice(0, -1).map((n) => [n.nodeName, n.textContent])).toEqual([['#text', 'mira:'], ['PRE', 'uno\n  dos'], ['#text', 'y'], ['PRE', ''], ['#text', 'y esto'], ['PRE', 'tres'], ['#text', 'fin\n```\nsin cerrar']])
  cleanup()
  // From its first line to its last; a fence is one at the start of its line, and closes with nothing after it.
  const texts = { m1: '```\nsolo\n```', m2: 'fuera ```no\nx\n```', m3: '```\na\n```b\nc\n```' }
  mockApi({ chat: { w1: { messages: Object.entries(texts).map(([k, text]) => ({ id: k, at: '', kind: 'person', text })), more: false, cursor: '' } } })
  render(<Chat id="w1" doing={null} state="done" sent={[]} onSub={() => undefined} onLanded={() => undefined} onTerminal={() => undefined} />)
  await screen.findByText('solo')
  expect([...document.querySelectorAll('.ch-me')].map((m) => [...m.childNodes].slice(0, -1).map((n) => [n.nodeName, n.textContent]).filter(([, x]) => x))).toEqual([[['PRE', 'solo']], [['#text', texts.m2]], [['PRE', 'a\n```b\nc']]])
})

it('a request that does not go stays', async () => {
  const { user, compose } = await boot()
  await screen.findByText('viejo')
  await user.click(plus(12))
  await shift(user, 13)
  await user.type(words(), ' Ponle nombre ')
  expect(screen.queryByRole('button', { name: 'Quítalo' })).toBeNull()
  compose.mockResolvedValueOnce({ error: 'Ese agente ya no está', fix: 'reopen' }).mockRejectedValueOnce(new Error('ipc'))
  await user.keyboard('{Control>}{Enter}{/Control}')
  // It did not go: out of the conversation, the words here, and why.
  expect([words().value, document.querySelector('.ch-in')!.textContent]).toEqual([' Ponle nombre ', expect.not.stringContaining('Ponle nombre')])
  const why = (): string => box('a.ts, líneas 12-13').textContent!
  expect(why()).toContain('Ese agente ya no está')
  expect(why()).toContain('Lo que has escrito sigue aquí.')
  expect(btn('Volver a abrir', box('a.ts, líneas 12-13'))).toBeTruthy()
  await user.click(btn('Volver a abrir', box('a.ts, líneas 12-13')))
  expect([why(), words().value]).toEqual([expect.not.stringContaining('Ese agente ya no está'), ' Ponle nombre '])
  await user.click(btn('Pedírselo a Claude'))
  expect(why()).toContain('Atril no ha podido hacerlo. Prueba otra vez.')
  compose.mockRejectedValueOnce(new Error('ipc'))
  await user.click(btn('Volver a intentar', box('a.ts, líneas 12-13')))
  expect([compose.mock.calls.length, why()]).toEqual([3, expect.stringContaining('Atril no ha podido hacerlo.')])
  await user.type(words(), '!')
  expect(why()).not.toContain('Atril no ha podido')
  await user.click(btn('Pedírselo a Claude'))
  expect(compose.mock.lastCall).toEqual([id, `src/a.ts:12-13\n${FENCE}\nigual 12\nusa \`\`\`\` y \`x\`\n${FENCE}\nPonle nombre !`])
})

it('a long piece of code goes cut', async () => {
  const { user, codeFiles, compose } = await boot()
  codeFiles['b.ts'] = { path: 'b.ts', lines: [{ kind: 'added', new: 1, text: 'x'.repeat(2000) }, { kind: 'added', new: 2, text: 'y' }] }
  await user.click(btn(/^b\.ts/))
  await screen.findByText('y')
  await user.click(plus(1))
  await user.click(btn('Quítalo'))
  await user.click(plus(1))
  await shift(user, 2)
  await user.click(btn('Quítalo'))
  expect(compose.mock.calls.map((c) => c[1])).toEqual([`b.ts:1\n\`\`\`\n${'x'.repeat(2000)}\n\`\`\`\nQuítalo`, `b.ts:1-2\n\`\`\`\n${'x'.repeat(2000)}\n…\n\`\`\`\nQuítalo`])
})

it('several requests go together', async () => {
  const { user, code, codeFiles, compose } = await boot()
  await screen.findByText('viejo')
  expect(screen.queryByRole('group', { name: 'Peticiones sin enviar' })).toBeNull()
  const bar = (): HTMLElement => box('Peticiones sin enviar')
  const keep = async (n: number, text: string): Promise<void> => {
    await user.click(plus(n))
    await user.type(words(), text)
    await user.click(btn('Añadir otra'))
  }
  await keep(13, 'uno')
  expect(document.activeElement === plus(13)).toBe(true)
  // Who has one kept already knows how.
  expect(document.querySelector('.code-tip')).toBeNull()
  expect([open(), above(box('línea 13')), box('línea 13').textContent, bar().querySelector('summary')!.textContent]).toEqual([false, expect.stringContaining('usa'), 'línea 13unoCambiarQuitar', '1 petición sin enviar'])
  expect(btn('Pedírselo a Claude', bar())).toBeTruthy()
  expect([...document.querySelectorAll('.code-files button')].map((b) => b.querySelector('b')?.textContent)).toEqual(['1', undefined])
  // With no box open it comes back to one.
  await user.click(btn('Cambiar'))
  expect([words().value, document.activeElement === words()]).toEqual(['uno', true])
  await user.click(btn('Añadir otra'))
  await user.click(btn(/^b\.ts/))
  await screen.findByText('uno', { selector: '.code-l span' })
  await keep(1, 'dos')
  expect(within(bar()).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['src/a.ts:13 uno Quitar', 'b.ts:1 dos Quitar'])
  expect([...document.querySelectorAll('.code-files button')].map((b) => [b.querySelector('b')?.textContent, b.querySelector('b')?.title])).toEqual([['1', '1 petición sin enviar'], ['1', '1 petición sin enviar']])

  // «Cambiar» takes it back to the box, and waits while the box has words.
  await user.click(plus(1))
  await user.type(words(), 'x')
  expect(btn('Cambiar').disabled).toBe(true)
  await user.clear(words())
  await user.type(words(), '  ')
  await user.click(btn('Cambiar'))
  expect([words().value, bar().querySelector('summary')!.textContent, document.activeElement === words()]).toEqual(['dos', '1 petición sin enviar', true])
  await user.click(btn('Añadir otra'))

  // One in a fold shows; one whose line is gone is only in the bar.
  await user.click(btn(/^a\.ts/))
  await screen.findByText('viejo')
  await user.click(btn('9 líneas sin cambios'))
  await keep(2, 'tres')
  const again = async (): Promise<void> => {
    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    await user.click(tab())
    await user.click(btn(/^a\.ts/))
    await screen.findByText('viejo')
  }
  await again()
  expect([box('línea 2').tagName, screen.getByText('igual 1').tagName, screen.queryByText('9 líneas sin cambios')]).toEqual(['DIV', 'SPAN', null])
  codeFiles['b.ts'] = { path: 'b.ts', lines: [] }
  code[id] = [file('src/a.ts'), { ...file('b.ts'), at: 90 }]
  await later()
  await user.click(btn(/^b\.ts/))
  await waitFor(() => expect(screen.queryByRole('group', { name: 'línea 1' })).toBeNull())
  expect(within(bar()).getAllByRole('listitem')).toHaveLength(3)
  await user.click(btn('Quitar', within(bar()).getAllByRole('listitem')[2]!))
  expect(document.activeElement === bar().querySelector('summary')).toBe(true)
  code[id] = []
  await later()
  expect(bar().querySelector('summary')!.textContent).toBe('2 peticiones sin enviar')
  code[id] = FILES
  await later()

  // Refused, they stay; on their way they cannot be touched, and one kept meanwhile stays.
  compose.mockResolvedValueOnce({ error: 'Contesta antes a su pregunta.' })
  await user.click(btn('Pedirle las 2 a Claude'))
  const refused = [expect.stringContaining('Contesta antes a su pregunta.'), 2]
  expect([bar().textContent, within(bar()).getAllByRole('listitem').length]).toEqual(refused)
  expect(document.activeElement === bar().querySelector('summary')).toBe(true)
  // Going on elsewhere leaves the reason there.
  await user.click(await screen.findByRole('button', { name: /^a\.ts/ }))
  await screen.findByText('viejo')
  await keep(16, 'más')
  expect(bar().textContent).toContain('Contesta antes a su pregunta.')
  await user.click(btn('Quitar', box('línea 16')))
  expect(document.activeElement === plus(16)).toBe(true)
  expect([bar().textContent, within(bar()).getAllByRole('listitem').length]).toEqual(refused)
  let answer!: (r: QuickAnswer) => void
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(btn('Pedirle las 2 a Claude'))
  expect(compose.mock.lastCall).toEqual([id, `1. src/a.ts:13\n${FENCE}\nusa \`\`\`\` y \`x\`\n${FENCE}\nuno\n\n2. b.ts:1\n\`\`\`\nuno\n\`\`\`\ndos`])
  await user.click(screen.getByRole('tab', { name: 'Libretto' }))
  await user.click(tab())
  await screen.findByText('viejo')
  expect([btn('Pedirle las 2 a Claude').disabled, btn('Cambiar').disabled, btn('Quitar', box('línea 13')).disabled, btn('Quitar', within(bar()).getAllByRole('listitem')[1]!).disabled]).toEqual([true, true, true, true])
  await user.click(plus(15))
  expect(btn('Quítalo').disabled).toBe(true)
  await user.type(words(), 'luego')
  expect(btn('Pedírselo a Claude').disabled).toBe(true)
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  await user.click(btn('Añadir otra'))
  await act(async () => answer({ ok: true }))
  expect(within(bar()).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['src/a.ts:15 luego Quitar'])
  expect(within(bar()).getByRole('status').textContent).toBe('Enviado a Claude')
  expect(compose).toHaveBeenCalledTimes(2)
  // Of each work its own.
  await user.click(btn(/^PF-2/))
  expect(screen.queryByRole('group', { name: 'Peticiones sin enviar' })).toBeNull()
})

it('what is asked keeps to its place', async () => {
  const { user, code, codeFiles, compose } = await boot()
  await screen.findByText('viejo')
  // The box in a fold shows too.
  await user.click(btn('9 líneas sin cambios'))
  await user.click(plus(2))
  await user.type(words(), 'aquí')
  await user.click(screen.getByRole('tab', { name: 'Libretto' }))
  await user.click(tab())
  await screen.findByText('viejo')
  expect([above(box('a.ts, línea 2')), screen.queryByText('9 líneas sin cambios')]).toEqual([expect.stringContaining('igual 2'), null])
  await user.click(btn('Añadir otra'))

  // One of another file does not follow this one's code, nor does the focus go to its number here.
  await user.click(btn(/^b\.ts/))
  await screen.findByText('uno')
  await user.click(plus(1))
  await user.type(words(), 'otro')
  await user.click(btn('Añadir otra'))
  await user.click(btn(/^a\.ts/))
  await screen.findByText('viejo')
  codeFiles['src/a.ts'] = { path: 'src/a.ts', lines: ['cero', 'igual 2', 'uno'].map((text, i) => ({ kind: 'added', new: i + 1, text })) }
  code[id] = [{ ...file('src/a.ts'), at: 90 }, file('b.ts')]
  await later()
  await screen.findByText('cero')
  const bar = box('Peticiones sin enviar')
  expect([...bar.querySelectorAll('code')].map((c) => c.textContent)).toEqual(['src/a.ts:2', 'b.ts:1'])
  await user.click(btn('Quitar', within(bar).getAllByRole('listitem')[1]!))
  expect(document.activeElement === bar.querySelector('summary')).toBe(true)

  // Why the box's own did not go is said there, and not in the bar.
  await user.click(plus(3))
  await user.type(words(), 'esta')
  compose.mockResolvedValueOnce({ error: 'Ahora no.' })
  await user.click(btn('Pedírselo a Claude', box('a.ts, línea 3')))
  expect([box('a.ts, línea 3').textContent, bar.textContent]).toEqual([expect.stringContaining('Ahora no.'), expect.not.stringContaining('Ahora no.')])

  // The bar's go, and the box stays with its words; whoever is elsewhere by then stays there.
  let answer!: (r: QuickAnswer) => void
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(btn('Pedírselo a Claude', bar))
  const message = screen.getByRole('textbox', { name: 'Escribe al agente' })
  await user.click(message)
  await act(async () => answer({ ok: true }))
  expect([words().value, screen.queryByRole('group', { name: 'Peticiones sin enviar' }), document.activeElement === message]).toEqual(['esta', null, true])
  compose.mockReturnValueOnce(new Promise((r) => (answer = r)))
  await user.click(btn('Pedírselo a Claude'))
  await user.click(message)
  await act(async () => answer({ ok: true }))
  expect([open(), document.activeElement === message]).toEqual([false, true])

  // Another work on screen before it leaves: it goes all the same, and to its own.
  let free!: (w: AgentWait | null) => void
  vi.spyOn(window.atril.status, 'wait').mockReturnValue(new Promise((r) => (free = r)))
  await user.click(plus(1))
  await user.click(btn('Quítalo'))
  await user.click(btn(/^PF-2/))
  const calls = compose.mock.calls.length
  await act(async () => free(null))
  expect(compose.mock.calls.slice(calls)).toEqual([[id, 'src/a.ts:1\n```\ncero\n```\nQuítalo']])
  await user.click(btn(/^PF-1/))
  expect(document.querySelector('.ch-in')!.textContent).not.toContain('Quítalo')
})

it('nothing is sent to an agent that cannot take it', async () => {
  const wait = (kind?: AgentWait['kind']): AgentWait => ({ ...(kind && { kind }), questions: [], next: 0, idle: false })
  const { user, waits, compose } = await boot({ wait: wait('permission') })
  await screen.findByText('viejo')
  await user.click(plus(13))
  for (const kind of ['permission', 'question'] as const) {
    waits[id] = wait(kind)
    await user.click(btn(kind === 'permission' ? 'Quítalo' : 'Pedírselo a Claude'))
    expect(box('a.ts, línea 13').textContent).toContain('Está esperando tu respuesta: dásela primero.')
    expect(words().value).toBe('Quítalo')
  }
  await user.click(btn('Añadir otra'))
  expect(screen.queryByText(/Está esperando tu respuesta/)).toBeNull()
  await user.click(btn('Pedírselo a Claude'))
  expect(box('Peticiones sin enviar').textContent).toContain('Está esperando tu respuesta: dásela primero.')
  expect([compose.mock.calls.length, document.querySelector('.ch-in')!.textContent]).toEqual([0, expect.not.stringContaining('Quítalo')])
  // The end of a turn takes a message.
  waits[id] = wait('turn-end')
  await user.click(btn('Pedírselo a Claude'))
  expect([compose.mock.calls.length, screen.queryByRole('group', { name: 'Peticiones sin enviar' })]).toEqual([1, null])
  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
  expect(css).toMatch(/\n\.code-box\.dragging \{\s+user-select: none;/)
})
