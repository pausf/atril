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
  // The works may be there before what is kept has been read.
  if ({ ...BASE, ...more }.look === 'dock') await waitFor(() => expect(document.querySelector('.docked')).toBeTruthy())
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
  expect([pressed('Secciones').includes('Pods'), pressed('Secciones').includes('Bots')]).toEqual([false, true])
  expect(document.documentElement.getAttribute('data-own-hide')).toBe('sec-pods')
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
  // Who waits above is only of the dock, and so is the width of the chat.
  await personal(user, 'El muelle')
  expect(says()).toBe(1)
  await personal(user, 'Chat')
  expect(says()).toBe(1)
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

const read = (): unknown[] =>
  [...document.querySelectorAll('.own-group')].map((g) => [
    g.querySelector('h4')!.textContent,
    ...[...g.querySelectorAll('.hint2,.own-picks button')].map((e) => e.textContent),
    ...[...g.querySelectorAll('input,textarea')].map((e) => [e.tagName, e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('maxlength')])
  ])

it('every part offers its own choices, with the usual one first', async () => {
  const { user } = await open()
  await personal(user)
  const seen: Record<string, unknown[]> = {}
  for (const b of within(group('Partes')).getAllByRole('button')) {
    await user.click(b)
    expect(pressed('Partes')).toEqual([b.textContent])
    seen[b.textContent!] = read()
    expect([...document.querySelectorAll('[data-swatch]')].map((s) => s.getAttribute('data-swatch'))).toEqual(b.textContent === 'Aspecto' ? ['blue', 'violet', 'orange', 'teal', 'pink', 'graphite'] : [])
  }
  expect(seen).toEqual({
    Aspecto: [
      ['Color principal', 'Azul', 'Violeta', 'Naranja', 'Turquesa', 'Rosa', 'Grafito'],
      ['Letra', 'La del Mac', 'Redondeada', 'Con serifa'],
      ['Tamaño', 'Normal', 'Pequeño', 'Grande'],
      ['Letra del código', 'Menlo', 'Courier'],
      ['Esquinas', 'Suaves', 'Redondas', 'Rectas'],
      ['Espacio', 'Normal', 'Junto', 'Amplio'],
      ['Movimiento', 'Normal', 'Quieto']
    ],
    'El muelle': [
      ['Secciones', 'Las que quites siguen en el buscador (⌘K).', 'Batuta', 'Tareas', 'Tablero', 'MR', 'QA', 'Automatizaciones', 'Pods', 'Bots', 'Skills'],
      ['Al abrir Atril', 'Trabajo', 'Batuta', 'Tareas', 'Tablero', 'Avisos'],
      ['Quién te espera', 'Arriba, a la vista'],
      ['Lo que has gastado', 'A la vista']
    ],
    Tarjetas: [
      ['Qué dice cada trabajo', 'Proyecto', 'Rama', 'Paso', 'Qué hace', 'Cambios', 'Tiempo'],
      ['Orden', 'Siempre el mismo', 'Primero quien te espera', 'Por proyecto']
    ],
    Chat: [
      ['Ancho', 'Ancho', 'Estrecho'],
      ['Tus mensajes', 'De tu color', 'Verde', 'Gris'],
      ['Comandos', 'Oscuro', 'Claro', 'Sin verlos'],
      ['Pasos en el chat', 'Todo', 'Solo lo importante'],
      ['Enviar con', 'Con ↩ solo, ⇧↩ hace una línea nueva.', '⌘↩', '↩'],
      ['Cómo se llama Claude', ['INPUT', 'Cómo se llama Claude', 'Claude', '24']]
    ],
    'Cómo te habla': [
      ['Tono', 'Se le dice a Claude al empezar un trabajo. Lo que ya ha escrito nunca se cambia.', 'El suyo', 'Directo', 'Cercano', 'Profe', 'Con humor'],
      ['Cómo te llama', ['INPUT', 'Cómo te llama', 'Tu nombre', '40']],
      ['Con tus palabras', ['TEXTAREA', 'Con tus palabras', 'Por ejemplo: explícame las cosas como si empezara hoy', '600']]
    ],
    'Tus frases': [
      ['Mientras trabaja', ['INPUT', 'Mientras trabaja', 'Trabajando', '32']],
      ['Cuando te necesita', ['INPUT', 'Cuando te necesita', 'Te necesita', '32']],
      ['Cuando termina', ['INPUT', 'Cuando termina', 'Por revisar', '32']]
    ],
    'Tus estilos': [
      ['Empieza por uno', 'Como viene', 'Calma', 'Noche', 'Mínimo'],
      ['Los tuyos', 'Guardar este', ['INPUT', 'Nombre del estilo', 'Nombre del estilo', '40']],
      ['Compartir', 'Copiar mi estilo', 'Traer el que he copiado']
    ]
  })
})

