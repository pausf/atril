// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Bot, Bots } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const bot = (name: string, more: Partial<Bot> = {}): Bot => ({ id: name.toLowerCase(), name, waits: [], turns: [], ...more })
async function open(data: Bots, wide = true) {
  mockSystemTheme(false, wide)
  mockApi({ workspaces: [workspace('w1', 'shop')], avisos: [{ id: 'n', kind: 'bot', title: 'Ada', detail: 'Te pide permiso: ls', at: Date.now(), read: false, vars: { bot: 'ada' } }] })
  const b = vi.mocked(window.atril.bots)
  b.get.mockResolvedValue(data)
  render(<App />)
  await screen.findByRole('button', { name: 'Abrir proyecto' })
  return {
    user: userEvent.setup(),
    set: async (d: Bots): Promise<void> => {
      b.get.mockResolvedValue(d)
      await act(async () => b.onChange.mock.calls.forEach(([cb]) => cb()))
    }
  }
}
const side = (): HTMLElement | null => document.querySelector('.side-bots')
const row = (name: string): HTMLElement => within(side()!).getByRole('button', { name: new RegExp(`^${name}`) })

it('the bots are in the sidebar', async () => {
  const ada = bot('Ada', { icon: 'mr', turns: [{ id: 'd', at: 0, by: 'me', text: 'x', state: 'completed' }] })
  const { user, set } = await open({ state: 'ok', bots: [ada, bot('Otto', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] }), bot('Vera', { turns: [{ id: 't', at: 0, by: 'me', text: 'x', state: 'running' }] })] })
  await waitFor(() => expect(side()).not.toBeNull())
  // Under what scrolls, over the foot.
  expect([side()!.previousElementSibling!.className, side()!.nextElementSibling!.className]).toEqual(['side-scroll', 'side-foot'])
  expect(within(side()!).getAllByRole('button').map((e) => e.textContent)).toEqual(['Ada', 'OOttoTe necesita', 'VVeraTrabajando…'])
  expect(within(side()!).getByRole('heading', { name: 'Bots' })).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Tus bots' })).toBe(side())
  const face = (name: string): HTMLElement => row(name).querySelector<HTMLElement>('.bot-face')!
  expect([face('Ada').style.width, face('Ada').style.height, face('Ada').querySelector('svg')!.getAttribute('width')]).toEqual(['22px', '22px', '14'])
  expect([row('Ada').querySelector('svg') !== null, row('Otto').querySelector('svg')]).toEqual([true, null])
  expect(within(side()!).getAllByRole('button').map((e) => e.getAttribute('aria-current'))).toEqual([null, null, null])
  // From any screen, to that bot.
  await user.click(row('Vera'))
  await screen.findByRole('region', { name: 'Vera' })
  expect(row('Vera').getAttribute('aria-current')).toBe('true')
  await user.click(row('Ada'))
  const talk = await screen.findByRole('region', { name: 'Ada' })
  expect([row('Vera').getAttribute('aria-current'), row('Ada').getAttribute('aria-current')]).toEqual([null, 'true'])
  // The sidebar is beside it: the screen does not say the list again, and says whose the conversation is.
  expect(screen.queryByRole('navigation', { name: 'Tus bots' })).toBeNull()
  expect(document.querySelector('.bots-in')!.className).toBe('bots-in listed')
  expect(within(talk).getByRole('heading', { name: 'Ada' })).toBeTruthy()
  expect(within(talk).getByRole('button', { name: 'Editar' })).toBeTruthy()
  // What is being typed outlives a look at OpenBot that fails.
  await user.click(within(talk).getByRole('button', { name: 'Editar' }))
  await user.type(screen.getByLabelText('Puesto'), 'Guardia')
  await set({ state: 'off' })
  expect(screen.getByLabelText<HTMLInputElement>('Puesto').value).toBe('Guardia')
  await set({ state: 'ok', bots: [ada] })
  await user.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Skills' }))
  expect(row('Ada').getAttribute('aria-current')).toBeNull()
  for (const none of [{ state: 'off' as const }, { state: 'ok' as const, bots: [] }]) {
    await set({ state: 'ok', bots: [ada] })
    expect(side()).not.toBeNull()
    await set(none)
    expect(side()).toBeNull()
  }
})

it('with no room for the sidebar the list is in the screen', async () => {
  const { user, set } = await open({ state: 'ok', bots: [bot('Ada'), bot('Otto')] }, false)
  await user.click(screen.getByRole('button', { name: /^Bots/ }))
  const list = within(await screen.findByRole('navigation', { name: 'Tus bots' }))
  await user.click(list.getByRole('button', { name: /Otto/ }))
  expect(await screen.findByRole('region', { name: 'Otto' })).toBeTruthy()
  expect(document.querySelector('.bots-in')!.className).toBe('bots-in')
  await set({ state: 'ok', bots: [bot('Ada'), bot('Otto', { turns: [{ id: 't', at: 0, by: 'me', text: 'x', state: 'queued' }] }), bot('Vera', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] })] })
  expect(list.getAllByRole('button').map((e) => [e.textContent, e.getAttribute('aria-current'), e.querySelector('small')!.className])).toEqual([['AAdaLibre', null, ''], ['OOttoTrabajando…', 'true', ''], ['VVeraTe necesita', null, 'waits']])
})

it('a notice of a bot is in the list and leads to it', async () => {
  const { user } = await open({ state: 'ok', bots: [bot('Otto', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] }), bot('Ada')] })
  await user.click(screen.getByRole('button', { name: /^Avisos/ }))
  const line = within(await screen.findByRole('list', { name: 'Avisos' })).getByRole('button', { name: /Ada/ })
  expect([line.textContent!.startsWith('Bot'), line.textContent!.includes('Te pide permiso: ls')]).toEqual([true, true])
  await user.click(line)
  expect(await screen.findByRole('region', { name: 'Ada' })).toBeTruthy()
})
