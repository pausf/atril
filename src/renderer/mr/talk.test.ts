// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MrDraft, MrItem, MrLists, MrPage, MrReply, MrSuggestResult, MrThread, MrWork } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'
import { toneOf } from './Comment'

const GH = 'https://github.com/acme/web/pull/1'
// One clock for every row: made a millisecond apart, their order would change.
const NOW = Date.now()
const at = (h: number): string => new Date(NOW - h * 3_600_000).toISOString()
const MR: MrItem = { forge: 'github', url: GH, title: 'Envío con IVA', project: 'acme/web', author: 'ana', updatedAt: at(1), target: 'main', branch: 'feat/iva' }
const c = (id: string, author: string, h: number, body = `texto ${id}`) => ({ id, author, at: at(h), body })
const th = (id: string, h: number, o: Partial<MrThread> = {}): MrThread => ({ id, forge: 'github', file: 'src/envio.ts', line: 42, comments: [c(`c${id}`, 'eva', h, `hilo ${id}`)], yourTurn: false, ...o })
const PAGE: MrPage = { files: [], reviewers: [], about: { body: '## Por qué\n\nFalta el **IVA**', at: at(48) } }

beforeEach(() => {
  mockSystemTheme(false)
  // Trabajo mounts the opened workspace's terminal, which watches its size.
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

type Setup = { threads?: MrThread[]; more?: boolean; list?: 'mine' | 'review' | 'following'; mr?: Partial<MrItem>; page?: MrPage; drafts?: MrDraft[]; agent?: string; work?: MrWork }
async function open(o: Setup = {}) {
  const lists: MrLists = { connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], [o.list ?? 'review']: [{ ...MR, ...o.mr }] }
  const api = mockApi({
    mrs: lists,
    pages: { [GH]: o.page ?? PAGE },
    threads: { [GH]: { threads: o.threads ?? [], more: !!o.more } },
    ...(o.drafts && { drafts: { [GH]: { head: 'h1', stale: false, canSend: false, drafts: o.drafts } } }),
    ...(o.agent && { ciAgents: { [GH]: o.agent } }),
    ...(o.work && { work: { [GH]: o.work } })
  })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  const view = await screen.findByRole('region', { name: 'Envío con IVA' })
  await waitFor(() => expect(api.mrApi.threads).toHaveBeenCalled())
  const box = (el: HTMLElement) => within(el).getByRole('textbox') as HTMLTextAreaElement
  const press = (el: HTMLElement, name: string) => user.click(within(el).getByRole('button', { name }))
  const thread = async (text: string | RegExp) => (await within(view).findByText(text)).closest('article') as HTMLElement
  return { api, user, view, box, press, thread, end: () => within(view).getByRole('region', { name: 'Escribe un comentario' }), side: () => screen.getByRole('complementary', { name: 'Esta MR' }) }
}

describe('the conversation of an mr', () => {
  it('the conversation reads as in the forge', async () => {
    const general: MrThread = { id: 'general', forge: 'github', comments: [c('20', 'leo', 6), c('21', 'max', 2)], yourTurn: true }
    const s = await open({
      threads: [th('a', 4, { resolved: false }), th('b', 9, { resolved: true, file: 'src/b.ts', line: undefined }), th('d', 1), general],
      more: true,
      drafts: [{ id: 'x', lens: 'tests', severity: 'nit', text: 'borrador x', state: 'open', file: 'src/z.ts', line: 3 }]
    })
    await s.thread('hilo a')
    expect(within(s.view).getAllByRole('tab').map((t) => [t.textContent, t.getAttribute('aria-selected')])).toEqual([['Conversación 5 · te toca 1', 'true'], ['Código 0', 'false'], ['Commits', 'false'], ['Pruebas', 'false']])

    const all = within(s.view).getByRole('tabpanel').textContent!
    const order = ['Hay más en GitHub', 'la abrió hace 2 d', 'Por qué', 'Todo', 'Sin resolver 1', 'src/b.ts', 'texto 20', 'hilo a', 'texto 21', 'hilo d', 'borrador x']
    const pos = order.map((x) => all.indexOf(x))
    expect(pos.every((i) => i >= 0), JSON.stringify(pos)).toBe(true)
    expect([...pos].sort((a, b) => a - b)).toEqual(pos)
    expect(s.end().compareDocumentPosition(within(s.view).getByText('borrador x')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()

    // Each general comment on its own, only with «Citar»; the last one says it is your turn.
    const [first, last] = [await s.thread('texto 20'), await s.thread('texto 21')]
    expect(within(first).getAllByRole('button').map((b) => b.textContent)).toEqual(['Citar'])
    expect([first, last].map((x) => within(x).queryByText('Te toca responder') !== null)).toEqual([false, true])

    // «Sin resolver» leaves only those; the rest of the page stays.
    const only = within(s.view).getByRole('group', { name: 'Qué hilos' })
    const pressed = () => within(only).getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))
    expect(pressed()).toEqual(['true', 'false'])
    await s.press(only, 'Sin resolver 1')
    expect(pressed()).toEqual(['false', 'true'])
    expect(within(s.view).getAllByRole('article').map((x) => x.textContent!.includes('hilo a'))).toEqual([true])
    for (const x of ['Por qué', 'borrador x']) expect(within(s.view).getByText(x)).toBeTruthy()
    expect(s.end()).toBeTruthy()
    await s.press(only, 'Todo')
    expect(await s.thread('hilo d')).toBeTruthy()
    cleanup()

    // No state on any thread: no filter. An empty description says so, and one not known says nothing.
    const bare = await open({ threads: [th('a', 4)], page: { files: [], reviewers: [], about: { body: ' ', at: '' } } })
    await bare.thread('hilo a')
    expect(within(bare.view).queryByRole('group', { name: 'Qué hilos' })).toBeNull()
    expect(within(bare.view).getByRole('region', { name: 'Descripción' }).textContent).toBe('AanaSin descripción.')
    cleanup()
    const none = await open({ page: { files: [], reviewers: [] } })
    expect(await within(none.view).findByText('Sin comentarios.')).toBeTruthy()
    expect(within(none.view).queryByRole('region', { name: 'Descripción' })).toBeNull()
  })

  it('a comment shows its format and never its html', async () => {
    const body = 'Esto es <b>IVA</b> **fijo** ![x](https://example.com/x.png) y [la ley](https://example.com/ley)'
    const s = await open({ threads: [th('a', 4, { comments: [c('1', 'ana', 4, body), c('2', 'eva', 3), c('3', '', 2)] })] })
    const [first, second] = [...(await s.thread('la ley')).querySelectorAll('.mr-comment')] as HTMLElement[]
    expect(first!.textContent).toContain('<b>IVA</b>')
    expect(first!.querySelector('b, img')).toBeNull()
    expect(first!.querySelector('strong')!.textContent).toBe('fijo')
    await s.user.click(within(first!).getByRole('link', { name: 'la ley' }))
    expect(window.atril.chat.open).toHaveBeenCalledWith('https://example.com/ley')
    // Nobody's words are the agent's.
    expect(within(s.view).queryByRole('article', { name: 'El agente' })).toBeNull()

    // Who, whether they opened it, and when; the initial is for the eye.
    expect([first!, second!].map((x) => x.querySelector('.mr-said')!.textContent)).toEqual(['anaAutorhace 4 hCitar', 'evahace 3 hCitar'])
    const face = second!.querySelector('.mr-who')!
    expect([face.textContent, face.getAttribute('aria-hidden'), face.className]).toEqual(['E', 'true', `mr-who tone-${toneOf('eva')}`])
    // The same tone for a name always.
    expect(['ana', 'eva', 'leo', 'ñu', '😀', 'maximiliano'].map(toneOf)).toEqual([7, 6, 4, 4, 4, 5])
  })

  it('a thread is answered with the ai and sent by the person', async () => {
    const s = await open({ threads: [th('11', 4), th('12', 3)] })
    const el = await s.thread('hilo 11')
    expect(within(el).queryByRole('textbox')).toBeNull()
    await s.press(el, 'Contestar')
    expect(document.activeElement).toBe(s.box(el))
    expect(within(el).queryByRole('button', { name: 'Contestar' })).toBeNull()

    // Typed first: it is the hint, and one press away afterwards.
    await s.user.type(s.box(el), 'dile que sí')
    let answer!: (r: MrSuggestResult) => void
    vi.mocked(s.api.mrApi.suggest).mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await s.press(el, 'Que lo escriba la IA')
    expect(s.api.mrApi.suggest).toHaveBeenCalledWith(GH, '11', 'dile que sí')
    const writing = within(el).getByRole('button', { name: 'Escribiendo…' }) as HTMLButtonElement
    expect([writing.disabled, s.box(el).disabled, (within(el).getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled]).toEqual([true, true, true])
    expect(within(el).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()
    expect(within(el).queryByRole('alert')).toBeNull()
    answer({ text: 'Sí, tienes razón.' })
    await waitFor(() => expect(s.box(el).value).toBe('Sí, tienes razón.'))
    expect(s.api.mrApi.reply).not.toHaveBeenCalled()

    // The same words in the other tab, and back to mine.
    await s.press(el, 'Volver a lo mío')
    expect(s.box(el).value).toBe('dile que sí')
    expect(within(el).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()

    // A failure keeps the text, in its own thread.
    vi.mocked(s.api.mrApi.suggest).mockResolvedValueOnce({ error: 'Claude no ha podido escribirlo: 1' })
    await s.press(el, 'Que lo escriba la IA')
    expect((await within(el).findByRole('alert')).textContent).toContain('Claude no ha podido escribirlo: 1')
    expect([s.box(el).value, s.box(el).disabled]).toEqual(['dile que sí', false])
    vi.mocked(s.api.mrApi.suggest).mockRejectedValueOnce(new Error('ipc'))
    await s.press(el, 'Que lo escriba la IA')
    expect((await within(el).findByText(/Atril no ha podido hacerlo/)).textContent).toContain('Prueba otra vez.')
    await s.press(el, 'Que lo escriba la IA')
    await waitFor(() => expect(s.box(el).value).toBe('Tienes razón, lo miro.'))
    expect(within(el).queryByRole('alert')).toBeNull()
    await s.press(el, 'Enviar')
    expect(s.api.mrApi.reply).toHaveBeenCalledWith(GH, '11', 'Tienes razón, lo miro.')
    await waitFor(() => expect(within(el).queryByRole('textbox')).toBeNull())

    // Only spaces are no words of mine; back to them, an emptied box is still a box.
    await s.press(el, 'Contestar')
    await s.user.type(s.box(el), '  ')
    await s.press(el, 'Que lo escriba la IA')
    await waitFor(() => expect(s.box(el).value).toBe('Tienes razón, lo miro.'))
    expect(within(el).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()
    await s.user.clear(s.box(el))
    await s.user.type(s.box(el), 'x')
    await s.press(el, 'Que lo escriba la IA')
    await s.user.click(await within(el).findByRole('button', { name: 'Volver a lo mío' }))
    await s.user.clear(s.box(el))
    await s.user.type(s.box(el), 'y')
    await s.press(el, 'Enviar')
    await waitFor(() => expect(within(el).queryByRole('textbox')).toBeNull())

    // Asked twice, the hint is still what I typed, and so is what comes back.
    await s.press(el, 'Contestar')
    await s.user.type(s.box(el), 'mis palabras')
    for (const text of ['uno', 'dos']) {
      vi.mocked(s.api.mrApi.suggest).mockResolvedValueOnce({ text })
      await s.press(el, 'Que lo escriba la IA')
      await waitFor(() => expect(s.box(el).value).toBe(text))
      expect(s.api.mrApi.suggest).toHaveBeenLastCalledWith(GH, '11', 'mis palabras')
    }
    // Its words changed by me are mine.
    await s.user.type(s.box(el), ' y medio')
    await s.press(el, 'Que lo escriba la IA')
    await waitFor(() => expect(s.box(el).value).toBe('Tienes razón, lo miro.'))
    await s.press(el, 'Volver a lo mío')
    expect(s.box(el).value).toBe('dos y medio')

    // Straight to the AI, with nothing typed: nothing of mine to go back to.
    const other = await s.thread('hilo 12')
    expect(within(other).queryByRole('alert')).toBeNull()
    await s.press(other, 'Que conteste la IA')
    await waitFor(() => expect(s.box(other).value).toBe('Tienes razón, lo miro.'))
    expect(s.api.mrApi.suggest).toHaveBeenLastCalledWith(GH, '12', '')
    expect(within(other).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()
  })

  it('what is typed in one tab is in the other', async () => {
    const s = await open({ threads: [th('11', 4, { line: 1 })], page: { files: [{ path: 'src/envio.ts', oldPath: 'src/envio.ts', added: 1, removed: 0, lines: [{ kind: 'added', new: 1, text: 'x' }] }], reviewers: [] } })
    const el = await s.thread('hilo 11')
    await s.press(el, 'Contestar')
    await s.user.type(s.box(el), 'a medias')
    await s.user.click(within(s.view).getByRole('tab', { name: /^Código/ }))
    expect(s.box(await s.thread('hilo 11')).value).toBe('a medias')
    // «Citar» there takes you to the box of the conversation.
    await s.press(await s.thread('hilo 11'), 'Citar')
    expect(s.box(s.end()).value).toBe('> hilo 11\n\n')
    expect(document.activeElement).toBe(s.box(s.end()))
    const tabs = () => within(s.view).getAllByRole('tab').slice(0, 2).map((t) => [t.getAttribute('aria-selected'), t.className])
    expect(tabs()).toEqual([['true', 'on'], ['false', '']])
    // Coming back later, no box takes the focus by itself.
    await s.user.click(within(s.view).getByRole('tab', { name: /^Código/ }))
    expect(document.activeElement!.getAttribute('role')).toBe('tab')
    expect(tabs()).toEqual([['false', ''], ['true', 'on']])
    await s.user.click(within(s.view).getByRole('tab', { name: /^Conversación/ }))
    expect(document.activeElement!.getAttribute('role')).toBe('tab')
    expect(tabs()).toEqual([['true', 'on'], ['false', '']])
  })

  it('a thread is resolved, folded and reopened', async () => {
    const s = await open({ threads: [th('11', 4, { resolved: false }), th('12', 3, { resolved: true, line: undefined }), th('13', 2)] })
    const el = await s.thread('hilo 11')
    // With no state there is nothing to resolve.
    expect(within(await s.thread('hilo 13')).queryByRole('button', { name: /Resolver|Reabrir/ })).toBeNull()

    let answer!: (r: { error: string }) => void
    vi.mocked(s.api.mrApi.resolve).mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await s.press(el, 'Resolver')
    expect([(within(el).getByRole('button', { name: 'Resolver' }) as HTMLButtonElement).disabled, within(el).queryByRole('alert')]).toEqual([true, null])
    answer({ error: 'GitHub no lo ha permitido.' })
    expect((await within(el).findByRole('alert')).textContent).toContain('GitHub no lo ha permitido.')
    await s.press(el, 'Resolver')
    expect(s.api.mrApi.resolve).toHaveBeenLastCalledWith(GH, '11', true)
    const fold = await within(el).findByRole('button', { name: 'src/envio.ts:42 eva' })
    expect(fold.getAttribute('aria-expanded')).toBe('false')
    expect([within(el).queryByText('hilo 11'), within(el).queryByRole('alert')]).toEqual([null, null])
    expect(within(el).getByText('Resuelto')).toBeTruthy()
    expect(within(s.view).getByRole('button', { name: 'Sin resolver 0' })).toBeTruthy()

    // Pressed it unfolds, and folds again.
    await s.user.click(fold)
    expect([fold.getAttribute('aria-expanded'), within(el).queryByText('hilo 11') !== null]).toEqual(['true', true])
    await s.user.click(fold)
    expect(within(el).queryByText('hilo 11')).toBeNull()
    await s.user.click(fold)
    await s.press(el, 'Reabrir')
    expect(s.api.mrApi.resolve).toHaveBeenLastCalledWith(GH, '11', false)
    expect(await within(el).findByRole('button', { name: 'Resolver' })).toBeTruthy()
    expect(within(el).getByText('Sin resolver')).toBeTruthy()
    // Unfolded before, resolving folds it again; the others are as they were.
    await s.press(el, 'Resolver')
    await waitFor(() => expect(within(el).queryByText('hilo 11')).toBeNull())
    expect(el.className).toBe('mr-thread folded')
    expect((await s.thread('hilo 13')).textContent).not.toMatch(/Resuelto|Sin resolver/)
    await s.user.click(within(el).getByRole('button', { name: 'src/envio.ts:42 eva' }))
    await s.press(el, 'Reabrir')
    await within(el).findByRole('button', { name: 'Resolver' })

    // Text in its box keeps it open.
    await s.press(el, 'Contestar')
    await s.user.type(s.box(el), 'espera')
    await s.press(el, 'Resolver')
    expect(await within(el).findByText('Resuelto')).toBeTruthy()
    expect(s.box(el).value).toBe('espera')
  })

  it('a thread is given to the agent', async () => {
    const threads = [th('11', 4), th('12', 3, { file: undefined, line: undefined })]
    const s = await open({ list: 'mine', threads, agent: 'feat/iva' })
    // Only a thread with a file, and only on my own MR.
    expect(within(await s.thread('hilo 12')).queryByRole('button', { name: 'Que lo arregle la IA' })).toBeNull()
    const el = await s.thread('hilo 11')
    let took!: (r: { sent: string }) => void
    vi.mocked(s.api.mrApi.fixThread).mockImplementationOnce(() => new Promise((r) => (took = r)))
    await s.press(el, 'Que lo arregle la IA')
    expect(s.api.mrApi.fixThread).toHaveBeenCalledWith(GH, '11')
    expect([(within(el).getByRole('button', { name: 'Que lo arregle la IA' }) as HTMLButtonElement).disabled, within(el).queryByRole('alert')]).toEqual([true, null])
    took({ sent: 'feat/iva' })
    expect((await within(el).findByRole('status')).textContent).toBe('Enviado a feat/iva')
    // Gone since: its reason, and no other way offered.
    vi.mocked(s.api.mrApi.fixThread).mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está' })
    await s.press(el, 'Que lo arregle la IA')
    expect((await within(el).findByRole('alert')).textContent).toContain('No se pudo enviar')
    expect([within(el).queryByRole('status'), within(el).queryByRole('button', { name: 'Seguir en Atril' })]).toEqual([null, null])
    cleanup()

    const alone = await open({ list: 'mine', threads, work: { kind: 'continue' } })
    const lone = await alone.thread('hilo 11')
    await alone.press(lone, 'Que lo arregle la IA')
    const on = await within(lone).findByRole('button', { name: 'Seguir en Atril' })
    // Asked again and gone this time: that way is not offered any more.
    vi.mocked(alone.api.mrApi.fixThread).mockResolvedValueOnce({ error: 'ya no está' })
    await alone.press(lone, 'Que lo arregle la IA')
    await within(lone).findByText(/ya no está/)
    expect(on.isConnected).toBe(false)
    await alone.press(lone, 'Que lo arregle la IA')
    await alone.user.click(await within(lone).findByRole('button', { name: 'Seguir en Atril' }))
    expect(alone.api.mrApi.openWork).toHaveBeenCalledWith(GH)
    cleanup()
    const nowhere = await open({ list: 'mine', threads })
    await nowhere.press(await nowhere.thread('hilo 11'), 'Que lo arregle la IA')
    const told = await within(await nowhere.thread('hilo 11')).findByRole('alert')
    expect(within(told).queryByRole('button')).toBeNull()
    cleanup()
    const theirs = await open({ threads })
    expect(within(await theirs.thread('hilo 11')).queryByRole('button', { name: 'Que lo arregle la IA' })).toBeNull()
  })

  it('a comment is written at the end', async () => {
    const s = await open({ threads: [th('11', 4, { comments: [c('1', 'eva', 4, 'uno\ndos')] })] })
    const el = await s.thread(/uno/)
    expect((within(s.end()).getByRole('button', { name: 'Comentar' }) as HTMLButtonElement).disabled).toBe(true)

    // A quote goes under what is there, and takes the focus each time.
    await s.user.type(s.box(s.end()), 'Hola ')
    await s.press(el, 'Citar')
    expect(s.box(s.end()).value).toBe('Hola\n\n> uno\n> dos\n\n')
    expect(document.activeElement).toBe(s.box(s.end()))
    ;(document.activeElement as HTMLElement).blur()
    await s.press(el, 'Citar')
    expect(document.activeElement).toBe(s.box(s.end()))

    await s.user.clear(s.box(s.end()))
    await s.user.type(s.box(s.end()), 'gracias')
    await s.press(s.end(), 'Que lo escriba la IA')
    expect(s.api.mrApi.suggest).toHaveBeenCalledWith(GH, 'new', 'gracias')
    await waitFor(() => expect(s.box(s.end()).value).toBe('Tienes razón, lo miro.'))
    expect(within(s.end()).getByRole('button', { name: 'Volver a lo mío' })).toBeTruthy()

    // One press, one post; it shows in its place, the last one, and the box empties.
    let posted!: (r: MrReply) => void
    vi.mocked(s.api.mrApi.reply).mockImplementationOnce(() => new Promise((r) => (posted = r)))
    await s.user.dblClick(within(s.end()).getByRole('button', { name: 'Comentar' }))
    expect(s.api.mrApi.reply).toHaveBeenCalledTimes(1)
    expect(s.api.mrApi.reply).toHaveBeenCalledWith(GH, 'general', 'Tienes razón, lo miro.')
    expect(s.box(s.end()).readOnly).toBe(true)
    posted({ comment: c('99', 'pau', 0, 'Tienes razón, lo miro.') })
    await waitFor(() => expect(within(s.view).getAllByRole('article').at(-1)!.textContent).toContain('Tienes razón, lo miro.'))
    expect([s.box(s.end()).value, s.box(s.end()).readOnly]).toEqual(['', false])
    expect(within(s.view).getByRole('tab', { name: 'Conversación 2' })).toBeTruthy()

    // Quoted while it is being written, or posted: the quote stays.
    let written!: (r: MrSuggestResult) => void
    vi.mocked(s.api.mrApi.suggest).mockImplementationOnce(() => new Promise((r) => (written = r)))
    await s.press(s.end(), 'Que lo escriba la IA')
    await s.press(el, 'Citar')
    written({ text: 'Vale' })
    await waitFor(() => expect(s.box(s.end()).value).toBe('Vale\n\n> uno\n> dos\n\n'))
    vi.mocked(s.api.mrApi.reply).mockImplementationOnce(() => new Promise((r) => (posted = r)))
    await s.press(s.end(), 'Comentar')
    await s.press(el, 'Citar')
    posted({ comment: c('100', 'pau', 0, 'Vale') })
    await waitFor(() => expect(s.box(s.end()).value).toBe('> uno\n> dos\n\n'))
    await s.user.clear(s.box(s.end()))

    // Blanks at the ends are nobody's: neither of what was sent nor of what is quoted.
    await s.user.type(s.box(s.end()), 'Ok   ')
    vi.mocked(s.api.mrApi.reply).mockImplementationOnce(() => new Promise((r) => (posted = r)))
    await s.press(s.end(), 'Comentar')
    await s.press(el, 'Citar')
    posted({ comment: c('101', 'pau', 0, ' Ok \n') })
    await waitFor(() => expect(s.box(s.end()).value).toBe('> uno\n> dos\n\n'))
    await s.user.clear(s.box(s.end()))
    await s.user.type(s.box(s.end()), '  ')
    await s.press(await s.thread('Ok'), 'Citar')
    expect(s.box(s.end()).value).toBe('> Ok\n\n')
    await s.user.clear(s.box(s.end()))

    // A failure keeps it.
    vi.mocked(s.api.mrApi.reply).mockRejectedValueOnce(new Error('ipc'))
    await s.user.type(s.box(s.end()), 'otra')
    await s.press(s.end(), 'Comentar')
    expect((await within(s.end()).findByRole('alert')).textContent).toBe('Atril no ha podido hacerlo. Prueba otra vez.')
    expect(s.box(s.end()).value).toBe('otra')
  })

  it('a comment shows whatever was filtered or not read', async () => {
    const s = await open({ threads: [th('11', 4, { resolved: false }), th('12', 3, { resolved: true })] })
    await s.thread('hilo 11')
    await s.user.click(within(s.view).getByRole('button', { name: 'Sin resolver 1' }))
    // Answering a thread leaves the filter as it is.
    await s.press(await s.thread('hilo 11'), 'Contestar')
    await s.user.type(s.box(await s.thread('hilo 11')), 'ya')
    await s.press(await s.thread('hilo 11'), 'Enviar')
    await within(s.view).findByText('ya')
    expect(within(s.view).getAllByRole('article')).toHaveLength(1)
    await s.user.type(s.box(s.end()), 'aquí estoy')
    await s.press(s.end(), 'Comentar')
    expect(await s.thread('aquí estoy')).toBeTruthy()
    cleanup()

    // The threads could not be read: they are asked for again, the new comment among them.
    const api = mockApi({ mrs: { connected: ['github'], mine: [], review: [MR], following: [], more: { mine: [], review: [], following: [] }, errors: [] }, pages: { [GH]: PAGE } })
    vi.mocked(api.mrApi.threads).mockResolvedValueOnce({ error: 'GitHub no contesta.' }).mockResolvedValueOnce({ threads: [{ id: 'general', forge: 'github', comments: [c('1', 'pau', 0, 'aquí estoy')], yourTurn: false }], more: false })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^MR/ }))
    await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
    await screen.findByText('GitHub no contesta.')
    await user.type(screen.getByRole('textbox', { name: 'Escribe un comentario' }), 'aquí estoy')
    await user.click(screen.getByRole('button', { name: 'Comentar' }))
    expect((await screen.findByText('aquí estoy')).closest('article')).toBeTruthy()
    expect(screen.queryByText('GitHub no contesta.')).toBeNull()
  })

  it('the page says what it could not read', async () => {
    const said = 'No puedo enseñarte el código de esta MR.'
    const s = await open({ page: { error: 'GitLab dice que no', detail: '401', fix: 'settings' }, threads: [th('11', 4, { yourTurn: true }), th('12', 3, { file: undefined, line: undefined })] })
    const told = (await within(s.view).findByText('GitLab dice que no')).closest('.problem') as HTMLElement
    expect(told.textContent).toBe(`GitLab dice que no${said}Abrir AjustesVolver a comprobarVer detalle401`)
    await s.press(told, 'Volver a comprobar')
    await waitFor(() => expect(s.api.mrApi.page).toHaveBeenCalledTimes(2))
    // Each thread is named by its place, says whose turn it is, and leaves no empty note.
    const el = await s.thread('hilo 11')
    expect([el.className, el.querySelector('.f-note')]).toEqual(['mr-thread you', null])
    expect(within(s.view).getAllByRole('article').map((x) => document.getElementById(x.getAttribute('aria-labelledby')!)!.firstChild!.textContent)).toEqual(['src/envio.ts:42', 'General'])
    cleanup()

    // With no fix of its own there is one button, and nothing to unfold.
    const bare = await open({ page: { error: 'sin más' } })
    const alone = (await within(bare.view).findByText('sin más')).closest('.problem') as HTMLElement
    expect(alone.textContent).toBe(`sin más${said}Volver a comprobar`)
    expect(within(bare.view).getByText('Sin comentarios.')).toBeTruthy()
    cleanup()

    // «Sin comentarios.» only when there is nothing: neither a draft waiting nor threads not read yet.
    const drafted = await open({ drafts: [{ id: 'x', lens: 'tests', severity: 'nit', text: 'borrador x', state: 'open', file: 'src/z.ts', line: 3 }] })
    await within(drafted.view).findByText('borrador x')
    expect(within(drafted.view).queryByText('Sin comentarios.')).toBeNull()
    cleanup()
    const talked = await open({ threads: [th('11', 4)] })
    await talked.thread('hilo 11')
    expect(within(talked.view).queryByText('Sin comentarios.')).toBeNull()
    cleanup()
    const slow = mockApi({ mrs: { connected: ['github'], mine: [], review: [MR], following: [], more: { mine: [], review: [], following: [] }, errors: [] }, pages: { [GH]: PAGE } })
    vi.mocked(slow.mrApi.threads).mockReturnValueOnce(new Promise(() => undefined))
    // Whether there is a work for it is not known either.
    vi.mocked(slow.mrApi.workFor).mockReturnValueOnce(new Promise(() => undefined))
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^MR/ }))
    await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
    await screen.findByRole('region', { name: 'Descripción' })
    expect(screen.queryByText('Sin comentarios.')).toBeNull()
  })

  it('a thread with no line shows its code in the code tab', async () => {
    const file = { path: 'src/envio.ts', oldPath: 'src/envio.ts', added: 1, removed: 0, lines: [{ kind: 'added' as const, new: 1, text: 'x' }] }
    const s = await open({ threads: [th('11', 4, { line: 1, code: '+ una' }), th('12', 3, { line: undefined, code: '+ otra' })], page: { files: [file], reviewers: [] } })
    await s.thread('hilo 11')
    // Work not known yet, the threads are there already.
    await s.user.click(within(s.view).getByRole('tab', { name: /^Código/ }))
    expect([within(s.view).queryByText('+ una'), !!within(s.view).queryByText('+ otra')]).toEqual([null, true])
  })

  it('the card says what is missing to merge', async () => {
    const lines = async (o: Setup, wait: string | RegExp): Promise<string[]> => {
      const s = await open(o)
      const card = within(s.side()).getAllByRole('heading')[0]!.closest('section') as HTMLElement
      expect(within(card).getByRole('heading').textContent).toBe('Para fusionar')
      await within(card).findByText(wait)
      const out = within(card).queryAllByRole('listitem').map((l) => `${l.className} ${l.textContent}`)
      cleanup()
      return out
    }
    expect(
      await lines(
        {
          list: 'mine',
          mr: { ci: 'fail', conflict: true },
          threads: [th('1', 1, { resolved: false }), th('2', 1, { resolved: false }), th('3', 1)],
          page: { files: [], reviewers: [{ name: 'leo', state: 'approved' }, { name: 'ivo', state: 'approved' }, { name: 'ana', state: 'changes' }, { name: 'max', state: 'commented' }, { name: 'eva', state: 'pending' }] }
        },
        /Aprobada/
      )
    ).toEqual(['bad mal: Las pruebas fallan', 'bad mal: Choca con main', 'wait falta: 2 hilos sin resolver', 'bad mal: ana pide cambios', 'wait falta: Falta eva', 'good bien: Aprobada por leo, ivo'])
    expect(await lines({ mr: { ci: 'pass', mergeable: true }, threads: [th('1', 1, { resolved: true })], page: { files: [], reviewers: [{ name: 'max', state: 'commented' }] } }, /Todo resuelto/)).toEqual(['good bien: Las pruebas pasan', 'good bien: No choca con main', 'good bien: Todo resuelto'])
    expect(await lines({ mr: { ci: 'running' }, threads: [th('1', 1, { resolved: false }), th('2', 1, { resolved: true })], page: { files: [], reviewers: { error: 'x' } } }, /1 hilo/)).toEqual(['wait falta: Las pruebas están en marcha', 'wait falta: 1 hilo sin resolver'])
    expect(await lines({ mr: { ci: 'none' }, threads: [th('1', 1)] }, 'Aún no se sabe nada.')).toEqual([])
    expect(await lines({ mr: { conflict: true, target: undefined } }, /^Choca con/)).toEqual(['bad mal: Choca con '])
    // Not in Sigo.
    const follow = await open({ list: 'following' })
    expect(within(follow.side()).getAllByRole('heading')[0]!.textContent).toBe('Puntuación')
  })
})
