// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { dictationState, mockApi, mockSystemTheme } from '../mockApi'
import { Dictation } from './Dictation'

beforeEach(() => void mockSystemTheme(false))
afterEach(cleanup)

const row = (name: string): HTMLElement => screen.getByRole('listitem', { name })
const buttons = (name: string): (string | null)[] => within(row(name)).queryAllByRole('button').map((b) => b.textContent)
const press = (name: string, what: string): Promise<void> => act(async () => void fireEvent.click(within(row(name)).getByRole('button', { name: what })))

it('another model is used downloaded or deleted', async () => {
  const api = mockApi({ dictation: dictationState('parakeet', { parakeet: { state: 'here' }, 'whisper-small': { state: 'here' } }) })
  const dictation = vi.mocked(window.atril.dictation)
  const told = vi.fn()
  await act(async () => void render(<Dictation onChosen={told} />))
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Parakeet v3La más rápidaNVIDIA · CC BY 4.0740 MB✓ En usoBorrar',
    'Whisper smallLa más ligera270 MBUsarBorrar',
    'Whisper turboLa más precisa886 MBDescargar'
  ])
  expect(told.mock.calls).toEqual([['Parakeet v3']])
  expect(screen.getAllByRole('listitem').map((li) => li.querySelectorAll('small').length)).toEqual([3, 2, 2])
  expect([screen.queryByRole('status'), document.querySelector('.hint2')!.textContent]).toEqual([null, expect.stringMatching(/^Lo que dices al micrófono se transcribe en este Mac/)])
  await press('Whisper small', 'Usar')
  await press('Whisper turbo', 'Descargar')
  expect([dictation.use.mock.calls, dictation.download.mock.calls]).toEqual([[['whisper-small']], [['whisper-turbo', false]]])

  // Deleting asks first.
  await press('Whisper small', 'Borrar')
  expect([row('Whisper small').textContent, dictation.remove.mock.calls]).toEqual([expect.stringContaining('¿Borrar Whisper small? Se puede volver a descargar.'), []])
  expect([buttons('Whisper small'), document.activeElement?.textContent]).toEqual([['Cancelar', 'Borrar'], 'Cancelar'])
  await press('Whisper small', 'Cancelar')
  expect([buttons('Whisper small'), dictation.remove.mock.calls]).toEqual([['Usar', 'Borrar'], []])
  dictation.remove.mockResolvedValueOnce({ ...dictationState(), refused: 'using' })
  await press('Parakeet v3', 'Borrar')
  await press('Parakeet v3', 'Borrar')
  expect(buttons('Parakeet v3')).toEqual(['Borrar'])
  expect([dictation.remove.mock.calls, screen.getByRole('status').textContent]).toEqual([[['parakeet']], 'Está transcribiendo lo que acabas de decir: bórralo dentro de un momento.'])
  await press('Parakeet v3', 'Borrar')
  await press('Parakeet v3', 'Borrar')
  expect(screen.queryByRole('status')).toBeNull()

  // One coming: how much, and it can be stopped; no other can come meanwhile.
  act(() => api.pushDictation(dictationState(null, { 'whisper-turbo': { state: 'coming', have: 443e6 } })))
  expect([row('Whisper turbo').textContent, buttons('Whisper turbo')]).toEqual([expect.stringContaining('443 de 886 MB'), ['Cancelar']])
  expect(within(row('Whisper small')).getByRole<HTMLButtonElement>('button', { name: 'Descargar' }).disabled).toBe(true)
  await press('Whisper turbo', 'Cancelar')
  expect(dictation.cancel).toHaveBeenCalledTimes(1)
  act(() => api.pushDictation(dictationState(null, { 'whisper-turbo': { failed: { why: 'wrong', detail: 'SHA-256 ab' } } })))
  expect(within(row('Whisper turbo')).getByRole('alert').textContent).toContain('Lo que ha llegado no era Whisper turbo: se ha tirado.')
  expect(told.mock.lastCall).toEqual([null])
})
