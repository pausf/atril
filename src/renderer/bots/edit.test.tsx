// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot, BotResult } from '../../preload/api'
import { mockApi } from '../mockApi'
import { CHARACTERS, FACE_COLOURS, faceOf } from '../../preload/bot-faces'
import shapes from './bot-shapes.json'
import { EditBot } from './EditBot'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const ada: Bot = { id: 'ada', name: 'Ada', waits: [], turns: [] }
async function open(bot: Bot = ada, read: { text: string } | { error: string } | Error = { text: 'Mira la CI.' }) {
  mockApi()
  const b = vi.mocked(window.atril.bots)
  if (read instanceof Error) b.instructions.mockRejectedValue(read)
  else b.instructions.mockResolvedValue(read)
  const onClose = vi.fn()
  render(<EditBot bot={bot} onClose={onClose} />)
  const dialog = within(await screen.findByRole('dialog', { name: `Editar ${bot.name}` }))
  const rules = dialog.getByLabelText<HTMLTextAreaElement>('Instrucciones')
  await waitFor(() => expect(b.instructions).toHaveBeenCalledWith('ada'))
  return { user: userEvent.setup(), b, onClose, dialog, rules, save: dialog.getByRole<HTMLButtonElement>('button', { name: 'Guardar' }) }
}

const NAMES = ['Círculo', 'Piedra', 'Cápsula', 'Triángulo', 'Hexágono', 'Nube', 'Gota', 'Cuadrado', 'Rombo', 'Pentágono', 'Fantasma', 'Pulpo']
const COLOURS = ['Azul', 'Naranja', 'Verde', 'Rosa', 'Violeta', 'Rojo', 'Turquesa', 'Marrón']
const large = (): HTMLElement => document.querySelector('.bot-look .bot-face')!
const drawing = (): (string | null | undefined)[] => [large().querySelector('path')?.getAttribute('d'), large().querySelector('svg')?.getAttribute('class')]

const WAYS = ['Personajes', 'Tu imagen', 'Dibújalo'] as const
const ways = () => within(screen.getByRole('group', { name: 'De dónde sale su cara' })).getAllByRole('button')
const way = (name: (typeof WAYS)[number]): HTMLElement => ways()[WAYS.indexOf(name)]!
/** What each way holds, in sight or not. */
const inSight = (): (string | undefined)[] => [screen.queryByRole('radiogroup', { name: 'Personaje' }) && 'Personajes', screen.queryByRole('button', { name: 'Poner una imagen…' }) && 'Tu imagen', screen.queryByRole('textbox', { name: 'Cómo es' }) && 'Dibújalo'].filter((x) => x !== null)

