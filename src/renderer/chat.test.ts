// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatPage, QuickAnswer, UiState } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', async () => {
  const { createElement: h } = await import('react')
  return { Terminal: ({ id }: { id: string }) => h('div', { 'data-testid': 'term' }, id) }
})

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = '2026-12-24T10:00:00.000Z'
const person = (id: string, text: string, when = at): ChatMessage => ({ id, at: when, kind: 'person', text })
const now = (): string => new Date().toISOString()
const agent = (id: string, text: string): ChatMessage => ({ id, at, kind: 'agent', text })
const step = (name: string, arg = '', failed = false) => ({ name, arg, failed })
const page = (messages: ChatMessage[], cursor = ''): ChatPage => ({ messages, more: cursor !== '', cursor })
const talk = (): HTMLElement => screen.getByRole('region', { name: 'Conversación' })
const box = (): HTMLElement => within(talk()).getByRole('group', { name: 'Mensajes' })
const center = (): HTMLElement => document.querySelector('main.center') as HTMLElement
const composer = (): HTMLTextAreaElement => within(center()).getByRole('textbox', { name: 'Escribe al agente' })
const view = (name: string): HTMLElement => within(screen.getByRole('tablist', { name: 'Ver el trabajo como' })).getByRole('tab', { name })
const texts = (): (string | null)[] => [...talk().querySelectorAll('.ch-me, .md, .ch-did summary, .ch-cut')].map((e) => e.textContent)

/** jsdom has no layout: the box is 100 px high and every message adds 50. */
function layout(): void {
  const el = box()
  let top = 0
  Object.defineProperties(el, {
    clientHeight: { get: () => 100 },
    scrollHeight: { get: () => el.querySelectorAll('.ch-me, .md, .ch-did').length * 50 },
    scrollTop: { get: () => top, set: (v: number) => (top = Math.max(0, Math.min(v, el.scrollHeight - 100))) }
  })
}
const scroll = (to: number): void =>
  act(() => {
    box().scrollTop = to
    box().dispatchEvent(new Event('scroll', { bubbles: true }))
  })

type Opts = NonNullable<Parameters<typeof mockApi>[0]>
const works = [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2', false)]
async function open(chat: Record<string, ChatPage>, more: Opts = {}, stored?: UiState, branch = 'PF-1') {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: works, states: { aaaaaaa1: 'working' }, chat, ...more }, stored)
  const { unmount } = render(createElement(App))
  const pick = async (b: string): Promise<void> => user.click(await screen.findByText(b, { selector: '.ws-branch' }))
  await pick(branch)
  return { user, api, pick, unmount }
}

