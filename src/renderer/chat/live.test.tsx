// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatMessage, QaLive, QaResult, QaScreen } from '../../preload/api'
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

/** A QA on one device. */
const one = ({ run, held, ...screen }: { run: string; held: boolean } & QaScreen): QaLive => ({ run, since: 1, held, screens: [screen] })
async function open(first: QaLive | null) {
  const { qaApi } = mockApi({ workspaces: [workspace('w1', 'PF-1'), workspace('w2', 'PF-2')], chat: { w1: { messages: MESSAGES, more: false, cursor: '' }, w2: { messages: MESSAGES, more: false, cursor: '' } } })
  const live = vi.mocked(qaApi.live).mockResolvedValue(first)
  const chat = (id: string, shown = true) => (
    <Chat id={id} qa={{ pending: {}, setPending: () => undefined, onAll: () => undefined, onWork: () => undefined, shown }} doing={null} state="working" sent={[{ key: 1, text: 'y esto', at: Date.now() }]} onLanded={() => undefined} onTerminal={() => undefined} />
  )
  const r = render(chat('w1'))
  await act(() => vi.advanceTimersByTimeAsync(0))
  screen.getByText('Lo pruebo.')
  return { qaApi, live, show: (id: string, shown?: boolean) => act(async () => r.rerender(chat(id, shown))) }
}
const card = (): HTMLElement | null => screen.queryByRole('region', { name: 'En directo' })
const src = (): string | null | undefined => card()?.querySelector('img')?.getAttribute('src')
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const CHROME = { platform: 'chrome', run: '%1', held: false, src: 'data:1' } as const

it('the conversation shows the device under test', async () => {
  // The clock only goes when told: on a loaded Mac it asked once more by itself.
  vi.setTimerTickMode('manual')
  const s = await open(one({ platform: 'chrome', run: '%1', held: false }))
  // Nothing to take yet.
  expect(card()!.textContent).toBe('En directoChromeArrancando…')
  expect(within(card()!).queryByRole('tabpanel')).toBeNull()
  expect(card()!.querySelector('img')).toBeNull()
  // After what is read, and before what is on its way.
  const before = (a: Node, b: Node): boolean => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  expect(before(screen.getByText('Lo pruebo.'), card()!) && before(card()!, screen.getByText('y esto'))).toBe(true)

  s.live.mockResolvedValue(one(CHROME))
  await later(999)
  expect(s.live).toHaveBeenCalledTimes(1)
  await later(1)
  expect(src()).toBe('data:1')
  expect(within(card()!).getByRole('img', { name: 'Lo que se ve ahora en Chrome' })).toBeTruthy()
  // With no picture, or no answer, the last one stays; and it is asked again.
  s.live.mockResolvedValue(one({ platform: 'chrome', run: '%1', held: false }))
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
  await act(async () => answer(one({ ...CHROME, src: 'data:2' })))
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
  s.live.mockResolvedValue(one({ platform: 'android', device: 'Pixel 8', run: '%2', held: false, src: 'data:3' }))
  await later(200)
  expect(card()!.querySelector('header span')!.textContent).toBe('Android · Pixel 8')

  // Another QA of the same work does not show the screen of the one before.
  s.live.mockResolvedValue(one({ platform: 'android', device: 'Pixel 8', run: '%3', held: false }))
  await later(1000)
  expect([src(), card()!.textContent]).toEqual([undefined, 'En directoAndroid · Pixel 8Arrancando…'])
  // A device that is called as its kind is said once.
  s.live.mockResolvedValue(one({ platform: 'ios', device: 'iPhone', run: '%4', held: false, src: 'data:5' }))
  await later(1000)
  expect(card()!.querySelector('header span')!.textContent).toBe('iPhone')
  expect(within(card()!).queryByRole('button', { name: 'Abrir el simulador' })).toBeNull()

  // An answer that comes once it is out of sight is the last one.
  let slow: (v: QaLive | null) => void = () => undefined
  s.live.mockImplementationOnce(() => new Promise((done) => (slow = done)))
  await later(1000)
  await s.show('w1', false)
  s.live.mockClear()
  await act(async () => slow(one(CHROME)))
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()

  // Another work has its own, also while its answer comes; one that is not on screen asks nothing.
  s.live.mockImplementation(() => new Promise(() => undefined))
  await s.show('w2')
  expect([card(), s.live.mock.lastCall]).toEqual([null, ['w2', undefined]])
  s.live.mockClear()
  await s.show('w2', false)
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()
  // Nor is the next question, already waiting for its time, ever asked.
  s.live.mockResolvedValue(one(CHROME))
  await s.show('w2')
  await later(100)
  s.live.mockClear()
  await s.show('w2', false)
  await later(9000)
  expect(s.live).not.toHaveBeenCalled()
})

