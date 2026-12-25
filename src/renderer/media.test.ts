// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, WorkMedia } from '../preload/api'
import { App } from './App'
import { mediaNames } from './chat/Shots'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: () => null }))

const at = '2026-12-24T10:00:00.000Z'
const src = (n: number | string): string => `data:image/png;base64,${n}`
let seen: Map<Element, () => void>
/** Everything not yet near comes near the screen. */
const near = async (els = [...seen.keys()]): Promise<void> => act(async () => els.forEach((el) => seen.get(el)?.()))
beforeEach(() => {
  mockSystemTheme(false)
  seen = new Map()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private el: Element | undefined
      constructor(private readonly tell: (e: { isIntersecting: boolean }[]) => void, options: unknown) {
        expect(options).toEqual({ rootMargin: '400px' })
      }
      observe(el: Element): void {
        this.el = el
        this.tell([{ isIntersecting: false }])
        // One notice may tell of several moments: near in any of them is near.
        seen.set(el, () => this.tell([{ isIntersecting: false }, { isIntersecting: true }]))
      }
      disconnect(): void {
        if (this.el) seen.delete(this.el)
      }
    }
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function open(messages: ChatMessage[], more: { shots?: Record<string, string>; media?: Record<string, WorkMedia> }) {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')], states: { aaaaaaa1: 'idle' }, chat: { aaaaaaa1: { messages, more: false, cursor: '' } }, ...more })
  render(createElement(App))
  await user.click(await screen.findByText('PF-1', { selector: '.ws-branch' }))
  await screen.findByRole('region', { name: 'Conversación' })
  return { user, api }
}
const thumbs = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('.shots button')]
const off = (b: HTMLElement): boolean => b.getAttribute('aria-disabled') === 'true'
const names = (): (string | null)[] => thumbs().map((b) => b.getAttribute('aria-label') ?? b.textContent)

