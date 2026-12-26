// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, ChatMessage, ChatStep } from '../../preload/api'
import { App } from '../App'
import { setDraft } from '../given'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => <p>terminal</p> }))
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

let n = 0
const at = '2026-12-26T10:00:00.000Z'
const says = (kind: 'agent' | 'person', text: string): ChatMessage => ({ id: `m${++n}`, at, kind, text })
const did = (...steps: (string | [string])[]): ChatMessage => ({ id: `m${++n}`, at, kind: 'did', steps: steps.map((s): ChatStep => (typeof s === 'string' ? { name: s, arg: 'a.ts', failed: false } : { name: s[0], arg: 'a.ts', failed: true })) })
async function boot(messages: ChatMessage[], state: AgentState = 'done') {
  const id = `n${++n}`
  const api = mockApi({ workspaces: [workspace(id, 'PF-1')], states: { [id]: state }, chat: { [id]: { messages, more: false, cursor: '' } } })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByRole('region', { name: 'Conversación' })
  return { api, user, id }
}
const group = (): HTMLElement | null => screen.queryByRole('group', { name: 'Respuestas rápidas' })
const offered = (): string[] | null => group() && within(group()!).getAllByRole('button').map((b) => b.textContent!)
const YES = 'Sí, adelante', FIX = 'Arregla lo que ha fallado', TEST = 'Pasa las pruebas', TELL = 'Explícame lo que has cambiado'

it('a turn that ends offers what is usually answered', async () => {
  const hi = says('person', 'hazlo')
  const cases: [ChatMessage[], string[] | null, AgentState?][] = [
    [[hi, says('agent', 'Hecho.')], null],
    [[hi, says('agent', '¿Sigo? Lo dejo así.')], null],
    [[hi, says('agent', 'Listo.\n\n**«¿Sigo?»**\n')], [YES], 'needs-you'],
    [[hi, says('agent', '(¿Sigo?)')], [YES]],
    [[hi, did('Edit'), says('agent', 'Hecho.')], [TEST, TELL]],
    [[hi, did('Write', 'Read'), says('agent', 'Hecho.')], [TEST, TELL]],
    [[hi, did('Edit', 'Bash', 'Read'), says('agent', 'Hecho.')], [TELL]],
    [[hi, did('Bash', 'NotebookEdit'), says('agent', 'Hecho.')], [TEST, TELL]],
    [[hi, did(['Edit']), says('agent', 'No he podido.')], [FIX]],
    [[hi, did(['Bash'], 'Read'), says('agent', 'Visto.')], null],
    [[hi, did('MultiEdit', ['Read']), says('agent', '¿Lo arreglo?')], [YES, FIX, TEST]],
    // Only the last turn; an answer to a question does not start one.
    [[hi, did('Edit'), says('agent', 'Hecho.'), says('person', 'gracias'), says('agent', 'De nada.')], null],
    [[hi, did('Edit'), { ...says('person', 'Azul'), asked: '¿Color?' } as ChatMessage, says('agent', 'Hecho.')], [TEST, TELL]],
    // Not over.
    [[hi, did('Edit')], null, 'needs-you'],
    [[hi, says('agent', '¿Sigo?')], null, 'working'],
    [[hi, says('agent', '¿Sigo?')], null, 'paused'],
    [[], null]
  ]
  for (const [messages, expected, state] of cases) {
    await boot(messages, state)
    expect([messages.at(-1), state, offered()]).toEqual([messages.at(-1), state, expected])
    cleanup()
  }

  // Under what is new, not in its way.
  const { api, id } = await boot([hi, says('agent', '¿Sigo?')])
  const box = screen.getByRole('group', { name: 'Mensajes' })
  vi.spyOn(box, 'scrollHeight', 'get').mockReturnValue(900)
  act(() => void box.dispatchEvent(new Event('scroll')))
  act(() => api.pushChat(id, { messages: [says('agent', '¿Y esto?')] }))
  expect([screen.queryByRole('button', { name: 'Mensajes nuevos' }) !== null, offered()]).toEqual([true, null])
})

it('a suggestion is written and not sent', async () => {
  const { user, id } = await boot([says('person', 'hazlo'), did('Edit'), says('agent', '¿Sigo?')])
  const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Escribe al agente' })
  await user.click(screen.getByRole('button', { name: TELL }))
  expect([box.value, document.activeElement === box, box.selectionStart, box.selectionEnd, offered()]).toEqual([TELL, true, TELL.length, TELL.length, null])
  expect(window.atril.status.compose).not.toHaveBeenCalled()
  await user.clear(box)
  expect(offered()).toEqual([YES, TEST, TELL])
  act(() => setDraft(id, { files: [{ id: 1, name: 'a.png', path: '/a.png' }] }))
  expect(offered()).toBeNull()
  act(() => setDraft(id, { files: [] }))
  // Sent, it is on its way: nothing is offered to what has been answered.
  await user.click(screen.getByRole('button', { name: YES }))
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(window.atril.status.compose).toHaveBeenCalledExactlyOnceWith(id, YES)
  expect([box.value, offered()]).toEqual(['', null])
})