describe('chat', () => {
  it('the centre shows the conversation', async () => {
    const steps = [step('Read', 'a.ts'), step('Read', 'b.ts'), step('BashOutput', 'b1', true), step('Odd')]
    const ran = [{ ...step('Bash', 'npm test', true), command: 'npm test', out: '1 roja' }]
    // Among the steps it is neither counted nor listed; alone, there is no line.
    steps.splice(1, 0, ...ran)
    const { user, pick } = await open({
      aaaaaaa1: page([person('1', 'arregla **esto**'), agent('2', 'Ya **voy**'), { id: '3', at, kind: 'did', steps }, { id: '4', at, kind: 'cut' }, { id: '6', at, kind: 'did', steps: ran }, { id: '5', at, kind: 'person', text: 'La primera', asked: '¿Cuál?' }]),
      aaaaaaa2: page([agent('9', 'lo de antes')])
    })
    await waitFor(() => expect(texts()).toEqual(['arregla **esto**', 'Ya voy', '2112 archivos leídos · 1 comando · 1 paso más1 ha fallado', 'Aquí se resumió la conversación', '¿Cuál?La primera']))
    const did = talk().querySelector('details')!
    // On screen, an icon and a number for each kind; the words, on them and for a screen reader.
    expect([...did.querySelectorAll('.ch-kinds > span')].map((e) => [e.textContent, (e as HTMLElement).title])).toEqual([['2', '2 archivos leídos'], ['1', '1 comando'], ['1', '1 paso más']])
    expect(did.open).toBe(false)
    // Who says it is not told by the side it is on alone.
    expect(within(talk()).getAllByRole('article').map((e) => e.getAttribute('aria-label'))).toEqual(['Tú', 'El agente', 'Tú'])
    await user.click(did.querySelector('summary')!)
    expect([did.open, [...did.querySelectorAll('li')].map((l) => l.textContent)]).toEqual([true, ['Read a.ts', 'Read b.ts', 'BashOutput b1ha fallado', 'Odd ']])
    const consoles = within(talk()).getAllByRole('group', { name: 'Comandos' })
    expect([consoles.map((c) => c.querySelector('.con-out')!.textContent), did.nextElementSibling]).toEqual([['1 roja', '1 roja'], consoles[0]])
    // What is copied is what was run.
    await user.click(within(consoles[0]!).getByRole('button', { name: 'Copiar' }))
    expect(await navigator.clipboard.readText()).toBe('npm test')
    // A stopped work keeps its conversation, under the way back.
    await pick('PF-2')
    await waitFor(() => expect(texts()).toEqual(['lo de antes']))
    const reopen = center().querySelector('.ws-stopped')!
    expect(center().querySelectorAll('.ws-stopped')).toHaveLength(1)
    expect(reopen.compareDocumentPosition(talk()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('reading further up is not interrupted', async () => {
    const { api, user } = await open({ aaaaaaa1: page(Array.from({ length: 10 }, (_, i) => agent(`${i}`, `m${i}`))) })
    await waitFor(() => expect(texts()).toHaveLength(10))
    layout()
    const add = (id: string): void => act(() => api.pushChat('aaaaaaa1', { messages: [agent(id, id)] }))
    add('a')
    expect(box().scrollTop).toBe(450)
    scroll(200)
    add('b')
    act(() => api.pushChat('aaaaaaa2', { messages: [agent('z', 'de otro')] }))
    expect([box().scrollTop, texts().at(-1)]).toEqual([200, 'b'])
    await user.click(screen.getByRole('button', { name: 'Mensajes nuevos' }))
    expect([box().scrollTop, screen.queryByRole('button', { name: 'Mensajes nuevos' })]).toEqual([500, null])
    // Going down by hand clears it too; a message sent again under its id is replaced.
    scroll(100)
    act(() => api.pushChat('aaaaaaa1', { messages: [agent('b', 'b2')] }))
    expect(texts().filter((t) => t?.startsWith('b'))).toEqual(['b2'])
    screen.getByRole('button', { name: 'Mensajes nuevos' })
    scroll(500)
    expect(screen.queryByRole('button', { name: 'Mensajes nuevos' })).toBeNull()
  })

  it('earlier messages come on asking', async () => {
    const ten = (p: string): ChatMessage[] => Array.from({ length: 10 }, (_, i) => agent(`${p}${i}`, `${p}${i}`))
    const { api, user } = await open({ aaaaaaa1: page(ten('c'), 'c1') }, { chatPages: { c1: page(ten('b'), 'c2'), c2: page(ten('a')) } })
    await waitFor(() => expect(texts()).toHaveLength(10))
    layout()
    scroll(20)
    scroll(10)
    await waitFor(() => expect(texts()).toHaveLength(20))
    expect([box().scrollTop, texts()[0], api.chat.page]).toEqual([510, 'b0', expect.objectContaining({ mock: expect.objectContaining({ calls: [['aaaaaaa1', 'c1']] }) })])
    await user.click(screen.getByRole('button', { name: 'Ver mensajes anteriores' }))
    await waitFor(() => expect(texts()).toHaveLength(30))
    expect([texts()[0], screen.queryByRole('button', { name: 'Ver mensajes anteriores' })]).toEqual(['a0', null])
    scroll(0)
    expect(api.chat.page).toHaveBeenCalledTimes(2)
  })

  it('the terminal is one press away', async () => {
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const chat = { aaaaaaa1: page([agent('1', 'hola')]), aaaaaaa2: page([]) }
    const first = await open(chat, {}, stored)
    await waitFor(() => expect(texts()).toEqual(['hola']))
    expect([view('Chat').ariaSelected, screen.queryByTestId('term')]).toEqual(['true', null])
    composer()
    await first.user.click(view('Terminal'))
    expect([screen.getByTestId('term').textContent, screen.queryByRole('region', { name: 'Conversación' }), view('Terminal').ariaSelected]).toEqual(['aaaaaaa1', null, 'true'])
    composer()
    expect(first.api.chat.follow).toHaveBeenLastCalledWith(null)
    first.unmount()
    // The choice outlives a restart, and applies to every work.
    const again = await open(chat, {}, stored)
    expect((await screen.findByTestId('term')).textContent).toBe('aaaaaaa1')
    await again.user.click(view('Chat'))
    await waitFor(() => expect(texts()).toEqual(['hola']))
    await again.pick('PF-2')
    await screen.findByText('Aún no se ha dicho nada')
    expect(again.api.chat.follow).toHaveBeenLastCalledWith('aaaaaaa2')
  })

  it('focus mode keeps the chat', async () => {
    const { api } = await open({ aaaaaaa1: page([agent('1', 'hola')]) })
    await waitFor(() => expect(texts()).toEqual(['hola']))
    act(() => api.menu({ kind: 'focusMode' }))
    await screen.findByRole('button', { name: 'Salir del foco' })
    expect(texts()).toEqual(['hola'])
  })

  it('the chat says what is being done now', async () => {
    const { api } = await open({ aaaaaaa1: page([agent('1', 'hola')]) })
    const doing = (): string | null | undefined => talk().querySelector('.ch-doing')?.textContent
    await waitFor(() => expect(doing()).toBe('Trabajando…'))
    act(() => api.pushActivity('aaaaaaa1', [{ at: 1, kind: 'run', text: 'npm test' }]))
    expect(doing()).toBe('npm test')
    act(() => api.pushState('aaaaaaa1', 'done'))
    expect(doing()).toBeUndefined()
  })

  it('an empty or unreadable conversation says so', async () => {
    const chat: Record<string, ChatPage> = { aaaaaaa1: { unreadable: 'ENOENT: x' } }
    const { api, user } = await open(chat)
    const alert = await within(await screen.findByRole('region', { name: 'Conversación' })).findByRole('alert')
    expect(alert.textContent).toContain('No puedo leer esta conversación.Al agente no le afecta')
    expect(alert.querySelector('details')!.open).toBe(false)
    expect(alert.querySelector('details code')!.textContent).toBe('ENOENT: x')
    chat['aaaaaaa1'] = page([])
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    await screen.findByText('Aún no se ha dicho nada')
    act(() => api.pushChat('aaaaaaa1', { page: { unreadable: 'otra' } }))
    await user.click(screen.getByRole('button', { name: 'Abrir la terminal' }))
    screen.getByTestId('term')
  })

  it('what I send shows at once', async () => {
    let answer: (r: QuickAnswer) => void = () => undefined
    const { api, user } = await open({ aaaaaaa1: page([person('1', 'sigue')]) })
    vi.mocked(api.statusApi.compose).mockImplementation(() => new Promise((r) => (answer = r)))
    await waitFor(() => expect(texts()).toEqual(['sigue']))
    const send = async (text: string): Promise<void> => {
      await user.type(composer(), text)
      await user.click(within(center()).getByRole('button', { name: 'Enviar' }))
    }
    // The same words said before are not this message.
    await send('sigue')
    expect(texts()).toEqual(['sigue', 'sigueEnviando…'])
    await act(async () => answer({ ok: true }))
    act(() => api.pushChat('aaaaaaa1', { messages: [agent('2', 'sigue')] }))
    expect(texts()).toEqual(['sigue', 'sigue', 'sigueEnviando…'])
    act(() => api.pushChat('aaaaaaa1', { messages: [person('3', ' sigue\n', now())] }))
    expect(texts()).toEqual(['sigue', 'sigue', ' sigue\n'])
    // A failed one goes, and its text stays in the box.
    await send('no llega')
    await act(async () => answer({ error: 'No ha llegado.' }))
    expect([texts().length, composer().value]).toEqual([3, 'no llega'])
    await user.clear(composer())
    // Ten seconds without it: it stays, as sent.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await user.type(composer(), 'tarde')
    await user.click(within(center()).getByRole('button', { name: 'Enviar' }))
    await act(async () => answer({ ok: true }))
    act(() => vi.advanceTimersByTime(9000))
    expect(texts().at(-1)).toBe('tardeEnviando…')
    act(() => vi.advanceTimersByTime(2000))
    expect(texts().at(-1)).toBe('tarde')
  })

  it('what I sent survives changing work and view', async () => {
    const old = page([person('1', 'sigue')], 'c1')
    const { api, user, pick } = await open({ aaaaaaa1: old, aaaaaaa2: page([]) }, { chatPages: { c1: page([person('0', 'sigue')]) } })
    await waitFor(() => expect(texts()).toEqual(['sigue']))
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await user.type(composer(), 'sigue')
    await user.click(within(center()).getByRole('button', { name: 'Enviar' }))
    act(() => vi.advanceTimersByTime(11_000))
    await user.click(view('Terminal'))
    await user.click(view('Chat'))
    // The same words said before are still not it, here nor in an older page, and it is not «Sending…» again.
    await waitFor(() => expect(texts()).toEqual(['sigue', 'sigue']))
    await user.click(screen.getByRole('button', { name: 'Ver mensajes anteriores' }))
    await waitFor(() => expect(texts()).toEqual(['sigue', 'sigue', 'sigue']))
    // Long gone up: all there is on screen came after it.
    act(() => api.pushChat('aaaaaaa1', { page: page([agent('7', 'antes')], 'c1') }))
    expect(texts()).toEqual(['antes', 'sigue'])
    act(() => api.pushChat('aaaaaaa1', { page: page([{ id: '8', at: now(), kind: 'agent', text: 'mucho después' }], 'c1') }))
    await waitFor(() => expect(texts()).toEqual(['mucho después']))
    await pick('PF-2')
  })

  it('a screen reader hears each new answer once', async () => {
    const { api } = await open({ aaaaaaa1: page([agent('1', 'hola')]) })
    const heard = (): string | null => talk().querySelector('[aria-live="polite"]')!.textContent
    await waitFor(() => expect(texts()).toEqual(['hola']))
    expect(heard()).toBe('')
    act(() => api.pushChat('aaaaaaa1', { messages: [agent('2', 'ya **está**'), person('3', 'vale')] }))
    expect(heard()).toBe('ya **está**')
    act(() => api.pushChat('aaaaaaa1', { page: page([agent('4', 'otra')]) }))
    expect(heard()).toBe('')
  })

  it('compacting is always at hand', async () => {
    let answer: (r: QuickAnswer) => void = () => undefined
    const { api, pick } = await open({ aaaaaaa1: page([agent('1', 'hola')]) }, { contexts: { aaaaaaa1: { percent: 38, window: 200_000 } }, compact: () => new Promise((r) => (answer = r)) })
    const line = (): HTMLElement => center().querySelector('.ctx-line')!
    const icon = (): HTMLButtonElement => within(line()).getByRole('button', { name: /^Compactar la conversación/ })
    const button = (): HTMLButtonElement => within(line()).getByRole('button', { name: /^Compacta(r|ndo…)$/ })
    await waitFor(() => expect(icon().getAttribute('aria-label')).toBe('Compactar la conversación, llena al 38 %'))
    expect([line().textContent, icon().className]).toEqual(['', 'ctx-icon'])
    act(() => icon().click())
    expect([line().textContent, button().disabled]).toEqual(['Llena al 38 %Compactarcuando acabe su turno', true])
    act(() => api.pushState('aaaaaaa1', 'done'))
    act(() => api.pushContext('aaaaaaa1', { percent: 70, window: 200_000 }))
    expect([line().textContent, button().disabled, icon().className, button().title]).toEqual(['Llena al 70 %Compactar', false, 'ctx-icon near', 'Resume la conversación para que siga con sitio de sobra'])
    act(() => button().click())
    expect([vi.mocked(api.statusApi.compact).mock.calls, button().disabled, button().textContent]).toEqual([[['aaaaaaa1']], true, 'Compactando…'])
    await act(async () => answer({ error: 'Ahora no.' }))
    expect(within(line()).getByRole('alert').textContent).toContain('Ahora no.Su contexto sigue como estaba.')
    expect(line().querySelector('.ctx-tip')).toBeNull()
    act(() => within(line()).getByRole('button', { name: 'Cerrar aviso' }).click())
    expect(within(line()).queryByRole('alert')).toBeNull()
    act(() => icon().click())
    act(() => button().click())
    await act(async () => answer({ ok: true }))
    expect(line().textContent).toBe('')
    act(() => api.pushContext('aaaaaaa1', null))
    expect([icon().getAttribute('aria-label'), icon().className]).toEqual(['Compactar la conversación', 'ctx-icon'])
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/\n\.ctx-icon \{[^}]*color: var\(--sub\)/)
    expect(css).toMatch(/\n\.ctx-icon\.near \{\s*color: var\(--you-text\)/)
    await pick('PF-2')
    expect(center().querySelector('.ctx-line')).toBeNull()
  })

  it('a compact refusal is over nothing', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const rules = [...css.matchAll(/^([^{}\n]*\.ctx-line[^{}]*)\{([^}]*)\}/gm)].filter((r) => r[1]!.includes('.problem')).map((r) => r[2]!)
    expect(rules.length).toBeGreaterThan(0)
    expect(rules.filter((r) => /position|z-index/.test(r))).toEqual([])
  })

  it('a compact refusal waits for who went elsewhere', async () => {
    let answer: (r: QuickAnswer) => void = () => undefined
    const both = [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')]
    const { pick } = await open({ aaaaaaa1: page([agent('1', 'hola')]), aaaaaaa2: page([agent('2', 'adiós')]) }, { workspaces: both, states: { aaaaaaa1: 'done', aaaaaaa2: 'done' }, compact: () => new Promise((r) => (answer = r)) })
    const line = (): HTMLElement => center().querySelector('.ctx-line')!
    act(() => within(line()).getByRole('button', { name: /^Compactar la conversación/ }).click())
    act(() => within(line()).getByRole('button', { name: 'Compactar' }).click())
    await pick('PF-2')
    await act(async () => answer({ error: 'Ahora no.' }))
    expect(within(line()).queryByRole('alert')).toBeNull()
    await pick('PF-1')
    expect(within(line()).getByRole('alert').textContent).toContain('Ahora no.')
  })

  it('a short window gives its room to the conversation', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/@media \(max-height: 759px\) \{[^@]*\.center:has\(\.pane\.talk\) \.ws-radar\.ids \{\s*display: none;/)
    // The row of the conversation is bounded, or it grows with what was said instead of scrolling.
    expect(css).toMatch(/\.panes:has\(> \.pane\.talk\) \{\s*grid-template-rows: minmax\(0, 1fr\);/)
  })

  it('the app tells the conversation how its agent is', async () => {
    const { api } = await open({ aaaaaaa1: { messages: [], more: false, cursor: '' } })
    await screen.findByRole('region', { name: 'Conversación' })
    act(() => api.pushState('aaaaaaa1', 'done'))
    expect(document.querySelector('.ch-end')?.textContent).toBe('Ha terminado')
  })
})
