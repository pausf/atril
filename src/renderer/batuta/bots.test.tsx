// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Bot, BotResult, Bots, BotTurn } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const bot = (name: string, more: Partial<Bot> = {}): Bot => ({ id: name.toLowerCase(), name, waits: [], turns: [], ...more })
const turn = (text: string, more: Partial<BotTurn> = {}): BotTurn => ({ id: text, at: 0, by: 'me', text, state: 'completed', ...more })
const ok = (...bots: Bot[]): Bots => ({ state: 'ok', bots })
const there: Bot['waits'] = [{ id: 's', kind: 'there', inOpenBot: true }]

type Options = NonNullable<Parameters<typeof mockApi>[0]>
async function open(data: Bots, o: Options = {}, look?: 'dock') {
  const user = userEvent.setup()
  const api = mockApi({ repos: [{ id: 'shop', path: '/r/shop', mode: 'worktree', reason: '', health: 'ok' }], workspaces: [{ ...workspace('a', 'b-a', true), repoId: 'shop', title: 'Prices' }], ...o }, { tutorialSeen: true, theme: 'auto', folded: {}, view: 'batuta', look: look as never })
  const b = vi.mocked(window.atril.bots)
  b.get.mockResolvedValue(data)
  render(<App />)
  if (o.workspaces) await screen.findByText('Nada en marcha')
  else await screen.findByRole('article', { name: 'Prices' })
  const set = async (d: Bots): Promise<void> => {
    b.get.mockResolvedValue(d)
    await act(async () => b.onChange.mock.calls.forEach(([cb]) => cb()))
  }
  const face = (name: string): HTMLElement => within(group()).getByRole('button', { name: new RegExp(`^${name}`) })
  const press = async (name: string): Promise<HTMLElement> => {
    await user.click(await waitFor(() => face(name)))
    return screen.getByRole('region', { name })
  }
  const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: /^Mensaje a/ })
  return { user, api, b, set, face, press, box }
}
const group = (): HTMLElement => screen.getByRole('group', { name: 'Tus bots' })
const noGroup = (): HTMLElement | null => screen.queryByRole('group', { name: 'Tus bots' })
const faces = (): (string | null)[] => within(group()).getAllByRole('button').map((e) => e.textContent)
const talk = (name: string): HTMLElement | null => screen.queryByRole('region', { name })
const current = (): string | null | undefined => document.querySelector('.rail [aria-current]')?.textContent

it('the bots are at hand in batuta', async () => {
  const { user, set, press, face } = await open({ state: 'missing' })
  expect(noGroup()).toBeNull()
  await set(ok())
  expect(noGroup()).toBeNull()
  const many = [bot('Ada'), bot('Otto', { turns: [turn('a', { state: 'running' })] }), bot('Vera', { waits: there }), bot('Dan', { turns: [turn('b', { state: 'queued' })] }), bot('Eve', { waits: there }), bot('Fay')]
  await set(ok(...many))
  expect(faces()).toEqual(['VeraTe necesita', 'EveTe necesita', 'Ada', 'OttoTrabajando…', '+2'])
  // W1841 puts «What matters» first.
  expect(group().previousElementSibling).toBe(screen.getByRole('button', { name: 'Lo importante' }))
  expect(group().parentElement!.matches('footer.bt-foot')).toBe(true)
  expect(face('Ada').querySelector('.bot-face')).not.toBeNull()
  await set(ok(...many.slice(0, 4)))
  expect(faces()).toEqual(['VeraTe necesita', 'Ada', 'OttoTrabajando…', 'DanTrabajando…'])
  // The one whose conversation is open keeps its button, last.
  await set(ok(...many))
  await press('Otto')
  await set(ok(...many.slice(0, 3), bot('Dan', { waits: there }), ...many.slice(4)))
  expect(faces()).toEqual(['VeraTe necesita', 'DanTe necesita', 'EveTe necesita', 'OttoTrabajando…', '+2'])
  await user.click(face('Otto'))
  await set({ state: 'error', detail: 'x' })
  expect(noGroup()).toBeNull()
  await set(ok(...many))
  const more = within(group()).getByRole('button', { name: 'Ver todos los bots' })
  expect(more.title).toBe('Ver todos los bots')
  await user.click(more)
  expect(current()).toMatch(/^Bots/)
  expect(await screen.findByRole('heading', { name: 'Bots', level: 1 })).toBeTruthy()
})