it('a bot gets its face', async () => {
  const { user, b, onClose, dialog, save } = await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  const group = (name: string) => within(dialog.getByRole('radiogroup', { name }))
  const on = (): (string | null)[] => ['Personaje', 'Color'].flatMap((g) => group(g).getAllByRole('radio', { checked: true }).map((e) => e.getAttribute('aria-label')))
  for (const [g, all] of [['Personaje', NAMES], ['Color', COLOURS]] as const) expect(group(g).getAllByRole('radio').map((e) => [e.getAttribute('aria-label'), e.closest('label')!.title, (e as HTMLInputElement).name])).toEqual(all.map((n) => [n, n, g === 'Color' ? 'colour' : 'character']))
  // One name per group: the arrows move inside it, the browser's own way.
  expect(on()).toEqual(['Fantasma', 'Rojo'])
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-red'])
  // Each character shows in the colour chosen.
  await user.click(group('Color').getByRole('radio', { name: 'Verde' }))
  expect([...document.querySelectorAll('.bot-pick .bot-dot')].map((x) => x.className)).toEqual(FACE_COLOURS.map((c) => `bot-dot face-${c}`))
  expect([...document.querySelectorAll('.bot-pick svg')].map((x) => x.getAttribute('class'))).toEqual(NAMES.map(() => 'face-green'))
  await user.click(group('Personaje').getByRole('radio', { name: 'Pulpo' }))
  expect(on()).toEqual(['Pulpo', 'Verde'])
  expect(drawing()).toEqual([shapes.shapes.octopus.d, 'face-green'])
  expect(b.setFace).not.toHaveBeenCalled()
  // At random, among them all.
  const dice = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999)
  await user.click(dialog.getByRole('button', { name: 'Ponerle uno al azar' }))
  expect(on()).toEqual(['Círculo', 'Marrón'])
  dice.mockRestore()
  await user.click(save)
  expect(b.setFace.mock.calls).toEqual([['ada', { character: 'circle', colour: 'brown' }]])
  expect(onClose).toHaveBeenCalledTimes(1)
  // Nothing else was touched.
  expect([b.profile.mock.calls.length, b.instruct.mock.calls.length]).toEqual([0, 0])
  cleanup()

  // Never dressed: the worked-out one shows chosen, and leaving it keeps nothing.
  const bare = await open()
  const { character, colour } = faceOf('ada')
  expect(['Personaje', 'Color'].map((g) => within(bare.dialog.getByRole('radiogroup', { name: g })).getByRole('radio', { checked: true }).getAttribute('aria-label'))).toEqual([NAMES[CHARACTERS.indexOf(character)], COLOURS[FACE_COLOURS.indexOf(colour)]])
  await bare.user.click(bare.save)
  expect(bare.onClose).toHaveBeenCalledTimes(1)
  expect(bare.b.setFace).not.toHaveBeenCalled()
  // Any one part of it alone is something to keep.
  for (const [name, face] of [['Fantasma', { character: 'ghost', colour }], ['Marrón', { character, colour: 'brown' }]] as const) {
    cleanup()
    const one = await open()
    await one.user.click(one.dialog.getByRole('radio', { name }))
    await one.user.click(one.save)
    expect(one.b.setFace.mock.calls).toEqual([['ada', face]])
  }
})

it('a bot wears an image of its own', async () => {
  const draw = vi.fn()
  vi.stubGlobal('createImageBitmap', async (f: Blob) => {
    if (f.size === 0) throw new Error('not a picture')
    return f.size === 1 ? { width: 400, height: 200 } : { width: 200, height: 400 }
  })
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: draw } as unknown as null)
  const seen: number[][] = []
  const url = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
    seen.push([this.width, this.height])
    return 'data:image/webp;base64,AAAA'
  })
  const { user, b, dialog, save } = await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  const input = dialog.getByLabelText<HTMLInputElement>('Imagen')
  const pressed = vi.spyOn(input, 'click')
  await user.click(way('Tu imagen'))
  await user.click(dialog.getByRole('button', { name: 'Poner una imagen…' }))
  expect([pressed.mock.calls.length, input.accept, dialog.queryByRole('button', { name: 'Quitar la imagen' })]).toEqual([1, 'image/*', null])

  // Nothing picked: nothing to say.
  fireEvent.change(input, { target: { files: [] } })
  await act(async () => undefined)
  expect(dialog.queryByRole('alert')).toBeNull()

  // Not a picture: it says so and the face stays.
  await user.upload(input, new File([], 'a.png', { type: 'image/png' }))
  expect((await dialog.findByRole('alert')).textContent).toBe('Atril no puede leer ese archivo como imagen.')
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-red'])
  fireEvent.change(input, { target: { files: [] } })
  expect(dialog.getByRole('alert')).toBeTruthy()

  const photo = new File(['x'], 'b.png', { type: 'image/png' })
  await user.upload(input, photo)
  await waitFor(() => expect(large().querySelector('img')?.getAttribute('src')).toBe('data:image/webp;base64,AAAA'))
  expect([dialog.queryByRole('alert'), input.value]).toEqual([null, ''])
  // The middle, 128 × 128.
  expect(draw.mock.calls[0]!.slice(1)).toEqual([100, 0, 200, 200, 0, 0, 128, 128])
  expect(context).toHaveBeenCalledWith('2d')
  expect([seen, url.mock.calls[0]]).toEqual([[[128, 128]], ['image/webp', 0.9]])
  // Taken off, by its button or by choosing: what was under it is back.
  await user.click(dialog.getByRole('button', { name: 'Quitar la imagen' }))
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-red'])
  await user.upload(input, photo)
  await dialog.findByRole('button', { name: 'Quitar la imagen' })
  await user.click(way('Personajes'))
  await user.click(dialog.getByRole('radio', { name: 'Azul' }))
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-blue'])
  await user.upload(input, new File(['xx'], 'tall.png', { type: 'image/png' }))
  await dialog.findByRole('button', { name: 'Quitar la imagen' })
  expect(draw.mock.calls.at(-1)!.slice(1)).toEqual([0, 100, 200, 200, 0, 0, 128, 128])
  await user.click(save)
  expect(b.setFace).toHaveBeenLastCalledWith('ada', { character: 'ghost', colour: 'blue', image: 'data:image/webp;base64,AAAA' })
})

