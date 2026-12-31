// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: () => null }))

let n = 0
let one = ''
let asked: unknown[] = []
let drawn: Blob | null = null
beforeEach(() => {
  asked = []
  drawn = new Blob(['drawn'], { type: 'image/png' })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  // jsdom paints nothing: what it is asked to paint is noted.
  vi.stubGlobal('Path2D', class { constructor(readonly d: string) {} })
  const pen = { lineWidth: 0, lineCap: '', lineJoin: '', strokeStyle: '', drawImage: (img: HTMLImageElement, ...at: number[]) => void asked.push([img.alt, ...at]), stroke: (p: { d: string }) => void asked.push([p.d, pen.lineWidth, pen.lineCap, pen.lineJoin, pen.strokeStyle]) }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done, type) {
    asked.push([this.width, this.height, type])
    done(drawn)
  })
  vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 50, width: 400, height: 200 } as DOMRect)
  SVGElement.prototype.setPointerCapture = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function boot() {
  mockSystemTheme(false, true)
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  n += 1
  one = `ddddddd${n}`
  const api = mockApi({ workspaces: [workspace(one, 'PF-1')], states: { [one]: 'done' }, chat: { [one]: { messages: [], more: false, cursor: '' } } })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return { user, api, give: vi.mocked(window.atril.chat.give) }
}
const words = (): HTMLElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const list = (): HTMLElement => screen.getByRole('list', { name: 'Archivos del mensaje' })
const give = (...types: string[]): Promise<void> => act(async () => void fireEvent.drop(document.querySelector('main')!, { dataTransfer: { files: types.map((x) => new File(['x'], `foto.${x}`, { type: `image/${x}` })), types: ['Files'] } }))
const pens = (): string[] => within(list()).queryAllByRole('button', { name: /^Dibujar/ }).map((b) => b.getAttribute('aria-label')!)
const open = async (user: ReturnType<typeof userEvent.setup>, name: string): Promise<HTMLElement> => {
  await user.click(await screen.findByRole('button', { name: `Dibujar sobre ${name}` }))
  const box = screen.getByRole('dialog', { name: `Dibujar sobre ${name}` })
  const img = within(box).getByRole('img')
  expect([img.getAttribute('draggable'), box.querySelector('svg')!.getAttribute('viewBox')]).toEqual(['false', '0 0 1 1'])
  Object.defineProperties(img, { naturalWidth: { value: 800 }, naturalHeight: { value: 400 } })
  fireEvent.load(img)
  return box
}
const line = (box: HTMLElement, ...points: [number, number][]): void => {
  const svg = box.querySelector('svg')!
  const [first, ...rest] = points
  fireEvent.pointerDown(svg, { button: 0, pointerId: 7, clientX: first![0], clientY: first![1] })
  for (const [clientX, clientY] of rest) fireEvent.pointerMove(svg, { clientX, clientY })
  fireEvent.pointerUp(svg)
}
const paths = (box: HTMLElement): (string | null)[][] => [...box.querySelectorAll('path')].map((p) => [p.getAttribute('class'), p.getAttribute('d'), p.getAttribute('stroke-width')])
const button = (box: HTMLElement, name: string): HTMLButtonElement => within(box).getByRole('button', { name })

it('a line is drawn over a photo and undone', async () => {
  const { user, api, give: kept } = await boot()
  let keep: () => void = () => undefined
  kept.mockImplementationOnce(() => new Promise((r) => (keep = () => r({ path: '/h/given/a.png' }))))
  await give('png')
  await within(list()).findByRole('img')
  // Not until it is kept, nor on one that moves.
  expect(pens()).toEqual([])
  await act(async () => keep())
  await give('jpeg', 'webp', 'gif')
  await waitFor(() => expect(within(list()).getAllByRole('img')).toHaveLength(4))
  expect(pens()).toEqual(['Dibujar sobre foto.png', 'Dibujar sobre foto.jpeg', 'Dibujar sobre foto.webp'])
  expect(within(list()).getAllByTitle('Dibujar encima')).toHaveLength(3)

  const box = await open(user, 'foto.png')
  expect([(box as HTMLDialogElement).open, box.getAttribute('aria-modal'), box.querySelector('svg')!.getAttribute('viewBox')]).toEqual([true, 'true', '0 0 800 400'])
  expect([button(box, 'Deshacer').disabled, button(box, 'Listo').disabled]).toEqual([true, true])
  within(box).getByText('Rodea lo que quieras señalar')
  // Moving with nothing pressed, and the other button, draw nothing.
  fireEvent.pointerMove(box.querySelector('svg')!, { clientX: 1, clientY: 1 })
  fireEvent.pointerDown(box.querySelector('svg')!, { button: 2, clientX: 1, clientY: 1 })
  expect(paths(box)).toEqual([])
  // Twice as large as it is seen.
  line(box, [110, 60], [120.2, 60], [120, 80])
  expect(SVGElement.prototype.setPointerCapture).toHaveBeenCalledExactlyOnceWith(7)
  line(box, [300, 100], [310, 100])
  fireEvent.pointerMove(box.querySelector('svg')!, { clientX: 1, clientY: 1 })
  const [first, second] = ['M20 20L20 20L40 20L40 60', 'M400 100L400 100L420 100']
  expect(paths(box)).toEqual([['edge', first, '16'], [null, first, '8'], ['edge', second, '16'], [null, second, '8']])
  fireEvent.pointerDown(box.querySelector('svg')!, { button: 0, clientX: 300, clientY: 100 })
  fireEvent.pointerCancel(box.querySelector('svg')!)
  fireEvent.pointerMove(box.querySelector('svg')!, { clientX: 1, clientY: 1 })
  expect(paths(box)).toHaveLength(6)
  await user.click(button(box, 'Deshacer'))
  await user.click(button(box, 'Deshacer'))
  expect(paths(box).map((p) => p[1])).toEqual([first, first])
  await user.click(button(box, 'Deshacer'))
  expect([paths(box), button(box, 'Deshacer').disabled]).toEqual([[], true])

  // Behind a modal dialog the browser gives the focus to nothing: it has to be gone by then.
  const there: boolean[] = []
  words().addEventListener('focus', () => there.push(document.querySelector('dialog') !== null))
  // The menu's shortcuts wait too: the drawing would go with the work.
  act(() => api.menu({ kind: 'tutorial' }))
  expect(screen.getAllByRole('dialog')).toEqual([box])
  // Left as it was, with «Cancel» and with Escape, which the browser tells as a `close`.
  line(box, [110, 60])
  await user.click(button(box, 'Cancelar'))
  expect([screen.queryByRole('dialog'), document.activeElement]).toEqual([null, words()])
  const again = await open(user, 'foto.png')
  expect(paths(again)).toEqual([])
  fireEvent(again, new Event('close'))
  expect([screen.queryByRole('dialog'), document.activeElement]).toEqual([null, words()])
  expect([kept.mock.calls.length, asked, there]).toEqual([4, [], [false, false]])
  act(() => api.menu({ kind: 'tutorial' }))
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
})

