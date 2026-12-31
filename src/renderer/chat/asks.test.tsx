// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, AgentWait, ChatMessage, ChatStep } from '../../preload/api'
import { App } from '../App'
import { setDraft } from '../given'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
const NOW = new Date(2026, 11, 31, 12, 0)
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
  vi.unstubAllGlobals()
})

let n = 0
const says = (text: string): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'agent', text })
const mine = (text: string): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'person', text })
const did = (...steps: Partial<ChatStep>[]): ChatMessage => ({ id: `g${++n}`, at: NOW.toISOString(), kind: 'did', steps: steps.map((s) => ({ name: 'Read', arg: '', failed: false, ...s })) })
const NEED = 'I need STRIPE_SECRET_KEY to go on.', READ = '$(security find-generic-password -s atril-STRIPE_SECRET_KEY -w)'
const wait = (kind: AgentWait['kind'], more: Partial<AgentWait> = {}): AgentWait => ({ kind, questions: [], next: 0, idle: false, since: 1, ...more })
interface More { work?: object; wait?: AgentWait; others?: ChatMessage[] }
async function boot(messages: ChatMessage[], state: AgentState = 'done', more: More = {}) {
  const id = `f${++n}`, other = `e${n}`
  const api = mockApi({ workspaces: [{ ...workspace(id, 'PF-1'), ...more.work }, workspace(other, 'PF-2')], states: { [id]: state, [other]: 'done' }, chat: { [id]: { messages, more: false, cursor: '' }, [other]: { messages: more.others ?? [], more: false, cursor: '' } }, waits: more.wait ? { [id]: more.wait } : {} })
  const user = userEvent.setup()
  render(<App />)
  const go = async (name: RegExp): Promise<void> => {
    await user.click(await screen.findByRole('button', { name }))
    await screen.findByRole('region', { name: 'Conversación' })
    await act(async () => undefined)
  }
  await go(/^PF-1/)
  return { api, user, id, go, key: vi.mocked(window.atril.chat.key), compose: vi.mocked(window.atril.status.compose) }
}
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const card = (): HTMLElement | null => screen.queryByRole('group', { name: 'Una clave' })
const press = (name: string): HTMLButtonElement => screen.getByRole('button', { name })
const save = (): HTMLButtonElement => within(card()!).getByRole('button', { name: 'Guardar' })
const field = (): HTMLInputElement => screen.getByLabelText('STRIPE_SECRET_KEY')

it('a key the agent asks for is given apart from the chat', async () => {
  const { user, go, id } = await boot([says(NEED), did({}), { id: 'e', at: '', kind: 'event', what: 'recap', text: 'x' }])
  expect([field().type, field().autocomplete, save().disabled]).toEqual(['password', 'off', true])
  expect(card()!.textContent).toMatch(/Se guarda en el llavero del Mac y no sale en el chat/)
  await user.type(field(), ' ')
  expect(save().disabled).toBe(true)
  // The box has its own words, or a file: it is not the moment.
  await user.type(box(), 'x')
  expect(card()).toBeNull()
  await user.clear(box())
  act(() => setDraft(id, { files: [{ id: 1, name: 'a.pdf', path: '/a.pdf' }] }))
  expect(card()).toBeNull()
  act(() => setDraft(id, { files: [], text: ' ' }))
  expect(card()).not.toBeNull()
  act(() => setDraft(id, { text: '' }))
  await user.click(press('Ahora no'))
  expect([card(), document.activeElement]).toEqual([null, box()])
  await go(/^PF-2/)
  await go(/^PF-1/)
  expect(card()).toBeNull()
  cleanup()
  // Asked again, by another message.
  await boot([says(NEED)], 'needs-you', { wait: wait('turn-end') })
  expect(card()).not.toBeNull()
  cleanup()
  // Answered in the box: it does not come back while that is on its way.
  const b = await boot([says(NEED)])
  await b.user.type(box(), 'No')
  vi.setSystemTime(NOW.getTime() + 1000)
  await b.user.click(press('Enviar'))
  expect([box().value, card()]).toEqual(['', null])
  cleanup()
  const no: [string, ChatMessage[], AgentState?, More?][] = [
    ['answered', [says(NEED), mine('No')]],
    ['another text after it', [says(NEED), says('Never mind.')]],
    ['at work', [says(NEED)], 'working'],
    ['stopped', [says(NEED)], 'stopped'],
    ['a permission waits', [says(NEED)], 'needs-you', { wait: wait('permission', { permission: { tool: 'Bash' } }) }],
    ['options wait', [says(NEED)], 'needs-you', { wait: wait('question', { questions: [{ question: 'Which?', header: '', multiSelect: true, options: [{ label: 'a', description: '' }] }] }) }],
    ['a review', [says(NEED)], 'done', { work: { mode: 'review' } }],
    ['no task', [says(NEED)], 'done', { work: { talk: true } }]
  ]
  for (const [why, messages, state, more] of no) {
    await boot(messages, state, more)
    expect(card(), why).toBeNull()
    cleanup()
  }
})

