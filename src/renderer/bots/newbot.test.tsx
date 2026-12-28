// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Bot, BotResult, Bots, NextBot } from '../../preload/api'
import { CHARACTERS, FACE_COLOURS } from '../../preload/bot-faces'
import type { BotLabel } from '../../preload/bot-labels'
import { App } from '../App'
import { useModalKeys } from '../flow/modalKeys'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { NewBot } from './NewBot'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  cleanup()
})

const ada: Bot = { id: 'ada', name: 'Ada', waits: [], turns: [] }
const LYNX: NextBot = { name: 'Lince', text: 'Avísame si falla un pago', face: { character: 'ghost', colour: 'violet' }, label: 'Pagos', icon: 'credit-card' }
const dialog = (): ReturnType<typeof within> => within(screen.getByRole('dialog'))
const name = (): HTMLInputElement => dialog().getByLabelText('Nombre')
const wish = (): HTMLTextAreaElement => dialog().getByLabelText('Qué quieres que haga')
const label = (): HTMLInputElement => dialog().getByLabelText('De qué se encarga')
const make = (): HTMLButtonElement => dialog().getByRole('button', { name: 'Crear bot' })
const hint = (): string | null => dialog().getByRole('status').textContent
const later = <T,>(): [Promise<T>, (r: T) => Promise<void>] => {
  let done!: (r: T) => void
  const p = new Promise<T>((r) => (done = r))
  return [p, (r) => act(async () => done(r))]
}

async function form() {
  mockApi()
  const b = vi.mocked(window.atril.bots)
  const onClose = vi.fn()
  const view = render(<NewBot next={undefined} onClose={onClose} />)
  return { user: userEvent.setup(), b, onClose, to: (next: NextBot | undefined) => view.rerender(<NewBot next={next} onClose={onClose} />) }
}

it('what the person chose is not gone over', async () => {
  const { user, b } = await form()
  const [first, answer] = later<BotLabel | null>()
  b.guess.mockReturnValueOnce(first)
  // Too little to ask about, but its words are already known.
  await user.type(wish(), 'Los pagos')
  expect([label().value, hint()]).toEqual(['Pagos', ''])
  await user.tab()
  expect(b.guess).not.toHaveBeenCalled()
  await user.type(wish(), ' raros ')
  await user.tab()
  expect(b.guess.mock.calls).toEqual([['Los pagos raros']])
  expect([label().value, hint()]).toEqual(['Pagos', 'Claude lo está eligiendo…'])
  // Written meanwhile: it is the person's.
  await user.clear(label())
  await user.type(label(), 'Zas')
  await answer({ label: 'Cobros', icon: 'coins' })
  expect([label().value, hint()]).toEqual(['Zas', 'Elegido por Claude'])
  // Only the first time by itself.
  await user.type(wish(), 'de la noche')
  await user.tab()
  expect(b.guess).toHaveBeenCalledTimes(1)
  expect(dialog().getByRole('button', { name: 'Elegir otra vez' })).toBeTruthy()
  await user.type(name(), 'Lince')
  await user.click(make())
  expect(b.create.mock.calls[0]).toStrictEqual([{ name: 'Lince', text: 'Los pagos raros de la noche', face: expect.any(Object), label: 'Zas', guess: { label: 'Cobros', icon: 'coins' } }])
  cleanup()

  // Asked again when the person says so, and only the last answer counts.
  const two = await form()
  const [slow, slowly] = later<BotLabel | null>()
  two.b.guess.mockResolvedValueOnce(null).mockReturnValueOnce(slow).mockResolvedValueOnce({ label: 'Pods', icon: 'container' })
  await two.user.type(wish(), 'Una cosa cualquiera')
  await two.user.tab()
  // It gave none: the words stay, without a word about it.
  expect([label().value, screen.queryByRole('alert')]).toEqual(['', null])
  await two.user.click(dialog().getByRole('button', { name: 'Elegir otra vez' }))
  expect(hint()).toBe('Claude lo está eligiendo…')
  await slowly({ label: 'Cobros', icon: 'coins' })
  expect([label().value, hint()]).toEqual(['Cobros', 'Elegido por Claude'])
  // Its words again, and nothing to ask: Claude has already said of that.
  await two.user.type(wish(), 's')
  await two.user.click(dialog().getByRole('button', { name: 'Elegir otra vez' }))
  expect([label().value, two.b.guess.mock.calls.length]).toEqual(['Pods', 3])
  // With both chosen, there is nothing left for Claude.
  await two.user.click(dialog().getByRole('button', { name: 'Conflictos' }))
  await two.user.type(wish(), ' más')
  expect(hint()).toBe('')
  cleanup()

  // Chosen before it was ever asked: nothing is spent. And one that breaks is no trouble.
  const three = await form()
  await three.user.click(dialog().getByRole('button', { name: 'Conflictos' }))
  await three.user.type(wish(), 'Una cosa cualquiera')
  await three.user.tab()
  expect(three.b.guess).not.toHaveBeenCalled()
  cleanup()
  const four = await form()
  four.b.guess.mockRejectedValueOnce(new Error('gone'))
  await four.user.type(wish(), 'Una cosa de pagos')
  await four.user.tab()
  expect([label().value, screen.queryByRole('alert'), hint()]).toEqual(['Pagos', null, 'Elegir otra vez'])
})

