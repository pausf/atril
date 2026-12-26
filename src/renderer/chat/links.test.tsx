// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { InboxResult, LinkCard, MrLists } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Links, MrLinks } from './Links'
import { linksIn } from './Markdown'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const MR = 'https://github.com/acme/shop/pull/7'
const FIGMA = 'https://www.figma.com/file/A/Ficha'
const mr: LinkCard = { url: MR, kind: 'mr', ref: 'acme/shop#7', title: 'Cupones', state: 'En conflicto', tone: 'bad', here: true }
const figma: LinkCard = { url: FIGMA, kind: 'figma', ref: 'Figma' }
const cards = (): (string | null)[] => screen.queryAllByRole('button').map((b) => b.textContent)

it('a message shows what its links are', async () => {
  // The links that are drawn, wherever they are, and none of code.
  const text = `# Mira https://a.dev/1\n\n**[la MR](${MR})** y \`https://no.dev/1\`\n\n- uno\n  - https://a.dev/2.\n\n> _https://a.dev/3_\n\n| a |\n|---|\n| https://a.dev/4 |\n\n\`\`\`\nhttps://no.dev/2\n\`\`\`\n\n> \`\`\`\n> https://no.dev/3\n> \`\`\`\n\n![foto](https://a.dev/5.png) [no](javascript:x)`
  expect(linksIn(text)).toEqual(['https://a.dev/1', MR, 'https://a.dev/2', 'https://a.dev/3', 'https://a.dev/4', 'https://a.dev/5.png'])

  const { chat } = mockApi({})
  const openMr = vi.fn()
  let answer: (c: LinkCard[]) => void = () => undefined
  vi.mocked(chat.links).mockImplementationOnce(() => new Promise((done) => (answer = done)))
  const [before, read] = [{ openMr }, { openMr }]
  const at = (way: typeof before, text: string) => (
    <MrLinks.Provider value={way}>
      <Links text={text} />
    </MrLinks.Provider>
  )
  const ui = render(at(before, `${MR} ${FIGMA}`))
  expect(vi.mocked(chat.links).mock.calls).toEqual([[[MR, FIGMA]]])
  expect(ui.container.innerHTML).toBe('')
  await act(async () => answer([{ url: MR, kind: 'mr', ref: 'acme/shop#7' }, { url: 'https://acme.atlassian.net/browse/WEB-7', kind: 'task', ref: 'WEB-7', title: 'El carrito', state: 'En curso' }, figma]))
  expect(cards()).toEqual(['acme/shop#7', 'El carritoWEB-7 · En curso', 'Figma'])

  // The lists have come: now it is known, and it opens here; the rest, in the browser.
  vi.mocked(chat.links).mockResolvedValueOnce([mr, figma])
  await act(async () => ui.rerender(at(read, `${MR} ${FIGMA}`)))
  expect(cards()).toEqual(['Cuponesacme/shop#7 · En conflicto', 'Figma'])
  expect(screen.getByText('En conflicto').className).toBe('bad')
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /^Cupones/ }))
  expect([openMr.mock.calls, vi.mocked(chat.open).mock.calls]).toEqual([[[MR]], []])
  await user.click(screen.getByRole('button', { name: 'Figma' }))
  expect([openMr.mock.calls.length, vi.mocked(chat.open).mock.calls]).toEqual([1, [[FIGMA]]])

  // Drawn again with nothing new, it is not asked again; one that comes late is of nobody.
  await act(async () => ui.rerender(at(read, `${MR} ${FIGMA}`)))
  expect(chat.links).toHaveBeenCalledTimes(2)
  vi.mocked(chat.links).mockImplementationOnce(() => new Promise((done) => (answer = done)))
  await act(async () => ui.rerender(at(before, `${MR} ${FIGMA}`)))
  vi.mocked(chat.links).mockResolvedValueOnce([{ ...figma, title: 'Ficha' }])
  await act(async () => ui.rerender(at(read, FIGMA)))
  await act(async () => answer([mr]))
  expect(cards()).toEqual(['FichaFigma'])
  // It cannot be asked, or there is nothing to ask.
  vi.mocked(chat.links).mockRejectedValueOnce(new Error('x'))
  await act(async () => ui.rerender(at(read, MR)))
  expect(ui.container.innerHTML).toBe('')
  const times = vi.mocked(chat.links).mock.calls.length
  await act(async () => ui.rerender(at(before, 'nada')))
  expect([ui.container.innerHTML, vi.mocked(chat.links).mock.calls.length]).toEqual(['', times])
  cleanup()

  // In the conversation: under both, and what the lists say comes when they are read.
  const item = { forge: 'github' as const, url: MR, title: 'Cupones', project: 'acme/shop', author: 'ana', updatedAt: new Date().toISOString() }
  const task: LinkCard = { url: 'https://acme.atlassian.net/browse/WEB-7', kind: 'task', ref: 'WEB-7' }
  const api = mockApi({
    workspaces: [workspace('w1', 'feat/a')],
    chat: { w1: { messages: [{ id: 'a', at: '', kind: 'person', text: `mira ${FIGMA} ${task.url}` }, { id: 'b', at: '', kind: 'agent', text: `hecho: ${MR}` }], more: false, cursor: '' } }
  })
  let known: LinkCard[] = [figma, task, { url: MR, kind: 'mr', ref: 'acme/shop#7' }]
  vi.mocked(api.chat.links).mockImplementation(async (urls) => known.filter((c) => urls.includes(c.url)))
  let mrs: (l: MrLists) => void = () => undefined
  let tasks: (l: InboxResult) => void = () => undefined
  vi.mocked(window.atril.mr.list).mockImplementationOnce(() => new Promise((done) => (mrs = done)))
  vi.spyOn(window.atril.jira, 'inbox').mockImplementationOnce(() => new Promise((done) => (tasks = done)))
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^feat\/a/ }))
  const mine = await screen.findByRole('article', { name: 'Tú' })
  expect(await within(mine).findByRole('button', { name: 'Figma' })).toBeTruthy()
  expect(await screen.findByRole('button', { name: 'acme/shop#7' })).toBeTruthy()
  known = [figma, { ...task, title: 'El carrito', state: 'En curso' }, mr]
  await act(async () => mrs({ connected: ['github'], mine: [item], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] }))
  expect(await screen.findByRole('button', { name: /^Cupones.*En conflicto/ })).toBeTruthy()
  known = [figma, { ...task, title: 'El carrito', state: 'Hecho' }, mr]
  await act(async () => tasks({ issues: [], groups: [] }))
  expect(await within(mine).findByRole('button', { name: /^El carrito.*Hecho/ })).toBeTruthy()

  // One that is arriving has none until it is whole.
  const more = 'https://github.com/acme/shop/pull/8'
  known = [...known, { url: more, kind: 'mr', ref: 'acme/shop#8' }]
  act(() => api.pushChat('w1', { messages: [{ id: 'c', at: '', kind: 'agent', text: `otra: ${more}` }] }))
  await act(async () => undefined)
  expect([screen.queryByRole('button', { name: 'acme/shop#8' }), vi.mocked(api.chat.links).mock.calls.some(([u]) => u.includes(more))]).toEqual([null, false])
  expect(await screen.findByRole('button', { name: 'acme/shop#8' }, { timeout: 4000 })).toBeTruthy()

  await user.click(screen.getByRole('button', { name: /^Cupones/ }))
  expect(await screen.findByRole('heading', { name: 'MR' })).toBeTruthy()
  expect(vi.mocked(window.atril.mr.page).mock.calls[0]).toEqual([MR])
})