it('the agent is told how to read it and never the key', async () => {
  const { user, id, key, compose } = await boot([says(NEED)])
  await user.type(field(), ' pk-1 ')
  key.mockResolvedValueOnce('failed')
  await user.click(save())
  expect([(await screen.findByRole('alert')).textContent, field().value]).toEqual(['No la he podido guardar en el llavero.', ' pk-1 '])
  key.mockRejectedValueOnce(new Error('ipc pk-1'))
  await user.click(save())
  expect(screen.getByRole('alert').textContent).toBe('No la he podido guardar en el llavero.')
  key.mockResolvedValueOnce('refused')
  await user.click(save())
  expect(screen.getByRole('alert').textContent).toMatch(/^Eso no es una clave/)
  key.mockResolvedValueOnce('taken')
  await user.click(save())
  expect(screen.getByRole('alert').textContent).toBe('Ya hay una clave con ese nombre.')
  // Another key is asked about again.
  await user.type(field(), '2')
  expect([screen.queryByRole('alert'), screen.queryByRole('button', { name: 'Cambiarla' })]).toEqual([null, null])
  key.mockResolvedValueOnce('taken')
  await user.click(save())
  expect(compose).not.toHaveBeenCalled()
  let keep: () => void = () => undefined
  key.mockImplementationOnce(() => new Promise((r) => (keep = () => r('kept'))))
  await user.click(press('Cambiarla'))
  expect(press('Cambiarla').disabled).toBe(true)
  await act(async () => keep())
  expect(key.mock.calls.map((c) => c.slice(1))).toEqual([...Array<unknown>(4).fill(['pk-1', false]), ['pk-1 2', false], ['pk-1 2', true]])
  expect([card(), document.activeElement, box().value]).toEqual([null, box(), ''])
  expect(compose.mock.calls).toEqual([[id, `He guardado STRIPE_SECRET_KEY en el llavero del Mac. Léela dentro del mando que la necesite, con ${READ}, y ni la muestres ni la escribas en un fichero.`]])
  cleanup()
  // Another work is seen before it is kept: the agent is told all the same.
  const slow = await boot([says(NEED)])
  slow.key.mockImplementationOnce(() => new Promise((r) => (keep = () => r('kept'))))
  await slow.user.type(field(), 'pk-1')
  await slow.user.click(save())
  await slow.go(/^PF-2/)
  await act(async () => keep())
  expect(slow.compose.mock.calls.map(([w]) => w)).toEqual([slow.id])
  cleanup()
  // What is written while the message fails to leave stays, before it.
  const late = await boot([says(NEED)])
  let fail: () => void = () => undefined
  late.compose.mockImplementationOnce(() => new Promise((r) => (fail = () => r({ error: 'gone' }))))
  await late.user.type(field(), 'pk-1')
  await late.user.click(save())
  await late.user.type(box(), 'Espera ')
  await act(async () => fail())
  expect(box().value).toMatch(/^Espera\n\nHe guardado STRIPE_SECRET_KEY/)
  cleanup()
  // Kept, and the message did not leave: it waits in the box.
  for (const no of [() => Promise.resolve({ error: 'gone' }), () => Promise.reject(new Error('ipc'))]) {
    const b = await boot([says(NEED)])
    b.compose.mockImplementationOnce(no)
    await b.user.type(field(), 'pk-1')
    await b.user.click(save())
    await waitFor(() => expect(box().value).toContain(READ))
    expect([card(), box().value.includes('pk-1'), box().value.startsWith('He guardado')]).toEqual([null, false, true])
    cleanup()
  }
  // The same with another work seen by then: it waits in the box of its own.
  const far = await boot([says(NEED)])
  far.compose.mockImplementationOnce(() => new Promise((r) => (fail = () => r({ error: 'gone' }))))
  await far.user.type(field(), 'pk-1')
  await far.user.click(save())
  await far.go(/^PF-2/)
  await act(async () => fail())
  expect(box().value).toBe('')
  await far.go(/^PF-1/)
  expect(box().value).toContain(READ)
})