it('the form of a new bot says what it is for', async () => {
  const { user, b, onClose } = await form()
  expect(screen.getByRole('dialog').tabIndex).toBe(-1)
  expect([name().placeholder, wish().placeholder]).toEqual(['Nombre', 'Avísame si falla un pago'])
  b.create.mockResolvedValueOnce({ error: 'Falta el nombre' })
  expect(fireEvent.submit(document.querySelector('form')!)).toBe(false)
  expect((await screen.findByRole('alert')).textContent).toBe('Falta el nombre')
  b.create.mockClear()
  // Ten characters are enough to ask by.
  await user.type(wish(), 'Mira pagos')
  await user.tab()
  expect(b.guess).toHaveBeenCalledTimes(1)
  await user.type(name(), '  ')
  expect(make().disabled).toBe(true)
  await user.type(name(), 'Lince')
  const [sent, answer] = later<BotResult>()
  b.create.mockReturnValueOnce(sent)
  await user.click(make())
  // Nothing goes that the person did not choose, and not twice.
  expect(b.create.mock.calls).toStrictEqual([[{ name: 'Lince', text: 'Mira pagos', face: expect.any(Object) }]])
  expect(make().disabled).toBe(true)
  await answer({ error: 'No' })
  expect((await screen.findByRole('alert')).textContent).toBe('No')
  await user.click(dialog().getByRole('button', { name: 'Cambiar el icono' }))
  await user.click(dialog().getByRole('button', { name: 'Tienda' }))
  await user.click(make())
  expect(b.create.mock.lastCall).toStrictEqual([{ name: 'Lince', text: 'Mira pagos', face: expect.any(Object), icon: 'store' }])
  expect(onClose).not.toHaveBeenCalled()
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  cleanup()

  // One that was refused copied nothing: another that waits does not say so.
  const two = await form()
  two.b.create.mockResolvedValueOnce({ error: 'No' })
  await two.user.type(name(), 'Lince')
  await two.user.type(wish(), 'x')
  await two.user.click(make())
  two.to(LYNX)
  expect(dialog().getByText('Pega sus instrucciones')).toBeTruthy()
})

it('a window looks after its focus only while it is there', () => {
  const stop = vi.spyOn(MutationObserver.prototype, 'disconnect')
  const { unmount } = renderHook(() => useModalKeys({ current: null }, () => undefined))
  expect(stop).not.toHaveBeenCalled()
  unmount()
  expect(stop).toHaveBeenCalledTimes(1)
})

it('while claude is choosing it is not asked again', async () => {
  const { user, b } = await form()
  const [one, first] = later<BotLabel | null>()
  const [two, second] = later<BotLabel | null>()
  b.guess.mockReturnValueOnce(one).mockReturnValueOnce(two)
  await user.type(wish(), 'Una cosa cualquiera')
  await user.tab()
  await user.type(wish(), ' más')
  // While one is on its way none other is asked for: the text has changed, and it is said once it lands.
  expect(dialog().queryByRole('button', { name: 'Elegir otra vez' })).toBeNull()
  await first({ label: 'Cobros', icon: 'coins' })
  expect(label().value).toBe('Cobros')
  await user.click(dialog().getByRole('button', { name: 'Elegir otra vez' }))
  await second({ label: 'Pods', icon: 'container' })
  expect(label().value).toBe('Pods')
})

