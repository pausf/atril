// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { DictationState, Heard } from '../../preload/api'
import type { Asks } from '../components/AgentCard'
import { Composer } from '../components/Composer'
import { draftOf, setDraft } from '../given'
import { dictationState, mockApi, mockSystemTheme } from '../mockApi'
import { record, type Recording } from './record'

vi.mock('./record', async (real) => ({ ...(await real<object>()), record: vi.fn() }))

const SOUND = new Float32Array([0.1, 0.2])
const HERE = dictationState('parakeet', { parakeet: { state: 'here' } })
let sends: ReturnType<typeof vi.fn>
let made: { [k in keyof Recording]: ReturnType<typeof vi.fn> }[]
beforeEach(() => {
  mockSystemTheme(false)
  made = []
  vi.mocked(record).mockReset().mockImplementation(async () => {
    const one = { level: vi.fn(() => 0.5), stop: vi.fn(async () => SOUND), discard: vi.fn() }
    made.push(one)
    return one as unknown as Recording
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

let n = 0
const settle = (): Promise<void> => act(async () => void (await Promise.resolve()))
interface Put { state?: DictationState; text?: string; asks?: Asks; stopped?: boolean }
async function put({ state = HERE, text = '', asks = null, stopped = false }: Put = {}) {
  const work = `d${++n}`
  setDraft(work, { text })
  sends = vi.fn(async () => ({ ok: true as const }))
  const api = mockApi({ dictation: state }, undefined, { status: { compose: sends as never } })
  const at = (over: Put = {}) => <Composer key={work} workspaceId={work} folder="/w" stopped={over.stopped ?? stopped} asks={over.asks ?? asks} />
  const view = render(at())
  await settle()
  return { work, api, dictation: vi.mocked(window.atril.dictation), again: (over: Put) => view.rerender(at(over)), unmount: view.unmount, view }
}
const mic = (): HTMLButtonElement | null => screen.queryByRole('button', { name: 'Dictar' })
const box = (): HTMLTextAreaElement => document.querySelector('.composer textarea')!
const button = (name: string): HTMLButtonElement => screen.getByRole('button', { name })
const press = async (name: string): Promise<void> => {
  fireEvent.click(button(name))
  await settle()
  await settle()
}
const panel = (name: string): HTMLElement | null => screen.queryByRole('group', { name })
/** An answer given when the test says. */
function later<T>() {
  let give!: (v: T) => void
  let fail!: (e: unknown) => void
  const promise = new Promise<T>((ok, no) => ((give = ok), (fail = no)))
  return { promise, give: (v: T) => act(async () => give(v)), fail: (e: unknown) => act(async () => fail(e)) }
}

it('the microphone is where one can write', async () => {
  const { again } = await put()
  expect(mic()!.nextElementSibling).toBe(button('Enviar'))
  // Arriving takes the focus from nobody.
  expect([mic()!.type, mic()!.title, mic()!.disabled, document.activeElement]).toEqual(['button', 'Dictar', false, document.body])
  again({ asks: 0 })
  expect(mic()).toBeTruthy()
  for (const none of [{ stopped: true }, { asks: 'pick' as const }]) {
    again(none)
    expect(mic()).toBeNull()
  }
})

it('the first press asks which model', async () => {
  const { dictation, api } = await put({ state: dictationState(null, { 'whisper-small': { state: 'here' } }), text: 'hola' })
  await press('Dictar')
  const open = panel('Elige con qué transcribir')!
  const rows = within(open).getAllByRole<HTMLInputElement>('radio')
  expect(rows.map((r) => [r.checked, r.closest('label')!.textContent])).toEqual([
    [true, 'Parakeet v3Recomendado. La más rápida740 MB'],
    [false, 'Whisper smallLa más ligera✓ Lo tienes'],
    [false, 'Whisper turboLa más precisa886 MB']
  ])
  expect([document.activeElement, box().hidden, box().value, document.querySelector<HTMLElement>('.composer-tools')!.hidden]).toEqual([rows[0], true, 'hola', true])
  expect([open.closest('.composer-row') !== null, open.tabIndex, [...open.querySelectorAll('.dict-has')].map((x) => x.textContent)]).toEqual([true, -1, ['✓ Lo tienes']])
  expect([...open.querySelectorAll('.dict-one > small')].map((x) => x.className)).toEqual(['', 'dict-has', ''])
  await press('Ahora no')
  expect([panel('Elige con qué transcribir'), box().hidden, box().value, document.activeElement]).toEqual([null, false, 'hola', box()])

  await press('Dictar')
  fireEvent.click(screen.getByRole('radio', { name: /Whisper small/ }))
  expect(screen.queryByRole('button', { name: 'Descargar y usar' })).toBeNull()
  await press('Usar')
  expect([dictation.use.mock.calls, dictation.download.mock.calls.length, box().hidden]).toEqual([[['whisper-small']], 0, false])

  await press('Dictar')
  await press('Descargar y usar')
  expect([dictation.download.mock.calls, box().hidden, record]).toEqual([[['parakeet', true]], false, expect.objectContaining({ mock: expect.objectContaining({ calls: [] }) })])

  // Escape too, and nothing else hears it.
  const heard = vi.fn()
  document.addEventListener('keydown', heard)
  await press('Dictar')
  fireEvent.keyDown(document.activeElement!, { key: 'a' })
  expect([heard.mock.calls.length, panel('Elige con qué transcribir') !== null]).toEqual([1, true])
  expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(false)
  document.removeEventListener('keydown', heard)
  expect([heard.mock.calls.length, panel('Elige con qué transcribir')]).toEqual([1, null])
  // What is chosen from Settings meanwhile is enough.
  act(() => api.pushDictation(HERE))
  await press('Dictar')
  expect(record).toHaveBeenCalledTimes(1)
})

it('a model comes while one goes on writing', async () => {
  const { api, dictation } = await put({ state: dictationState() })
  const push = (over: Parameters<typeof dictationState>[1], chosen: DictationState['chosen'] = null): void => act(() => api.pushDictation(dictationState(chosen, over)))
  push({ parakeet: { state: 'coming', have: 311_200_000 } })
  const row = (name = 'Descargando Parakeet v3'): HTMLElement => panel(name)!
  expect(row().textContent).toBe('Descargando Parakeet v3311 de 740 MBCancelar')
  expect(within(row()).getByRole<HTMLProgressElement>('progressbar').value).toBe(311_200_000)
  expect(box().compareDocumentPosition(row()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // The field stays and what is written goes; nothing to dictate with yet.
  fireEvent.change(box(), { target: { value: 'sigue' } })
  expect(mic()!.disabled).toBe(true)
  await press('Enviar')
  expect([sends.mock.calls.length, box().hidden]).toEqual([1, false])
  await press('Cancelar')
  expect(dictation.cancel).toHaveBeenCalledTimes(1)

  push({ parakeet: { state: 'preparing', have: 1 } })
  expect([row('Parakeet v3').textContent, within(row('Parakeet v3')).getByRole<HTMLProgressElement>('progressbar').value]).toEqual(['Parakeet v3Preparándolo…', 739_508_576])
  push({ parakeet: { state: 'here' } }, 'parakeet')
  expect([panel('Parakeet v3'), mic()!.disabled, vi.mocked(record).mock.calls.length]).toEqual([null, false, 0])
  // With one to dictate with, another that comes does not stop it.
  push({ parakeet: { state: 'here' }, 'whisper-small': { state: 'coming', have: 0 } }, 'parakeet')
  expect(mic()!.disabled).toBe(false)

  for (const [why, what] of [['broken', 'La descarga de Parakeet v3 se ha cortado.'], ['wrong', 'Lo que ha llegado no era Parakeet v3: se ha tirado.']] as const) {
    push({ parakeet: { failed: { why, detail: 'HTTP 500' } } })
    expect([screen.getByRole('alert').querySelector('b')!.textContent, screen.getByText('HTTP 500')]).toEqual([what, expect.anything()])
    await press('Volver a intentar')
    expect(dictation.download).toHaveBeenLastCalledWith('parakeet', false)
  }
  push({ parakeet: { failed: { why: 'cancelled', detail: 'AbortError' } } })
  expect([screen.getByRole('alert').textContent, screen.queryByRole('button', { name: 'Volver a intentar' })]).toEqual(['Se ha cancelado la descarga de Parakeet v3.Cerrar aviso', null])
  await press('Cerrar aviso')
  expect(dictation.cancel).toHaveBeenCalledTimes(2)
})

it('what was told while it was read is what counts', async () => {
  const read = later<DictationState>()
  const { api, dictation } = await put()
  cleanup()
  dictation.get.mockReturnValue(read.promise)
  render(<Composer workspaceId="late" folder="/w" stopped={false} />)
  expect(mic()!.disabled).toBe(true)
  act(() => api.pushDictation(HERE))
  await read.give(dictationState())
  await press('Dictar')
  expect(record).toHaveBeenCalledTimes(1)
})

it('what is said ends in the box and is not sent', async () => {
  vi.useFakeTimers()
  const { work, dictation, again, unmount } = await put({ text: 'Mira esto' })
  const answer = later<Heard>()
  dictation.hear.mockReturnValueOnce(answer.promise)
  await press('Dictar')
  const time = (): string => document.querySelector('.dict-time')!.textContent!
  const heights = (): string[] => [...document.querySelectorAll<HTMLElement>('.dict-wave i')].map((i) => i.style.height)
  expect([panel('Te escucho') !== null, box().hidden, time(), document.activeElement, new Set(heights())]).toEqual([true, true, '0:00', button('Listo'), new Set(['10%'])])
  act(() => vi.advanceTimersByTime(67_000))
  expect([time(), new Set(heights())]).toEqual(['1:07', new Set(['55%'])])
  const caret = vi.spyOn(box(), 'setSelectionRange')
  await press('Listo')
  expect([panel('Escribiéndolo…') !== null, box().hidden, dictation.hear.mock.calls, document.activeElement]).toEqual([true, true, [[SOUND]], button('Descartar')])
  // The agent stops meanwhile: the words are not lost.
  again({ stopped: true })
  await answer.give({ text: 'y arréglalo' })
  expect([draftOf(work).text, box().value, box().hidden]).toEqual(['Mira esto y arréglalo', 'Mira esto y arréglalo', false])
  again({ stopped: false })
  expect(caret.mock.calls).toEqual([[21, 21]])
  expect([box().selectionStart, sends.mock.calls.length, dictation.discard.mock.calls.length]).toEqual([21, 0, 0])

  // After a space or a new line there is one already, and in an empty box none is needed.
  for (const [was, is] of [['a\n', 'a\nb'], ['', 'b']] as const) {
    act(() => setDraft(work, { text: was }))
    dictation.hear.mockResolvedValueOnce({ text: 'b' })
    await press('Dictar')
    await press('Listo')
    expect([box().value, document.activeElement]).toEqual([is, box()])
  }

  // The five minutes end it as the button does, once.
  dictation.hear.mockClear().mockResolvedValue({ text: 'fin' })
  await press('Dictar')
  act(() => vi.advanceTimersByTime(299_900))
  expect(dictation.hear).not.toHaveBeenCalled()
  await act(async () => void (await vi.advanceTimersByTimeAsync(300)))
  expect([dictation.hear.mock.calls.length, made.at(-1)!.stop.mock.calls.length, box().value]).toEqual([1, 1, 'b fin'])

  // Given up: by its button, by Escape, by leaving the work or its screen.
  await press('Dictar')
  await press('Descartar')
  expect([made.at(-1)!.discard.mock.calls.length, box().value, box().hidden]).toEqual([1, 'b fin', false])
  await press('Dictar')
  // After pressing where there is nothing to press: the browser gives the focus to what is around that takes it, or to nobody.
  ;(document.activeElement as HTMLElement).blur()
  document.querySelector('.dict-wave')!.closest<HTMLElement>('[tabindex]')?.focus()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect([made.at(-1)!.discard.mock.calls.length, box().value, box().hidden]).toEqual([1, 'b fin', false])
  await press('Dictar')
  const outside = document.querySelector<HTMLElement>('.composer')!.parentElement!
  outside.hidden = true
  act(() => vi.advanceTimersByTime(100))
  outside.hidden = false
  expect([made.at(-1)!.discard.mock.calls.length, panel('Te escucho')]).toEqual([1, null])

  // While it is written down too, and its words come late.
  const late = later<Heard>()
  dictation.hear.mockReturnValueOnce(late.promise)
  await press('Dictar')
  await press('Listo')
  await press('Descartar')
  expect([dictation.discard.mock.calls.length, box().hidden]).toEqual([1, false])
  await late.give({ text: 'tarde' })
  expect(draftOf(work).text).toBe('b fin')

  // Given up, or failed, while the recording was being closed.
  for (const end of ['give', 'fail'] as const) {
    const closing = later<Float32Array>()
    dictation.hear.mockClear()
    await press('Dictar')
    made.at(-1)!.stop.mockReturnValueOnce(closing.promise)
    await press('Listo')
    expect(panel('Escribiéndolo…')).toBeTruthy()
    await press('Descartar')
    await closing[end](SOUND)
    expect([dictation.hear.mock.calls.length, screen.queryByRole('alert'), box().hidden]).toEqual([0, null, false])
  }
  // Pressed twice before the button goes, it ends once.
  await press('Dictar')
  const ready = button('Listo')
  act(() => (ready.click(), ready.click()))
  await settle()
  expect(made.at(-1)!.stop).toHaveBeenCalledTimes(1)
  await press('Dictar')
  unmount()
  expect(made.at(-1)!.discard).toHaveBeenCalledTimes(1)
})

it('whoever went elsewhere meanwhile stays there', async () => {
  const { dictation, unmount } = await put()
  const answer = later<Heard>()
  dictation.hear.mockReturnValueOnce(answer.promise)
  await press('Dictar')
  await press('Listo')
  const other = document.body.appendChild(document.createElement('button'))
  other.focus()
  await answer.give({ text: 'hola' })
  expect([box().value, document.activeElement]).toEqual(['hola', other])
  other.remove()
  // With nothing under way there is nothing to give up.
  unmount()
  expect(dictation.discard).not.toHaveBeenCalled()
})

it('leaving while macOS asks for the microphone turns it off', async () => {
  const { unmount } = await put()
  const asked = later<Recording>()
  vi.mocked(record).mockReturnValueOnce(asked.promise)
  await press('Dictar')
  expect([mic()!.disabled, box().hidden]).toEqual([true, false])
  unmount()
  const to = { level: vi.fn(), stop: vi.fn(), discard: vi.fn() }
  await asked.give(to as unknown as Recording)
  expect(to.discard).toHaveBeenCalledTimes(1)
})

it('with less motion asked for the level does not move', async () => {
  vi.useFakeTimers()
  await put()
  mockSystemTheme(true)
  const asked = vi.spyOn(window, 'matchMedia')
  await press('Dictar')
  expect(asked).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
  act(() => vi.advanceTimersByTime(5000))
  expect([made[0]!.level.mock.calls.length, document.querySelector('.dict-time')!.textContent]).toEqual([0, '0:05'])
})

it('a dictation that fails says why', async () => {
  const { dictation } = await put({ text: 'hola' })
  const said = (): string => screen.getByRole('alert').querySelector('b')!.textContent!
  const named = (name: string): Error => Object.assign(new Error('from Chromium'), { name })

  vi.mocked(record).mockRejectedValueOnce(named('NotAllowedError'))
  await press('Dictar')
  expect([said(), box().hidden, box().value, screen.queryByRole('button', { name: 'Volver a intentar' })]).toEqual(['Atril no puede usar el micrófono.', false, 'hola', null])
  await press('Abrir los ajustes del micrófono')
  expect(dictation.openPrivacy).toHaveBeenCalledTimes(1)
  await press('Cerrar aviso')
  expect(screen.queryByRole('alert')).toBeNull()

  vi.mocked(record).mockRejectedValueOnce(named('NotFoundError'))
  await press('Dictar')
  expect(said()).toBe('Atril no encuentra ningún micrófono.')
  // Anew.
  dictation.hear.mockResolvedValueOnce({ text: '' })
  await press('Volver a intentar')
  expect([screen.queryByRole('alert'), record]).toEqual([null, expect.toSatisfy((r) => vi.mocked(r as typeof record).mock.calls.length === 3)])
  await press('Listo')
  expect([said(), box().value, document.querySelector('code')]).toEqual(['No se ha entendido nada.', 'hola', null])
  expect(screen.getByRole('alert').textContent).toContain('Lo que tenías escrito sigue en la caja.')

  // The engine: the same recording, without speaking again.
  dictation.hear.mockResolvedValueOnce({ text: '' })
  await press('Volver a intentar')
  dictation.hear.mockReset().mockResolvedValueOnce({ failed: 'exit 9' }).mockRejectedValueOnce(new Error('gone')).mockResolvedValueOnce({ refused: 'busy' }).mockResolvedValueOnce({ text: 'mundo' })
  await press('Listo')
  const times = vi.mocked(record).mock.calls.length
  for (const detail of ['exit 9', 'gone', 'busy']) {
    expect([said(), screen.getByText(detail).tagName, box().value]).toEqual(['No se ha podido transcribir lo que has dicho.', 'CODE', 'hola'])
    await press('Volver a intentar')
  }
  expect([box().value, dictation.hear.mock.calls, vi.mocked(record).mock.calls.length]).toEqual(['hola mundo', Array(4).fill([SOUND]), times])

  // What was recorded cannot be read: there is nothing to give again.
  await press('Dictar')
  made.at(-1)!.stop.mockRejectedValueOnce(named('EncodingError'))
  await press('Listo')
  expect(said()).toBe('No se ha podido transcribir lo que has dicho.')
  await press('Volver a intentar')
  expect(vi.mocked(record).mock.calls.length).toBe(times + 2)
  // The model went away meanwhile: which one, again.
  dictation.hear.mockResolvedValueOnce({ refused: 'none' })
  await press('Listo')
  expect(panel('Elige con qué transcribir')).toBeTruthy()
})