it('a box not written in is empty and is tidied on leaving it', async () => {
  const { user } = await open()
  await personal(user, 'Tus frases')
  const box = screen.getByLabelText<HTMLInputElement>('Cuando termina')
  expect(box.value).toBe('')
  await user.type(box, 'Ya ')
  await user.tab()
  expect(box.value).toBe('Ya')
})

it('each look to start from wears what it says', async () => {
  const { user, api } = await open()
  await personal(user, 'Tus estilos')
  const worn = async (name: string): Promise<unknown> => {
    await user.click(within(group('Empieza por uno')).getByRole('button', { name }))
    expect(pressed('Empieza por uno')).toEqual([name])
    const { theme, palette, own } = last(api)
    return { theme, palette, own: Object.fromEntries(Object.entries(own!).filter(([, v]) => v !== undefined)) }
  }
  expect(await worn('Calma')).toEqual({ theme: 'light', palette: 'original', own: { accent: 'teal', corners: 'round', space: 'airy', motion: 'calm', bubble: 'grey' } })
  expect(await worn('Noche')).toEqual({ theme: 'dark', palette: 'original', own: { accent: 'violet', corners: 'round' } })
  expect(await worn('Mínimo')).toEqual({
    theme: 'light',
    palette: 'original',
    own: { accent: 'graphite', corners: 'square', space: 'tight', commands: 'hidden', bubble: 'grey', hide: ['card-step', 'card-says', 'card-time', 'top-usage'] }
  })
})

it('a saved look is the one worn only when its theme, its colours and its choices all match', async () => {
  const look = { theme: 'light' as const, palette: 'original' as const, own: { accent: 'pink' as const } }
  const { user } = await open(look.own, {
    palette: 'original',
    styles: { same: look, choice: { ...look, own: { accent: 'teal' } }, theme: { ...look, theme: 'dark' }, palette: { ...look, palette: undefined } }
  })
  await personal(user, 'Tus estilos')
  expect(pressed('Los tuyos')).toEqual(['same'])
})

it('a copied look keeps a palette that is known, and a copy that works is said', async () => {
  const { user, api } = await open()
  let copied = JSON.stringify({ theme: 'dark', palette: 'original', own: {} })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s: string) => ((copied = s), Promise.resolve()), readText: () => Promise.resolve(copied) }, configurable: true })
  await personal(user, 'Tus estilos')
  await user.click(screen.getByRole('button', { name: 'Traer el que he copiado' }))
  await waitFor(() => expect(screen.getByRole('status', { name: '' }).textContent).toBe('Aquí lo tienes. Si te gusta, guárdalo con un nombre.'))
  expect(last(api).palette).toBe('original')
  await user.click(screen.getByRole('button', { name: 'Copiar mi estilo' }))
  await waitFor(() => expect(screen.getByRole('status', { name: '' }).textContent).toBe('Copiado: pégaselo a quien quieras.'))
})

it('saving a look does not reload the window, and removing one leaves the others', async () => {
  const { user, api } = await open(undefined, { styles: { one: { own: {} }, two: { own: {} } } })
  await personal(user, 'Tus estilos')
  expect([screen.getByRole('status', { name: '' }).textContent, screen.getByLabelText<HTMLInputElement>('Nombre del estilo').value]).toEqual(['', ''])
  expect(fireEvent.submit(document.querySelector('form.own-picks')!)).toBe(false)
  await user.type(screen.getByLabelText('Nombre del estilo'), 'three{Enter}')
  expect(screen.getByLabelText<HTMLInputElement>('Nombre del estilo').value).toBe('')
  await user.click(screen.getByRole('button', { name: 'Quitar one' }))
  expect(Object.keys(last(api).styles!)).toEqual(['two', 'three'])
})

it('the sample wears what is chosen', async () => {
  const said = (selector: string): string[] => [...document.querySelectorAll(`.own-sample ${selector}`)].map((e) => e.textContent!)
  const all = (): unknown => ({
    top: said('.own-top > *'),
    works: said('.wk-main > b'),
    marks: [...document.querySelectorAll('.own-sample .wk')].map((w) => w.className),
    projects: said('.wk-of'),
    branches: said('.wk-branch > span:last-child'),
    asks: said('.wk-says'),
    states: said('.wk-foot b'),
    lines: said('.wk-lines'),
    times: said('time'),
    chat: said('.ch-me, .own-claude, code, .composer-row')
  })
  const first = await open()
  await personal(first.user, 'Tarjetas')
  expect(all()).toEqual({
    top: ['1 te espera', 'Queda 66 %'],
    works: ['Pago en Safari', 'Descuentos'],
    marks: ['wk run', 'wk you'],
    projects: ['tienda', 'pedidos'],
    branches: ['fix/pay', 'feat/offer'],
    asks: ['¿Se acumulan?'],
    states: ['Trabajando', 'Te necesita'],
    lines: ['+57 −12', '+57 −12'],
    times: ['3 min', '3 min'],
    chat: ['El pago falla en Safari, ¿lo miras?', 'ClaudeEncontrado: faltaba la cookie.', '❯ pnpm test', 'Escribe al agente…  ⌘↩ envía']
  })
  cleanup()
  const second = await open({ order: 'waiting', hide: ['top-waits'], working: 'Dándole', waits: 'Te toca', claude: 'Pepe', you: 'Ana', send: 'enter' }, { look: undefined })
  await personal(second.user, 'Tarjetas')
  expect(all()).toMatchObject({
    top: [],
    works: ['Descuentos', 'Pago en Safari'],
    states: ['Te toca', 'Dándole'],
    lines: [],
    chat: ['El pago falla en Safari, ¿lo miras?', 'PepeEncontrado, Ana: faltaba la cookie.', '❯ pnpm test', 'Escribe al agente…  ↩ envía']
  })
  cleanup()
  const third = await open({ hide: ['top-waits'] })
  await personal(third.user, 'Tarjetas')
  expect(said('.own-top > *')).toEqual(['Queda 66 %'])
  cleanup()
  const both = await open({ hide: ['top-waits', 'top-usage'] })
  await personal(both.user, 'Tarjetas')
  expect(said('.own-top > *')).toEqual([])
  cleanup()
  const fourth = await open({ hide: ['top-usage'] })
  await personal(fourth.user, 'Tarjetas')
  expect(said('.own-top > *')).toEqual(['1 te espera'])
})

