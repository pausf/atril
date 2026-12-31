// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, AgentWait } from '../../preload/api'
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
async function boot(state: AgentState = 'working', wait?: AgentWait) {
  const id = `f${++n}`, other = `e${n}`
  mockApi({ workspaces: [workspace(id, 'PF-1'), workspace(other, 'PF-2')], states: { [id]: state, [other]: 'done' }, chat: { [id]: { messages: [], more: false, cursor: '' } }, waits: wait ? { [id]: wait } : {} })
  const user = userEvent.setup()
  render(<App />)
  const go = async (name: RegExp): Promise<void> => {
    await user.click(await screen.findByRole('button', { name }))
    await screen.findByRole('region', { name: 'Conversación' })
    await act(async () => undefined)
  }
  await go(/^PF-1/)
  const aside = vi.mocked(window.atril.chat.aside)
  /** Each one waits until it is told. */
  const later = (): ((r: Awaited<ReturnType<typeof aside>>) => Promise<void>) => {
    let tell: (r: Awaited<ReturnType<typeof aside>>) => void = () => undefined
    aside.mockImplementationOnce(() => new Promise((r) => (tell = r)))
    return (r) => act(async () => tell(r))
  }
  return { user, id, go, aside, later, compose: vi.mocked(window.atril.status.compose) }
}
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const card = (): HTMLElement | null => screen.queryByRole('region', { name: 'Pregunta aparte' })
const press = (name: string): HTMLElement => within(card()!).getByRole('button', { name })
const none = (name: string): HTMLElement | null => within(card()!).queryByRole('button', { name })
const note = (): string | null | undefined => document.querySelector('.given-note')?.textContent
const WAITS = 'Claude está contestando…', TAKE = 'Llevarla al mensaje'

it('a question apart is not sent to the agent', async () => {
  const { user, id, aside, later, compose } = await boot()
  const answer = later()
  await user.type(box(), '/aparte')
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: 'Enviar' }))
  expect([note(), box().value]).toEqual(['Escribe la pregunta detrás.', '/aparte'])
  await user.type(box(), ' ¿Qué es{Shift>}{Enter}{/Shift}strict? {Meta>}{Enter}{/Meta}')
  expect([box().value, note(), aside.mock.calls]).toEqual(['', undefined, [[id, '¿Qué es\nstrict?']]])
  // One at a time: the words of the next stay.
  await user.type(box(), '/BTW otra{Meta>}{Enter}{/Meta}')
  expect([box().value, note()]).toEqual(['/BTW otra', 'La pregunta aparte de antes aún no tiene respuesta.'])
  await answer({ answer: 'Una' })
  await user.type(box(), '{Meta>}{Enter}{/Meta}')
  expect(aside.mock.lastCall).toEqual([id, 'otra'])
  await act(async () => undefined)
  fireEvent.change(box(), { target: { value: `/aside ${'x'.repeat(2001)}` } })
  await user.type(box(), '{Meta>}{Enter}{/Meta}')
  expect([box().value.length, note(), aside.mock.calls.length]).toEqual([2008, 'Una pregunta aparte tiene de 1 a 2000 caracteres.', 2])
  fireEvent.change(box(), { target: { value: `/aside ${'x'.repeat(2000)}` } })
  await user.type(box(), '{Meta>}{Enter}{/Meta}')
  expect([box().value, aside.mock.calls.length]).toEqual(['', 3])
  expect(compose).not.toHaveBeenCalled()
  // What only looks like it is for the agent.
  for (const text of ['/asides x', 'mira /aside x', 'a/aside x', '/compact']) {
    fireEvent.change(box(), { target: { value: text } })
    await user.type(box(), '{Meta>}{Enter}{/Meta}')
    expect(compose.mock.lastCall).toEqual([id, text])
  }
  fireEvent.change(box(), { target: { value: '/aside x' } })
  await act(async () => void fireEvent.paste(box(), { clipboardData: { files: [new File(['x'], 'a.png', { type: 'image/png' })], types: ['Files'] } }))
  await user.type(box(), '{Meta>}{Enter}{/Meta}')
  expect([box().value, note(), aside.mock.calls.length]).toEqual(['/aside x', 'Una pregunta aparte no lleva archivos.', 3])
})

it('a question apart does not wait for a message on its way', async () => {
  const { user, id, aside, compose } = await boot()
  let left: () => void = () => undefined
  compose.mockImplementationOnce(() => new Promise((r) => (left = () => r({ ok: true }))))
  await user.type(box(), 'Hola{Meta>}{Enter}{/Meta}')
  fireEvent.change(box(), { target: { value: ' \n/aside x' } })
  await user.type(box(), '{Meta>}{Enter}{/Meta}')
  expect([aside.mock.calls, compose.mock.calls]).toEqual([[[id, 'x']], [[id, 'Hola']]])
  await act(async () => left())
})