it('the person takes the device and gives it back', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const s = await open(one(CHROME))
  const button = (name: string) => within(card()!).getByRole('button', { name })
  const img = (): HTMLImageElement => card()!.querySelector('img')!
  const mark = (): unknown[] => [card()!.className, within(card()!).getByRole('status').textContent, within(card()!).queryByRole('textbox') !== null, img().className]
  expect(mark()).toEqual(['on-air', '', false, ''])
  await user.click(img())
  expect(s.qaApi.touch).not.toHaveBeenCalled()

  // Refused: it is said, nothing changes, and it goes with the next press.
  vi.mocked(s.qaApi.take).mockResolvedValueOnce({ error: 'No se pudo escribir en el QA' })
  await user.click(button('Tomar el control'))
  await later(0)
  expect([within(card()!).getByRole('alert').textContent, ...mark()]).toEqual(['No se pudo escribir en el QA', 'on-air', '', false, ''])
  s.live.mockResolvedValue(one({ ...CHROME, held: true }))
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
  expect(mark()).toEqual(['on-air mine', 'Lo llevas tú. Claude verá lo que dejes en la pantalla.', true, 'hand'])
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
  expect(vi.mocked(s.qaApi.touch).mock.calls).toEqual([{ press: [0.25, 0.75] }, { write: 'hola' }, { enter: true }, { write: 'ñ' }, { scroll: 'up' }, { scroll: 'down' }].map((a) => ['w1', 'chrome', a]))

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
  expect(vi.mocked(s.qaApi.touch).mock.calls.map((c) => c[2])).toEqual([{ write: 'uno' }, { write: 'dos' }, { scroll: 'down' }])
  expect(box.value).toBe('unotr')

  s.live.mockResolvedValue(one(CHROME))
  await user.click(button('Devolvérselo a Claude'))
  await later(0)
  expect(s.qaApi.give).toHaveBeenCalledExactlyOnceWith('w1')
  expect(mark()).toEqual(['on-air', '', false, ''])

  // An iPhone is pressed in its own window.
  s.live.mockResolvedValue(one({ platform: 'ios', device: 'iPhone 17', run: '%2', held: true, src: 'data:4' }))
  await later(1000)
  expect(mark()).toEqual(['on-air mine', 'Lo llevas tú. Claude verá lo que dejes en la pantalla.', false, ''])
  expect(within(card()!).getByText('Un iPhone solo se puede tocar en su propia ventana: busca «iPhone 17».')).toBeTruthy()
  vi.mocked(s.qaApi.touch).mockClear()
  await user.click(img())
  expect(s.qaApi.touch).not.toHaveBeenCalled()
  await user.click(button('Abrir el simulador'))
  expect(s.qaApi.simulator).toHaveBeenCalledExactlyOnceWith('w1')
})

