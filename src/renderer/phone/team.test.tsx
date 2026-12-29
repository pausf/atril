// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileChange } from '../../preload/api'
import type { PhoneFile, PhoneMember, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const T0 = new Date('2026-12-27T10:00:00').getTime()

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
/** What moved is drawn first, and then it is still for long enough. */
const settled = async (): Promise<void> => {
  await later(0)
  await later(500)
}
const press = async (name: string | RegExp, inside: HTMLElement = document.body): Promise<void> => {
  fireEvent.click(within(inside).getByRole('button', { name }))
  await settled()
}
const title = (): string => screen.getByRole('heading', { level: 1 }).textContent!
const alerts = (): (string | null)[] => screen.queryAllByRole('alert').map((a) => a.textContent).filter(Boolean)
const work = (over: Partial<PhoneWork> = {}): PhoneWork => ({ id: 'w', project: 'shop-web', title: 'Holidays', alive: true, state: 'working', at: T0 / 1000, ...over })
const now = (over: Partial<PhoneWork> = {}): void => void (mac['now'] = { ok: { works: [work(over)], bots: [], lang: 'es' } })
const member = (id: string, over: Partial<PhoneMember> = {}): PhoneMember => ({ id, type: id, startedAt: T0 / 1000 - 90, ask: `Ask ${id}`, prompt: `All of ${id}`, steps: [], count: 0, said: '', ...over })
const change = (path: string): FileChange => ({ path, status: 'M', added: 1, removed: 1 })
const file: PhoneFile = {
  lines: [
    { kind: 'context', old: 1, new: 1, text: 'one' },
    { kind: 'removed', old: 2, text: 'two' },
    { kind: 'added', new: 2, text: 'TWO' }
  ]
}
async function boot(over: Partial<PhoneWork> = {}): Promise<void> {
  mac = { context: { ok: null }, page: { ok: { messages: [], more: false, cursor: '' } }, changes: { ok: [change('src/a.ts'), change('b.ts')] }, file: { ok: file }, team: { ok: [] } }
  now(over)
  render(<Phone />)
  await settled()
  await press('Holidays')
}
const sides = (): HTMLElement => screen.getByRole('group', { name: 'Qué ver de este trabajo' })
const tabs = (): [string | null, string | null][] => within(sides()).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-current')])
const cards = (): (string | null)[][] => screen.queryAllByRole('article').map((a) => [...a.querySelectorAll('h3 button, h3 small, h3 ~ p')].map((x) => x.textContent))

it('a work has three sides, and going back leaves it', async () => {
  await boot({ subs: { running: 2, list: [], more: 0 } })
  expect(tabs()).toEqual([['Chat', 'true'], ['Equipo 2', null], ['Cambios 2', null]])
  expect([title(), screen.getByRole('banner').querySelector('p')!.textContent]).toEqual(['Holidays', 'shop-web · trabajando'])
  expect(screen.queryByRole('button', { name: 'Volver a comprobar' })).toBeNull()
  const steps = history.length
  await press(/^Equipo/)
  expect(tabs().map((x) => x[1])).toEqual([null, 'true', null])
  expect(screen.queryByRole('textbox')).toBeNull()
  await press(/^Cambios/)
  expect(tabs().map((x) => x[1])).toEqual([null, null, 'true'])
  expect(screen.getAllByRole('article')).toHaveLength(2)
  // Asked for when it opened, and again when it came on screen.
  expect(calls('changes')).toEqual([['w'], ['w']])
  await press('Volver a comprobar')
  expect(calls('changes')).toHaveLength(3)
  await press(/^Cambios/)
  expect(calls('changes')).toHaveLength(3)
  expect(history.length).toBe(steps)
  // Paused from any side; what the Mac refuses is said.
  mac['pause'] = { ok: { error: 'That agent is gone.' } }
  const looks = calls('now').length
  await press('Pausar')
  expect([calls('pause'), alerts(), calls('now').length]).toEqual([[['w']], ['That agent is gone.'], looks + 1])
  mac['pause'] = { ok: { changed: true } }
  await press('Pausar')
  expect(alerts()).toEqual(['Tu Mac no ha respondido: no sé si ha llegado.'])
  mac['pause'] = { ok: { ok: true } }
  await press('Pausar')
  expect(alerts()).toEqual([])
  await press('Volver')
  expect(title()).toBe('Todo al día')
  // With nothing to count there is no number.
  mac['changes'] = { ok: [] }
  now({ state: 'done' })
  await later(3000)
  await settled()
  await press('Holidays')
  expect(tabs()).toEqual([['Chat', 'true'], ['Equipo', null], ['Cambios', null]])
  expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull()
})

it('each subagent says what it is at, and pressed, all it did', async () => {
  await boot({ step: { stage: 'build', parts: { closed: 1, total: 4 } } })
  const done = member('Plan', { endedAt: T0 / 1000 - 30, ask: '', prompt: '**Plan** it', count: 1, steps: [{ name: 'Read', arg: 'a.ts', failed: false }], said: '## Ready\n\nAll done' })
  mac['team'] = { ok: [member('Explore', { count: 45, steps: [{ name: 'Glob', arg: '*', failed: false }, { name: 'Read', arg: 'a.ts', failed: false }, { name: 'Bash', arg: 'pnpm test', failed: false }] }), member('Bare', { prompt: 'Ask Bare' }), done, member('Last', { count: 1, steps: [{ name: 'Bash', arg: '', failed: false }] })] }
  await press(/^Equipo/)
  expect([...screen.getByRole('banner').querySelectorAll('p')].at(-1)!.textContent).toMatch(/1 de 4/)
  const seen = cards()
  expect(seen[0]).toEqual(['Explore', expect.stringMatching(/^1 min/), 'Ask Explore', 'Bash pnpm test', 'trabajando · 45 pasos'])
  expect(seen[1]!.slice(2)).toEqual(['Ask Bare', 'trabajando'])
  expect(seen[2]).toEqual(['Plan', expect.stringMatching(/^1 min/), 'Plan it', expect.stringContaining('Ready'), 'ha terminado · 1 paso'])
  expect(seen[3]![3]).toBe('Bash')
  expect([...document.querySelectorAll('article .ph-sign')].map((d) => d.className)).toEqual(['ph-sign working', 'ph-sign working', 'ph-sign done', 'ph-sign working'])
  expect(screen.getByRole('region', { name: 'Subagentes' }).children).toHaveLength(4)
  expect(screen.queryByText(/ningún subagente/)).toBeNull()

  await press('Plan')
  const open = document.querySelector('.ph-all')!
  expect(screen.getByRole('button', { name: 'Plan' }).getAttribute('aria-expanded')).toBe('true')
  expect([open.querySelector('.ph-prompt')!.textContent, [...open.querySelectorAll('li')].map((l) => l.textContent), open.querySelector('.md')!.textContent]).toEqual(['**Plan** it', ['Read a.ts'], expect.stringMatching(/^Ready\s*All done$/)])
  await press('Plan')
  expect(document.querySelector('.ph-all')).toBeNull()
  // What was asked is not said twice.
  await press('Bare')
  expect(document.querySelector('.ph-all')!.children).toHaveLength(0)
  // Of an agent that is gone, those that did not end were cut off.
  now({ alive: false })
  await later(3000)
  await settled()
  // Of these there is no knowing for how long they ran.
  expect(cards()[1]).toEqual(['Bare', '', 'Ask Bare', 'cortado'])
  expect(cards()[2]![1]).toMatch(/^1 min/)
  expect(document.querySelector('article .ph-sign')!.className).toBe('ph-sign stopped')
})

it('each subagent says the branch it made', async () => {
  await boot()
  mac['team'] = { ok: [member('Explore', { branch: 'feat/photo' }), member('Plan')] }
  await press(/^Equipo/)
  expect(cards().map((c) => c.at(-1))).toEqual(['Rama feat/photo', 'trabajando'])
  expect([...document.querySelectorAll('.ph-branch svg')]).toHaveLength(1)
})

it('the team is asked for only while it is on screen', async () => {
  await boot()
  await later(6000)
  expect(calls('team')).toEqual([])
  let answer: (s: Said<unknown>) => void = () => undefined
  mac['team'] = () => new Promise((done) => (answer = done))
  await press(/^Equipo/)
  expect(screen.getByText('Leyendo…')).toBeTruthy()
  // One at a time, however slow it is.
  await later(9000)
  expect(calls('team')).toEqual([['w']])
  await act(async () => answer({ silent: true }))
  expect(alerts()[0]).toMatch(/^Tu Mac no ha respondido/)
  await settled()
  mac['team'] = { ok: [] }
  await press('Volver a intentar')
  expect(screen.getByText('Aquí aún no ha trabajado ningún subagente.')).toBeTruthy()
  expect(screen.queryByRole('region')).toBeNull()
  expect(alerts()).toEqual([])
  const asked = calls('team').length
  await later(3000)
  expect(calls('team')).toHaveLength(asked + 1)
  await press('Chat')
  await later(6000)
  expect(calls('team')).toHaveLength(asked + 1)
})

const box = (): HTMLTextAreaElement => screen.getByRole('textbox')
const write = (value: string): boolean => fireEvent.change(box(), { target: { value } })
const say = (): HTMLButtonElement => screen.getByRole('button', { name: 'Pedírselo a Claude' })
const openFile = async (): Promise<void> => {
  await press(/^Cambios/)
  await press(/^a\.ts/)
}

it('a line is spoken about', async () => {
  await boot()
  await openFile()
  // What is no longer in the file takes no words.
  expect(within(document.querySelector<HTMLElement>('.ph-code')!).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['línea 1  one', 'línea 2 +TWO'])
  await press('línea 1 one')
  expect(box()).toBe(document.activeElement)
  // Under its line, and the rest after it.
  expect([...document.querySelectorAll('.ph-code')].map((c) => c.children.length)).toEqual([1, 2])
  expect([box().getAttribute('aria-label'), box().placeholder, document.querySelector('.ph-note b')!.textContent]).toEqual(['Qué pedirle a Claude', 'Pídele a Claude qué cambiar aquí', 'línea 1'])
  expect([...document.querySelectorAll('.ph-code button')].map((b) => b.getAttribute('aria-expanded'))).toEqual(['true', 'false'])
  write('   ')
  expect(say().disabled).toBe(true)
  write('Rename it')
  mac['write'] = { ok: { ok: true } }
  await press('línea 2 +TWO')
  expect([box().value, document.querySelectorAll('.ph-code').length]).toEqual(['', 1])
  write('  Lower case  ')
  const looks = calls('now').length
  expect(fireEvent.submit(box().closest('form')!)).toBe(false)
  await later(0)
  expect(calls('now')).toHaveLength(looks + 1)
  await settled()
  const [args] = calls('write')
  expect(args!.slice(0, 2)).toEqual(['w', null])
  expect(args![2]).toContain('src/a.ts')
  expect(args![2]).toContain('TWO')
  expect(args![2]).toContain('Lower case')
  expect(screen.getByText('Enviado')).toBe(document.activeElement)
  expect(screen.getByText('Enviado').tabIndex).toBe(-1)
  expect(screen.queryByRole('textbox')).toBeNull()
  await press('línea 2 +TWO')
  expect(screen.queryByText('Enviado')).toBeNull()
  await press('línea 2 +TWO')
  expect(box().value).toBe('')
  // The words of the other are still its own.
  await press('línea 1 one')
  expect(box().value).toBe('Rename it')
})

it('what does not land keeps its words', async () => {
  await boot()
  await openFile()
  await press('línea 1 one')
  write('Rename it')
  mac['write'] = { silent: true }
  await press('Pedírselo a Claude')
  expect([alerts(), box().value]).toEqual([['Tu Mac no ha respondido: no sé si ha llegado.'], 'Rename it'])
  mac['write'] = { ok: { changed: true } }
  await press('Pedírselo a Claude')
  expect(alerts()).toEqual(['Ha cambiado mientras escribías: mira lo que pide ahora.'])
  // Folded, left and back.
  await press('Chat')
  await openFile()
  await press('línea 1 one')
  expect(box().value).toBe('Rename it')
  let land: (s: Said<unknown>) => void = () => undefined
  mac['write'] = () => new Promise((done) => (land = done))
  await press('Pedírselo a Claude')
  expect([box().readOnly, say().disabled]).toEqual([true, true])
  await act(async () => land({ ok: { error: 'No.' } }))
  expect([alerts(), box().readOnly]).toEqual([['No.'], false])
  // A question goes first.
  const sent = calls('write').length
  for (const kind of ['question', 'permission'] as const) {
    now({ state: 'needs-you', wait: { kind, questions: [], next: 0, idle: false } })
    await later(3000)
    await settled()
    expect([say().disabled, screen.queryByText('Está esperando tu respuesta: dásela primero.') !== null]).toEqual([true, true])
  }
  now({ state: 'needs-you', wait: { questions: [], next: 0, idle: true } })
  await later(3000)
  await settled()
  mac['write'] = { ok: { ok: true } }
  await press('Pedírselo a Claude')
  expect(calls('write')).toHaveLength(sent + 1)
  expect(calls('write').at(-1)![1]).toEqual({ questions: [], next: 0, idle: true })
})

it('why it did not land is there for who looked away meanwhile', async () => {
  await boot()
  await openFile()
  await press('línea 1 one')
  write('Rename it')
  let land: (s: Said<unknown>) => void = () => undefined
  mac['write'] = () => new Promise((done) => (land = done))
  await press('Pedírselo a Claude')
  await press('Chat')
  await openFile()
  await press('línea 1 one')
  expect([box().readOnly, alerts()]).toEqual([true, []])
  await act(async () => land({ silent: true }))
  expect([alerts(), box().value]).toEqual([['Tu Mac no ha respondido: no sé si ha llegado.'], 'Rename it'])
  await settled()
  // It is that line's: not the other's.
  await press('línea 2 +TWO')
  write('Louder')
  expect(alerts()).toEqual([])

  // The same in the conversation.
  await press('Chat')
  write('Hurry')
  await press('Enviar')
  await press(/^Equipo/)
  await act(async () => land({ ok: { error: 'No.' } }))
  await press('Chat')
  expect([alerts(), box().value]).toEqual([['No.'], 'Hurry'])
  // It is of those words: with none left, there is nothing to say.
  write('')
  expect(alerts()).toEqual([])
  write('Hurry')
  mac['write'] = { ok: { ok: true } }
  await press('Enviar')
  expect([alerts(), box().value]).toEqual([[], ''])
  // That what came before could not be read is of that look alone.
  mac['page'] = { ok: { messages: [{ id: '1', kind: 'agent', text: 'Hi' }], more: true, cursor: 'c' } }
  await later(3000)
  await settled()
  mac['page'] = { silent: true }
  await press('Mensajes anteriores')
  expect(alerts()[0]).toMatch(/^Tu Mac no ha respondido/)
  await press(/^Equipo/)
  await press('Chat')
  expect(alerts()).toEqual([])
})

it('a press just after the Mac is back counts for nothing', async () => {
  await boot()
  mac['answer'] = { ok: { ok: true } }
  now({ state: 'needs-you', wait: { kind: 'permission', questions: [], next: 0, idle: false, permission: { tool: 'Bash', summary: 'pnpm test' } } })
  await later(3000)
  await settled()
  const allow = (): boolean => fireEvent.click(screen.getByRole('button', { name: 'Permitir' }))
  // It is lost: a line comes over the question, and the question goes down.
  act(() => void window.dispatchEvent(new Event('offline')))
  await later(0)
  expect(screen.getByText(/^Reconectando con tu Mac/)).toBeTruthy()
  expect(allow()).toBe(false)
  await settled()
  // Back: the line goes, and the question goes up.
  act(() => void window.dispatchEvent(new Event('online')))
  await later(0)
  expect(screen.queryByText(/^Reconectando con tu Mac/)).toBeNull()
  expect(allow()).toBe(false)
  expect(calls('answer')).toEqual([])
  await settled()
  allow()
  await later(0)
  expect(calls('answer')).toHaveLength(1)
})

it('a failed step says so', async () => {
  await boot()
  mac['team'] = { ok: [member('Explore', { count: 2, steps: [{ name: 'Read', arg: 'a.ts', failed: false }, { name: 'Bash', arg: 'pnpm test', failed: true }] })] }
  await press(/^Equipo/)
  await press('Explore')
  expect([...document.querySelectorAll('.ph-all li')].map((l) => [l.textContent, l.className])).toEqual([['Read a.ts', ''], ['Bash pnpm test ha fallado', 'ph-bad']])
  expect(readFileSync(join(__dirname, 'page.css'), 'utf8')).toMatch(/\.ph-all li\.ph-bad \{\n {2}color: var\(--bad\);/)
})
