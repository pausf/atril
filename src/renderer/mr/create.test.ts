// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { BranchCard, BranchProject, MrItem, MrLists, NewMrPerson, NewMrRefusal, NewMrResult, NewMrStart } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

type Known = Extract<BranchCard, { why?: undefined }>
const card = (id: string, o: Partial<Known> = {}): Known => ({ id, title: `Trabajo ${id}`, branch: `feat/${id}`, base: 'main', ahead: 1, behind: 0, commits: ['uno'], dirty: 0, clash: [], state: 'done', rest: true, ...o })
const project = (cards: BranchCard[]): BranchProject => ({ id: 'shop-web', origin: 'github.com/acme/web', stale: false, cards })
const MR: MrItem = { forge: 'github', url: 'https://github.com/acme/web/pull/1', title: 'Envío con IVA', project: 'acme/web', author: 'pau', updatedAt: new Date().toISOString(), branch: 'feat/mr' }
const NEW: MrItem = { ...MR, url: 'https://github.com/acme/web/pull/2', title: 'La nueva', branch: 'feat/a' }
const lists = (o: Partial<MrLists> = {}): MrLists => ({ connected: ['github'], mine: [MR], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })
const START: NewMrStart = { branch: 'feat/a', base: 'main', head: 'abc', title: 'feat: descuento', body: '## Por qué', forge: 'github', clash: [], dirty: 0 }

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

async function branches(cards: BranchCard[], mrs = lists()) {
  cleanup()
  const api = mockApi({ mrs, branches: [project(cards)] })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('tab', { name: 'Ramas' }))
  await screen.findByRole('region', { name: 'shop-web' })
  return { api: vi.mocked(api.mrApi), user, menu: api.menu }
}
const button = (name: string): HTMLButtonElement => screen.getByRole('button', { name })
const page = (): HTMLElement | null => screen.queryByRole('region', { name: 'Crear MR' })
const title = (): HTMLInputElement => screen.getByLabelText('Título')
const body = (): HTMLTextAreaElement => screen.getByLabelText('Descripción')
/** Each test has a work of its own: what is written stays while Atril is open. */
async function open(id: string, start: NewMrStart | NewMrRefusal = START, before: (api: Awaited<ReturnType<typeof branches>>['api']) => void = () => undefined, mrs = lists()) {
  const s = await branches([card(id)], mrs)
  s.api.newStart.mockResolvedValue(start)
  before(s.api)
  await s.user.click(button('Crear MR'))
  if ('head' in start) await screen.findByLabelText('Título')
  return s
}
const sure = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.click(button('Crear MR'))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Crear MR' }))
}