it('the three devices are seen side by side and used one at a time', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const [web, and, ios]: QaScreen[] = [{ platform: 'chrome' }, { platform: 'android', device: 'Pixel 8' }, { platform: 'ios', device: 'iPhone 17' }]
  const s = await open({ run: '%1', since: 1, held: false, screens: [web!, and!, ios!] })
  const names = () => within(card()!).getAllByRole('figure').map((x) => x.textContent)
  const tab = (name: string) => within(card()!).getByRole('tab', { name })
  const shown = () => within(card()!).queryAllByRole('img').map((x) => x.getAttribute('src'))
  const button = (name: string) => within(card()!).queryByRole('button', { name })
  expect(within(card()!).getAllByRole('tab').map((x) => [x.textContent, x.getAttribute('aria-selected'), x.tabIndex])).toEqual([['Chrome', 'false', -1], ['Android', 'false', -1], ['iPhone', 'false', -1], ['Los tres', 'true', 0]])
  expect(names()).toEqual(['Arrancando…Chrome', 'Arrancando…Android · Pixel 8', 'Arrancando…iPhone · iPhone 17'])
  expect(button('Tomar el control')).toBeNull()

  // One is enough to take them; each keeps its last.
  s.live.mockResolvedValue({ run: '%1', since: 1, held: false, screens: [web!, { ...and!, src: 'data:a' }, ios!] })
  await later(1000)
  expect([shown(), button('Tomar el control') !== null]).toEqual([['data:a'], true])
  s.live.mockResolvedValue({ run: '%1', since: 1, held: false, screens: [{ ...web!, src: 'data:w' }, and!, { ...ios!, src: 'data:i' }] })
  await later(1000)
  expect(shown()).toEqual(['data:w', 'data:a', 'data:i'])

  // One alone: only that one is asked for, at once.
  s.live.mockResolvedValue({ run: '%1', since: 1, held: false, screens: [web!, { ...and!, src: 'data:a2' }, ios!] })
  expect(within(card()!).getByRole('tablist', { name: 'Dispositivos' })).toBeTruthy()
  expect(within(card()!).getByRole('tabpanel', { name: 'Los tres' })).toBeTruthy()
  tab('Los tres').focus()
  // It does not scroll the conversation.
  expect(fireEvent.keyDown(tab('Los tres'), { key: 'ArrowLeft' })).toBe(false)
  expect(document.activeElement).toBe(tab('iPhone'))
  await user.keyboard('{ArrowLeft}')
  expect([document.activeElement, s.live.mock.lastCall]).toEqual([tab('Android'), ['w1', 'android']])
  await later(0)
  expect([shown(), within(card()!).queryByRole('figure')]).toEqual([['data:a2'], null])
  expect(within(card()!).getByRole('tabpanel', { name: 'Android' })).toBeTruthy()
  await user.keyboard('{ArrowRight}{ArrowRight}')
  expect([shown(), s.live.mock.lastCall]).toEqual([['data:w', 'data:a2', 'data:i'], ['w1', undefined]])
  await user.keyboard('{ArrowRight}a')
  expect(document.activeElement).toBe(tab('Chrome'))
  await user.click(tab('Los tres'))

  // Held: a press goes to its own, and the box to the last one pressed that can be written on.
  s.live.mockResolvedValue({ run: '%1', since: 1, held: true, screens: [web!, and!, ios!] })
  await user.click(button('Tomar el control')!)
  await later(0)
  const box = () => within(card()!).queryByRole<HTMLInputElement>('textbox')
  const press = async (n: number): Promise<void> => {
    const img = within(card()!).getAllByRole('img')[n]!
    img.getBoundingClientRect = () => ({ left: 0, top: 0, width: 10, height: 20 }) as DOMRect
    await user.pointer({ target: img, coords: { clientX: 5, clientY: 5 }, keys: '[MouseLeft]' })
  }
  expect([box()!.placeholder, box()!.getAttribute('aria-label')]).toEqual(['Escribir en Chrome', 'Escribir en Chrome'])
  // Said also while there is something written.
  const where = () => card()!.querySelector('form label')?.firstChild!.textContent
  await user.type(box()!, 'a')
  expect(where()).toBe('Chrome')
  await user.type(box()!, '{Enter}')
  await press(1)
  expect([box()!.placeholder, where()]).toEqual(['Escribir en Android', 'Android'])
  await press(2)
  await user.type(box()!, 'b{Enter}')
  await user.click(button('Bajar')!)
  expect(vi.mocked(s.qaApi.touch).mock.calls).toEqual([['w1', 'chrome', { write: 'a' }], ['w1', 'android', { press: [0.5, 0.25] }], ['w1', 'android', { write: 'b' }], ['w1', 'android', { scroll: 'down' }]])
  expect(button('Abrir el simulador')).not.toBeNull()

  // With one shown, it is the one.
  await user.click(tab('Chrome'))
  expect(where()).toBeUndefined()
  await user.type(box()!, '{Enter}')
  expect([vi.mocked(s.qaApi.touch).mock.lastCall, box()!.placeholder, button('Abrir el simulador')]).toEqual([['w1', 'chrome', { enter: true }], 'Pulsa en la imagen, o escribe aquí y dale a Intro', null])
  await user.click(tab('iPhone'))
  expect([box(), button('Abrir el simulador') !== null]).toEqual([null, true])

  // The next QA has two, and none of the pictures of this one; the tab that is gone is not kept.
  s.live.mockResolvedValue({ run: '%2', since: 1, held: false, screens: [and!, web!] })
  await later(1000)
  expect([shown(), tab('Los dos').getAttribute('aria-selected')]).toEqual([[], 'true'])
  await later(1000)
  expect(s.live.mock.lastCall).toEqual(['w1', undefined])
})