it('an image is dropped on the dialog', async () => {
  vi.stubGlobal('createImageBitmap', async (f: Blob) => {
    if (f.size === 0) throw new Error('not a picture')
    return { width: 200, height: 200 }
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/webp;base64,BBBB')
  await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  const dialog = screen.getByRole('dialog')
  // Without this the browser takes no drop.
  const files = (...all: File[]) => ({ dataTransfer: { types: ['Files'], files: all } })
  expect(fireEvent.dragOver(dialog, files())).toBe(false)
  // A piece of text goes where it is dropped, as ever.
  const text = { dataTransfer: { types: ['text/plain'], files: [] } }
  expect([fireEvent.dragOver(screen.getByLabelText('Instrucciones'), text), fireEvent.drop(screen.getByLabelText('Instrucciones'), text)]).toEqual([true, true])
  // A folder's empty list is nothing to wear, and is not opened either.
  expect(fireEvent.drop(dialog, files())).toBe(false)
  expect([inSight(), screen.queryByRole('alert')]).toEqual([['Personajes'], null])
  expect(fireEvent.drop(dialog, files(new File([], 'a.txt')))).toBe(false)
  expect((await screen.findByRole('alert')).textContent).toBe('Atril no puede leer ese archivo como imagen.')
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-red'])
  fireEvent.drop(dialog, files(new File(['x'], 'a.png')))
  await waitFor(() => expect(large().querySelector('img')?.getAttribute('src')).toBe('data:image/webp;base64,BBBB'))
  expect([inSight(), screen.queryByRole('alert')]).toEqual([['Tu imagen'], null])
})

it('the last thing chosen is what is worn', async () => {
  const reading: { yes: (size: object) => void; no: (why: Error) => void }[] = []
  vi.stubGlobal('createImageBitmap', () => new Promise((yes, no) => reading.push({ yes, no })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as null)
  let n = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => `data:image/webp;base64,${++n}`)
  const { user, dialog } = await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  const pick = () => fireEvent.change(dialog.getByLabelText('Imagen'), { target: { files: [new File(['x'], 'a.png')] } })
  const end = (i: number) => act(async () => reading[i]!.yes({ width: 200, height: 200 }))
  // A picture that takes long, and a colour meanwhile.
  pick()
  await user.click(dialog.getByRole('radio', { name: 'Azul', hidden: true }))
  await end(0)
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-blue'])
  // Two pictures, the first one last; and one that breaks once another is chosen.
  pick()
  pick()
  await end(2)
  const worn = large().querySelector('img')!.getAttribute('src')
  await end(1)
  expect(large().querySelector('img')!.getAttribute('src')).toBe(worn)
  pick()
  await user.click(dialog.getByRole('button', { name: 'Quitar la imagen' }))
  await act(async () => reading[3]!.no(new Error('not a picture')))
  expect([dialog.queryByRole('alert'), drawing()]).toEqual([null, [shapes.shapes.ghost.d, 'face-blue']])
  // With a picture on, no character is the one chosen: pressing the one under it brings it back.
  pick()
  await end(4)
  await user.click(way('Personajes'))
  expect(dialog.queryAllByRole('radio', { checked: true })).toEqual([])
  await user.click(dialog.getByRole('radio', { name: 'Fantasma' }))
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-blue'])
  pick()
  await end(5)
  await user.click(dialog.getByRole('radio', { name: 'Azul' }))
  expect(drawing()).toEqual([shapes.shapes.ghost.d, 'face-blue'])
})

it('three ways to a face', async () => {
  const { user, b } = await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  expect(ways().map((x) => x.textContent)).toEqual(WAYS)
  const pressed = (): (string | null)[] => ways().filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.textContent)
  expect([pressed(), inSight()]).toEqual([['Personajes'], ['Personajes']])
  await user.click(way('Dibújalo'))
  expect([pressed(), inSight()]).toEqual([['Dibújalo'], ['Dibújalo']])
  await user.type(screen.getByRole('textbox', { name: 'Cómo es' }), 'un búho')
  await user.click(way('Tu imagen'))
  expect([pressed(), inSight(), screen.getByText('Suelta aquí una imagen')]).toEqual([['Tu imagen'], ['Tu imagen'], expect.anything()])
  await user.click(way('Dibújalo'))
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Cómo es' }).value).toBe('un búho')
  expect([drawing(), b.draw.mock.calls, b.setFace.mock.calls]).toEqual([[shapes.shapes.ghost.d, 'face-red'], [], []])
  cleanup()
  await open({ ...ada, face: { character: 'ghost', colour: 'red', image: 'data:image/webp;base64,AAAA' } })
  expect([pressed(), inSight(), screen.getByRole('button', { name: 'Quitar la imagen' })]).toEqual([['Tu imagen'], ['Tu imagen'], expect.anything()])
})

it('Claude draws a face', async () => {
  vi.stubGlobal('Path2D', class {})
  const pen = { scale: () => undefined, fillStyle: '', fill: () => undefined }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => `data:image/webp;base64,${pen.fillStyle.slice(1)}`)
  const faces = (...fills: string[]) => ({ faces: fills.map((fill) => [{ d: 'M0 0Z', fill: `#${fill}` }]) })
  const { user, b, onClose, save } = await open({ ...ada, face: { character: 'ghost', colour: 'red' } })
  await user.click(way('Dibújalo'))
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Cómo es' })
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
  const pictures = (): (string | null)[] => screen.getAllByRole('radio').map((r) => r.closest('label')!.querySelector('img')!.getAttribute('src'))
  const chosen = (): (string | null)[] => screen.queryAllByRole('radio', { checked: true }).map((r) => r.getAttribute('aria-label'))
  expect([button('Dibujar').disabled, box.maxLength, box.placeholder, screen.getByRole('status').textContent]).toEqual([true, 200, 'Un búho con gafas que vigila de noche', 'Claude dibuja cuatro con tu frase. Gasta un poco de tu plan.'])
  // Enter in an empty box asks nothing and saves nothing.
  await user.type(box, ' {Enter}')
  expect([b.draw.mock.calls.length, onClose.mock.calls.length]).toEqual([0, 0])

  let end!: (r: ReturnType<typeof faces>) => void
  b.draw.mockImplementationOnce(() => new Promise((yes) => (end = yes)))
  await user.type(box, 'un búho ')
  // The Enter that ends a composed letter is not an order.
  fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
  expect(b.draw).not.toHaveBeenCalled()
  await user.type(box, '{Enter}')
  expect([b.draw.mock.calls, button('Dibujar').disabled, screen.getByRole('status').textContent, screen.queryByRole('radiogroup')]).toEqual([[['un búho']], true, 'Claude está dibujando. Tarda un poco…', null])
  // One at a time.
  await user.type(box, '{Enter}')
  expect(b.draw).toHaveBeenCalledTimes(1)
  await act(async () => end(faces('000001', '000002', '000003', '000004')))
  expect([screen.getByRole('radiogroup', { name: 'Dibujos' }), pictures(), chosen()]).toEqual([expect.anything(), ['1', '2', '3', '4'].map((n) => `data:image/webp;base64,00000${n}`), []])
  await user.click(screen.getByRole('radio', { name: 'Dibujo 2' }))
  expect([chosen(), large().querySelector('img')!.getAttribute('src')]).toEqual([['Dibujo 2'], 'data:image/webp;base64,000002'])

  // It fails: why, and what was drawn stays.
  b.draw.mockResolvedValueOnce({ error: 'Claude no ha contestado a tiempo.', detail: 'timeout', fix: 'retry' })
  await user.click(button('Otras cuatro'))
  expect((await screen.findByRole('alert')).textContent).toContain('Claude no ha contestado a tiempo.')
  expect([pictures().length, screen.getByText('timeout')]).toEqual([4, expect.anything()])
  b.draw.mockRejectedValueOnce(new Error('gone'))
  await user.click(button('Volver a intentar'))
  // What was pressed goes away: the focus stays in the dialog, that Escape closes.
  expect(document.activeElement).toBe(box)
  await screen.findByText('gone')
  expect(screen.getByRole('alert').textContent).toContain('Claude ha fallado.')
  // Another four: the one chosen stays worn.
  b.draw.mockResolvedValueOnce(faces('000005', '000006'))
  await user.click(button('Volver a intentar'))
  await waitFor(() => expect(pictures()).toEqual(['5', '6'].map((n) => `data:image/webp;base64,00000${n}`)))
  expect([chosen(), screen.queryByRole('alert'), large().querySelector('img')!.getAttribute('src'), b.draw.mock.calls.length]).toEqual([[], null, 'data:image/webp;base64,000002', 4])
  // Another phrase is another drawing.
  await user.type(box, 'y luna')
  expect(button('Dibujar').disabled).toBe(false)
  await user.click(save)
  expect(b.setFace.mock.calls).toEqual([['ada', { character: 'ghost', colour: 'red', image: 'data:image/webp;base64,000002' }]])
})

