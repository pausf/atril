// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MrItem, MrLists } from '../../preload/api'
import { App } from '../App'
import { blankSays, drawn, mockApi, mockSystemTheme } from '../mockApi'

const HOUR = 3_600_000
// One clock for every row: made a millisecond apart, their order would change.
const NOW = Date.now()
const mr = (url: string, o: Partial<MrItem> = {}): MrItem => ({
  forge: 'github',
  url,
  title: `Título de ${url}`,
  project: 'acme/web',
  author: 'ana',
  updatedAt: new Date(NOW - HOUR).toISOString(),
  ...o
})
const lists = (o: Partial<MrLists> = {}): MrLists => ({
  connected: ['github', 'gitlab'],
  mine: [],
  review: [],
  following: [],
  more: { mine: [], review: [], following: [] },
  errors: [],
  ...o
})

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

const section = async (title: RegExp): Promise<HTMLElement> => (await screen.findByRole('button', { name: title })).closest('section')!

describe('mr screen', () => {
  it('the mr screen shows the rows of every list', async () => {
    const api = mockApi({
      mrs: lists({
        mine: [mr('https://github.com/acme/web/pull/1', { title: 'Arreglar el envío', author: 'pau', branch: 'fix/envio', ci: 'fail', added: 12, removed: 3, files: 4, updatedAt: new Date(Date.now() - 3 * HOUR - 60_000).toISOString() })],
        review: [mr('https://git.example.com/grp/shop/-/merge_requests/7', { forge: 'gitlab', title: 'Nuevo filtro', project: 'grp/shop', author: 'eva', ci: 'pass', files: 7, updatedAt: new Date(Date.now() - 50 * HOUR).toISOString() })],
        following: [
          mr('https://github.com/acme/api/pull/2', { title: 'En marcha', ci: 'running', added: 1, removed: 0, files: 1 }),
          mr('https://github.com/acme/api/pull/3', { title: 'Sin pipeline', ci: 'none', added: 2, removed: 2, files: 2 }),
          mr('https://github.com/acme/api/pull/4', { title: 'Sin detalles' })
        ],
        more: { mine: ['github'], review: [], following: ['github'] },
        errors: [{ forge: 'gitlab', error: 'GitLab está fallando ahora mismo.', detail: 'HTTP 500', fix: 'retry' }]
      })
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^MR/ }))

    const you = await section(/^Te toca a ti/)
    const following = await section(/^Sigo/)
    // The first ones also hold Puntuar (M12): the rows are the other buttons.
    const rows = within(you).getAllByRole('button').slice(1).filter((b) => b.textContent !== 'Puntuar')
    expect(rows.map((b) => b.textContent)).toEqual([
      expect.stringMatching(/^Arreglar el envíoGitHub · Tuya · acme\/web · fix\/envio.*Sin puntuar.*Falla.*\+12 −3 · 4 archivos.*hace 3 h$/),
      expect.stringMatching(/^Nuevo filtroGitLab · eva te pide revisión · grp\/shop.*Sin puntuar.*Pasa.*7 archivos.*hace 2 d$/)
    ])
    expect(rows[1]!.textContent).not.toMatch(/[+−]/)
    // Once per forge, under them all.
    expect(screen.getAllByText(/^Hay más/).map((e) => [e.textContent, e.closest('section')?.className])).toEqual([['Hay más: ábrelas en GitHub', expect.stringContaining('mr-screen')]])
    expect(within(following).getAllByRole('button').slice(1).map((b) => b.textContent)).toEqual([
      expect.stringMatching(/^En marchaGitHub · De ana · acme\/web(?!.*Sin puntuar).*En curso/),
      expect.stringMatching(/Sin pipeline.*Sin CI/),
      expect.stringMatching(/Sin detalles.*—.*—/)
    ])
    expect(screen.getByRole('alert').querySelector('b')?.textContent).toBe('GitLab está fallando ahora mismo.')

    // M5 (amended): the row opens its MR page; «Abrir en GitLab ↗» opens the browser.
    await user.click(rows[1]!)
    const view = await screen.findByRole('region', { name: 'Nuevo filtro' })
    expect(api.mrApi.open).not.toHaveBeenCalled()
    await user.click(within(view).getByRole('button', { name: 'Abrir en GitLab ↗' }))
    expect(api.mrApi.open).toHaveBeenCalledWith('https://git.example.com/grp/shop/-/merge_requests/7')
  })

  it('no forge connected points to ajustes', async () => {
    const api = mockApi()
    // While the first answer is pending, «Actualizar» shows as before.
    let answer: () => void = () => undefined
    const real = vi.mocked(api.mrApi.list).getMockImplementation()!
    vi.mocked(api.mrApi.list).mockImplementationOnce(() => new Promise((r) => (answer = () => r(real()))))
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /^MR/ }))
    expect(await screen.findByRole('button', { name: /^(Actualizar|Actualizando…)$/ })).toBeTruthy()
    await act(async () => answer())
    const block = (await screen.findByRole('heading', { level: 2, name: 'Tus revisiones, sin salir de Atril' })).closest('.blank')!
    expect(screen.queryByRole('button', { name: /^Te toca a ti/ })).toBeNull()
    // Like Tasks unconnected: nothing to refresh.
    expect(screen.queryByRole('button', { name: 'Actualizar' })).toBeNull()
    expect(blankSays(block)).toEqual({
      icon: drawn('mr'),
      words: ['Tus revisiones, sin salir de Atril', 'Verás qué te toca a ti, lo arriesgada que es cada MR y los comentarios que esperan respuesta.', 'Así se verá (ejemplo)'],
      buttons: ['Conectar GitHub .btn p', 'Conectar GitLab .btn'],
      rows: [
        ['La fecha de entrega se salta los festivos', 'shop-web · 3 hilos te esperan', 'Alta [tag crit high]'],
        ['Nuevo filtro por marca', 'shop-web · La CI falla', 'Media [tag crit medium]'],
        ['Reintentar el cobro si el banco no contesta', 'shop-web · Lista para aprobar', 'Baja [tag crit low]']
      ]
    })
    // Each button opens Settings on its own connection, with the form open.
    for (const [name, other] of [['GitHub', 'GitLab'], ['GitLab', 'GitHub']] as const) {
      await user.click(screen.getByRole('button', { name: `Conectar ${name}` }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Ajustes' })).toBeTruthy()
      const opener = async (row: string) => within(await screen.findByRole('region', { name: row })).findByRole('button', { name: 'Conectar' })
      await waitFor(async () => expect((await opener(name)).getAttribute('aria-expanded')).toBe('true'))
      expect((await opener(other)).getAttribute('aria-expanded')).toBe('false')
      await user.click(screen.getByRole('button', { name: /^MR/ }))
      await screen.findByRole('button', { name: 'Conectar GitHub' })
    }
  })

  it('the lists refresh and the rail counts reviews', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const api = mockApi({ mrs: lists({ review: [mr('https://github.com/a/b/pull/1'), mr('https://github.com/a/b/pull/2')], mine: [mr('https://github.com/a/b/pull/3')] }) })
    const list = vi.mocked(api.mrApi.list)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    render(createElement(App))

    // At start, before the screen was ever opened: the rail already counts «Me toca revisar».
    const entry = await screen.findByRole('button', { name: 'MR: 2 por revisar' })
    expect(entry.textContent).toBe('MR2')
    expect(list).toHaveBeenCalledTimes(1)

    await user.click(entry)
    await section(/^Te toca a ti/)
    expect(list).toHaveBeenCalledTimes(2)

    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000))
    expect(list).toHaveBeenCalledTimes(3)

    list.mockResolvedValue(lists({ mine: [mr('https://github.com/a/b/pull/3')] }))
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    expect(list).toHaveBeenCalledTimes(4)
    // Zero to review: the entry shows no number.
    const plain = await screen.findByRole('button', { name: 'MR' })
    expect(plain.textContent).toBe('MR')
  })
})