it('the focus stays in the window when what had it goes', async () => {
  const { user, onClose, b, to } = await form()
  await user.type(wish(), 'Una cosa cualquiera')
  await user.tab()
  await user.click(dialog().getByRole('button', { name: 'Cambiar el icono' }))
  dialog().getByRole('button', { name: 'Tienda' }).focus()
  await user.keyboard('{Enter}')
  expect(document.activeElement).toBe(dialog().getByRole('button', { name: 'Cambiar el icono' }))
  b.guess.mockReturnValueOnce(new Promise(() => undefined))
  dialog().getByRole('button', { name: 'Elegir otra vez' }).focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('dialog')))
  name().focus()
  to(LYNX)
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('dialog')))
  await user.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('a face for the new bot is changed by a press', async () => {
  const { user, b } = await form()
  const face = (): string => dialog().getByRole('button', { name: 'Otra cara' }).querySelector('.bot-face')!.innerHTML
  const seen = new Set([face()])
  for (let i = 0; i < 23; i++) {
    await user.click(dialog().getByRole('button', { name: 'Otra cara' }))
    seen.add(face())
  }
  expect(seen.size).toBe(24)
  await user.type(name(), 'Lince')
  await user.type(wish(), 'x')
  await user.click(make())
  const [draft] = b.create.mock.calls[0]! as unknown as [{ face: { character: string; colour: string } }]
  expect([(CHARACTERS as readonly string[]).includes(draft.face.character), (FACE_COLOURS as readonly string[]).includes(draft.face.colour)]).toEqual([true, true])
})

async function app(data: Bots) {
  mockSystemTheme(false, true)
  mockApi({ workspaces: [workspace('w1', 'shop')] })
  const b = vi.mocked(window.atril.bots)
  b.get.mockResolvedValue(data)
  render(<App />)
  await screen.findByRole('button', { name: 'Abrir proyecto' })
  const set = async (d: Bots): Promise<void> => {
    b.get.mockResolvedValue(d)
    await act(async () => b.onChange.mock.calls.forEach(([cb]) => cb()))
  }
  return { user: userEvent.setup(), b, set }
}
const plus = (): Promise<HTMLElement> => waitFor(() => within(document.querySelector<HTMLElement>('.side-bots')!).getByRole('button', { name: 'Nuevo bot' }))

