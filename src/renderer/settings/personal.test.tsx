// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { UiState } from '../../preload/api'
import type { Own } from '../../preload/own'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

const BASE: UiState = { tutorialSeen: true, theme: 'light', folded: {}, look: 'dock' }
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const rail = (): HTMLElement => document.querySelector<HTMLElement>('.rail')!
const sections = (): (string | null)[] => [...rail().querySelectorAll('.ri')].map((b) => b.getAttribute('title'))
const group = (name: string): HTMLElement => screen.getByRole('group', { name })
const pressed = (name: string): string[] => [...group(name).querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent!)
const mark = (key: string): string | null => document.documentElement.getAttribute(`data-own-${key}`)
const last = (api: ReturnType<typeof mockApi>): Partial<UiState> => vi.mocked(api.ui.set).mock.calls.at(-1)![0]
const open = async (own?: Own, more: Partial<UiState> = {}) => {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart'), workspace('aaaaaaa2', 'feat/mail')], states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you' } }, { ...BASE, ...(own && { own }), ...more })
  render(<App />)
  await screen.findAllByText('feat/cart').catch(() => screen.findByRole('navigation', { name: 'Pantallas' }))
  return { user, api }
}
const personal = async (user: ReturnType<typeof userEvent.setup>, part?: string): Promise<void> => {
  await user.click(within(rail()).getByRole('button', { name: 'Ajustes' }))
  await user.click(within(screen.getByRole('navigation', { name: 'Secciones de Ajustes' })).getByText('A tu gusto'))
  if (part) await user.click(within(group('Partes')).getByRole('button', { name: part }))
}

it('a choice is worn at once and pressing the usual one takes it away', async () => {
  const { user, api } = await open()
  await personal(user)
  expect(pressed('Color principal')).toEqual(['Azul'])
  await user.click(within(group('Color principal')).getByRole('button', { name: 'Violeta' }))
  expect([pressed('Color principal'), mark('accent'), last(api)]).toEqual([['Violeta'], 'violet', { own: { accent: 'violet' } }])
  await user.click(within(group('Tamaño')).getByRole('button', { name: 'Grande' }))
  expect([mark('accent'), mark('size'), vi.mocked(window.atril.zoom).mock.calls.at(-1)]).toEqual(['violet', 'large', [1.12]])
  await user.click(within(group('Tamaño')).getByRole('button', { name: 'Pequeño' }))
  expect(vi.mocked(window.atril.zoom).mock.calls.at(-1)).toEqual([0.92])
  await user.click(within(group('Tamaño')).getByRole('button', { name: 'Normal' }))
  await user.click(within(group('Color principal')).getByRole('button', { name: 'Azul' }))
  expect([mark('accent'), mark('size'), vi.mocked(window.atril.zoom).mock.calls.at(-1)]).toEqual([null, null, [1]])
  expect(last(api).own).toEqual({ accent: undefined, size: undefined })
})

it('Libretto is taken out only where it is a section', async () => {
  const { user } = await open(undefined, { look: undefined as never })
  const libretto = (): HTMLElement | null => within(group('Secciones')).queryByRole('button', { name: 'Libretto' })
  await personal(user, 'El muelle')
  expect(sections()).toContain('Libretto')
  await user.click(libretto()!)
  expect(sections()).not.toContain('Libretto')
  cleanup()
  const dock = await open(undefined, { look: 'dock' })
  await personal(dock.user, 'El muelle')
  expect(libretto()).toBeNull()
})

it('a section taken out leaves the bar and is still found', async () => {
  const { user, api } = await open()
  expect(sections()).toContain('Pods')
  await personal(user, 'El muelle')
  await user.click(within(group('Secciones')).getByRole('button', { name: 'Pods' }))
  await user.click(within(group('Secciones')).getByRole('button', { name: 'Bots' }))
  expect([sections().includes('Pods'), sections().includes('Bots'), sections().some((s) => s!.startsWith('Trabajo')), last(api)]).toEqual([false, false, true, { own: { hide: ['sec-pods', 'sec-bots'] } }])
  await user.click(within(group('Secciones')).getByRole('button', { name: 'Bots' }))
  expect([sections().includes('Pods'), sections().includes('Bots')]).toEqual([false, true])
  await user.click(screen.getByRole('button', { name: 'Buscar' }))
  await user.keyboard('Pods')
  await user.keyboard('{Enter}')
  // The one in front is never missing from its bar.
  await waitFor(() => expect(sections()).toContain('Pods'))
})