describe('pictures in the conversation', () => {
  it('the captures show under what they belong to', async () => {
    const refs = Array.from({ length: 6 }, (_, i) => `1:0:${i}`)
    const shots = Object.fromEntries(refs.map((r, i) => [r, src(i)]))
    const { user, api } = await open(
      [
        { id: '1', at, kind: 'person', text: '', shots: ['1:9:0'] },
        { id: '2', at, kind: 'did', steps: [{ name: 'Read', arg: 'a.png', failed: false }], shots: refs },
        { id: '3', at, kind: 'person', text: 'sin fotos' }
      ],
      { shots: { ...shots, '1:9:0': src('mine') } }
    )
    expect(names()).toEqual(['Captura 1 de 1', '2 más', 'Captura 3 de 6', 'Captura 4 de 6', 'Captura 5 de 6', 'Captura 6 de 6'])
    expect(thumbs()[0]!.closest('.ch-me')).toBeTruthy()
    // Not asked for until near, and there though the tools are folded.
    expect(document.querySelector('details')!.open).toBe(false)
    expect(thumbs()[2]!.closest('details')).toBeNull()
    expect(api.chat.shot).not.toHaveBeenCalled()
    await user.click(thumbs()[2]!)
    expect([off(thumbs()[2]!), screen.queryByRole('dialog')]).toEqual([true, null])
    await near([thumbs()[2]!])
    expect(vi.mocked(api.chat.shot).mock.calls).toEqual([['aaaaaaa1', '1:0:2']])
    expect([off(thumbs()[2]!), thumbs()[3]!.querySelector('img')]).toEqual([false, null])
    expect(thumbs()[2]!.querySelector('img')!.getAttribute('src')).toBe(src(2))

    // One that is not there leaves, and the rest count without it.
    vi.mocked(api.chat.shot).mockImplementation(async (_id, ref) => (ref === '1:0:3' ? null : ref === '1:0:4' ? Promise.reject(new Error('gone')) : (shots[ref] ?? src('mine'))))
    await near()
    expect(names()).toEqual(['Captura 1 de 1', 'Captura 1 de 4', 'Captura 2 de 4', 'Captura 3 de 4', 'Captura 4 de 4'])
    await near()
    expect(api.chat.shot).toHaveBeenCalledTimes(7)
    // One the window cannot draw leaves too.
    fireEvent.error(thumbs()[0]!.querySelector('img')!)
    expect(names()).toHaveLength(4)
  })

  it('a message whose captures are all gone keeps no room for them', async () => {
    const did = (shots: string[]): ChatMessage => ({ id: '2', at, kind: 'did', steps: [], shots })
    const { user, api } = await open([did(['1:0:0'])], { shots: { '1:0:1': src(1) } })
    await near()
    expect(document.querySelector('.shots')).toBeNull()
    // One comes later, and never takes the focus by itself.
    act(() => (document.activeElement as HTMLElement).blur())
    await act(async () => api.pushChat('aaaaaaa1', { messages: [did(['1:0:0', '1:0:1'])] }))
    expect([names(), document.activeElement]).toEqual([['Captura 1 de 1'], document.body])
    await act(async () => api.pushChat('aaaaaaa1', { messages: [{ ...did(['1:0:1']), id: '3' }] }))
    expect([names(), document.activeElement]).toEqual([['Captura 1 de 1', 'Captura 1 de 1'], document.body])
    await act(async () => api.pushChat('aaaaaaa1', { messages: [{ id: '3', at, kind: 'person', text: 'ya' }] }))
    // Not drawn yet, its large view waits for it.
    let release: (src: string | null) => void = () => undefined
    vi.mocked(api.chat.shot).mockImplementation(() => new Promise((r) => (release = r)))
    await act(async () => api.pushChat('aaaaaaa1', { messages: [did(['1:0:1', '1:0:2'])] }))
    await near([thumbs()[0]!])
    await act(async () => release(src(1)))
    await user.click(thumbs()[0]!)
    await user.keyboard('{ArrowRight}')
    const dialog = screen.getByRole('dialog')
    expect([dialog.querySelector('img'), !!dialog.querySelector('.shot-wait'), dialog.getAttribute('tabindex')]).toEqual([null, true, '-1'])
    await act(async () => release(src(2)))
    expect([dialog.querySelector('img')!.getAttribute('src'), dialog.querySelector('.shot-wait')]).toEqual([src(2), null])
    // Its picture turns out not to draw: the large view goes with it, and the one left opens with no arrows.
    fireEvent.error(thumbs()[1]!.querySelector('img')!)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(thumbs()[0]!)
    expect(within(screen.getByRole('dialog')).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Cerrar'])
    // A conversation left behind asks for nothing more.
    cleanup()
    expect(seen.size).toBe(0)
  })

  it('the hidden captures show when asked for', async () => {
    const refs = Array.from({ length: 6 }, (_, i) => `1:0:${i}`)
    const { user, api } = await open([{ id: '2', at, kind: 'did', steps: [], shots: refs }], { shots: Object.fromEntries(refs.map((r, i) => [r, src(i)])) })
    await near()
    await user.click(screen.getByRole('button', { name: '2 más' }))
    await near()
    expect(names()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Captura ${n} de 6`))
    expect(document.activeElement).toBe(thumbs()[0])
    // Drawn again, but not asked for again.
    expect(api.chat.shot).toHaveBeenCalledTimes(6)
  })

  it('the large view goes through the captures not drawn yet', async () => {
    const refs = Array.from({ length: 6 }, (_, i) => `1:0:${i}`)
    const did = (shots: string[]): ChatMessage => ({ id: '2', at, kind: 'did', steps: [], shots })
    const { user, api } = await open([did(refs)], { shots: Object.fromEntries([...refs, '1:0:6'].map((r, i) => [r, src(i)])) })
    await near([thumbs()[1]!])
    await user.click(thumbs()[1]!)
    const shown = (): (string | null | undefined)[] => [screen.getByRole('dialog').getAttribute('aria-label'), screen.getByRole('dialog').querySelector('img')?.getAttribute('src')]
    expect(shown()).toEqual(['Captura 3 de 6', src(2)])
    await user.keyboard('{ArrowLeft}')
    expect(shown()).toEqual(['Captura 2 de 6', src(1)])
    // The stretch grows under the dialog and takes its capture out of the newest four.
    await act(async () => api.pushChat('aaaaaaa1', { messages: [did([...refs, '1:0:6'])] }))
    expect(shown()[0]).toBe('Captura 2 de 7')
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(document.querySelector('.shots .shot'))
    // Seen large and then drawn small, each is asked for once.
    await user.click(screen.getByRole('button', { name: '3 más' }))
    await near()
    const asked = vi.mocked(api.chat.shot).mock.calls.map((c) => c[1])
    expect(asked.slice().sort()).toEqual([...refs, '1:0:6'])
  })

  it('a capture opens large and gives the focus back', async () => {
    const refs = ['1:0:0', '1:0:1', '1:0:2']
    const { user } = await open([{ id: '2', at, kind: 'did', steps: [], shots: refs }], { shots: Object.fromEntries(refs.map((r, i) => [r, src(i)])) })
    await near()
    const dialog = (): HTMLElement | null => screen.queryByRole('dialog')
    const shown = (): [string | null, string | null] => [dialog()!.getAttribute('aria-label'), dialog()!.querySelector('img')!.getAttribute('src')]
    await user.click(thumbs()[1]!)
    expect(shown()).toEqual(['Captura 2 de 3', src(1)])
    await user.keyboard('{ArrowRight}')
    expect(shown()).toEqual(['Captura 3 de 3', src(2)])
    expect(off(within(dialog()!).getByRole('button', { name: 'Siguiente' }))).toBe(true)
    await user.keyboard('{ArrowRight}')
    expect(shown()).toEqual(['Captura 3 de 3', src(2)])
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(shown()).toEqual(['Captura 1 de 3', src(0)])
    const press = (name: string): HTMLButtonElement => within(dialog()!).getByRole('button', { name })
    expect([off(press('Anterior')), off(press('Siguiente'))]).toEqual([true, false])
    await user.click(press('Siguiente'))
    expect(shown()[0]).toBe('Captura 2 de 3')
    expect([off(press('Anterior')), off(press('Siguiente'))]).toEqual([false, false])
    await user.click(press('Anterior'))
    expect(shown()[0]).toBe('Captura 1 de 3')

    await user.keyboard('{Escape}')
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(thumbs()[1])
    await user.click(thumbs()[0]!)
    await user.click(dialog()!.querySelector('img')!)
    expect(dialog()).toBeTruthy()
    await user.click(press('Cerrar'))
    expect(dialog()).toBeNull()
    await user.click(thumbs()[0]!)
    await user.click(dialog()!.parentElement!)
    expect(dialog()).toBeNull()
  })

  it('a file the agent names is shown under its message', async () => {
    const media: Record<string, WorkMedia> = { 'fotos/a.png': { kind: 'image', src: src('a') }, 'b.JPG': { kind: 'image', src: src('b') }, 'v.mp4': { kind: 'video', src: 'data:video/mp4;base64,v' }, 'g.mov': { big: true } }
    const { user, api } = await open(
      [
        { id: '1', at, kind: 'agent', text: 'Mira `fotos/a.png`, ![la otra](b.JPG), `v.mp4`, `g.mov`, `no-esta.png` y otra vez `fotos/a.png`.' },
        { id: '2', at, kind: 'agent', text: 'Nada en `src/a.ts`.' },
        { id: '3', at, kind: 'person', text: 'mira `fotos/a.png`' },
        { id: '4', at, kind: 'agent', text: 'Solo `tampoco.png`.' }
      ],
      { media }
    )
    const rooms = (): boolean[] => [...document.querySelectorAll<HTMLElement>('.shots')].map((s) => s.hidden === true)
    expect(api.chat.media).not.toHaveBeenCalled()
    // The room is there until it is known that nothing goes in it.
    expect(rooms()).toEqual([false, false])
    await near()
    expect(rooms()).toEqual([false, true])
    // Told once that it is near, it does not ask again.
    await near()
    expect(vi.mocked(api.chat.media).mock.calls.map((c) => c[1])).toEqual(expect.arrayContaining(['fotos/a.png', 'b.JPG', 'v.mp4', 'g.mov', 'no-esta.png', 'tampoco.png']))
    expect(api.chat.media).toHaveBeenCalledTimes(6)
    expect(names()).toEqual(['fotos/a.png', 'b.JPG'])
    const video = document.querySelector('video')!
    expect([video.controls, video.autoplay, video.getAttribute('src'), video.getAttribute('aria-label')]).toEqual([true, false, 'data:video/mp4;base64,v', 'v.mp4'])
    expect(screen.getByText('g.mov pasa de 25 MB: ábrelo desde su carpeta.')).toBeTruthy()
    await user.click(thumbs()[1]!)
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Captura 2 de 2')
    expect(screen.getByRole('dialog').querySelector('img')!.getAttribute('src')).toBe(src('b'))

    expect(mediaNames('`https://example.com/a.png` `file:///a.png` ![x](http://example.com/b.gif) `a.svg` `png` fotos/c.png')).toEqual([])
    expect(mediaNames('```\n`en-bloque.png`\n```\ny `fuera.webp`')).toEqual(['fuera.webp'])
    expect(mediaNames('```\n`sin-cerrar.png`')).toEqual([])
    // What opens and what closes a block of code, and what only looks like it.
    for (const inside of ['```js\n`a.png`\n```', '```\nuno ```\n`a.png`\n```', '```\n```js\n`a.png`\n```', '```\nuno\n\n`a.png`', '~~~\n`a.png`\n~~~']) expect(mediaNames(inside), inside).toEqual([])
    for (const outside of ['uno ```js\n`a.png`', '`a.png`\nuno', '~uno\n`a.png`', '```\nuno\n````\n`a.png`']) expect(mediaNames(outside), outside).toEqual(['a.png'])
    expect(mediaNames('`fotos/a:b.png`')).toEqual(['fotos/a:b.png'])
    expect(mediaNames('`/abs/a b.webm` ` x.jpeg `')).toEqual(['/abs/a b.webm', 'x.jpeg'])
    expect(mediaNames(Array.from({ length: 30 }, (_, i) => `\`${i}.png\``).join(' '))).toHaveLength(8)
    // What cannot be drawn leaves, and so does the room for it.
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(thumbs()[1]!)
    fireEvent.error(thumbs()[1]!.querySelector('img')!)
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => document.querySelectorAll('.shots img, .shots video').forEach((el) => fireEvent.error(el)))
    expect(document.querySelectorAll('.shots img, .shots video')).toHaveLength(0)

    // The message goes on being written, and names another.
    vi.mocked(api.chat.media).mockResolvedValue({ kind: 'image', src: src('c') })
    await act(async () => api.pushChat('aaaaaaa1', { messages: [{ id: '4', at, kind: 'agent', text: 'Solo `tampoco.png`. Y `c.png`.' }] }))
    await near()
    expect(names()).toContain('c.png')
  })
})