it("a bot's conversation opens beside the projects", async () => {
  const ask: Bot['waits'] = [{ id: 'w', kind: 'allow', what: 'command', command: 'rm -rf dist' }]
  const ada = bot('Ada', { waits: ask, turns: [turn('mira', { answer: 'Falta un test' }), turn('otra', { answer: 'Hecho' })] })
  const { user, b, set, face, press, box } = await open(ok(ada, bot('Otto')))
  const ada1 = await press('Ada')
  expect(ada1.closest('aside.bt-side')).toBe(ada1.closest('aside'))
  expect(ada1.closest('aside')!.previousElementSibling!.className).toBe('bt-cols')
  expect(document.activeElement).toBe(box())
  expect(face('Ada').getAttribute('aria-pressed')).toBe('true')
  expect(face('Otto').getAttribute('aria-pressed')).toBe('false')
  expect([...ada1.querySelectorAll('.bot-me')].map((e) => e.textContent)).toEqual(['mira', 'otra'])
  expect([...ada1.querySelectorAll('.bot-answer')].map((e) => [e.querySelectorAll('.bot-face').length, within(e as HTMLElement).getByRole('button').textContent])).toEqual([[1, 'Crear tarea'], [1, 'Crear tarea']])
  await user.click(within(ada1).getByRole('button', { name: 'Permitir' }))
  expect(b.allow).toHaveBeenLastCalledWith('ada', 'w', true)
  await user.click(within(ada1).getAllByRole('button', { name: 'Crear tarea' })[0]!)
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getAllByRole('textbox').map((e) => (e as HTMLTextAreaElement).value)).toContain('Falta un test')
  // With a dialog open, Escape is the dialog's.
  fireEvent.keyDown(box(), { key: 'Escape' })
  expect(talk('Ada')).not.toBeNull()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  fireEvent.keyDown(box(), { key: 'Escape', isComposing: true })
  expect(talk('Ada')).not.toBeNull()

  const closed = (): void => {
    expect(talk('Ada')).toBeNull()
    expect(document.activeElement).toBe(face('Ada'))
    expect(face('Ada').getAttribute('aria-pressed')).toBe('false')
  }
  await user.click(within(screen.getByRole('region', { name: 'Ada' })).getByRole('button', { name: 'Cerrar' }))
  closed()
  await press('Ada')
  await user.keyboard('{Escape}')
  closed()
  await press('Ada')
  face('Ada').focus()
  await user.keyboard('{Escape}')
  closed()
  await press('Ada')
  await user.click(face('Ada'))
  closed()
  await press('Ada')
  await press('Otto')
  expect(talk('Ada')).toBeNull()
  expect(document.activeElement).toBe(box())
  await set(ok(ada))
  expect(document.querySelector('.bt-side')).toBeNull()
})

it('what is written goes only to that bot', async () => {
  const { user, b, press, box } = await open(ok(bot('Ada'), bot('Otto')))
  const region = await press('Otto')
  await user.type(box(), 'mira el CI')
  await user.click(within(region).getByRole('button', { name: 'Enviar' }))
  expect(b.send.mock.calls).toEqual([['otto', 'mira el CI']])
  expect(box().value).toBe('')
})