it('what is above is there only when it is wanted', async () => {
  await open()
  const seen = (): boolean[] => [document.querySelector('.quota-bar') !== null, [...document.querySelectorAll('.topbar b, header b')].some((b) => /te espera/.test(b.textContent!))]
  await waitFor(() => expect(seen()).toEqual([true, true]))
  cleanup()
  await open({ hide: ['top-waits'] })
  await waitFor(() => expect(seen()).toEqual([true, false]))
  cleanup()
  await open({ hide: ['top-usage'] })
  await waitFor(() => expect(seen()).toEqual([false, true]))
})

it('atril opens where it was asked to', async () => {
  const now = (): string | null | undefined => rail().querySelector('[aria-current]')?.querySelector('.rname')?.textContent
  await open()
  expect(now()).toBe('Trabajo')
  cleanup()
  await open({ opens: 'board' })
  await waitFor(() => expect(now()).toBe('Tablero'))
  cleanup()
  // Batuta is only there when it is switched on.
  await open({ opens: 'batuta' })
  expect(now()).toBe('Trabajo')
})

it('the works go in the order asked for', async () => {
  const names = (): string[] => [...document.querySelectorAll('.works .wk')].map((w) => w.querySelector('.wk-open')!.textContent!)
  await open()
  await waitFor(() => expect(names()).toEqual(['feat/cart', 'feat/mail']))
  cleanup()
  await open({ order: 'waiting' })
  await waitFor(() => expect(names()).toEqual(['feat/mail', 'feat/cart']))
})

it('its phrases and its name are the ones written', async () => {
  const { user, api } = await open({ working: 'Dándole', waits: 'Te toca' })
  const cards = (): string => document.querySelector('.works')!.textContent!
  await waitFor(() => expect(cards()).toMatch(/Dándole.*Te toca/))
  await personal(user, 'Tus frases')
  const box = screen.getByLabelText<HTMLInputElement>('Mientras trabaja')
  expect([box.value, box.maxLength]).toEqual(['Dándole', 32])
  await user.clear(box)
  expect(last(api).own).toEqual({ working: undefined, waits: 'Te toca' })
  // A space in the middle of writing is not eaten.
  await user.type(box, 'A tope ')
  expect([box.value, last(api).own]).toEqual(['A tope ', { working: 'A tope', waits: 'Te toca' }])
})

it('a style is saved, worn, taken away and gone back from', async () => {
  const { user, api } = await open({ accent: 'pink', rules: 'mine' })
  await personal(user, 'Tus estilos')
  await user.click(screen.getByRole('button', { name: 'Guardar este' }))
  expect(vi.mocked(api.ui.set)).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Nombre del estilo'), ' Mío {Enter}')
  expect(last(api)).toEqual({ styles: { Mío: { theme: 'light', palette: undefined, own: { accent: 'pink' } } } })
  expect([screen.getByRole('status', { name: '' }).textContent, pressed('Los tuyos')]).toEqual(['Guardado como «Mío».', ['Mío']])
  await user.click(within(group('Empieza por uno')).getByRole('button', { name: 'Noche' }))
  expect([mark('accent'), last(api).theme, last(api).own!.accent, pressed('Los tuyos')]).toEqual(['violet', 'dark', 'violet', []])
  await user.click(within(group('Empieza por uno')).getByRole('button', { name: 'Como viene' }))
  expect([mark('accent'), 'accent' in last(api).own!, last(api).own!.accent]).toEqual([null, true, undefined])
  // What the person wrote is not of the look, and stays.
  expect(last(api).own!.rules).toBe('mine')
  expect(pressed('Empieza por uno')).toEqual(['Como viene'])
  await personal(user, 'Cómo te habla')
  expect(screen.getByLabelText<HTMLTextAreaElement>('Con tus palabras').value).toBe('mine')
  await personal(user, 'Tus estilos')
  await user.click(within(group('Los tuyos')).getByRole('button', { name: 'Mío' }))
  expect(mark('accent')).toBe('pink')
  await user.click(screen.getByRole('button', { name: 'Quitar Mío' }))
  expect(last(api)).toEqual({ styles: {} })
})