it('with a question of the agent on its card it answers nothing', async () => {
  const wait: AgentWait = { kind: 'question', questions: [{ question: '¿Cuál?', header: '', multiSelect: false, options: [{ label: 'A', description: '' }, { label: 'B', description: '' }] }], next: 0, idle: false, since: 1 }
  const { user, id, aside } = await boot('needs-you', wait)
  await waitFor(() => expect(document.querySelector('.ask')).not.toBeNull())
  await user.type(box(), '/aside x{Meta>}{Enter}{/Meta}')
  expect([aside.mock.calls, vi.mocked(window.atril.status.answer).mock.calls]).toEqual([[[id, 'x']], []])
  await waitFor(() => expect(card()!.textContent).toContain('Because.'))
  // What is written there now is an answer to the agent.
  expect(none(TAKE)).toBeNull()
  expect(card()!.compareDocumentPosition(document.querySelector('.ask')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('a box that takes nothing asks nothing', async () => {
  const only: AgentWait = { kind: 'question', questions: [{ question: '¿Cuáles?', header: '', multiSelect: false, options: [{ label: 'A', description: '', preview: 'a' }, { label: 'B', description: '' }] }], next: 0, idle: false, since: 1 }
  for (const [state, wait] of [['stopped', undefined], ['needs-you', only]] as const) {
    const { id, aside } = await boot(state, wait)
    act(() => setDraft(id, { text: '/aside x' }))
    await waitFor(() => expect(box().disabled, state).toBe(true))
    fireEvent.submit(box().form!)
    expect(aside.mock.calls, state).toEqual([])
    cleanup()
  }
})

it('the answer is read in a card and goes with a press', async () => {
  const { user, go, later } = await boot()
  expect(card()).toBeNull()
  let answer = later()
  await user.type(box(), '/aside ¿Qué?{Meta>}{Enter}{/Meta}')
  const status = within(card()!).getByRole('status')
  expect(card()!.querySelector('b')!.textContent).toBe('Pregunta aparte')
  expect([card()!.querySelector('p')!.textContent, status.textContent, none(TAKE)]).toEqual(['¿Qué?', WAITS, null])
  expect(card()!.textContent).toMatch(/No entra en esta conversación, y Claude solo conoce lo último de ella/)
  await go(/^PF-2/)
  expect(card()).toBeNull()
  await answer({ answer: 'Una **cookie**' })
  await go(/^PF-1/)
  expect([within(card()!).getByRole('status').querySelector('strong')!.textContent, card()!.textContent!.includes(WAITS)]).toEqual(['cookie', false])
  await user.type(box(), 'x')
  expect(none(TAKE)).toBeNull()
  await user.clear(box())
  await user.type(box(), ' ')
  expect(none(TAKE)).not.toBeNull()
  await user.clear(box())
  await act(async () => void fireEvent.paste(box(), { clipboardData: { files: [new File(['x'], 'a.png', { type: 'image/png' })], types: ['Files'] } }))
  expect(none(TAKE)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Quitar a.png' }))
  await user.click(press(TAKE))
  expect([card(), box().value, document.activeElement, vi.mocked(window.atril.status.compose).mock.calls]).toEqual([null, '¿Qué?\n\nUna **cookie**', box(), []])
  // Closed before its answer, that says nothing when it comes, nor in the place of the next.
  await user.clear(box())
  answer = later()
  await user.type(box(), '/aside uno{Meta>}{Enter}{/Meta}')
  await user.click(press('Cerrar'))
  expect([card(), document.activeElement]).toEqual([null, box()])
  const next = later()
  await user.type(box(), '/aside dos{Meta>}{Enter}{/Meta}')
  await answer({ answer: 'De uno' })
  expect(card()!.textContent).toContain(WAITS)
  await next({ answer: 'De dos' })
  expect(card()!.textContent).toContain('De dos')
})

it('what failed can be asked again', async () => {
  const { user, id, aside } = await boot()
  aside.mockResolvedValueOnce({ error: 'Claude no ha contestado a tiempo.' })
  await user.type(box(), '/aside x{Meta>}{Enter}{/Meta}')
  await waitFor(() => expect(card()!.textContent).toContain('Claude no ha contestado a tiempo.'))
  expect([none(TAKE), card()!.textContent!.includes(WAITS)]).toEqual([null, false])
  expect(within(card()!).getByRole('status').textContent).toBe('Claude no ha contestado a tiempo. Volver a intentar')
  aside.mockRejectedValueOnce(new Error('ipc'))
  await user.click(press('Volver a intentar'))
  expect(document.activeElement).toBe(box())
  await waitFor(() => expect(card()!.textContent).toMatch(/Atril no ha podido/))
  await user.click(press('Volver a intentar'))
  await waitFor(() => expect(card()!.textContent).toContain('Because.'))
  expect([aside.mock.calls, none('Volver a intentar')]).toEqual([Array(3).fill([id, 'x']), null])
})