it("the send shortcut is the bot's while its box has the focus", async () => {
  const { user, api, b, press, box } = await open(ok(bot('Ada')), { nextup: [{ kind: 'agent', id: 'a' }] } as Options)
  await press('Ada')
  await user.type(box(), 'hola')
  expect(window.atril.menu.setNext).toHaveBeenLastCalledWith(true)
  await act(async () => api.menu({ kind: 'next' }))
  expect(b.send.mock.calls).toEqual([['ada', 'hola']])
  expect(current()).toBe('Batuta')
  // Where the menu does not take the key, the box does.
  await user.type(box(), 'otra')
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenLastCalledWith('ada', 'otra')
  box().blur()
  act(() => api.menu({ kind: 'next' }))
  expect(current()).toBe('Trabajo')
})

it('the conversation stays while openbot is quiet', async () => {
  const { user, b, set, press, box } = await open(ok(bot('Ada', { turns: [turn('mira', { answer: 'Hecho' })] })))
  const region = await press('Ada')
  await user.type(box(), 'a medias')
  await set({ state: 'error', detail: 'HTTP 500' })
  expect(talk('Ada')).toBe(region)
  expect([region.querySelector('.bot-me')!.textContent, box().value, group().textContent]).toEqual(['mira', 'a medias', 'Ada'])
  const alert = within(region).getByRole('alert')
  expect(alert.textContent).toContain('OpenBot no responde.')
  expect(alert.textContent).toContain('HTTP 500')
  expect(alert.querySelector('p')!.textContent).toBe('Hasta que lo haga, lo que ves aquí puede estar atrasado.')
  await user.click(within(alert).getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open).toHaveBeenCalledTimes(1)
  await set({ state: 'off' })
  expect(within(region).getByRole('alert').textContent).toContain('OpenBot no responde.')
  expect(within(region).getByRole('alert').querySelector('details')).toBeNull()
  await set(ok(bot('Ada')))
  expect(within(region).queryByRole('alert')).toBeNull()
  // Closed while it is quiet, its face goes too.
  await set({ state: 'off' })
  await user.click(within(region).getByRole('button', { name: 'Cerrar' }))
  expect([talk('Ada'), noGroup()]).toEqual([null, null])
})

it('a half-written message is kept', async () => {
  const { user, press, box } = await open(ok(bot('Ada'), bot('Otto')))
  await press('Ada')
  await user.type(box(), 'para Ada')
  await press('Otto')
  expect(box().value).toBe('')
  await user.type(box(), 'para Otto')
  await press('Ada')
  expect(box().value).toBe('para Ada')
  await user.keyboard('{Escape}')
  await press('Ada')
  expect(box().value).toBe('para Ada')
  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  await user.click(screen.getByRole('button', { name: 'Batuta' }))
  expect(talk('Ada')).toBeNull()
  await press('Otto')
  expect(box().value).toBe('para Otto')
  await press('Ada')
  expect(box().value).toBe('para Ada')
})

it('a message that does not leave says so', async () => {
  const { user, b, press, face, box } = await open(ok(bot('Ada'), bot('Otto')))
  const region = await press('Ada')
  b.send.mockResolvedValueOnce({ error: 'OpenBot ha dicho que no.', detail: 'x', inOpenBot: true })
  await user.type(box(), 'mira')
  await user.click(within(region).getByRole('button', { name: 'Enviar' }))
  const alert = await within(region).findByRole('alert')
  expect(alert.textContent).toContain('OpenBot ha dicho que no.')
  expect(within(alert).getByRole('button', { name: 'Abrir OpenBot' })).toBeTruthy()
  expect(box().value).toBe('mira')
  const otto = await press('Otto')
  expect(within(otto).queryByRole('alert')).toBeNull()
  const ada = await press('Ada')
  expect([within(ada).queryByRole('alert'), box().value]).toEqual([null, 'mira'])
  // One that comes back with the conversation closed is there on opening it, and in no other.
  let fail: (r: BotResult) => void = () => undefined
  b.send.mockImplementationOnce(() => new Promise((r) => (fail = r)))
  await user.click(within(ada).getByRole('button', { name: 'Enviar' }))
  const open2 = await press('Otto')
  await act(async () => fail({ error: 'No ha llegado.' }))
  expect(within(open2).queryByRole('alert')).toBeNull()
  await user.click(face('Otto'))
  // «What matters» is nobody's conversation: it takes no bot's notice with it.
  await user.click(screen.getByRole('button', { name: 'Lo importante' }))
  expect(within(await press('Ada')).getByRole('alert').textContent).toContain('No ha llegado.')
})