it('a key about to be sent is noticed and can be kept instead', async () => {
  const secret = 'sk_test_abcdefgh12345678'
  const { user, key, compose } = await boot([says('Hi')])
  await user.type(box(), `Usa ${secret} aquí`)
  const name = (): HTMLInputElement => screen.getByLabelText('Nombre')
  expect([card()!.textContent!.includes('Esto parece una clave'), name().value, press('Enviar').disabled]).toEqual([true, 'STRIPE_SECRET_KEY', false])
  expect(card()!.textContent).toMatch(/Si la envías, se queda en la conversación/)
  // Not as a request that is saved, which is a file.
  await user.click(press('Guardadas'))
  expect(await screen.findByText('Hay una clave en la caja: no se guarda.')).not.toBeNull()
  expect(screen.queryByLabelText('Guardar lo que hay en la caja como')).toBeNull()
  await user.click(press('Guardadas'))
  await user.clear(name())
  expect(press('Guardarla en el llavero').disabled).toBe(true)
  await user.type(name(), 'my_key{Enter}')
  expect([name().value, compose.mock.calls]).toEqual(['MY_KEY', []])
  key.mockResolvedValueOnce('taken')
  await user.click(press('Guardarla en el llavero'))
  await user.type(name(), '_2')
  let keep: () => void = () => undefined
  key.mockImplementationOnce(() => new Promise((r) => (keep = () => r('kept'))))
  await user.click(press('Guardarla en el llavero'))
  await user.type(box(), ' ya')
  await act(async () => keep())
  expect(key.mock.calls).toEqual([['MY_KEY', secret, false], ['MY_KEY_2', secret, false]])
  expect([box().value, card(), document.activeElement, compose.mock.calls]).toEqual(['Usa $(security find-generic-password -s atril-MY_KEY_2 -w) aquí ya', null, box(), []])
  cleanup()
  // Another work is seen before it is kept: the key goes from the words of its own all the same.
  const slow = await boot([says('Hi')])
  slow.key.mockImplementationOnce(() => new Promise((r) => (keep = () => r('kept'))))
  await slow.user.type(box(), secret)
  await slow.user.click(press('Guardarla en el llavero'))
  await slow.go(/^PF-2/)
  await act(async () => keep())
  await slow.go(/^PF-1/)
  expect(box().value).toBe(READ)
})

it('a service that asks for a sign-in has its card', async () => {
  const url = 'https://figma.example/oauth?a=1'
  const asks = (server = 'figma'): Partial<ChatStep> => ({ name: `mcp__${server}__authenticate`, signIn: { server, url } })
  const sign = (): HTMLElement | null => screen.queryByRole('group', { name: 'Iniciar sesión' })
  const { user, id, compose, api } = await boot([did(asks('old')), did(asks(), {}), says(`Open ${url}`)])
  expect([sign()!.textContent!.includes('figma pide que entres'), sign()!.querySelector('span')!.textContent]).toEqual([true, 'figma.example'])
  await user.click(within(sign()!).getByRole('button', { name: 'Iniciar sesión' }))
  expect(vi.mocked(window.atril.chat.open).mock.calls).toEqual([[url]])
  compose.mockResolvedValueOnce({ error: 'No se ha podido.' })
  await user.click(press('Seguir sin él'))
  expect(within(sign()!).getByRole('alert').textContent).toBe('No se ha podido.')
  compose.mockRejectedValueOnce(new Error('ipc'))
  await user.click(press('Seguir sin él'))
  expect(within(sign()!).getByRole('alert').textContent).toMatch(/escribir al agente/)
  let leave: () => void = () => undefined
  compose.mockImplementationOnce(() => new Promise((r) => (leave = () => r({ ok: true }))))
  const heard = vi.fn()
  window.addEventListener('atril-answered', heard)
  await user.click(press('Seguir sin él'))
  expect([press('Seguir sin él').disabled, heard.mock.calls.length]).toEqual([true, 0])
  await act(async () => leave())
  window.removeEventListener('atril-answered', heard)
  expect(heard.mock.calls.map(([e]) => (e as CustomEvent).detail as string)).toEqual([id])
  // Its line takes a moment to come.
  expect([compose.mock.calls.at(-1), sign()]).toEqual([[id, 'Sigue sin figma: no voy a entrar.'], null])
  act(() => api.pushChat(id, { messages: [mine('Sigue sin figma')] }))
  expect(sign()).toBeNull()
  cleanup()
  // Its tools are used: it went well. Those of another say nothing.
  await boot([did(asks(), { name: 'mcp__figma__get_code' }, {})])
  expect(sign()).toBeNull()
  cleanup()
  // The person has said something since.
  await boot([did(asks()), mine('No'), says('Vale')])
  expect(sign()).toBeNull()
  cleanup()
  await boot([did(asks(), { name: 'mcp__figma2__get_code' })], 'working')
  expect([sign() !== null, screen.queryByRole('button', { name: 'Seguir sin él' })]).toEqual([true, null])
  cleanup()
  await boot([did(asks())], 'done', { work: { mode: 'review' } })
  expect(sign()).toBeNull()
})
