// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FileFound } from '../../preload/api'
import type { PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { closesDialogs } from './dialogs.test-helpers'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))

let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
const ended: PhoneWork = { id: 'w', project: 'shop-web', title: 'Holidays', alive: true, state: 'done', at: 1 }
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-27T10:00:00').getTime() })
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  mac = { context: { ok: null }, changes: { ok: [] }, now: { ok: { works: [ended], bots: [], lang: 'es' } }, page: { ok: { messages: [], more: false, cursor: '' } } }
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
closesDialogs()
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const press = async (name: string | RegExp): Promise<void> => {
  // What was on its way lands, and what it moved is still again.
  await later(500)
  await later(500)
  fireEvent.click(screen.getByRole('button', { name }))
  await later(100)
}
const boot = async (): Promise<void> => {
  render(<Phone />)
  await later(500)
}
const box = (): HTMLInputElement => screen.getByRole('searchbox', { name: 'Buscar' })
const type = async (text: string): Promise<void> => {
  fireEvent.change(box(), { target: { value: text } })
  await later(0)
}
const back = async (): Promise<void> => press('Volver')
const title = (): string => screen.getByRole('heading', { level: 1 }).textContent!
/** Each group with what is in it. */
const groups = (): Record<string, string[]> => Object.fromEntries(screen.queryAllByRole('region').map((r) => [r.getAttribute('aria-label')!, within(r).queryAllByRole('heading', { level: 3 }).map((h) => h.textContent!)]))
/** The sheet of a new task, over the search, and the project picked in it. */
const chosen = (): string => within(screen.getByRole('dialog', { name: 'Nueva tarea' })).getByRole('button', { pressed: true }).textContent!
const repo = (name: string, at = '') => ({ name, url: `https://github.com/${name}`, at })
const file = (name: string, folder = '~/Documents'): FileFound => ({ path: `${folder}/${name}`, name, folder, at: Date.now() / 1000 - 3600 })
const silent = 'Tu Mac no ha respondido. Vuelve a intentarlo.'
beforeEach(() => {
  mac['projects'] = { ok: [{ id: 'shop-web', ok: true }, { id: 'mail', ok: true }, { id: 'shop-old', ok: false }] }
  mac['repos'] = (forge) => ({ ok: { repos: forge === 'github' ? [repo('acme/Shop-api', '2026-12-26T10:00:00'), repo('acme/docs')] : [repo('team/shop')] } })
  mac['find'] = { ok: [] }
})

it('projects and repos are found as one types', async () => {
  await boot()
  await press('Buscar')
  expect(document.activeElement).toBe(box())
  expect([box().placeholder, box().getAttribute('spellcheck')]).toEqual(['Un proyecto, un repo o un archivo', 'false'])
  expect(calls('repos')).toEqual([['github'], ['gitlab']])
  expect(groups()).toEqual({ 'Tus proyectos': ['shop-web', 'mail'] })
  await type(' SHOP')
  expect(groups()).toEqual({ 'Tus proyectos': ['shop-web'], GitHub: ['acme/Shop-apihace 1 d'], GitLab: ['team/shop'] })
  await type('docs')
  expect(groups()).toEqual({ GitHub: ['acme/docs'] })
  await later(400)
  // Not while something is still to come.
  await type('zzz')
  const none = /^Nada con ese nombre/
  expect(screen.queryByText(none)).toBeNull()
  await later(400)
  expect([groups(), screen.getByText(none).tagName]).toEqual([{}, 'P'])

  // A project: a new task in it; back, what was typed.
  await type('mai')
  await press('mail')
  expect(chosen()).toBe('mail')
  await back()
  expect(box().value).toBe('mai')
  expect(groups()).toEqual({ 'Tus proyectos': ['mail'] })
  // From the works, it begins again.
  await back()
  expect(title()).toBe('Todo al día')
  await press('Buscar')
  expect(box().value).toBe('')
})

