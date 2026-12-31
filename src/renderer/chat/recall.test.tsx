// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { draftOf, setDraft } from '../given'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const said = (id: string, text: string, more = {}) => ({ kind: 'person' as const, id, at: '2026-12-30T10:00:00Z', text, ...more })

it('the arrow up brings back what was said', async () => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} unobserve(): void {} })
  mockApi({
    workspaces: [workspace('aaaaaaa1', 'PF-1')],
    chat: { aaaaaaa1: { more: false, cursor: '', messages: [said('1', 'uno'), said('2', 'dos'), { kind: 'agent', id: 'a', at: '', text: 'hecho' }, said('3', 'uno'), said('4', 'uno'), said('5', 'la B', { asked: '¿Cuál?' }), said('6', 'tres\nlíneas')] } }
  })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
  await waitFor(() => expect(draftOf('aaaaaaa1').said).toEqual(['uno', 'dos', 'uno', 'tres\nlíneas']))
  await user.click(box())
  const press = async (key: string): Promise<string> => {
    await user.keyboard(key)
    return box().value
  }
  expect(await press('{ArrowDown}')).toBe('')
  // With nothing below, the arrow is left to the box; one that brings something back is not.
  expect([fireEvent.keyDown(box(), { key: 'ArrowDown' }), fireEvent.keyDown(box(), { key: 'ArrowUp' })]).toEqual([true, false])
  await user.clear(box())
  const seen: string[] = []
  for (const key of ['Up', 'Up', 'Up', 'Up', 'Up', 'Down', 'Down', 'Down', 'Down', 'Down']) seen.push(await press(`{Arrow${key}}`))
  expect(seen).toEqual(['tres\nlíneas', 'uno', 'dos', 'uno', 'uno', 'dos', 'uno', 'tres\nlíneas', '', ''])
  // With a key held it is the box's own arrow.
  for (const held of ['Shift', 'Meta', 'Alt', 'Control']) expect(await press(`{${held}>}{ArrowUp}{/${held}}`)).toBe('')
  // What is being written stays.
  await user.type(box(), 'dos y medio')
  expect([await press('{ArrowUp}'), await press('{ArrowDown}')]).toEqual(['dos y medio', 'dos y medio'])
  // Neither what is typed the same as something said.
  await user.clear(box())
  await user.type(box(), 'uno')
  expect([await press('{ArrowUp}'), await press('{ArrowDown}')]).toEqual(['uno', 'uno'])
  // Nor what someone else put in the box after one was brought back.
  await user.clear(box())
  await press('{ArrowUp}')
  act(() => setDraft('aaaaaaa1', { text: 'de otro sitio' }))
  expect(await press('{ArrowUp}')).toBe('de otro sitio')
  // Nor what is typed the same as the second thing said.
  await user.clear(box())
  await user.type(box(), 'dos')
  expect(await press('{ArrowUp}')).toBe('dos')
  // Inside one of several lines the arrow is the box's.
  await user.clear(box())
  await press('{ArrowUp}')
  expect([box().value, box().selectionStart]).toEqual(['tres\nlíneas', 0])
  expect(await press('{ArrowDown}')).toBe('tres\nlíneas')
  box().setSelectionRange(9, 9)
  expect(await press('{ArrowUp}')).toBe('tres\nlíneas')
  expect(await press('{ArrowDown}')).toBe('')
  await press('{ArrowUp}')
  await press('{ArrowUp}')
  expect([box().value, box().selectionStart]).toEqual(['uno', 3])
})
