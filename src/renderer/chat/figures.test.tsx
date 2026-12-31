// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Trials } from './Figures'
import { linksIn, Markdown, saidIn } from './Markdown'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

beforeEach(() => {
  mockApi()
  // jsdom has none of it: as in Chrome, `close` is told later, and the browser gives the focus back or not.
  const it = HTMLDialogElement.prototype
  it.show = function () { this.open = true }
  it.showModal = function () {
    if (this.open) throw new Error('InvalidStateError')
    this.open = true
    this.dataset['modal'] = ''
  }
  it.close = function () {
    this.open = false
    delete this.dataset['modal']
    setTimeout(() => this.dispatchEvent(new Event('close')))
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const md = (...lines: string[]): HTMLElement => render(<Markdown text={lines.join('\n')} />).container
const button = (name: string): HTMLElement => screen.getByRole('button', { name })
const flow = ['```mermaid', 'graph LR', 'cart[The cart] -->|pays| bank{Bank}', 'bank -.- x', '```']
const good = ['```mermaid', 'graph LR', 'cart[The cart] -->|pays| bank{Bank}', 'bank -.-> cart', 'bank --- cart', '```']

it('a flowchart is drawn', () => {
  const el = md('Look:', ...good)
  const fig = screen.getByRole('group', { name: 'Diagrama' })
  expect(within(fig).getByRole('img', { name: 'The cart → Bank (pays); Bank → The cart; Bank → The cart' })).toBeTruthy()
  expect([...fig.querySelectorAll<HTMLElement>('.fig-box')].map((b) => [b.textContent, b.title, b.style.left, b.style.top, b.style.width, b.style.height])).toEqual([
    ['The cart', 'The cart', '34px', '20px', '150px', '48px'],
    ['Bank', 'Bank', '308px', '20px', '150px', '48px']
  ])
  expect([...fig.querySelectorAll('g')].map((g) => [g.getAttribute('class'), g.querySelectorAll('path').length])).toEqual([['plain', 2], ['dashed', 2], ['plain', 1]])
  expect([...fig.querySelectorAll<HTMLElement>('.fig-label')].map((l) => [l.textContent, l.title, l.style.left, l.style.top])).toEqual([['pays', 'pays', '246px', '44px']])
  const draw = fig.querySelector<HTMLElement>('.fig-draw')!
  expect([draw.style.width, draw.style.getPropertyValue('--w'), draw.style.height, draw.style.getPropertyValue('--h')]).toEqual(['492px', '492', '116px', '116'])
  expect(el.querySelector('pre')).toBeNull()
  cleanup()
  // With no links, its boxes are said.
  md('```mermaid', 'graph TD', 'a[One]', 'b', '```')
  expect(screen.getByRole('img', { name: 'One; b' })).toBeTruthy()
  expect(document.activeElement).toBe(document.body)
  cleanup()
  md('```mermaid', 'graph TD', 'e', 'a-->b', '```')
  expect(screen.getByRole('img', { name: 'a → b; e' })).toBeTruthy()
  cleanup()
  // What cannot be read, or says it is something else, is code.
  expect(md(...flow).querySelector('pre')!.textContent).toBe(flow.slice(1, -1).join('\n'))
  expect(md('```js', ...good.slice(1)).querySelector('dialog')).toBeNull()
})

it('a diagram is made large and shows its text', async () => {
  const el = md(...good)
  const fig = el.querySelector('dialog')!
  const box = fig.querySelector('.fig-box')
  expect([fig.open, fig.dataset['modal']]).toEqual([true, undefined])
  fireEvent.click(button('Ampliar'))
  await act(async () => new Promise((r) => setTimeout(r)))
  expect([fig.open, fig.dataset['modal'], fig.getAttribute('role'), fig.getAttribute('aria-modal'), fig.querySelector('.fig-box') === box]).toEqual([true, '', null, 'true', true])
  expect(within(fig).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cerrar'])
  fireEvent.click(button('Cerrar'))
  await waitFor(() => expect(document.activeElement).toBe(button('Ampliar')))
  expect([fig.open, fig.dataset['modal'], fig.getAttribute('role'), fig.getAttribute('aria-modal')]).toEqual([true, undefined, 'group', null])
  fireEvent.click(button('Ver su texto'))
  expect([el.querySelector('pre')!.textContent, el.querySelector('dialog')]).toEqual([good.slice(1, -1).join('\n'), null])
  expect(button('Copiar')).toBeTruthy()
  expect(document.activeElement).toBe(button('Ver el diagrama'))
  fireEvent.click(button('Ver el diagrama'))
  expect(el.querySelector('dialog')).toBeTruthy()
  expect(document.activeElement).toBe(button('Ver su texto'))
})

const table = (...rows: string[]): string[] => ['| Day | Failed |', '|---|---|', ...rows.map((r) => `| ${r} |`)]
it('a table is seen as bars', () => {
  const el = md(...table('Mon | 40 ms', '**Tue** | `10,5` ms', 'Wed | **0** ms'))
  expect(el.querySelector('.bars ul')).toBeNull()
  fireEvent.click(button('Ver como barras'))
  expect(el.querySelector('table')).toBeNull()
  expect([...el.querySelectorAll('.bars li')].map((li) => [li.querySelector('span')!.innerHTML, li.querySelector<HTMLElement>('i i')!.style.width, li.querySelector(':scope > b')!.textContent])).toEqual([
    ['Mon', '100%', '40 ms'],
    ['<strong>Tue</strong>', '26.25%', '10,5 ms'],
    ['Wed', '0%', '0 ms']
  ])
  fireEvent.click(button('Ver la tabla'))
  expect([el.querySelectorAll('td').length, el.querySelector('.bars ul')]).toEqual([6, null])
})

it('a table that is not of figures has no bars', () => {
  const has = (...rows: string[]): boolean => {
    cleanup()
    return md(...table(...rows)).querySelector('.bars') !== null
  }
  const many = (n: number): string[] => Array.from({ length: n }, (_, i) => `d${i} | ${i}`)
  for (const rows of [['a | 1', 'b | 2.5'], ['a | €1', 'b | € 2'], ['a | 1 €', 'b | 2€'], ['a | 1%', 'b | 2%'], ['a | `  1  `', 'b | 2'], ['a | $1', 'b | $2'], ['a | 1 GB', 'b | 2 GB'], many(2), many(12)]) expect(has(...rows), rows.join()).toBe(true)
  for (const rows of [['a | 1'], many(13), ['a | 1', 'b | two'], ['a | two', 'b | 1'], ['a | 1 ms', 'b | 2'], ['a | 1 ms', 'b | 2 s'], ['a | €1', 'b | 2'], ['a | 1.234', 'b | 2'], ['a | -1', 'b | 2'], ['a | 0', 'b | 0'], ['a | 1', 'b'], ['a | 1', 'b | 2 | 3'], ['a | 1 cats', 'b | 2 cats']]) expect(has(...rows), rows.join()).toBe(false)
  cleanup()
  expect(md('| a | b | c |', '|---|---|---|', '| x | 1 | 2 |', '| y | 1 | 2 |').querySelector('.bars')).toBeNull()
  // One written before the figures and one with no more than its head.
  expect(md('| a |', '|---|', '| 1 |', '| 2 |').querySelector('.bars')).toBeNull()
})

it('a table seen as bars is still read and has its links', () => {
  const text = table('[Shop](https://example.com/a) | 1', 'b | 2').join('\n')
  expect(linksIn(text)).toEqual(['https://example.com/a'])
  expect(saidIn(text)).toEqual(['Day', 'Failed', 'Shop', '1', 'b', '2'])
  expect(saidIn(`Look:\n${good.join('\n')}`)).toEqual(['Look:'])
})

it('what is drawn arrives whole', () => {
  const { container } = render(<Markdown text={['One two', '', ...good, '', ...table('a | 1', 'b | 2')].join('\n')} live />)
  expect([...container.querySelectorAll('.w')].map((w) => w.textContent)).toEqual(['One', 'two'])
})

const page = '<button>Back to the cart</button>'
const said = (text: string, tried = true): HTMLElement => render(<Trials value={tried}><Markdown text={text} /></Trials>).container
const fence = (text: string): string => ['```html', text, '```'].join('\n')

it('a page is tried in its message', async () => {
  const trial = (window.atril.chat.trial = vi.fn(async () => 'atril-trial://one/'))
  const el = said(fence(page))
  expect([el.querySelector('iframe'), el.querySelector('pre')!.textContent]).toEqual([null, page])
  expect(el.querySelector('small')!.textContent).toBe('Va aparte: solo conoce su propio texto y lo que escribas en ella.')
  expect([trial.mock.calls.length, document.activeElement]).toEqual([0, document.body])
  fireEvent.click(button('Probarla aquí'))
  const frame = await screen.findByTitle<HTMLIFrameElement>('Página del agente')
  expect(trial.mock.calls).toEqual([[page]])
  expect([frame.getAttribute('src'), el.querySelector('pre'), document.activeElement]).toEqual(['atril-trial://one/', null, button('Ver su código')])
  // Large, it is the same frame: it does not start again.
  const fig = screen.getByRole('group', { name: 'Página' }) as HTMLDialogElement
  fireEvent.click(button('Ampliar'))
  expect([fig.dataset['modal'], el.querySelector('iframe') === frame]).toEqual(['', true])
  fireEvent.click(button('Cerrar'))
  await waitFor(() => expect(document.activeElement).toBe(button('Ampliar')))
  expect(el.querySelector('iframe')).toBe(frame)
  fireEvent.click(button('Ver su código'))
  expect([el.querySelector('iframe'), el.querySelector('pre')!.textContent, document.activeElement]).toEqual([null, page, button('Probarla aquí')])
  cleanup()
  // Not in what others say, nor empty, too large or in another language.
  expect(said(fence(page), false).querySelector('.fig-text')).toBeNull()
  expect(md(...fence(page).split('\n')).querySelector('.fig-text')).toBeNull()
  expect(said(fence('é'.repeat(100 * 1024))).querySelector('.fig-text')).toBeTruthy()
  expect(said(fence(`${'é'.repeat(100 * 1024)}a`)).querySelector('.fig-text')).toBeNull()
  expect(said(fence('  ')).querySelector('.fig-text')).toBeNull()
  expect(said(fence(page).replace('html', 'xml')).querySelector('.fig-text')).toBeNull()
})

it('the frame may only run scripts', async () => {
  window.atril.chat.trial = async () => 'atril-trial://one/'
  said(fence(page))
  fireEvent.click(button('Probarla aquí'))
  const frame = await screen.findByTitle('Página del agente')
  expect([frame.getAttribute('sandbox'), frame.getAttribute('allow'), frame.getAttribute('referrerpolicy')]).toEqual(['allow-scripts', null, 'no-referrer'])
})

it('a page that cannot be opened stays as code', async () => {
  const trial = (window.atril.chat.trial = vi.fn(async () => 'atril-trial://one/').mockRejectedValueOnce(new Error('empty or too large')))
  const el = said(fence(page))
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(button('Probarla aquí'))
  expect((await screen.findByRole('alert')).textContent).toBe('No se ha podido abrir la página. Su código está debajo.')
  expect([el.querySelector('iframe'), el.querySelector('pre')!.textContent]).toEqual([null, page])
  fireEvent.click(button('Probarla aquí'))
  expect(screen.queryByRole('alert')).toBeNull()
  await waitFor(() => expect(el.querySelector('iframe')).toBeTruthy())
  expect([trial.mock.calls.length, screen.queryByRole('alert')]).toEqual([2, null])
})

it("only the agent's pages can be tried in the chat", async () => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  const at = '2026-12-31T10:00:00Z'
  mockApi({ workspaces: [workspace('fffffff1', 'PF-1')], states: { fffffff1: 'done' }, chat: { fffffff1: { messages: [{ kind: 'person', id: 'p', at, text: fence('<i>mine</i>') }, { kind: 'agent', id: 'a', at, text: fence(page) }], more: false, cursor: '' } } })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByText(page)
  expect(screen.getAllByRole('button', { name: 'Probarla aquí' }).map((b) => b.parentElement!.querySelector('pre')!.textContent)).toEqual([page])
})