it('a repo is downloaded and a task starts in it', async () => {
  let answer: (s: Said<unknown>) => void = () => undefined
  mac['open'] = () => new Promise((done) => (answer = done))
  await boot()
  await press('Buscar')
  await type('shop')
  await press('acme/Shop-api')
  expect(calls('open')).toEqual([['https://github.com/acme/Shop-api']])
  // Git takes longer than anything else.
  expect(vi.mocked(ask).mock.calls.find((c) => c[1] === 'open')![3]).toBe(300_000)
  const row = (): HTMLElement => screen.getByRole('button', { name: 'acme/Shop-api' }).closest('article')!
  expect(within(row()).getByRole('status').textContent).toBe('Descargándolo en tu Mac…')
  expect(screen.getAllByRole('status').filter((x) => x.textContent)).toHaveLength(1)
  // One at a time.
  await press('team/shop')
  expect(calls('open')).toHaveLength(1)
  await act(async () => answer({ ok: { error: 'git could not.' } }))
  expect(within(row()).getByRole('alert').textContent).toBe('git could not.')
  await press('acme/Shop-api')
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => answer({ silent: true }))
  expect(within(row()).getByRole('alert').textContent).toMatch(/puede que siga descargando/)
  mac['projects'] = { ok: [{ id: 'Shop-api', ok: true }, { id: 'mail', ok: true }] }
  await press('acme/Shop-api')
  await act(async () => answer({ ok: { id: 'Shop-api' } }))
  await later(0)
  expect(chosen()).toBe('Shop-api')

  // One that is not listed, by its address; nothing else is looked for with it.
  await back()
  expect([!!row(), screen.queryByRole('alert')]).toEqual([true, null])
  const found = calls('find').length
  for (const no of ['https://', 'git@ x', 'see https://a.b/c']) {
    await type(no)
    expect(screen.queryByText('Descargar este repo')).toBeNull()
  }
  for (const yes of ['git@git.acme.dev:a/b', 'ssh://git@a.b/c', 'https://a.b/c ']) {
    await type(yes)
    expect(screen.getByText(yes.trim()).tagName).toBe('P')
  }
  await later(1000)
  expect(calls('find')).toHaveLength(found)
  await press('Descargar este repo')
  expect(calls('open').at(-1)).toEqual(['https://a.b/c'])
  expect(screen.getByText('Descargándolo en tu Mac…')).toBeTruthy()

  // Who left is not brought to it, and what came of it is there on coming back.
  await back()
  await act(async () => answer({ ok: { id: 'mail' } }))
  expect(title()).toBe('Todo al día')
  await press('Buscar')
  await type('shop')
  await press('acme/Shop-api')
  await back()
  await act(async () => answer({ ok: { error: 'No room left.' } }))
  await press('Buscar')
  await type('shop')
  expect(within(row()).getByRole('alert').textContent).toBe('No room left.')

  // Nor who is reading a file.
  mac['find'] = { ok: [file('shop.md')] }
  mac['read'] = { ok: { text: 'x' } }
  await type('sho')
  await press('acme/Shop-api')
  await press('shop.md')
  await act(async () => answer({ ok: { id: 'mail' } }))
  expect(title()).toBe('shop.md')
})

it('a forge that does not answer says why', async () => {
  mac['repos'] = (forge) => (forge === 'github' ? { ok: { error: 'GitHub says no.' } } : { silent: true })
  mac['projects'] = { silent: true }
  await boot()
  await press('Buscar')
  expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual([`${silent}Volver a intentar`, 'GitHub says no.Volver a intentar', `${silent}Volver a intentar`])
  expect(Object.keys(groups())).toEqual(['GitHub', 'GitLab'])
  mac['repos'] = { ok: { unconnected: true } }
  mac['projects'] = { ok: [{ id: 'mail', ok: true }] }
  for (let i = 0; i < 3; i++) {
    await later(500)
    fireEvent.click(screen.getAllByRole('button', { name: 'Volver a intentar' })[0]!)
    await later(0)
  }
  expect(screen.queryByRole('alert')).toBeNull()
  const none = 'Para ver aquí tus repos, conecta GitHub o GitLab en Atril, en tu Mac.'
  expect([groups(), !!screen.getByText(none)]).toEqual([{ 'Tus proyectos': ['mail'] }, true])
  cleanup()
  // The projects are still to come: it is not said that there is nothing.
  mac['projects'] = () => new Promise(() => undefined)
  await boot()
  await type('zzz')
  await later(1000)
  expect(screen.queryByText(/^Nada con ese nombre/)).toBeNull()
  // Nor while a forge is still to come or could not say, nor when only one of them has it.
  const no: Said<unknown> = { ok: { repos: [] } }
  mac['projects'] = { ok: [] }
  for (const github of [new Promise<Said<unknown>>(() => undefined), { silent: true } as const, { ok: { repos: [repo('acme/zzz')] } }]) {
    cleanup()
    mac['repos'] = (forge) => (forge === 'github' ? github : no)
    await boot()
    await type('zzz')
    await later(1000)
    expect(screen.queryByText(/^Nada con ese nombre/)).toBeNull()
  }
  cleanup()
  // With one of them there is something to see.
  mac['repos'] = (forge) => ({ ok: forge === 'github' ? { unconnected: true } : { repos: [] } })
  await boot()
  expect(screen.queryByText(none)).toBeNull()
})

