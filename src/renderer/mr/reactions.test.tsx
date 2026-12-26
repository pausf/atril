// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MrComment, MrItem, MrReaction, MrReactResult } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const GH = 'https://github.com/acme/web/pull/1'
const NOW = Date.now()
const at = (h: number): string => new Date(NOW - h * 3_600_000).toISOString()
const mr = (n: number, title: string): MrItem => ({ forge: 'github', url: `https://github.com/acme/web/pull/${n}`, title, project: 'acme/web', author: 'ana', updatedAt: at(n), target: 'main', branch: `feat/${n}` })
const r = (emoji: string, n: number, who: string[] = [], mine = false): MrReaction => ({ emoji, n, mine, who })

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

async function open(one: Partial<MrComment>, general: Partial<MrComment> = {}) {
  const c = (id: string, o: Partial<MrComment>): MrComment => ({ id, author: 'eva', at: at(2), body: `texto ${id}`, ...o })
  const api = mockApi({
    mrs: { connected: ['github'], mine: [], review: [mr(1, 'Envío con IVA'), mr(2, 'Otra')], following: [], more: { mine: [], review: [], following: [] }, errors: [] },
    pages: { [GH]: { files: [], reviewers: [] } },
    threads: { [GH]: { threads: [{ id: '8', forge: 'github', file: 'src/a.ts', line: 4, comments: [c('8', one)], yourTurn: false }, { id: 'general', forge: 'github', comments: [c('20', general)], yourTurn: false }], more: false } }
  })
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  const entry = async (id: string) => (await screen.findByText(`texto ${id}`)).closest('article')!
  return { react: vi.mocked(api.mrApi.react), user, eight: await entry('8'), twenty: await entry('20') }
}
const names = (el: HTMLElement): string[] => [...el.querySelectorAll('.mr-reaction')].map((x) => x.getAttribute('aria-label')!)
const add = (el: HTMLElement) => within(el).getByRole('button', { name: 'Reaccionar' })
const six = () => screen.queryAllByRole('menuitemcheckbox')