it('a bot gets its name', async () => {
  const { user, b, onClose, dialog, save } = await open()
  const name = dialog.getByLabelText<HTMLInputElement>('Nombre')
  const title = dialog.getByLabelText<HTMLInputElement>('Puesto')
  const about = dialog.getByLabelText<HTMLTextAreaElement>('Descripción')
  expect([name.value, title.value, about.value]).toEqual(['Ada', '', ''])
  expect(dialog.getByText('OpenBot no dice qué puesto ni qué descripción tiene. Lo que dejes vacío se queda como está.')).toBeTruthy()
  expect([name.maxLength, title.maxLength, about.maxLength]).toEqual([80, 80, 2000])
  await user.clear(name)
  await user.type(name, ' ')
  expect(save.disabled).toBe(true)
  await user.type(name, 'Vigía')
  await user.type(title, 'Guardia')
  await user.click(save)
  expect(b.profile).toHaveBeenLastCalledWith('ada', { name: ' Vigía', title: 'Guardia' })
  expect(b.setFace).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalledTimes(1)
  // Each of the three alone is something to save; none is nothing.
  for (const [label, value] of [['Nombre', 'Ada2'], ['Puesto', 'x'], ['Descripción', 'y'], [null, '']] as const) {
    cleanup()
    const one = await open()
    if (label) await one.user.type(one.dialog.getByLabelText(label), value.replace('Ada', ''))
    await one.user.click(one.save)
    expect(one.b.profile).toHaveBeenCalledTimes(label ? 1 : 0)
    expect(one.onClose).toHaveBeenCalledTimes(1)
  }
})