it('files are asked for when one stops typing', async () => {
  const answers: ((s: Said<unknown>) => void)[] = []
  mac['find'] = () => new Promise((done) => void answers.push(done))
  await boot()
  await press('Buscar')
  await type('c')
  await later(1000)
  expect(calls('find')).toEqual([])
  expect(screen.queryByText('Buscando…')).toBeNull()
  await type('ca')
  expect(screen.getByText('Buscando…')).toBeTruthy()
  await later(299)
  await type('car')
  await later(299)
  expect(calls('find')).toEqual([])
  await later(1)
  expect(calls('find')).toEqual([['car']])
  // Typed on: what comes for what was there before is not shown.
  await type('cart')
  await later(300)
  expect(groups()).toEqual({})
  await act(async () => answers[1]!({ ok: [file('cart.md'), file('cart.png', '~')] }))
  await act(async () => answers[0]!({ ok: [file('car.md')] }))
  expect(groups()).toEqual({ 'Archivos de tu Mac': ['cart.mdhace 1 h', 'cart.pnghace 1 h'] })
  expect([...document.querySelectorAll('.ph-of')].map((e) => e.textContent)).toEqual(['~/Documents', '~'])
  expect(screen.queryByText('Buscando…')).toBeNull()

  await type('carts')
  expect(groups()).toEqual({})
  await later(300)
  await act(async () => answers[2]!({ silent: true }))
  expect(groups()).toEqual({ 'Archivos de tu Mac': [] })
  expect(screen.getByRole('alert').textContent).toBe(`${silent}Volver a intentar`)
  await press('Volver a intentar')
  expect(screen.getByText('Buscando…')).toBeTruthy()
  await later(300)
  expect(calls('find').at(-1)).toEqual(['carts'])
  await act(async () => answers[3]!({ ok: [file('carts.md')] }))
  expect(groups()).toEqual({ 'Archivos de tu Mac': ['carts.mdhace 1 h'] })
  // A press just after they came is not for them.
  const open = (): void => void fireEvent.click(screen.getByRole('button', { name: 'carts.md' }))
  await later(300)
  open()
  await later(0)
  expect(calls('read')).toEqual([])
  await later(100)
  mac['read'] = { ok: { text: 'x' } }
  open()
  await later(0)
  expect(calls('read')).toHaveLength(1)
})

it('a file is read on the phone', async () => {
  mac['find'] = { ok: [file('cart.md')] }
  await boot()
  await press('Buscar')
  await type('cart')
  await later(400)
  let answer: (s: Said<unknown>) => void = () => undefined
  mac['read'] = () => new Promise((done) => (answer = done))
  await press('cart.md')
  expect(calls('read')).toEqual([['~/Documents/cart.md']])
  expect([title(), screen.getByText('~/Documents').tagName, !!screen.getByText('Leyendo…')]).toEqual(['cart.md', 'P', true])
  await act(async () => answer({ silent: true }))
  expect([screen.getByRole('alert').textContent, screen.queryByText('Leyendo…')]).toEqual([`${silent}Volver a intentar`, null])
  await press('Volver a intentar')
  await act(async () => answer({ ok: { text: 'a\n  b' } }))
  expect([document.querySelector('.ph-text')!.textContent, screen.queryByRole('alert')]).toEqual(['a\n  b', null])

  // Back, the same results without asking again.
  const asked = calls('find').length
  await back()
  expect([box().value, Object.keys(groups())]).toEqual(['cart', ['Archivos de tu Mac']])
  await later(1000)
  expect(calls('find')).toHaveLength(asked)
  // And a press just after something moves there still counts for nothing.
  const read = calls('read').length
  await type('car')
  await later(300)
  fireEvent.click(screen.getByRole('button', { name: 'cart.md' }))
  await later(0)
  expect(calls('read')).toHaveLength(read)

  for (const [got, says] of [
    [{ not: 'kind' }, /^No es texto ni una imagen/],
    [{ not: 'large' }, /^Es demasiado grande/],
    [{ not: 'gone' }, /ya no está/],
    [{ not: 'denied' }, /^Tu Mac no deja/]
  ] as const) {
    mac['read'] = { ok: got }
    await press('cart.md')
    expect(screen.getByText(says).tagName).toBe('P')
    expect(screen.queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
    await back()
  }
  mac['read'] = { ok: { picture: 'data:image/png;base64,AA' } }
  await press('cart.md')
  expect(screen.getByRole('img', { name: 'cart.md' }).getAttribute('src')).toBe('data:image/png;base64,AA')

  // The page read again with it open.
  cleanup()
  await boot()
  expect(title()).toBe('cart.md')
  await back()
  expect(box()).toBeTruthy()
})
