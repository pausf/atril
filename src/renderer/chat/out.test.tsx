// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { ChatMessage, MrReply, OutPlaces } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const ANSWER = '# Hecho\n\n**ya**'
const at = '2026-12-26T10:00:00.000Z'
let n = 0
async function boot(places: OutPlaces | 'no answer' = {}, text = ANSWER, twice = false) {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  const [id, other] = [`w${++n}`, `w${++n}`]
  const messages: ChatMessage[] = [{ kind: 'person', id: 'p', at, text: 'hazlo' }, { kind: 'agent', id: 'a', at, text }, ...(twice ? [{ kind: 'person' as const, id: 'p2', at, text: 'otra' }, { kind: 'agent' as const, id: 'a2', at, text }] : [])]
  const { chat } = mockApi({ workspaces: [workspace(id, 'PF-1'), workspace(other, 'PF-2')], states: { [id]: 'done', [other]: 'done' }, chat: { [id]: { messages, more: false, cursor: '' }, [other]: { messages, more: false, cursor: '' } } })
  vi.mocked(chat.places).mockImplementation(async (w) => {
    if (places === 'no answer') throw new Error(places)
    return w === id ? places : {}
  })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findAllByRole('button', { name: 'Compartir' })
  return { user, chat, id }
}
const button = (name: string): HTMLButtonElement => screen.getByRole<HTMLButtonElement>('button', { name })
/** What the message's buttons say of their last press. */
const last = (): string | null => button('Compartir').closest('.ch-acts')!.querySelector('[role="status"]')!.textContent
const said = (words: string): Promise<unknown> => waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain(words))

it('a message is shared, or copied as a picture', async () => {
  const { user, chat } = await boot()
  // Only the agent's, and nowhere to post it.
  expect(screen.getAllByRole('button', { name: 'Copiar como imagen' })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: 'Publicar…' })).toBeNull()

  vi.spyOn(button('Compartir'), 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 26, 24))
  for (const name of ['Copiar como imagen', 'Compartir']) expect([button(name).title, button(name).getAttribute('aria-label')]).toEqual([name, name])
  await user.click(button('Compartir'))
  await act(async () => undefined)
  expect(last()).toBe('')
  expect(vi.mocked(chat.share).mock.calls).toEqual([[ANSWER, { x: 10, y: 20, width: 26, height: 24 }]])
  vi.mocked(chat.share).mockResolvedValueOnce(false)
  await user.click(button('Compartir'))
  await said('No se ha podido compartir')
  await user.click(screen.getAllByRole('button', { name: 'Copiar el mensaje' }).at(-1)!)
  await said('Copiado')
  vi.mocked(chat.share).mockRejectedValueOnce(new Error('x'))
  await user.click(button('Compartir'))
  await said('No se ha podido compartir')

  const md = button('Copiar como imagen').closest('.ch-acts')!.previousElementSibling as HTMLElement
  const seen = vi.fn()
  md.scrollIntoView = seen
  const rect = vi.spyOn(md, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 500, 300))
  vi.spyOn(md.closest('.ch-box')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(90, 100, 600, 450))
  let marked = false
  vi.mocked(chat.picture).mockImplementation(async () => {
    marked = md.classList.contains('ch-pic')
    return true
  })
  await user.click(button('Copiar como imagen'))
  await said('Copiado')
  expect([seen.mock.calls, vi.mocked(chat.picture).mock.lastCall, marked, md.classList.contains('ch-pic')]).toEqual([[[{ block: 'nearest' }]], [{ x: 92, y: 192, width: 516, height: 316 }], true, false])
  // It fits by a hair, on both sides; then not by the top, nor by the bottom.
  const part = 'Copiado: solo lo que cabe en pantalla'
  for (const [y, height, words] of [[99, 452, 'Copiado'], [98, 300, part], [200, 352, part]] as const) {
    vi.mocked(chat.picture).mockResolvedValueOnce(false)
    await user.click(button('Copiar como imagen'))
    await said('No se ha copiado')
    rect.mockReturnValue(new DOMRect(100, y, 500, height))
    await user.click(button('Copiar como imagen'))
    await said(words)
  }
  // Taller than the conversation: only its part, and never what is above or below.
  rect.mockReturnValue(new DOMRect(100, 50, 500, 900))
  await user.click(button('Copiar como imagen'))
  await waitFor(() => expect(vi.mocked(chat.picture).mock.lastCall).toEqual([{ x: 92, y: 100, width: 516, height: 450 }]))
  await said(part)
  vi.mocked(chat.picture).mockResolvedValueOnce(false)
  await user.click(button('Copiar como imagen'))
  await said('No se ha copiado')
  vi.mocked(chat.picture).mockResolvedValueOnce(true)
  await user.click(button('Copiar como imagen'))
  await said('Copiado: solo lo que cabe en pantalla')
  vi.mocked(chat.picture).mockRejectedValueOnce(new Error('x'))
  await user.click(button('Copiar como imagen'))
  await said('No se ha copiado')
  expect(md.classList.contains('ch-pic')).toBe(false)
})