it('an open conversation is asked about more often', async () => {
  const { user, b, press, face } = await open(ok(bot('Ada'), bot('Otto')))
  await waitFor(() => face('Ada'))
  expect(b.watch).not.toHaveBeenCalled()
  await press('Ada')
  await press('Otto')
  expect(b.watch.mock.calls).toEqual([[true]])
  await user.click(face('Otto'))
  expect(b.watch.mock.calls).toEqual([[true], [false]])
  await press('Ada')
  await user.click(screen.getByRole('button', { name: 'Trabajo' }))
  expect(b.watch.mock.calls).toEqual([[true], [false], [true], [false]])
})

it('the conversation covers the columns in a narrow window', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  expect(css).toMatch(/@media \(max-width: 1239px\) \{\s*\.bt-side \{[^}]*position: absolute;/)
  // From there up it takes its own room, and the columns keep their least width either way.
  expect(css).toMatch(/\n\.bt-side \{(?![^}]*position:)[^}]*flex: none;/)
  expect(css).toMatch(/\.bt-stage \{[^}]*position: relative;/)
  expect(css).toMatch(/\.bt-col \{[^}]*min-width: 220px;/)
})

it('with nothing in progress the foot holds only the bots, and nothing without them', async () => {
  const { set, face } = await open({ state: 'missing' }, { workspaces: [] })
  expect(document.querySelector('.bt-foot')).toBeNull()
  await set(ok(bot('Ada')))
  await waitFor(() => face('Ada'))
  expect(screen.queryByRole('textbox', { name: 'Escribe a tus agentes' })).toBeNull()
})

it('a bot that is gone does not come back open', async () => {
  const { b, set, press, face } = await open(ok(bot('Ada'), bot('Otto')))
  await press('Ada')
  await set(ok(bot('Otto')))
  expect(talk('Ada')).toBeNull()
  expect(b.watch.mock.calls).toEqual([[true], [false]])
  await set(ok(bot('Ada'), bot('Otto')))
  expect([talk('Ada'), face('Ada').getAttribute('aria-pressed')]).toEqual([null, 'false'])
})

it('escape closes the conversation only while one is open', async () => {
  const { press, face } = await open(ok(bot('Ada')))
  const ada = await waitFor(() => face('Ada'))
  // `fireEvent` answers false when the key was taken.
  expect(fireEvent.keyDown(ada, { key: 'Escape' })).toBe(true)
  await press('Ada')
  expect(fireEvent.keyDown(ada, { key: 'Escape' })).toBe(false)
  expect(talk('Ada')).toBeNull()
})

it('closing a bot that had its face only for being open leaves the focus on the rest', async () => {
  const many = ['Ada', 'Otto', 'Vera', 'Dan', 'Eve'].map((n) => bot(n))
  const { user, set, press } = await open(ok(...many))
  const region = await press('Ada')
  await set(ok(many[0]!, ...many.slice(1).map((m) => ({ ...m, waits: there }))))
  await user.click(within(region).getByRole('button', { name: 'Cerrar' }))
  expect(faces()).not.toContain('Ada')
  expect(document.activeElement).toBe(within(group()).getByRole('button', { name: 'Ver todos los bots' }))
})

const inDock = (name: string): HTMLElement => within(screen.getByRole('region', { name: 'Tus bots' })).getByRole('button', { name: new RegExp(name) })
const dockBots = (): (string | null)[] => [...document.querySelectorAll('.corner-bot')].map((e) => `${e.querySelector('b')!.textContent} ${e.getAttribute('aria-pressed')}`)

