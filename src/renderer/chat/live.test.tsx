// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage, QaLive, QaResult } from '../../preload/api'
import { Chat } from './Chat'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

const MESSAGES: ChatMessage[] = [{ kind: 'agent', id: 'a', at: '2026-12-26T10:01:00.000Z', text: 'Lo pruebo.' }]
let hidden = false
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.useFakeTimers({ shouldAdvanceTime: true })
})
afterEach(() => {
  hidden = false
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function open(first: QaLive | null) {
  const { qaApi } = mockApi({ workspaces: [workspace('w1', 'PF-1'), workspace('w2', 'PF-2')], chat: { w1: { messages: MESSAGES, more: false, cursor: '' }, w2: { messages: MESSAGES, more: false, cursor: '' } } })
  const live = vi.mocked(qaApi.live).mockResolvedValue(first)
  const chat = (id: string, shown = true) => (
    <Chat id={id} qa={{ pending: {}, setPending: () => undefined, onAll: () => undefined, onWork: () => undefined, shown }} doing={null} state="working" sent={[{ key: 1, text: 'y esto', at: Date.now() }]} onLanded={() => undefined} onTerminal={() => undefined} />
  )
  const r = render(chat('w1'))
  await screen.findByText('Lo pruebo.')
  await act(() => vi.advanceTimersByTimeAsync(0))
  return { qaApi, live, show: (id: string, shown?: boolean) => act(async () => r.rerender(chat(id, shown))) }
}
const card = (): HTMLElement | null => screen.queryByRole('region', { name: 'En directo' })
const src = (): string | null | undefined => card()?.querySelector('img')?.getAttribute('src')
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const CHROME: QaLive = { platform: 'chrome', run: '%1', held: false, src: 'data:1' }

it('the conversation shows the device under test', async () => {
  const s = await open({ platform: 'chrome', run: '%1', held: false })
  // Nothing to take yet.
  expect(card()!.textContent).toBe('En directoChromeArrancando…')
  expect(card()!.querySelector('img')).toBeNull()
  // After what is read, and before what is on its way.
  const before = (a: Node, b: Node): boolean => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  expect(before(screen.getByText('Lo pruebo.'), card()!) && before(card()!, screen.getByText('y esto'))).toBe(true)

  s.live.mockResolvedValue(CHROME)
  await later(950)
  expect(s.live).toHaveBeenCalledTimes(1)
  await later(100)
  expect(src()).toBe('data:1')
  expect(within(card()!).getByRole('img', { name: 'Lo que se ve ahora en Chrome' })).toBeTruthy()
  // With no picture, or no answer, the last one stays; and it is asked again.
  s.live.mockResolvedValue({ platform: 'chrome', run: '%1', held: false })
  await later(1000)
  s.live.mockRejectedValueOnce(new Error('x'))
  await later(1000)
  expect([src(), s.live.mock.calls.length]).toEqual(['data:1', 4])
  // Never two at once.
  let answer: (v: QaLive | null) => void = () => undefined
  s.live.mockImplementationOnce(() => new Promise((done) => (answer = done)))
  await later(9000)
  expect(s.live).toHaveBeenCalledTimes(5)
  s.live.mockResolvedValue(null)
  await act(async () => answer({ ...CHROME, src: 'data:2' }))
  expect(src()).toBe('data:2')
  // Not with the window hidden.
  hidden = true
  await later(5000)
  expect(s.live).toHaveBeenCalledTimes(5)
  hidden = false
  await later(1000)
  // It ended: the card goes, and it is asked less.
  expect([card(), s.live.mock.calls.length]).toEqual([null, 6])
  await later(4900)
  expect(s.live).toHaveBeenCalledTimes(6)
  s.live.mockResolvedValue({ platform: 'android', device: 'Pixel 8', run: '%2', held: false, src: 'data:3' })
  await later(200)
  expect(card()!.querySelector('header span')!.textContent).toBe('Android · Pixel 8')

  // Another QA of the same work does not show the screen of the one before.
  s.live.mockResolvedValue({ platform: 'android', device: 'Pixel 8', run: '%3', held: false })
  await later(1000)
  expect([src(), card()!.textContent]).toEqual([undefined, 'En directoAndroid · Pixel 8Arrancando…'])
  // A device that is called as its kind is said once.
  s.live.mockResolvedValue({ platform: 'ios', device: 'iPhone', run: '%4', held: false, src: 'data:5' })
  await later(1000)
  expect(card()!.querySelector('header span')!.textContent).toBe('iPhone')
  expect(within(card()!).queryByRole('button', { name: 'Abrir el simulador' })).toBeNull()

  // An answer that comes once it is out of sight is the last one.
  let slow: (v: QaLive | null) => void = () => undefined
  s.live.mockImplementationOnce(() => new Promise((done) => (slow = done)))
  await later(1000)
  await s.show('w1', false)
  s.live.mockClear()
  await act(async () => slow(CHROME))
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()

  // Another work has its own, also while its answer comes; one that is not on screen asks nothing.
  s.live.mockImplementation(() => new Promise(() => undefined))
  await s.show('w2')
  expect([card(), s.live.mock.lastCall]).toEqual([null, ['w2']])
  s.live.mockClear()
  await s.show('w2', false)
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()
  // Nor is the next question, already waiting for its time, ever asked.
  s.live.mockResolvedValue(CHROME)
  await s.show('w2')
  await later(100)
  s.live.mockClear()
  await s.show('w2', false)
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()
})

it('the person takes the device and gives it back', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const s = await open(CHROME)
  const button = (name: string) => within(card()!).getByRole('button', { name })
  const img = (): HTMLImageElement => card()!.querySelector('img')!
  const mark = (): unknown[] => [card()!.className, within(card()!).getByRole('status').textContent, within(card()!).queryByRole('textbox') !== null, img().className]
  expect(mark()).toEqual(['live', '', false, ''])
  await user.click(img())
  expect(s.qaApi.touch).not.toHaveBeenCalled()

  // Refused: it is said, nothing changes, and it goes with the next press.
  vi.mocked(s.qaApi.take).mockResolvedValueOnce({ error: 'No se pudo escribir en el QA' })
  await user.click(button('Tomar el control'))
  expect([within(card()!).getByRole('alert').textContent, ...mark()]).toEqual(['No se pudo escribir en el QA', 'live', '', false, ''])
  s.live.mockResolvedValue({ ...CHROME, held: true })
  let answer: (r: QaResult) => void = () => undefined
  vi.mocked(s.qaApi.take).mockImplementationOnce(() => new Promise((done) => (answer = done)))
  await user.click(button('Tomar el control'))
  expect(within(card()!).queryByRole('alert')).toBeNull()
  expect(button('Tomar el control').getAttribute('aria-disabled')).toBe('true')
  await user.click(button('Tomar el control'))
  expect(s.qaApi.take).toHaveBeenCalledTimes(2)
  await act(async () => answer({ ok: true }))
  expect(s.qaApi.take).toHaveBeenCalledTimes(2)
  expect(img().getAttribute('draggable')).toBe('false')
  expect(mark()).toEqual(['live mine', 'Lo llevas tú. Claude verá lo que dejes en la pantalla.', true, 'hand'])
  expect(button('Devolvérselo a Claude').getAttribute('aria-disabled')).toBe('false')

  img().getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect
  await user.pointer({ target: img(), coords: { clientX: 200, clientY: 200 }, keys: '[MouseLeft]' })
  const box = within(card()!).getByRole<HTMLInputElement>('textbox', { name: 'Escribir en la pantalla' })
  expect([box.placeholder, button('Subir').title, button('Bajar').title]).toEqual(['Pulsa en la imagen, o escribe aquí y dale a Intro', 'Subir', 'Bajar'])
  await user.type(box, 'hola{Enter}')
  expect(box.value).toBe('')
  await user.type(box, '{Enter}')
  // What could not be written stays to be tried again.
  vi.mocked(s.qaApi.touch).mockRejectedValueOnce(new Error('roto'))
  await user.type(box, 'ñ{Enter}')
  expect([box.value, within(card()!).getByRole('alert').textContent]).toEqual(['ñ', 'Error: roto'])
  await user.click(button('Subir'))
  await user.click(button('Bajar'))
  expect(within(card()!).queryByRole('alert')).toBeNull()
  expect(vi.mocked(s.qaApi.touch).mock.calls).toEqual([{ press: [0.25, 0.75] }, { write: 'hola' }, { enter: true }, { write: 'ñ' }, { scroll: 'up' }, { scroll: 'down' }].map((a) => ['w1', a]))

  // It is never the page's own form.
  await act(async () => expect(fireEvent.submit(box.form!)).toBe(false))

  // What is done while something is on its way waits its turn, and nothing written is lost.
  vi.mocked(s.qaApi.touch).mockClear()
  let done: (r: QaResult) => void = () => undefined
  vi.mocked(s.qaApi.touch).mockImplementationOnce(() => new Promise((ok) => (done = ok)))
  await user.clear(box)
  await user.type(box, 'uno{Enter}dos{Enter}tr')
  await user.click(button('Bajar'))
  expect([vi.mocked(s.qaApi.touch).mock.calls.length, box.value]).toEqual([1, 'tr'])
  await act(async () => done({ error: 'no' }))
  await later(0)
  expect(vi.mocked(s.qaApi.touch).mock.calls.map((c) => c[1])).toEqual([{ write: 'uno' }, { write: 'dos' }, { scroll: 'down' }])
  expect(box.value).toBe('unotr')

  s.live.mockResolvedValue(CHROME)
  await user.click(button('Devolvérselo a Claude'))
  expect(s.qaApi.give).toHaveBeenCalledExactlyOnceWith('w1')
  expect(mark()).toEqual(['live', '', false, ''])

  // An iPhone is pressed in its own window.
  s.live.mockResolvedValue({ platform: 'ios', device: 'iPhone 17', run: '%2', held: true, src: 'data:4' })
  await later(1000)
  expect(mark()).toEqual(['live mine', 'Lo llevas tú. Claude verá lo que dejes en la pantalla.', false, ''])
  expect(within(card()!).getByText('Un iPhone solo se puede tocar en su propia ventana: busca «iPhone 17».')).toBeTruthy()
  vi.mocked(s.qaApi.touch).mockClear()
  await user.click(img())
  expect(s.qaApi.touch).not.toHaveBeenCalled()
  await user.click(button('Abrir el simulador'))
  expect(s.qaApi.simulator).toHaveBeenCalledExactlyOnceWith('w1')
})