it('the works go by the name of their project when asked', async () => {
  mockApi({ workspaces: [{ ...workspace('aaaaaaa1', 'feat/cart'), repoId: 'web' }, { ...workspace('aaaaaaa2', 'feat/mail'), repoId: 'api' }] }, { ...BASE, own: { order: 'project' } })
  render(<App />)
  await waitFor(() => expect([...document.querySelectorAll('.works .wk .wk-open')].map((w) => w.textContent)).toEqual(['feat/mail', 'feat/cart']))
})

it('it can be opened while what is kept is still being read', async () => {
  const api = mockApi({}, BASE)
  vi.mocked(api.ui.get).mockReturnValue(new Promise(() => undefined))
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^(Ajustes|Settings)$/ }))
  await user.click(await screen.findByText(/^(A tu gusto|To your taste)$/, { selector: 'nav *' }))
  for (const part of screen.getByRole('group', { name: /^(Partes|Parts)$/ }).querySelectorAll('button')) {
    await user.click(part)
    expect(document.querySelectorAll('.own-group').length).toBeGreaterThan(0)
  }
  expect(document.querySelector('.own-sample')!.className).toBe('own-sample')
})

it('settings say whether anything was changed, and show the choices only in their section', async () => {
  const plain = await open()
  await plain.user.click(within(rail()).getByRole('button', { name: 'Ajustes' }))
  const nav = (): string => screen.getByRole('navigation', { name: 'Secciones de Ajustes' }).textContent!
  expect(nav()).toContain('A tu gustoComo viene')
  expect(document.querySelector('.own')).toBeNull()
  expect([...document.querySelectorAll('.set-section:not([hidden])')].filter((s) => s.childElementCount === 0)).toEqual([])
  expect(document.documentElement.getAttribute('data-own-hide')).toBe('')
  cleanup()
  const changed = await open({ accent: 'pink', hide: ['sec-pods', 'sec-bots'] })
  expect(document.documentElement.getAttribute('data-own-hide')).toBe('sec-pods sec-bots')
  await personal(changed.user)
  expect(nav()).toContain('A tu gustoCambiado por ti')
  expect(document.querySelector('.own')!.closest('[hidden]')).toBeNull()
})

it('the word for when it works is said only of what is working', async () => {
  mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart')], states: { aaaaaaa1: 'done' } }, { ...BASE, look: undefined, own: { working: 'Currando' } })
  render(<App />)
  // Its state comes after the row.
  await waitFor(() => expect(document.querySelector('.col.left [data-work=aaaaaaa1]')?.textContent).toContain('terminado'))
  expect(document.querySelector('.col.left [data-work=aaaaaaa1]')!.innerHTML).not.toContain('Currando')
})

it('a work at a step of its change says the state only while it works', async () => {
  const at = { stage: 'build' as const, change: 'cart', others: [], checklist: { file: 'proposal.md', closed: 1, total: 3, firstOpen: 'x' } }
  mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart'), workspace('aaaaaaa2', 'feat/mail')], states: { aaaaaaa1: 'done', aaaaaaa2: 'working' }, flows: { aaaaaaa1: { ...at, checklist: undefined }, aaaaaaa2: at } } as never, { ...BASE, look: undefined, reviewed: {} })
  render(<App />)
  const row = (id: string): string => document.querySelector(`.col.left [data-work=${id}] .ws-row`)?.textContent ?? ''
  await waitFor(() => expect([row('aaaaaaa1'), row('aaaaaaa2')]).toEqual(['feat/cartterminadoConstruir', 'feat/mailtrabajandotrabajando · Construir · 1 de 3 partes']))
})