it('the page of a new mr', async () => {
  const cards = [card('listo'), card('sucio', { dirty: 1 }), card('mr'), card('cero', { ahead: 0 }), card('choca', { clash: ['a.ts'] }), card('main', { branch: 'main' }), { id: 'x', title: 'Trabajo x', branch: 'feat/x', why: 'origin' as const }]
  const first = (name: string) => within(screen.getByRole('listitem', { name: `Trabajo ${name}` })).getAllByRole('button')[0]!
  await branches(cards)
  expect(['listo', 'sucio', 'mr', 'cero', 'main', 'x'].map((n) => first(n).textContent)).toEqual(['Crear MR', 'Crear MR', 'Ver su MR', 'Ir al trabajo', 'Ir al trabajo', 'Ir al trabajo'])
  expect([first('listo').className, first('sucio').className]).toEqual(['btn p', 'btn'])
  // What puts the branch right goes before.
  expect(first('choca').textContent).toBe('Que la IA lo resuelva')
  // «Sin MR a la vista» has it too, and is not the main one.
  await branches([card('listo')], lists({ mine: [], errors: [{ forge: 'gitlab', error: 'x', detail: '', fix: 'retry' }] }))
  expect(first('listo').className).toBe('btn')

  const { api, user } = await open('p1')
  expect([...page()!.querySelectorAll('h2, h3')].map((h) => h.textContent)).toEqual(['Crear MR', 'Antes de crearla', 'Quién la revisa'])
  expect(screen.queryByText(/^Tus MR abiertas/)).toBeNull()
  expect(api.newStart).toHaveBeenCalledWith('p1')
  expect([...page()!.querySelectorAll('.sub code')].map((c) => c.textContent)).toEqual(['feat/a', 'main'])
  expect([title().value, body().value, screen.getByLabelText<HTMLInputElement>('Como borrador').checked, button('Crear MR').disabled]).toEqual(['feat: descuento', '## Por qué', false, false])
  expect([document.activeElement, screen.queryByRole('tab', { name: 'Ramas' }), screen.queryByRole('button', { name: 'Actualizar' })]).toEqual([title(), null, null])
  await user.clear(title())
  expect(button('Crear MR').disabled).toBe(true)
  await user.type(title(), ' ')
  expect(button('Crear MR').disabled).toBe(true)
  await user.type(title(), 'Mío')
  await user.click(screen.getByLabelText('Como borrador'))
  // Back, by Escape or its button, to the button it came from; what was written is there on coming back.
  const off = vi.spyOn(document, 'removeEventListener')
  await user.keyboard('{Escape}')
  expect([page(), document.activeElement === button('Crear MR')]).toEqual([null, true])
  // It listens no more.
  expect(off.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1)
  await user.click(button('Crear MR'))
  await screen.findByLabelText('Título')
  expect([title().value, body().value, screen.getByLabelText<HTMLInputElement>('Como borrador').checked]).toEqual([' Mío', '## Por qué', true])
  await user.click(button('‹ Ramas'))
  expect(page()).toBeNull()

  // What cannot be read says why, and is read again.
  const bad = await open('p2', { error: 'Esa rama no tiene commits propios.', fix: 'retry' })
  await screen.findByText('Esa rama no tiene commits propios.')
  let fail: (e: Error) => void = () => undefined
  bad.api.newStart.mockImplementationOnce(() => new Promise((_, no) => (fail = no)))
  await bad.user.click(button('Volver a comprobar'))
  expect([page()!.querySelector('.empty')!.textContent, screen.queryByRole('alert')]).toEqual(['Mirando la rama…', null])
  await act(async () => fail(new Error('EPIPE')))
  expect(screen.getByRole('alert').textContent).toContain('No se ha podido hacer.')
  expect(screen.getByText('EPIPE')).toBeTruthy()
  bad.api.newStart.mockResolvedValue(START)
  await bad.user.click(button('Volver a comprobar'))
  expect(await screen.findByLabelText('Título')).toBeTruthy()
})

it('what is ready before creating it', async () => {
  const said = async (id: string, o: Partial<NewMrStart>) => {
    await open(id, { ...START, ...o })
    expect(button('Crear MR').disabled).toBe(false)
    return [...page()!.querySelectorAll('.new-checks li')].map((l) => [l.textContent, l.getAttribute('data-tone')])
  }
  expect(await said('q1', {})).toEqual([['Sin pruebas de QA', 'calm'], ['No choca con main', 'ok'], ['Todo confirmado', 'ok']])
  expect(await said('q2', { qa: { pass: 3, fail: 1, of: 5 }, clash: ['a.ts'], dirty: 1 })).toEqual([['QA: fallan 1 de 5', 'bad'], ['Choca con main', 'bad'], ['1 archivo sin confirmar: no irá', 'calm']])
  expect(await said('q3', { qa: { pass: 3, fail: 0, of: 5 }, clash: null, dirty: 2 })).toEqual([['QA: pasan 3 de 5', 'calm'], ['No sé si choca con main', 'calm'], ['2 archivos sin confirmar: no irán', 'calm']])
  expect((await said('q4', { qa: { pass: 5, fail: 0, of: 5 } }))[0]).toEqual(['QA: pasan 5 de 5', 'ok'])
})