it('a bot is asked for and what is left is said', async () => {
  const { user, b, set } = await app({ state: 'ok', bots: [ada] })
  const write = vi.spyOn(navigator.clipboard, 'writeText')
  await user.click(await plus())
  expect(screen.getByRole('dialog', { name: 'Nuevo bot' })).toBeTruthy()
  // Off without a name or without what to do.
  expect(make().disabled).toBe(true)
  await user.type(name(), ' Lince ')
  expect(make().disabled).toBe(true)
  await user.type(wish(), '  ')
  expect(make().disabled).toBe(true)
  await user.type(wish(), LYNX.text)
  expect([make().disabled, name().maxLength]).toEqual([false, 80])
  // Refused: it is said, and what was written stays.
  b.create.mockResolvedValueOnce({ error: 'OpenBot no está en este Mac: instálalo primero.', detail: 'x' })
  await user.click(make())
  expect([(await screen.findByRole('alert')).textContent, name().value, make().disabled]).toEqual([expect.stringContaining('instálalo primero'), ' Lince ', false])
  b.create.mockRejectedValueOnce(new Error("Error invoking remote method 'x': disk"))
  await user.click(make())
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/No he podido guardar los cambios\..*disk/))
  await user.click(make())
  expect(b.create).toHaveBeenLastCalledWith({ name: 'Lince', text: LYNX.text, face: expect.any(Object) })
  // Until it is known to wait, it is not sent twice.
  expect([make().disabled, screen.queryByRole('alert')]).toEqual([true, null])
  await set({ state: 'ok', bots: [ada], next: LYNX })
  const left = screen.getByRole('dialog', { name: 'Lo que falta para Lince' })
  expect([...left.querySelectorAll('li > b')].map((x) => x.textContent)).toEqual(['Créalo en OpenBot con este nombre', 'Pega sus instrucciones: ya están copiadas', 'Deja entrar a Atril'])
  expect([left.querySelector('code')!.textContent, left.textContent!.includes('«Local scripts»')]).toEqual(['Lince', true])
  // The name takes their place in the clipboard: it says so, and they can be copied again.
  await user.click(dialog().getByRole('button', { name: 'Copiar el nombre' }))
  expect([write.mock.calls.at(-1), left.querySelectorAll('li > b')[1]!.textContent, dialog().getByRole('button', { name: 'Copiar el nombre' }).textContent]).toEqual([['Lince'], 'Pega sus instrucciones', 'Copiado'])
  await user.click(dialog().getByRole('button', { name: 'Copiar las instrucciones' }))
  expect([write.mock.calls.at(-1), left.querySelectorAll('li > b')[1]!.textContent, dialog().getByRole('button', { name: 'Copiar el nombre' }).textContent]).toEqual([[LYNX.text], 'Pega sus instrucciones: ya están copiadas', 'Copiar'])
  await user.click(dialog().getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open.mock.calls).toEqual([[]])
  await user.click(dialog().getByRole('button', { name: 'Cerrar' }))
  expect(screen.queryByRole('dialog')).toBeNull()

  // «+» shows the one that waits, and here nobody knows what is in the clipboard.
  await user.click(await plus())
  expect(document.querySelectorAll('[role=dialog] li > b')[1]!.textContent).toBe('Pega sus instrucciones')
  b.forgetNew.mockRejectedValueOnce(new Error('disk'))
  await user.click(dialog().getByRole('button', { name: 'Olvidarlo' }))
  expect((await screen.findByRole('alert')).textContent).toContain('disk')
  await user.click(dialog().getByRole('button', { name: 'Olvidarlo' }))
  expect(b.forgetNew).toHaveBeenCalledTimes(2)
  await set({ state: 'ok', bots: [ada] })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('a bot with another name is asked about', async () => {
  const is = { id: 'one', name: 'Uno' }
  const { user, b, set } = await app({ state: 'ok', bots: [ada, { ...ada, ...is }], next: { ...LYNX, is } })
  await user.click(await plus())
  expect(dialog().getByText('¿Es Uno?')).toBeTruthy()
  expect(['No', 'Sí'].map((n) => dialog().getByRole('button', { name: n }).className)).toEqual(['btn', 'btn p'])
  await user.click(dialog().getByRole('button', { name: 'No' }))
  b.isNew.mockResolvedValueOnce({ error: 'Eso ya no espera respuesta.' })
  await user.click(dialog().getByRole('button', { name: 'Sí' }))
  expect(b.isNew.mock.calls).toEqual([['one', false], ['one', true]])
  expect((await screen.findByRole('alert')).textContent).toContain('Eso ya no espera respuesta.')
  await set({ state: 'ok', bots: [ada], next: LYNX })
  expect(dialog().queryByText('¿Es Uno?')).toBeNull()
})

it('a new bot is asked for from the screen, only where there is an openbot', async () => {
  const { user, set } = await app({ state: 'missing' })
  await user.click(screen.getByRole('button', { name: /^Bots/ }))
  expect(await screen.findByText('Tu primer bot, en tres pasos')).toBeTruthy()
  const all = (): number => screen.queryAllByRole('button', { name: 'Nuevo bot' }).length
  expect(all()).toBe(0)
  for (const there of [{ state: 'missing', installed: true }, { state: 'off' }, { state: 'error', detail: 'x' }, { state: 'ok', bots: [ada] }, { state: 'missing', next: LYNX }] as Bots[]) {
    await set(there)
    // In the sidebar and in the screen.
    expect([there.state, all()]).toEqual([there.state, 2])
  }
  await user.click(document.querySelector<HTMLElement>('.tasks-screen .screen-head button:last-of-type')!)
  expect(screen.getByRole('dialog', { name: 'Lo que falta para Lince' })).toBeTruthy()
})