it('with the dock the bots are once and talk inside batuta', async () => {
  const { user, set } = await open({ state: 'missing' }, {}, 'dock')
  // With no OpenBot on the Mac there is no bar to make one from.
  await set({ state: 'missing' })
  expect(screen.queryByRole('region', { name: 'Tus bots' })).toBeNull()
  const calm = ['Ada', 'Otto', 'Vera', 'Dan', 'Eve'].map((n) => bot(n))
  await set(ok(...calm))
  expect(noGroup()).toBeNull()
  expect(dockBots()).toEqual(['Ada false', 'Otto false', 'Vera false', 'Dan false'])
  await user.click(inDock('Ada'))
  expect(talk('Ada')!.closest('aside.bt-side')).not.toBeNull()
  expect(current()).toMatch(/^Batuta/)
  // It stays while it is open, though four others wait.
  await set(ok(calm[0]!, ...calm.slice(1).map((b) => ({ ...b, waits: there }))))
  expect(dockBots()).toEqual(['Ada true', 'Otto false', 'Vera false', 'Dan false'])
  // «Talk» opens the one that speaks, and leaves it open.
  await user.click(screen.getByRole('button', { name: 'Hablar' }))
  expect([talk('Ada'), !!talk('Otto')]).toEqual([null, true])
  await user.click(screen.getByRole('button', { name: 'Hablar' }))
  expect(talk('Otto')).not.toBeNull()
  // Nor does it leave while OpenBot is quiet; with none open, the bar says what there is.
  await set({ state: 'off' })
  expect([!!talk('Otto'), dockBots()[0]]).toEqual([true, 'Otto true'])
  await user.click(inDock('Otto'))
  expect([talk('Otto'), dockBots()]).toEqual([null, []])
  await set(ok(calm[0]!, ...calm.slice(1).map((b) => ({ ...b, waits: there }))))
  await user.click(inDock('Otto'))
  // Leaving Batuta closes it, and a bot of another page opens «Bots».
  const go = (name: RegExp): Promise<void> => user.click(within(document.querySelector<HTMLElement>('.rail')!).getByRole('button', { name }))
  await go(/^Tareas/)
  expect(dockBots()).toEqual(['Otto null', 'Vera null', 'Dan null', 'Eve null'])
  await go(/^Batuta/)
  expect([talk('Otto'), dockBots()[0]]).toEqual([null, 'Otto false'])
  await go(/^Tareas/)
  await user.click(inDock('Vera'))
  expect(current()).toMatch(/^Bots/)
})

it('with the dock a bot is closed from its button', async () => {
  const { user, set } = await open({ state: 'missing' }, {}, 'dock')
  const many = ['Ada', 'Otto', 'Vera', 'Dan', 'Eve'].map((n) => bot(n))
  await set(ok(...many))
  await user.click(inDock('Ada'))
  await user.click(inDock('Ada'))
  expect([talk('Ada'), document.activeElement === inDock('Ada')]).toEqual([null, true])
  await user.click(inDock('Ada'))
  // The key of another's button is not for it.
  fireEvent.keyDown(inDock('Otto'), { key: 'Escape' })
  expect(talk('Ada')).not.toBeNull()
  fireEvent.keyDown(inDock('Ada'), { key: 'Escape' })
  expect([talk('Ada'), document.activeElement === inDock('Ada')]).toEqual([null, true])
  // One that was only there for being open leaves the focus on the last button.
  await user.click(inDock('Ada'))
  await set(ok(many[0]!, ...many.slice(1).map((b) => ({ ...b, waits: there }))))
  await user.click(within(talk('Ada')!).getByRole('button', { name: 'Cerrar' }))
  expect(dockBots()).toEqual(['Otto false', 'Vera false', 'Dan false', 'Eve false'])
  expect(document.activeElement).toBe(document.querySelector('.corner-more'))
})

it('with the dock batuta is a sheet like the others', () => {
  const css = readFileSync('src/renderer/styles.css', 'utf8')
  const sheet = css.split('\n').filter((l) => l.startsWith('.docked .shell > :not('))
  expect(sheet).toEqual(['.docked .shell > :not(.work, .deck, .works, .qa-desk:not(.tasks-screen)) {'])
})