it('the ai writes and yours comes back', async () => {
  const { api, user } = await open('w1')
  expect([screen.queryByRole('button', { name: 'Más corta' }), screen.queryByRole('button', { name: 'Volver a lo mío' }), screen.getByText('Usa tu plan de Claude').tagName]).toEqual([null, null, 'SPAN'])
  await user.type(title(), ' mío')
  let answer: (r: { title: string; body: string }) => void = () => undefined
  api.newWrite.mockImplementationOnce(() => new Promise((r) => (answer = r)))
  await user.click(button('Escribir con IA'))
  expect([title().disabled, body().disabled, button('Crear MR').disabled, button('Escribiendo…').disabled]).toEqual([true, true, true, true])
  await act(async () => answer({ title: 'De la IA', body: 'Largo' }))
  expect([title().value, body().value, title().disabled]).toEqual(['De la IA', 'Largo', false])
  api.newWrite.mockResolvedValueOnce({ title: 'Corta', body: 'Poco' })
  await user.click(button('Más corta'))
  expect([title().value, body().value, api.newWrite.mock.calls]).toEqual(['Corta', 'Poco', [['w1', false], ['w1', true]]])
  // What comes back is what was typed, not the longer one.
  await user.click(button('Volver a lo mío'))
  expect([title().value, body().value, screen.queryByRole('button', { name: 'Volver a lo mío' })]).toEqual(['feat: descuento mío', '## Por qué', null])
  api.newWrite.mockResolvedValueOnce({ error: 'Claude no ha podido escribirlo: 1' })
  await user.click(button('Escribir con IA'))
  expect([screen.getByRole('alert').textContent, title().value]).toEqual(['Claude no ha podido escribirlo: 1', 'feat: descuento mío'])
  // What it said goes when it is asked again; who left does not find its words replaced.
  api.newWrite.mockImplementationOnce(() => new Promise((r) => (answer = r)))
  await user.click(button('Escribir con IA'))
  expect(screen.queryByRole('alert')).toBeNull()
  await user.keyboard('{Escape}')
  await act(async () => answer({ title: 'Tarde', body: 'Tarde' }))
  await user.click(button('Crear MR'))
  expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe('feat: descuento mío')
})

it('creating asks first', async () => {
  const { api, user } = await open('c1')
  const openLink = vi.spyOn(window.atril.chat, 'open').mockResolvedValue(undefined)
  await user.type(title(), '!')
  await user.type(body(), ' sí')
  await user.click(button('Crear MR'))
  const dialog = screen.getByRole('dialog', { name: '¿Crear la MR de feat/a?' })
  expect([within(dialog).getByText('Se sube la rama y la ve todo el que tenga acceso.').tagName, document.activeElement!.textContent]).toEqual(['P', 'Cancelar'])
  // Escape closes the question alone.
  await user.keyboard('{Escape}')
  expect([screen.queryByRole('dialog'), page() !== null, api.newCreate.mock.calls]).toEqual([null, true, []])

  // Refused: why, and everything as it was.
  const refuse = async (r: NewMrResult): Promise<string | null> => {
    api.newCreate.mockResolvedValueOnce(r)
    await sure(user)
    const text = (await screen.findByRole('alert')).textContent
    expect(title().value).toBe('feat: descuento!')
    return text
  }
  expect(await refuse({ error: 'No he podido subir la rama.', detail: '! [rejected]' })).toBe('No he podido subir la rama.Ver detalle! [rejected]')
  expect(await refuse({ error: 'GitHub no ha dejado crear la MR.', pushed: true })).toBe('GitHub no ha dejado crear la MR.La rama ya está subida.')
  expect(await refuse({ error: 'La rama ha cambiado desde que la abriste: vuelve a mirarla.', fix: 'retry' })).toContain('Volver a comprobar')
  api.newStart.mockResolvedValue({ ...START, head: 'def' })
  await user.click(button('Volver a comprobar'))
  await waitFor(() => expect(title().value).toBe('feat: descuento!'))
  expect(screen.queryByRole('alert')).toBeNull()
  // Without the forge's leave, Settings.
  expect(await refuse({ error: 'x', fix: 'settings' })).toBe('xAbrir Ajustes')

  // Created: while it goes there is no way out, and its page opens when the listing has it.
  let answer: (r: NewMrResult) => void = () => undefined
  api.newCreate.mockImplementationOnce(() => new Promise((r) => (answer = r)))
  await sure(user)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(api.newCreate).toHaveBeenLastCalledWith('c1', { head: 'def', title: 'feat: descuento!', body: '## Por qué sí', draft: false, reviewers: [] }, true)
  expect([button('Creándola…').disabled, button('‹ Ramas').disabled]).toEqual([true, true])
  await user.keyboard('{Escape}')
  expect(page()).not.toBeNull()
  api.list.mockResolvedValue(lists({ mine: [MR, { ...NEW, branch: 'feat/c1' }] }))
  await act(async () => answer({ created: NEW.url, missing: ['Leo'] }))
  expect(await screen.findByRole('heading', { name: 'La nueva' })).toBeTruthy()
  expect(screen.getByText('La MR está creada, pero Leo no aparece como revisor.')).toBeTruthy()
  await user.keyboard('{Escape}')
  expect([page(), screen.queryByText(/no aparece como revisor/)]).toEqual([null, null])
  // It was news once.
  await user.click(button('Ver su MR'))
  await screen.findByRole('heading', { name: 'La nueva' })
  expect(screen.queryByText(/no aparece como revisor/)).toBeNull()

  // The listing does not have it yet.
  const late = await open('c2')
  const link = vi.spyOn(window.atril.chat, 'open').mockResolvedValue(undefined)
  late.api.newCreate.mockResolvedValueOnce({ created: 'https://github.com/acme/web/pull/9', missing: [] })
  await sure(late.user)
  expect([(await screen.findByText('La MR está creada.')).getAttribute('role'), page() !== null]).toEqual(['status', true])
  await late.user.click(button('Abrir en GitHub ↗'))
  expect([link.mock.calls, openLink.mock.calls]).toEqual([[['https://github.com/acme/web/pull/9']], []])
  // What was written goes with it: another MR of that branch starts anew.
  await late.user.click(button('‹ Ramas'))
  await late.user.click(button('Crear MR'))
  expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe('feat: descuento')
  // It was there already; what was written is kept.
  const had = await open('c3')
  await had.user.type(title(), '?')
  const read = had.api.list.mock.calls.length
  had.api.newCreate.mockResolvedValueOnce({ already: MR.url })
  await sure(had.user)
  expect(await screen.findByText('Esa rama ya tiene una MR abierta: no se ha enviado nada.')).toBeTruthy()
  expect(had.api.list.mock.calls.length).toBe(read)
  await had.user.click(button('‹ Ramas'))
  await had.user.click(button('Crear MR'))
  expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe('feat: descuento?')

  // No forge for this repo.
  const none = { ...START }
  delete none.forge
  await open('c4', { ...none, no: { error: 'Conecta GitHub o GitLab en Ajustes', fix: 'settings' } })
  expect([screen.getByRole('alert').textContent, screen.queryByRole('button', { name: 'Crear MR' }), screen.getByLabelText<HTMLInputElement>('Buscar a alguien').disabled]).toEqual(['Conecta GitHub o GitLab en AjustesAbrir Ajustes', null, true])
  // Another reason than a connection has no button to Settings.
  await open('c5', { ...none, no: { error: '`origin` sube a otro sitio.' } })
  expect([screen.getByRole('alert').textContent, screen.queryByRole('button', { name: 'Crear MR' })]).toEqual(['`origin` sube a otro sitio.', null])
})