it('a message too long is not shared', async () => {
  await boot({}, 'a'.repeat(100_001))
  expect([button('Compartir').disabled, button('Compartir').title]).toEqual([true, 'Es demasiado largo para compartirlo'])
  cleanup()
  await boot({}, 'a'.repeat(100_000))
  expect([button('Compartir').disabled, button('Compartir').title]).toEqual([false, 'Compartir'])
})

it('a message is posted where the person says', async () => {
  const url = 'https://gitlab.com/acme/shop/-/merge_requests/44'
  const { user, chat, id } = await boot({ task: 'WEB-7', mr: { url, ref: '!44' } })
  const box = (): HTMLElement | null => screen.queryByRole('group', { name: 'Publicar este mensaje' })
  const words = (): HTMLTextAreaElement => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Lo que se va a publicar' })
  const reply = vi.mocked(window.atril.mr.reply)
  const names = (): (string | null)[] => within(box()!).getAllByRole('button').map((b) => b.textContent)
  await user.click(await screen.findByRole('button', { name: 'Publicar…' }))
  expect([button('Publicar…').title, button('Publicar…').getAttribute('aria-label')]).toEqual(['Publicar…', 'Publicar…'])
  expect([words().value, document.activeElement === words(), button('Publicar…').getAttribute('aria-expanded')]).toEqual([ANSWER, true, 'true'])
  expect(names()).toEqual(['Cancelar', 'Publicar en WEB-7', 'Publicar en la MR !44'])

  // Three ways to close it, and none loses the words.
  await user.type(words(), ' y más')
  // The Esc is its own: nothing else of the window hears it.
  const heard = vi.fn()
  document.addEventListener('keydown', heard)
  await user.keyboard('{Escape}')
  document.removeEventListener('keydown', heard)
  expect(heard).not.toHaveBeenCalled()
  expect([box(), document.activeElement === button('Publicar…'), button('Publicar…').getAttribute('aria-expanded')]).toEqual([null, true, 'false'])
  await user.click(button('Publicar…'))
  expect(words().value).toBe(`${ANSWER} y más`)
  await user.click(button('Publicar…'))
  expect(box()).toBeNull()
  await user.click(button('Publicar…'))
  await user.click(button('Cancelar'))
  expect([box(), document.activeElement === button('Publicar…')]).toEqual([null, true])
  await user.click(button('Publicar…'))
  await user.clear(words())
  await user.type(words(), ' ')
  expect([button('Publicar en WEB-7').disabled, button('Publicar en la MR !44').disabled]).toEqual([true, true])
  await user.type(words(), 'Listo')
  expect([vi.mocked(chat.toTask).mock.calls, reply.mock.calls]).toEqual([[], []])

  // It fails with a way out, and the same press again.
  vi.mocked(chat.toTask).mockResolvedValueOnce({ error: 'Jira está fallando ahora mismo.', detail: 'HTTP 500', fix: 'retry' })
  await user.click(button('Publicar en WEB-7'))
  const alert = await screen.findByRole('alert')
  expect([alert.textContent, words().value]).toEqual([expect.stringContaining('Jira está fallando ahora mismo.Tu texto sigue aquí.'), ' Listo'])
  let done: (r: { key: string }) => void = () => undefined
  vi.mocked(chat.toTask).mockImplementationOnce(() => new Promise((ok) => (done = ok)))
  await user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
  expect([screen.queryByRole('alert'), words().readOnly, button('Publicar en WEB-7').disabled, button('Publicar en la MR !44').disabled]).toEqual([null, true, true, true])
  await act(async () => done({ key: 'WEB-7' }))
  await said('Publicado en WEB-7')
  expect([box(), vi.mocked(chat.toTask).mock.lastCall, document.activeElement === button('Publicar…')]).toEqual([null, [id, ' Listo'], true])

  // Posted, it starts again from the message.
  await user.click(button('Publicar…'))
  expect(words().value).toBe(ANSWER)
  reply.mockRejectedValueOnce(new Error('sin red'))
  await user.click(button('Publicar en la MR !44'))
  expect((await screen.findByRole('alert')).textContent).toContain('No se ha publicado.Tu texto sigue aquí.')
  expect((await screen.findByRole('alert')).textContent).toContain('sin red')
  expect([words().readOnly, button('Publicar en WEB-7').disabled]).toEqual([false, false])
  reply.mockResolvedValueOnce({ comment: {} } as MrReply)
  await user.click(button('Publicar en la MR !44'))
  await said('Publicado en la MR !44')
  expect(reply.mock.lastCall).toEqual([url, 'general', ANSWER])

  // Another work has its own places.
  await user.click(screen.getByRole('button', { name: /^PF-2/ }))
  await waitFor(() => expect(vi.mocked(chat.places).mock.lastCall![0]).not.toBe(id))
  expect(screen.queryByRole('button', { name: 'Publicar…' })).toBeNull()
})