describe('the reactions of a comment', () => {
  it('a comment shows its reactions', async () => {
    const s = await open({ reactions: [r('👍', 9, ['ana', 'leo']), r('🎉', 2, ['ana'], true), r('❤️', 3, ['ana', 'leo', 'max']), r('😄', 1, [], true), r('👀', 4), r('🚀', 5, ['ana'], true), r('👎', 1, ['ana'])] })
    expect(names(s.eight)).toEqual(['👍 9: ana, leo y 7 más', '🎉 2: ana y tú', '❤️ 3: ana, leo y max', '😄 1: tú', '👀 4', '🚀 5: ana, tú y 3 más', '👎 1: ana'])
    expect([...s.eight.querySelectorAll('.mr-reaction')].map((x) => x.textContent)).toEqual(['👍 9', '🎉 2', '❤️ 3', '😄 1', '👀 4', '🚀 5', '👎 1'])
    // The forge does not let this person: they are seen and not pressed.
    expect(within(s.eight).getAllByRole('img', { name: /\d/ })).toHaveLength(7)
    expect(within(s.eight).queryByRole('button', { name: /👍|Reaccionar/ })).toBeNull()
    expect(s.twenty.querySelector('.mr-reactions')).toBeNull()
  })

  it('a comment is answered with a reaction', async () => {
    const s = await open({ canReact: true, reactions: [r('👍', 1, ['ana']), r('🎉', 1, [], true)] }, { canReact: true, reactions: [] })
    const chip = (name: string) => within(s.eight).getByRole('button', { name })
    expect([chip('👍 1: ana'), chip('🎉 1: tú')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])

    expect([s.eight, s.twenty].map((x) => x.querySelector('.mr-reactions')!.className)).toEqual(['mr-reactions', 'mr-reactions none'])

    expect([screen.queryAllByRole('alert').length, document.activeElement === add(s.eight) || document.activeElement === add(s.twenty), add(s.eight).title]).toEqual([0, false, 'Reaccionar'])
    // Nothing else is taken while one is being sent, and what main answers is what shows.
    let answer: (x: MrReactResult) => void = () => undefined
    s.react.mockImplementationOnce(() => new Promise((done) => (answer = done)))
    await s.user.click(chip('👍 1: ana'))
    expect([chip('👍 1: ana'), chip('🎉 1: tú'), add(s.eight)].map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true', 'true'])
    await s.user.click(chip('🎉 1: tú'))
    await s.user.click(add(s.eight))
    expect(six()).toHaveLength(0)
    answer({ reactions: [r('👍', 5, ['ana', 'leo'], true)] })
    await waitFor(() => expect(names(s.eight)).toEqual(['👍 5: ana, leo, tú y 2 más', 'Reaccionar']))
    expect(add(s.eight).getAttribute('aria-disabled')).toBe('false')
    expect(s.react.mock.calls).toEqual([[GH, '8', '👍', true]])
    // The one that goes takes no focus with it; the person's own place elsewhere is left alone.
    s.react.mockResolvedValueOnce({ reactions: [] })
    await s.user.click(chip('👍 5: ana, leo, tú y 2 más'))
    await waitFor(() => expect(names(s.eight)).toEqual(['Reaccionar']))
    expect(s.react.mock.lastCall).toEqual([GH, '8', '👍', false])

    await waitFor(() => expect(document.activeElement).toBe(add(s.eight)))
    let late: (x: MrReactResult) => void = () => undefined
    s.react.mockResolvedValueOnce({ reactions: [r('❤️', 1, [], true)] }).mockImplementationOnce(() => new Promise((done) => (late = done)))
    await s.user.click(add(s.eight))
    await s.user.click(six()[2]!)
    const box = screen.getByRole('textbox', { name: 'Escribe un comentario' })
    await s.user.click(await within(s.eight).findByRole('button', { name: '❤️ 1: tú' }))
    box.focus()
    late({ reactions: [] })
    await waitFor(() => expect(names(s.eight)).toEqual(['Reaccionar']))
    expect(document.activeElement).toBe(box)

    // The six, on a general comment; the one chosen there is that comment's alone.
    await s.user.click(add(s.twenty))
    expect(add(s.twenty).getAttribute('aria-expanded')).toBe('true')
    expect(six().map((b) => [b.textContent, b.getAttribute('aria-checked')])).toEqual(['👍', '🎉', '❤️', '😄', '👀', '🚀'].map((e) => [e, 'false']))
    expect([...six(), screen.getByRole('menu')].map((b) => b.tabIndex)).toEqual([-1, -1, -1, -1, -1, -1, -1])
    await s.user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{Enter}')
    await waitFor(() => expect(names(s.twenty)).toEqual(['👀 1: tú', 'Reaccionar']))
    expect(names(s.eight)).toEqual(['Reaccionar'])
    expect([six().length, document.activeElement === add(s.twenty)]).toEqual([0, true])
    expect(s.react.mock.lastCall).toEqual([GH, '20', '👀', true])
    // Yours is marked among the six, and choosing it takes it away.
    await s.user.click(add(s.twenty))
    expect(six().map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false', 'false', 'true', 'false'])
    await s.user.click(six()[4]!)
    await waitFor(() => expect(names(s.twenty)).toEqual(['Reaccionar']))
    expect(s.react.mock.lastCall).toEqual([GH, '20', '👀', false])

    // Refused, or main could not: it is said under that comment, and goes with the next press.
    s.react.mockResolvedValueOnce({ error: 'GitHub no lo ha permitido.' })
    await s.user.click(add(s.twenty))
    await s.user.click(six()[0]!)
    expect((await within(s.twenty).findByRole('alert')).textContent).toBe('GitHub no lo ha permitido.')
    expect(names(s.twenty)).toEqual(['Reaccionar'])
    s.react.mockRejectedValueOnce(new Error('x'))
    await s.user.click(add(s.twenty))
    await s.user.click(six()[0]!)
    await waitFor(() => expect(within(s.twenty).getByRole('alert').textContent).toMatch(/^Atril no ha podido/))
    await s.user.click(add(s.twenty))
    await s.user.click(six()[0]!)
    await waitFor(() => expect(names(s.twenty)).toEqual(['👍 1: tú', 'Reaccionar']))
    expect(within(s.twenty).queryByRole('alert')).toBeNull()
  })

  it('a comment sends one reaction at a time, whatever the tab', async () => {
    const s = await open({ canReact: true, reactions: [r('👍', 1, ['ana'])] })
    let answer: (x: MrReactResult) => void = () => undefined
    s.react.mockImplementationOnce(() => new Promise((done) => (answer = done)))
    await s.user.click(within(s.eight).getByRole('button', { name: '👍 1: ana' }))
    await s.user.click(screen.getByRole('tab', { name: /^Código/ }))
    await s.user.click(screen.getByRole('tab', { name: /^Conversación/ }))
    await s.user.click(await screen.findByRole('button', { name: '👍 1: ana' }))
    expect(s.react).toHaveBeenCalledTimes(1)
    answer({ reactions: [r('👍', 2, ['ana'], true)] })
    await s.user.click(await screen.findByRole('button', { name: '👍 2: ana y tú' }))
    await waitFor(() => expect(s.react).toHaveBeenCalledTimes(2))
  })

  it('the button that waits is seen with the pointer or the focus in the comment', () => {
    const css = readFileSync('src/renderer/styles.css', 'utf8')
    expect(css).toMatch(/\.mr-reactions\.none \{[^}]*opacity: 0;/)
    expect(css).toMatch(/\.mr-comment:hover \.mr-reactions,\n\.mr-comment:focus-within \.mr-reactions \{\n {2}opacity: 1;/)
  })

  it('escape closes the reactions and not the mr', async () => {
    const s = await open({ canReact: true, reactions: [] }, { canReact: true, reactions: [] })
    const focused = () => six().findIndex((b) => b === document.activeElement)
    await s.user.click(add(s.eight))
    expect(focused()).toBe(0)
    const went: number[] = []
    for (const key of ['{ArrowRight}', '{ArrowLeft}', '{ArrowLeft}', '{ArrowRight}', '{ArrowDown}', 'j']) {
      await s.user.keyboard(key)
      went.push(focused())
    }
    expect(went).toEqual([1, 0, 5, 0, 0, 0])
    await s.user.keyboard('{Escape}')
    expect([six().length, document.activeElement === add(s.eight)]).toEqual([0, true])
    expect(screen.getByRole('region', { name: 'Envío con IVA' })).toBeTruthy()

    // Also after a press between two of them.
    await s.user.click(add(s.eight))
    await s.user.click(screen.getByRole('menu', { name: 'Reaccionar' }))
    expect([six().length, focused()]).toEqual([6, -1])
    await s.user.keyboard('{ArrowLeft}')
    expect(focused()).toBe(5)
    await s.user.click(screen.getByRole('menu', { name: 'Reaccionar' }))
    await s.user.keyboard('{Escape}')
    expect(six()).toHaveLength(0)
    expect(screen.getByRole('region', { name: 'Envío con IVA' })).toBeTruthy()

    // A press outside and Tab close it, and the focus goes where the person takes it.
    await s.user.click(add(s.eight))
    await s.user.click(screen.getByRole('textbox', { name: 'Escribe un comentario' }))
    expect([six().length, document.activeElement?.tagName]).toEqual([0, 'TEXTAREA'])
    await s.user.click(add(s.eight))
    await s.user.click(add(s.eight))
    expect(six()).toHaveLength(0)
    await s.user.click(add(s.eight))
    await s.user.keyboard('{Tab}')
    expect([six().length, document.activeElement === add(s.eight)]).toEqual([0, false])
    expect(s.react).not.toHaveBeenCalled()

    // With none open Escape leaves the MR, as always.
    await s.user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Envío con IVA' })).toBeNull())
  })
})