it('its instructions are changed', async () => {
  const { user, b, onClose, dialog, rules, save } = await open()
  await waitFor(() => expect(rules.value).toBe('Mira la CI.'))
  await user.type(dialog.getByLabelText('Puesto'), 'Guardia')
  await user.type(rules, ' Y avisa.')
  // It changed meanwhile: what is typed stays, and a second try carries the same text that was read.
  b.instruct.mockResolvedValue({ error: 'OpenBot ha dicho que no: cambió', detail: 'x' })
  await user.click(save)
  const alert = within(await dialog.findByRole('alert'))
  expect(alert.getByText('OpenBot ha dicho que no: cambió')).toBeTruthy()
  expect(alert.getByText('x').tagName).toBe('CODE')
  expect(onClose).not.toHaveBeenCalled()
  await user.click(save)
  expect(b.instruct.mock.calls).toEqual([['ada', 'Mira la CI. Y avisa.', 'Mira la CI.'], ['ada', 'Mira la CI. Y avisa.', 'Mira la CI.']])
  // What was saved is not sent again, unless it changed since.
  expect(b.profile).toHaveBeenCalledTimes(1)
  await user.type(dialog.getByLabelText('Puesto'), 's')
  await user.click(save)
  expect(b.profile).toHaveBeenLastCalledWith('ada', { title: 'Guardias' })
  // The way out: what OpenBot has now. While it cannot be read, what is typed stays and is not taken as saved.
  b.instructions.mockResolvedValue({ error: 'OpenBot no responde.' })
  await user.click(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' }))
  await within(dialog.getByRole('alert')).findByText('OpenBot no responde.')
  expect(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' })).toBeTruthy()
  expect(within(dialog.getByRole('alert')).queryByText('Ver detalle')).toBeNull()
  expect([rules.value, rules.disabled]).toEqual(['Mira la CI. Y avisa.', false])
  await user.click(save)
  expect([b.instruct.mock.calls.length, onClose.mock.calls.length]).toEqual([4, 0])
  b.instructions.mockResolvedValue({ text: 'Lo nuevo.' })
  await user.click(within(dialog.getByRole('alert')).getByRole('button', { name: 'Traer lo de OpenBot' }))
  await waitFor(() => expect(rules.value).toBe('Lo nuevo.'))
  expect(dialog.queryByRole('alert')).toBeNull()
  b.instruct.mockResolvedValue({ ok: true })
  await user.type(rules, ' Vale.')
  let done!: (r: BotResult) => void
  b.instruct.mockReturnValueOnce(new Promise((r) => (done = r)))
  expect(fireEvent.submit(document.querySelector('form')!)).toBe(false)
  expect(save.disabled).toBe(true)
  await act(async () => done({ ok: true }))
  expect(b.instruct).toHaveBeenLastCalledWith('ada', 'Lo nuevo. Vale.', 'Lo nuevo.')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(dialog.queryByRole('alert')).toBeNull()
})

it('what cannot be read or saved is said', async () => {
  const { user, b, onClose, dialog, rules, save } = await open(ada, { error: 'OpenBot no responde.' })
  await dialog.findByText('OpenBot no responde.')
  expect([rules.disabled, rules.value, dialog.queryByRole('alert'), screen.getByRole('dialog').tabIndex]).toEqual([true, '', null, -1])
  // The rest is saved, one part after another; the first that fails stops there.
  await user.click(dialog.getByRole('radio', { name: 'Fantasma' }))
  await user.type(dialog.getByLabelText('Puesto'), 'x')
  b.setFace.mockRejectedValueOnce(new Error('roto'))
  await user.click(save)
  expect((await dialog.findByRole('alert')).textContent).toContain('No he podido guardar los cambios.')
  expect(within(dialog.getByRole('alert')).queryByRole('button', { name: 'Traer lo de OpenBot' })).toBeNull()
  expect([b.profile.mock.calls.length, save.disabled]).toEqual([0, false])
  b.profile.mockResolvedValueOnce({ error: 'no' })
  await user.click(save)
  expect(await dialog.findByText('no')).toBeTruthy()
  expect(onClose).not.toHaveBeenCalled()
  await user.click(save)
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  expect([b.setFace.mock.calls.length, b.profile.mock.calls.length, b.instruct.mock.calls.length]).toEqual([2, 2, 0])
  cleanup()
  const cut = await open(ada, new Error('roto'))
  await cut.dialog.findByText('OpenBot no responde.')
  await cut.user.click(cut.dialog.getByRole('button', { name: 'Cancelar' }))
  expect(cut.onClose).toHaveBeenCalledTimes(1)
})

it('taking the picture off is a change of its own', async () => {
  const { user, b, dialog, save } = await open({ ...ada, face: { character: 'ghost', colour: 'red', image: 'data:image/webp;base64,AAAA' } })
  await user.click(dialog.getByRole('button', { name: 'Quitar la imagen' }))
  await user.click(save)
  expect(b.setFace).toHaveBeenCalledWith('ada', { character: 'ghost', colour: 'red' })
})
