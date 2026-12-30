// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaLive, QaPointed } from '../../preload/api'
import { Composer } from '../components/Composer'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Chat } from './Chat'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const CHROME: QaLive['screens'][0] = { platform: 'chrome', src: 'data:1' }
const PAY = { path: '/cart', selector: '#pay', tag: 'button', words: 'Pagar', w: 64, h: 22 }
/** Each test its own work: what a box holds outlives the window. */
async function open(id: string, live: QaLive) {
  const { qaApi } = mockApi({ workspaces: [workspace(id, 'PF-1')], chat: { [id]: { messages: [{ kind: 'agent', id: 'a', at: '2026-12-26T10:01:00.000Z', text: 'Lo pruebo.' }], more: false, cursor: '' } } })
  vi.mocked(qaApi.live).mockResolvedValue(live)
  const view = (takes: boolean) => (
    <>
      <Chat id={id} takes={takes} qa={{ pending: {}, setPending: () => undefined, onAll: () => undefined, onWork: () => undefined, shown: true }} doing={null} state="working" sent={[]} onLanded={() => undefined} onTerminal={() => undefined} />
      <Composer workspaceId={id} folder="/w" stopped={false} onSending={() => () => undefined} />
    </>
  )
  const user = userEvent.setup()
  const r = render(view(true))
  const card = within(await screen.findByRole('region', { name: 'En directo' }))
  const pressed = async (img: HTMLElement): Promise<void> => {
    img.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    await user.click(img)
  }
  const press = (img: HTMLElement, x: number, y: number): void => {
    img.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    fireEvent.click(img, { clientX: x, clientY: y })
  }
  return { user, pressed, close: r.unmount, qaApi, card, press, aim: () => card.getByRole('button', { name: 'Señalar' }), box: () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Escribe al agente' }), takes: (on: boolean) => r.rerender(view(on)) }
}
const says = 'Pulsa en la imagen lo que quieras cambiar'

it('a point of the screen is pressed to be told and not used', async () => {
  const s = await open('p1', { run: '%1', since: 1, held: true, screens: [CHROME, { platform: 'ios', device: 'iPhone 17', src: 'data:2' }] })
  expect([s.aim().getAttribute('aria-pressed'), s.card.queryByText(says)]).toEqual(['false', null])
  await s.user.click(s.aim())
  expect([s.aim().getAttribute('aria-pressed'), s.card.queryByText(says) !== null, screen.getByRole('region', { name: 'En directo' }).className]).toEqual(['true', true, 'on-air mine aim'])
  await s.user.keyboard('x')
  expect(s.aim().getAttribute('aria-pressed')).toBe('true')
  let answer!: (r: QaPointed) => void
  const point = vi.mocked(s.qaApi.point).mockImplementation(() => new Promise((ok) => (answer = ok)))
  const [chrome, phone] = s.card.getAllByRole('img') as [HTMLElement, HTMLElement]
  // An iPhone too; one at a time; and never to the device, whoever has it.
  s.press(phone, 50, 90)
  s.press(chrome, 50, 90)
  expect(point.mock.calls).toEqual([['p1', 'ios', [0.25, 0.9]]])
  // An error leaves it on, to try again.
  await act(async () => answer({ error: 'No se ha podido señalar eso' }))
  expect([s.card.getByRole('alert').textContent, s.aim().getAttribute('aria-pressed'), s.box().value]).toEqual(['No se ha podido señalar eso', 'true', ''])
  await s.pressed(chrome)
  expect([point.mock.calls.length, s.card.queryByRole('alert')]).toEqual([2, null])
  // Left before the answer: it is dropped, also if it is on again.
  await s.user.keyboard('{Escape}')
  expect([s.aim().getAttribute('aria-pressed'), s.card.queryByText(says), screen.getByRole('region', { name: 'En directo' }).className]).toEqual(['false', null, 'on-air mine'])
  await s.user.click(s.aim())
  await act(async () => answer({ picture: '/given/1.png', place: PAY }))
  expect([s.box().value, s.aim().getAttribute('aria-pressed')]).toEqual(['', 'true'])
  point.mockRejectedValueOnce(new Error('x'))
  s.press(chrome, 0, 0)
  expect((await s.card.findByRole('alert')).textContent).toBe('No se ha podido señalar eso')
  await s.user.click(s.aim())
  expect([s.aim().getAttribute('aria-pressed'), s.card.queryByRole('alert')]).toEqual(['false', null])
  expect(s.qaApi.touch).not.toHaveBeenCalled()
  // Off, a press is again the device's; the box of the card still writes where it did.
  expect(s.card.getByPlaceholderText('Escribir en Chrome')).toBeTruthy()
  s.press(chrome, 0, 0)
  await vi.waitFor(() => expect(s.qaApi.touch).toHaveBeenCalledWith('p1', 'chrome', { press: [0, 0] }))
  // While the box takes no files there is nowhere to put it.
  await s.user.click(s.aim())
  s.takes(false)
  expect([s.card.queryByRole('button', { name: 'Señalar' }), s.card.queryByText(says)]).toEqual([null, null])
  // Once it takes them again it is off, and what was asked before is dropped.
  s.takes(true)
  expect(s.aim().getAttribute('aria-pressed')).toBe('false')
  await s.user.click(s.aim())
  s.press(chrome, 0, 0)
  s.takes(false)
  await act(async () => answer({ picture: '/given/2.png', place: PAY }))
  expect(s.box().value).toBe('')
  // With nothing pointed at, what the device refused stays said.
  s.takes(true)
  vi.mocked(s.qaApi.touch).mockResolvedValueOnce({ error: 'No se ha podido hacer' })
  s.press(chrome, 0, 0)
  await s.card.findByRole('alert')
  s.takes(false)
  expect(s.card.getByRole('alert').textContent).toBe('No se ha podido hacer')
})

it('one picture is enough to point at', async () => {
  const s = await open('p5', { run: '%1', since: 1, held: false, screens: [CHROME, { platform: 'ios', device: 'iPhone 17' }] })
  expect(s.aim()).toBeTruthy()
})

it('an answer that comes once the work is left is dropped', async () => {
  const s = await open('p4', { run: '%1', since: 1, held: false, screens: [CHROME] })
  let answer!: (r: QaPointed) => void
  vi.mocked(s.qaApi.point).mockImplementation(() => new Promise((ok) => (answer = ok)))
  await s.user.click(s.aim())
  s.press(s.card.getByRole('img'), 1, 1)
  s.close()
  await act(async () => answer({ picture: '/given/1.png', place: PAY }))
  expect((await open('p4', { run: '%1', since: 1, held: false, screens: [CHROME] })).box().value).toBe('')
})

it('what is pointed at goes to the message box', async () => {
  const s = await open('p2', { run: '%1', since: 1, held: false, screens: [CHROME] })
  await s.user.type(s.box(), 'Más grande')
  vi.mocked(s.qaApi.point).mockResolvedValue({ picture: '/given/p2/1.png', place: PAY })
  const point = async (): Promise<void> => {
    await s.user.click(s.aim())
    s.press(s.card.getByRole('img'), 1, 1)
    await vi.waitFor(() => expect(s.aim().getAttribute('aria-pressed')).toBe('false'))
  }
  await point()
  const PLACE = 'En Chrome, en `/cart`: `#pay` (button, 64 × 22 px)'
  expect(s.box().value).toBe(`Más grande\n\n${PLACE}; la página dice «Pagar»`)
  expect([document.activeElement === s.box(), s.box().selectionStart === s.box().value.length]).toEqual([true, true])
  expect(screen.getByRole('button', { name: 'Quitar 1.png' })).toBeTruthy()
  // With no words of its own, nothing is said of them.
  vi.mocked(s.qaApi.point).mockResolvedValue({ picture: '/given/p2/2.png', place: { ...PAY, words: '' } })
  await point()
  expect(s.box().value.endsWith(`«Pagar»\n\n${PLACE}`)).toBe(true)
  expect(screen.getByRole('button', { name: 'Quitar 2.png' })).toBeTruthy()

  cleanup()
  const phone = await open('p3', { run: '%1', since: 1, held: false, screens: [{ platform: 'android', device: 'Pixel 8', src: 'data:1' }] })
  await phone.user.click(phone.aim())
  phone.press(phone.card.getByRole('img'), 25, 87)
  await vi.waitFor(() => expect(phone.box().value).toBe('En Android · Pixel 8, a un 13 % desde la izquierda y un 87 % desde arriba'))
})