it('an mr that is created while you look at another', async () => {
  // Listed at once and with everybody asked, its page says nothing more.
  const all = await open('d1')
  all.api.list.mockResolvedValue(lists({ mine: [MR, NEW] }))
  all.api.newCreate.mockResolvedValueOnce({ created: NEW.url, missing: [] })
  await sure(all.user)
  await screen.findByRole('heading', { name: 'La nueva' })
  expect(screen.queryByText(/La MR está creada/)).toBeNull()

  const { api, user, menu } = await open('d2', START, undefined, lists({ mine: [{ ...MR, mergeable: true }] }))
  await user.type(title(), '!')
  await user.keyboard('{Escape}')
  await user.click(button('Crear MR'))
  await screen.findByLabelText('Título')
  let answer: (r: NewMrResult) => void = () => undefined
  api.newCreate.mockImplementationOnce(() => new Promise((r) => (answer = r)))
  await sure(user)
  act(() => menu({ kind: 'palette' }))
  await user.type(screen.getByRole('combobox'), 'Envío con{Enter}')
  await screen.findByRole('heading', { name: 'Envío con IVA' })
  const read = api.list.mock.calls.length
  await act(async () => answer({ created: 'https://github.com/acme/web/pull/9', missing: [] }))
  expect([api.list.mock.calls.length, screen.queryByRole('heading', { name: 'Envío con IVA' }) !== null]).toEqual([read, true])
  // Merged, it goes back to the listing and not to the page it was opened over.
  await user.click(await screen.findByRole('button', { name: 'Fusionar' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Fusionar' }))
  await screen.findByText('Fusionada: Envío con IVA')
  expect([page(), screen.queryByRole('tab', { name: 'Ramas' }) !== null]).toEqual([null, true])
  await user.click(screen.getByRole('tab', { name: 'Ramas' }))
  await user.click(await screen.findByRole('button', { name: 'Crear MR' }))
  expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe('feat: descuento')
  // Two that the forge left out.
  api.newCreate.mockResolvedValueOnce({ created: 'https://github.com/acme/web/pull/9', missing: ['Ana', 'Leo'] })
  await sure(user)
  expect(await screen.findByText('La MR está creada, pero Ana, Leo no aparecen como revisores.')).toBeTruthy()

  // The token's trouble is put right in Settings.
  const lost = await open('d3')
  lost.api.newCreate.mockResolvedValueOnce({ error: 'x', fix: 'settings' })
  await sure(lost.user)
  await lost.user.click(await screen.findByRole('button', { name: 'Abrir Ajustes' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
})

it('reviewers are added and taken off', async () => {
  const { api, user } = await open('r1')
  const [marta, leo] = [{ id: '2', name: 'Marta' }, { id: '4', name: 'Leo' }]
  const box = (): HTMLInputElement => screen.getByLabelText('Buscar a alguien')
  expect(screen.getByText('Nadie la revisa todavía')).toBeTruthy()
  api.newPeople.mockResolvedValue({ people: [marta, leo] })
  expect(box().placeholder).toBe('Buscar a alguien')
  const later = vi.spyOn(globalThis, 'setTimeout')
  fireEvent.change(box(), { target: { value: ' m' } })
  expect(later.mock.calls.filter(([, ms]) => ms === 250)).toEqual([])
  later.mockRestore()
  await user.type(box(), 'ar ')
  await user.click(await screen.findByRole('button', { name: 'Marta' }))
  // Not for one letter, nor for each one typed.
  expect(api.newPeople.mock.calls).toEqual([['r1', 'mar']])
  expect([screen.queryByText('Nadie la revisa todavía'), box().value, document.activeElement === box(), screen.queryByRole('button', { name: 'Leo' })]).toEqual([null, '', true, null])
  // By the keyboard, without who is there already.
  await user.type(box(), 'eo')
  await screen.findByRole('button', { name: 'Leo' })
  expect(screen.queryByRole('button', { name: 'Marta' })).toBeNull()
  await user.tab()
  await user.keyboard('{Enter}')
  expect([...page()!.querySelectorAll('.new-people li')].map((l) => l.textContent)).toEqual(['Marta ×', 'Leo ×'])
  await user.click(button('Quitar a Marta'))
  expect(document.activeElement).toBe(box())
  expect([...page()!.querySelectorAll('.new-people li')].map((l) => l.textContent)).toEqual(['Leo ×'])

  api.newPeople.mockResolvedValue({ people: [] })
  await user.type(box(), 'zz')
  expect(await screen.findByText('Nadie con ese nombre.')).toBeTruthy()
  // Escape empties the box and does not leave the page.
  await user.keyboard('{Escape}')
  expect([box().value, page() !== null, screen.queryByText('Nadie con ese nombre.')]).toEqual(['', true, null])
  api.newPeople.mockResolvedValue({ error: 'GitHub no responde.' })
  await user.type(box(), 'yy')
  expect((await screen.findByRole('alert')).textContent).toBe('GitHub no responde.')
  api.newPeople.mockRejectedValue(new Error('EPIPE'))
  fireEvent.change(box(), { target: { value: 'xx' } })
  expect((await screen.findByText('No se ha podido hacer.')).getAttribute('role')).toBe('alert')
  // An older answer does not come over a newer one.
  let old: (r: { people: NewMrPerson[] }) => void = () => undefined
  api.newPeople.mockImplementationOnce(() => new Promise((r) => (old = r)))
  fireEvent.change(box(), { target: { value: 'aa' } })
  await waitFor(() => expect(api.newPeople).toHaveBeenLastCalledWith('r1', 'aa'))
  api.newPeople.mockResolvedValue({ people: [marta] })
  fireEvent.change(box(), { target: { value: 'bb' } })
  await screen.findByRole('button', { name: 'Marta' })
  await act(async () => old({ people: [{ id: '9', name: 'Vieja' }] }))
  expect([screen.queryByRole('button', { name: 'Vieja' }), screen.queryByRole('button', { name: 'Marta' }) !== null]).toEqual([null, true])

  // While Claude writes nobody is added, and who was chosen stays.
  let written: (r: { title: string; body: string }) => void = () => undefined
  api.newWrite.mockImplementationOnce(() => new Promise((r) => (written = r)))
  await user.click(button('Escribir con IA'))
  expect([button('Marta').disabled, button('Quitar a Leo').disabled]).toEqual([true, true])
  await act(async () => written({ title: 'T', body: 'B' }))
  expect([button('Marta').disabled, [...page()!.querySelectorAll('.new-people li')].map((l) => l.textContent)]).toEqual([false, ['Leo ×']])

  api.newCreate.mockResolvedValueOnce({ error: 'x' })
  await sure(user)
  expect(api.newCreate.mock.calls[0]![1].reviewers).toEqual([leo])
})
