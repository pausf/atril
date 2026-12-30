// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CodeLinks } from '../code/useCode'
import { mockApi } from '../mockApi'
import { FilesOf } from './files'
import { Markdown } from './Markdown'

const hide = vi.fn()
beforeEach(() => {
  // jsdom opens no popover: what is in the menu is looked for as hidden.
  HTMLElement.prototype.hidePopover = hide
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  hide.mockReset()
})
const found = { 'docs/plan.md:3': { opens: true }, 'run.sh': { opens: false }, 'out/a.png': { opens: true }, 'src/a.ts': { opens: true }, 'src/b.ts:4': { opens: true } }
function draw(text: string, work: string | null = 'w1', files: string[] = []) {
  const { chat } = mockApi({ found })
  const open = vi.fn()
  const links = { files: files.map((path) => ({ path })) as never, open }
  render(<FilesOf.Provider value={work}><CodeLinks.Provider value={links}><Markdown text={text} /></CodeLinks.Provider></FilesOf.Provider>)
  return { chat: vi.mocked(chat), open, user: userEvent.setup() }
}
const menu = (name: string): HTMLElement => screen.getByLabelText(name, { selector: '[role="group"]' })
const ways = (name: string): (string | null)[] => within(menu(name)).getAllByRole('button', { hidden: true }).map((b) => b.textContent)

it('a file named in a message can be shown opened and copied', async () => {
  const { chat, user } = draw('Está en `docs/plan.md:3`, `run.sh`, [la captura](out/a.png), `gone.md`, `git push`, `pnpm test`, `a>b/c`, `Makefile`, `app/(auth)/page.tsx` y [nada](gone/x).')
  const name = await screen.findByRole('button', { name: 'docs/plan.md:3' })
  // All at once, and only what can be a path.
  expect(chat.where.mock.calls).toEqual([['w1', ['docs/plan.md:3', 'run.sh', 'out/a.png', 'gone.md', 'Makefile', 'app/(auth)/page.tsx', 'gone/x']]])
  expect([name.title, name.getAttribute('popovertarget') === menu('docs/plan.md:3').id]).toEqual(['Qué hacer con este archivo', true])
  expect(ways('docs/plan.md:3')).toEqual(['Mostrar en Finder', 'Abrir con su programa', 'Copiar la ruta'])
  expect(ways('run.sh')).toEqual(['Mostrar en Finder', 'Copiar la ruta'])
  expect(screen.getByRole('button', { name: 'la captura' })).toBeTruthy()
  expect([screen.getByText('gone.md').tagName, screen.getByText('git push').tagName]).toEqual(['CODE', 'CODE'])
  expect(document.body.textContent).toContain('[nada](gone/x)')

  const press = (way: string) => user.click(within(menu('docs/plan.md:3')).getByText(way))
  const said = (): string | null => within(menu('docs/plan.md:3')).getByRole('status', { hidden: true }).textContent
  await press('Copiar la ruta')
  await waitFor(() => expect(said()).toBe('Copiado'))
  expect(hide).not.toHaveBeenCalled()
  await press('Mostrar en Finder')
  await waitFor(() => expect(hide).toHaveBeenCalledTimes(1))
  await press('Abrir con su programa')
  await waitFor(() => expect(hide).toHaveBeenCalledTimes(2))
  expect(chat.file.mock.calls).toEqual(['copy', 'finder', 'open'].map((way) => ['w1', 'docs/plan.md:3', way]))
  chat.file.mockResolvedValueOnce(false)
  await press('Mostrar en Finder')
  await waitFor(() => expect(said()).toBe('No se ha podido: puede que el archivo ya no esté.'))
  await press('Copiar la ruta')
  await waitFor(() => expect(said()).toBe('Copiado'))
  chat.file.mockRejectedValueOnce(new Error('x'))
  await press('Abrir con su programa')
  await waitFor(() => expect(said()).toBe('No se ha podido: puede que el archivo ya no esté.'))
  expect(hide).toHaveBeenCalledTimes(2)
})

it('a changed file keeps its press and has the rest beside', async () => {
  const { open, user, chat } = draw('`src/a.ts` y `src/b.ts:4` y `src/c.ts` y [`src/a.ts`](https://example.com)', 'w1', ['src/a.ts', 'src/b.ts', 'src/c.ts'])
  const more = await screen.findByRole('button', { name: 'Qué hacer con src/b.ts:4' })
  expect(more.getAttribute('popovertarget')).toBe(menu('src/b.ts:4').id)
  expect(screen.queryByRole('button', { name: 'Qué hacer con src/c.ts' })).toBeNull()
  const names = ['src/a.ts', 'src/b.ts:4', 'src/c.ts'].map((name) => screen.getByRole('button', { name }))
  expect(names.map((b) => [b.title, b.getAttribute('popovertarget')])).toEqual(names.map(() => ['Ver su código', null]))
  for (const b of names) await user.click(b)
  expect(open.mock.calls).toEqual([['src/a.ts', undefined], ['src/b.ts', 4], ['src/c.ts', undefined]])
  // Nothing is asked for what is inside a link.
  expect(chat.where.mock.calls).toEqual([['w1', ['src/a.ts', 'src/b.ts:4', 'src/c.ts']]])
})

it('where there is no Mac nothing is asked', async () => {
  const { chat } = draw('`docs/plan.md:3`', null)
  await Promise.resolve()
  expect([chat.where.mock.calls, screen.queryAllByRole('button')]).toEqual([[], []])
})

it('more than one go takes are asked in several, and a failure says nothing', async () => {
  const { chat } = draw([...Array(61).keys()].map((i) => `\`a/${i}\``).join(' ') + ' `src/a.ts`')
  await screen.findByRole('button', { name: 'src/a.ts' })
  expect(chat.where.mock.calls.map(([, names]) => names.length)).toEqual([60, 2])
  cleanup()
  const { chat: again } = draw('`src/a.ts`', 'w2')
  again.where.mockReset().mockRejectedValue(new Error('x'))
  await waitFor(() => expect(again.where.mock.calls).toEqual([['w2', ['src/a.ts']]]))
  expect(screen.queryAllByRole('button')).toEqual([])
})