it('what was drawn takes the place of the photo', async () => {
  const { user, give: kept } = await boot()
  kept.mockResolvedValueOnce({ path: '/h/given/a.jpg' }).mockResolvedValueOnce({ path: '/h/given/b.png' })
  await give('jpeg', 'png')
  const box = await open(user, 'foto.jpeg')
  line(box, [110, 60], [120, 60])
  let keep: () => void = () => undefined
  kept.mockImplementationOnce(() => new Promise((r) => (keep = () => r({ path: '/h/given/c.png' }))))
  await user.click(button(box, 'Listo'))
  const d = 'M20 20L20 20L40 20'
  expect(asked).toEqual([['foto.jpeg', 0, 0], [d, 16, 'round', 'round', expect.anything()], [d, 8, 'round', 'round', expect.anything()], [800, 400, 'image/png']])
  expect(HTMLCanvasElement.prototype.getContext).toHaveBeenCalledWith('2d')
  expect([screen.queryByRole('dialog'), document.activeElement, document.querySelector('.given-note')]).toEqual([null, words(), null])
  // Not sent until it is kept.
  await user.type(words(), 'esto')
  const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Enviar' })
  await waitFor(() => expect(within(list()).getAllByRole('img').map((i) => [i.getAttribute('alt'), i.getAttribute('src')])).toEqual([['foto.jpeg', `data:image/png;base64,${btoa('drawn')}`], ['foto.png', `data:image/png;base64,${btoa('x')}`]]))
  expect([send.disabled, pens()]).toEqual([true, ['Dibujar sobre foto.png']])
  await act(async () => keep())
  expect(kept.mock.calls.at(-1)).toEqual([one, new Uint8Array([...'drawn'].map((c) => c.charCodeAt(0)))])
  await user.click(send)
  expect(vi.mocked(window.atril.status.compose).mock.calls[0]![1]).toBe('esto\n\n- /h/given/c.png\n- /h/given/b.png')
})

it('a drawing that cannot be kept leaves the photo', async () => {
  const { user, give: kept } = await boot()
  kept.mockResolvedValueOnce({ path: '/h/given/a.png' }).mockResolvedValueOnce({ path: '/h/given/b.webp' })
  await give('png', 'webp')
  const srcs = ['png', 'webp'].map((x) => `data:image/${x};base64,${btoa('x')}`)
  const seen = (): (string | null)[] => within(list()).getAllByRole('img').map((i) => i.getAttribute('src'))
  for (const [no, why] of [
    [() => kept.mockResolvedValueOnce({ refused: 'big' }), 'No he podido coger foto.png: pasa de 25 MB'],
    [() => kept.mockRejectedValueOnce(new Error('ipc')), 'No he podido coger: foto.png'],
    // The browser could not paint it: main says that it is no picture.
    [() => ((drawn = null), kept.mockResolvedValueOnce({ refused: 'kind' })), 'No he podido coger foto.png: no es una imagen que Atril sepa leer']
  ] as const) {
    no()
    const box = await open(user, 'foto.png')
    line(box, [110, 60])
    await user.click(button(box, 'Listo'))
    await waitFor(() => expect(document.querySelector('.given-note')?.textContent).toBe(why))
    expect(seen()).toEqual(srcs)
  }
  await user.type(words(), 'esto')
  await user.click(screen.getByRole('button', { name: 'Enviar' }))
  expect(vi.mocked(window.atril.status.compose).mock.calls[0]![1]).toBe('esto\n\n- /h/given/a.png\n- /h/given/b.webp')
})
