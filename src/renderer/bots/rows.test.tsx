// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Bot, Bots, NextBot } from '../../preload/api'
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
  mockApi({ workspaces: [workspace('w1', 'shop')], notices: [{ id: 'n', kind: 'bot', title: 'Ada', detail: 'Te pide permiso: ls', at: Date.now(), read: false, vars: { bot: 'ada' } }] })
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
  const ada = bot('Ada', { label: 'Revisar las peticiones', icon: 'git-pull-request', face: { character: 'drop', colour: 'red' }, turns: [{ id: 'd', at: 0, by: 'me', text: 'x', state: 'completed' }] })
  const { user, set } = await open({ state: 'ok', bots: [ada, bot('Otto', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] }), bot('Vera', { turns: [{ id: 't', at: 0, by: 'me', text: 'x', state: 'running' }] })] })
  await waitFor(() => expect(side()).not.toBeNull())
  // Under what scrolls, over the foot.
  expect([side()!.previousElementSibling!.className, side()!.nextElementSibling!.className]).toEqual(['side-scroll', 'side-foot'])
  const rows = (): HTMLElement[] => within(side()!).getAllByRole('button').filter((e) => e.getAttribute('aria-label') !== 'Nuevo bot')
  expect(rows().map((e) => e.textContent)).toEqual(['AdaRevisar las peticiones', 'OttoTe necesita', 'VeraTrabajando…'])
  // Under its name, whole in its title, with its icon in the colour of its face.
  const cares = row('Ada').querySelector<HTMLElement>('.bot-cares')!
  expect([cares.title, cares.className, cares.querySelectorAll('svg').length, cares.previousElementSibling!.textContent, row('Otto').querySelector('.bot-cares')]).toEqual(['Revisar las peticiones', 'bot-cares face-red', 1, 'Ada', null])
  expect(within(side()!).getByRole('heading', { name: 'Bots' })).toBeTruthy()
  expect(screen.getByRole('region', { name: 'Tus bots' })).toBe(side())
  const face = (name: string): HTMLElement => row(name).querySelector<HTMLElement>('.bot-face')!
  expect([face('Ada').style.width, face('Ada').style.height]).toEqual(['22px', '22px'])
  // How each is, on its face too.
  expect(['Ada', 'Otto', 'Vera'].map((n) => face(n).className)).toEqual(['bot-face awake', 'bot-face waits', 'bot-face busy'])
  expect(rows().map((e) => e.getAttribute('aria-current'))).toEqual([null, null, null])
  // From any screen, to that bot.
  await user.click(row('Vera'))
  await screen.findByRole('region', { name: 'Vera' })
  // The screen says which one it shows once it shows it.
  await waitFor(() => expect(row('Vera').getAttribute('aria-current')).toBe('true'))
  await user.click(row('Ada'))
  const talk = await screen.findByRole('region', { name: 'Ada' })
  await waitFor(() => expect([row('Vera').getAttribute('aria-current'), row('Ada').getAttribute('aria-current')]).toEqual([null, 'true']))
  // The sidebar is beside it: the screen does not say the list again, and says whose the conversation is.
  expect(screen.queryByRole('navigation', { name: 'Tus bots' })).toBeNull()
  expect(document.querySelector('.bots-in')!.className).toBe('bots-in listed')
  expect(within(talk).getByRole('heading', { name: 'Ada' })).toBeTruthy()
  expect(talk.querySelector('header .bot-cares')!.textContent).toBe('Revisar las peticiones')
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
  // With no bots, «+» alone while there is an OpenBot to make one in.
  for (const [none, there] of [[{ state: 'off' }, true], [{ state: 'ok', bots: [] }, true], [{ state: 'missing', installed: true }, true], [{ state: 'missing' }, false]] as [Bots, boolean][]) {
    await set({ state: 'ok', bots: [ada] })
    expect(rows()).toHaveLength(1)
    await set(none)
    expect([none.state, !!side(), side() && rows().length]).toEqual([none.state, there, there ? 0 : null])
  }
})

it('the one that waits to be made is at the end', async () => {
  const next: NextBot = { name: 'Lince', text: 'x', face: { character: 'ghost', colour: 'violet' }, label: 'Pagos', icon: 'credit-card' }
  const { user, set } = await open({ state: 'ok', bots: [bot('Ada')], next })
  await waitFor(() => expect(side()).not.toBeNull())
  expect(within(side()!).getAllByRole('button').map((e) => e.textContent)).toEqual(['', 'Ada', 'LinceAún no está en OpenBot'])
  expect([within(side()!).getByRole('button', { name: 'Nuevo bot' }).title, row('Lince').querySelector('small')!.className]).toEqual(['Nuevo bot', ''])
  expect(row('Lince').querySelector('.bot-face svg')!.getAttribute('class')).toBe('face-violet')
  await set({ state: 'ok', bots: [bot('Ada'), bot('Uno')], next: { ...next, is: { id: 'uno', name: 'Uno' } } })
  expect([row('Lince').textContent, row('Lince').querySelector('small')!.className]).toEqual(['Lince¿Es este?', 'waits'])
  // To «Bots», on what is left to do for it.
  await user.click(row('Lince'))
  expect(screen.getByRole('dialog', { name: 'Lo que falta para Lince' })).toBeTruthy()
  expect(document.querySelector('.tasks-screen.bots')).not.toBeNull()
  // It waits though there is no OpenBot to be seen.
  await set({ state: 'missing', next })
  expect(row('Lince')).toBeTruthy()
})

it('with no room for the sidebar the list is in the screen', async () => {
  const { user, set } = await open({ state: 'ok', bots: [bot('Ada'), bot('Otto')] }, false)
  await user.click(screen.getByRole('button', { name: /^Bots/ }))
  const list = within(await screen.findByRole('navigation', { name: 'Tus bots' }))
  await user.click(list.getByRole('button', { name: /Otto/ }))
  expect(await screen.findByRole('region', { name: 'Otto' })).toBeTruthy()
  expect(document.querySelector('.bots-in')!.className).toBe('bots-in')
  await set({ state: 'ok', bots: [bot('Ada'), bot('Otto', { label: 'Pagos', icon: 'credit-card', turns: [{ id: 't', at: 0, by: 'me', text: 'x', state: 'queued' }] }), bot('Vera', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] })] })
  expect(list.getAllByRole('button').map((e) => [e.textContent, e.getAttribute('aria-current'), e.querySelector('small:not(.bot-cares)')!.className])).toEqual([['AdaLibre', null, ''], ['OttoPagosTrabajando…', 'true', ''], ['VeraTe necesita', null, 'waits']])
})

it('a notice of a bot is in the list and leads to it', async () => {
  const { user } = await open({ state: 'ok', bots: [bot('Otto', { waits: [{ id: 's', kind: 'there', inOpenBot: true }] }), bot('Ada')] })
  await user.click(screen.getByRole('button', { name: /^Avisos/ }))
  const line = within(await screen.findByRole('list', { name: 'Avisos' })).getByRole('button', { name: /Ada/ })
  expect([line.textContent!.startsWith('Bot'), line.textContent!.includes('Te pide permiso: ls')]).toEqual([true, true])
  await user.click(line)
  expect(await screen.findByRole('region', { name: 'Ada' })).toBeTruthy()
})