it('a style is shared without what is only of its person', async () => {
  const { user, api } = await open({ accent: 'teal', rules: 'mine', you: 'Ana' })
  let copied = ''
  const clipboard = { writeText: vi.fn((s: string) => ((copied = s), Promise.resolve())), readText: vi.fn(() => Promise.resolve(copied)) }
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
  await personal(user, 'Tus estilos')
  await user.click(screen.getByRole('button', { name: 'Copiar mi estilo' }))
  expect(JSON.parse(copied)).toEqual({ theme: 'light', own: { accent: 'teal' } })
  copied = JSON.stringify({ theme: 'dark', own: { accent: 'orange', rules: 'theirs', you: 'Eve' } })
  await user.click(screen.getByRole('button', { name: 'Traer el que he copiado' }))
  await waitFor(() => expect(mark('accent')).toBe('orange'))
  expect(last(api)).toMatchObject({ theme: 'dark', own: { accent: 'orange', rules: 'mine', you: 'Ana' } })
  // Only its colours, and a palette nobody knows.
  copied = JSON.stringify({ theme: 'light', palette: 'x', own: {} })
  await user.click(screen.getByRole('button', { name: 'Traer el que he copiado' }))
  await waitFor(() => expect(mark('accent')).toBeNull())
  expect([last(api).theme, 'palette' in last(api)]).toEqual(['light', false])
  const before = vi.mocked(api.ui.set).mock.calls.length
  for (const bad of ['not json', '{"own":{"accent":"comic"}}', 'null']) {
    copied = bad
    await user.click(screen.getByRole('button', { name: 'Traer el que he copiado' }))
    expect(await screen.findByText('Lo que has copiado no es un estilo de Atril.')).toBeTruthy()
  }
  expect(vi.mocked(api.ui.set).mock.calls).toHaveLength(before)
  clipboard.writeText.mockRejectedValueOnce(new Error('no'))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Copiar mi estilo' })))
  expect(await screen.findByText('No se ha podido copiar.')).toBeTruthy()
})

it('one more look than there is room for is not saved', async () => {
  const { user, api } = await open({ accent: 'pink' }, { styles: Object.fromEntries([...Array(40).keys()].map((i) => [`s${i}`, { own: {} }])) })
  await personal(user, 'Tus estilos')
  await user.type(screen.getByLabelText('Nombre del estilo'), 'otro{Enter}')
  expect([screen.getByRole('status', { name: '' }).textContent, vi.mocked(api.ui.set).mock.calls.length]).toEqual(['Caben 40: quita uno antes.', 0])
  await user.clear(screen.getByLabelText('Nombre del estilo'))
  await user.type(screen.getByLabelText('Nombre del estilo'), 's3{Enter}')
  expect(last(api).styles!['s3']).toMatchObject({ own: { accent: 'pink' } })
})

it('in the usual look what only the dock has says so', async () => {
  const says = (): number => screen.queryAllByText('Se nota cuando Atril tiene la forma del Muelle (Apariencia).').length
  const { user } = await open({ hide: ['top-usage'] }, { look: undefined })
  expect(document.querySelector('.quota-bar')).toBeNull()
  await personal(user, 'Tarjetas')
  expect(says()).toBe(2)
  cleanup()
  const docked = await open()
  await personal(docked.user, 'Tarjetas')
  expect(says()).toBe(0)
})

it('the phrases are said in the usual look too', async () => {
  const says = { working: 'Currando', waits: 'Ven aquí', done: 'Míralo' }
  const { user } = await open(says, { look: undefined })
  const row = (id: string): string => document.querySelector(`.col.left [data-work=${id}]`)!.textContent!
  await waitFor(() => expect(row('aaaaaaa1')).toContain('Currando'))
  expect(document.querySelector('.col.left [data-work=aaaaaaa2] .mark')!.getAttribute('title')).toBe('Ven aquí')
  await user.click(document.querySelector<HTMLElement>('.col.left [data-work=aaaaaaa1] .ws-row')!)
  expect(document.querySelector('.whead .state')!.textContent!.trim()).toBe('Currando')
})

it('the sample has the shape of Atril', async () => {
  const shape = (): string => document.querySelector('.own-sample')!.className
  const { user } = await open(undefined, { look: undefined })
  await personal(user, 'Tarjetas')
  expect([shape(), document.querySelector('.own-sample .own-top')]).toEqual(['own-sample', null])
  cleanup()
  const docked = await open()
  await personal(docked.user, 'Tarjetas')
  expect([shape(), !!document.querySelector('.own-sample .own-top')]).toEqual(['own-sample docked', true])
})