it('what is being posted is posted once, with the words on screen', async () => {
  const url = 'https://gitlab.com/acme/shop/-/merge_requests/44'
  const { user, chat, id } = await boot({ task: 'WEB-7', mr: { url, ref: '!44' } })
  const box = (): HTMLElement | null => screen.queryByRole('group', { name: 'Publicar este mensaje' })
  const words = (): HTMLTextAreaElement => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Lo que se va a publicar' })
  const reply = vi.mocked(window.atril.mr.reply)
  await user.click(await screen.findByRole('button', { name: 'Publicar…' }))

  // Changed after it failed: the new words go, to the same place.
  vi.mocked(chat.toTask).mockResolvedValue({ error: 'Jira está fallando ahora mismo.', fix: 'retry' })
  await user.click(button('Publicar en WEB-7'))
  await screen.findByRole('alert')
  await user.clear(words())
  await user.type(words(), ' ')
  await user.click(button('Volver a comprobar'))
  expect(chat.toTask).toHaveBeenCalledTimes(1)
  await user.clear(words())
  await user.type(words(), 'corregido')
  await user.click(button('Volver a comprobar'))
  await waitFor(() => expect(vi.mocked(chat.toTask).mock.calls).toEqual([[id, ANSWER], [id, 'corregido']]))
  // Closed, what failed is not told again.
  await screen.findByRole('alert')
  await user.click(button('Cancelar'))
  await user.click(button('Publicar…'))
  expect([screen.queryByRole('alert'), words().value]).toEqual([null, 'corregido'])

  // While it goes nothing closes it, and the keyboard stays in it.
  let answer: (r: MrReply | { error: string }) => void = () => undefined
  reply.mockImplementation(() => new Promise((ok) => (answer = ok)))
  await user.click(button('Publicar en la MR !44'))
  expect([document.activeElement === words(), button('Cancelar').disabled]).toEqual([true, true])
  await user.keyboard('{Escape}')
  expect(box()).not.toBeNull()
  await user.click(button('Publicar…'))
  expect(box()).not.toBeNull()

  // Nor going to another work and back: it is still going, and what goes wrong is told.
  const there = async (): Promise<void> => {
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    await waitFor(() => expect(box()).toBeNull())
  }
  const back = async (): Promise<void> => {
    await user.click(screen.getByRole('button', { name: /^PF-1/ }))
    await screen.findByRole('button', { name: 'Publicar…' })
  }
  await there()
  await back()
  expect([words().value, words().readOnly, button('Publicar en la MR !44').disabled]).toEqual(['corregido', true, true])
  await there()
  await act(async () => answer({ error: 'GitLab está fallando ahora mismo.' }))
  await back()
  // Nothing to unfold where nothing more is known.
  expect((await screen.findByRole('alert')).textContent).toBe('GitLab está fallando ahora mismo.Tu texto sigue aquí.Volver a comprobar')
  expect(words().value).toBe('corregido')
  await user.click(button('Volver a comprobar'))
  await there()
  await back()
  await act(async () => answer({ comment: {} } as MrReply))
  await said('Publicado en la MR !44')
  expect([box(), reply.mock.calls]).toEqual([null, [[url, 'general', 'corregido'], [url, 'general', 'corregido']]])
})

it('two messages that say the same have each their own words', async () => {
  const { user } = await boot({ task: 'WEB-7' }, ANSWER, true)
  const [one, two] = await screen.findAllByRole('button', { name: 'Publicar…' })
  await user.click(one!)
  await user.type(screen.getByRole('textbox', { name: 'Lo que se va a publicar' }), ' uno')
  await user.click(one!)
  await user.click(two!)
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Lo que se va a publicar' }).value).toBe(ANSWER)
})

it('only the places there are, and Settings when Jira is not connected', async () => {
  const { user, chat } = await boot({ task: 'WEB-7' })
  await user.click(await screen.findByRole('button', { name: 'Publicar…' }))
  expect(within(screen.getByRole('group', { name: 'Publicar este mensaje' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Publicar en WEB-7'])
  vi.mocked(chat.toTask).mockResolvedValueOnce({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
  await user.click(button('Publicar en WEB-7'))
  await user.click(await screen.findByRole('button', { name: 'Abrir Ajustes' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
  cleanup()
  const second = await boot({ mr: { url: 'https://github.com/acme/shop/pull/1', ref: '#1' } })
  await second.user.click(await screen.findByRole('button', { name: 'Publicar…' }))
  expect(within(screen.getByRole('group', { name: 'Publicar este mensaje' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Publicar en la MR #1'])
  cleanup()
  // Main did not answer: no way there.
  const third = await boot('no answer')
  expect(third.chat.places).toHaveBeenCalled()
  await act(async () => undefined)
  expect(screen.queryByRole('button', { name: 'Publicar…' })).toBeNull()
})
