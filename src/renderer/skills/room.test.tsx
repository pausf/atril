// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillItem, SkillsList } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'
import { Said } from './Room'

const PHASES = ['find-work', 'write-spec', 'write-plan', 'write-tasks', 'build-and-check', 'review-work', 'present-work', 'record-work']
const item = (name: string, origin: SkillItem['origin'], o: Partial<SkillItem> = {}): SkillItem => ({ name, kind: 'skill', origin, path: `/x/${origin}/${name}`, body: '', state: 'on', ...(origin === 'atril' && { plugin: 'libretto' }), ...o })
const libretto = PHASES.map((n) => item(n, 'atril'))
const repos = [{ id: 'shop-web', path: '/r/shop-web', mode: 'worktree' as const, reason: '', health: 'ok' as const }]
const available = [{ pluginId: 'lint@acme', name: 'lint', marketplace: 'acme', description: 'Pasa el linter' }]

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

async function room(items: SkillItem[], over: object = {}) {
  const api = mockApi({ repos, skills: { 'shop-web': { items, warnings: [] } } }, undefined, { skills: { catalog: vi.fn(async () => ({ catalog: { installed: [], available } })), ...over } })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Skills/ }))
  const s = await screen.findByRole('region', { name: 'Skills' })
  await within(s).findByRole('tab', { name: `Instaladas ${items.length}` })
  return { api, user, s }
}

describe('skills room', () => {
  it('two views share one search', async () => {
    let answer: (r: object) => void = () => undefined
    const { user, s } = await room([item('uno', 'personal')], { catalog: vi.fn(() => new Promise((ok) => (answer = ok))), read: vi.fn(async () => 'texto') })
    const tab = (name: string | RegExp): HTMLElement => within(s).getByRole('tab', { name })
    const selected = (): string | undefined => within(s).getAllByRole('tab').find((x) => x.getAttribute('aria-selected') === 'true')?.textContent ?? undefined
    expect(within(s).getByRole('heading', { level: 1 }).textContent).toContain('Skills y comandos')
    // No number until the catalog answers.
    expect(tab('Por instalar')).toBeTruthy()
    answer({ catalog: { installed: [{ pluginId: 'ya@acme', scope: 'user' }], available: [...available, { pluginId: 'ya@acme', name: 'ya', marketplace: 'acme' }] } })
    await waitFor(() => expect(tab('Por instalar 1')).toBeTruthy())
    expect(selected()).toBe('Instaladas 1')
    const panel = (): string | null | undefined => document.getElementById(within(s).getAllByRole('tab').find((x) => x.getAttribute('aria-selected') === 'true')!.getAttribute('aria-controls')!)?.getAttribute('aria-label')
    expect(panel()).toBe('Instaladas')

    // The arrows move between them, with the focus.
    tab(/Instaladas/).focus()
    await user.keyboard('{ArrowRight}')
    expect(selected()).toBe('Por instalar 1')
    expect(document.activeElement).toBe(tab(/Por instalar/))
    expect(panel()).toBe('Por instalar')
    expect(within(s).queryByRole('group', { name: 'Resumen' })).toBeNull()
    await user.keyboard('{ArrowLeft}')
    expect(selected()).toBe('Instaladas 1')

    // Nothing of one's own: look among the others, with the same words.
    const search = within(s).getByRole('searchbox') as HTMLInputElement
    await user.type(search, 'linter')
    await user.click(within(s).getByRole('button', { name: 'Buscar entre las que no tienes' }))
    expect(selected()).toBe('Por instalar 1')
    expect(search.value).toBe('linter')
    expect(within(s).getByText('lint')).toBeTruthy()
    await user.clear(search)

    // A detail closes with the tab, asking first when it has text to lose.
    await user.click(tab(/Instaladas/))
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(tab(/Por instalar/))
    expect(screen.queryByRole('complementary', { name: '/uno' })).toBeNull()
    await user.click(tab(/Instaladas/))
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await user.type(await screen.findByRole('textbox', { name: 'Texto de uno' }), 'x')
    await user.click(tab(/Por instalar/))
    expect(selected()).toBe('Instaladas 1')
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))
    expect(selected()).toBe('Por instalar 1')
  })

  it('the eight phases of Libretto are in their place or missing', async () => {
    const { user, s } = await room([...libretto, item('evidence', 'atril'), item('uno', 'personal')])
    const group = within(s).getByRole('group', { name: 'Libretto' })
    const phases = (): HTMLButtonElement[] => within(within(group).getByRole('list', { name: 'Las fases de una tarea' })).getAllByRole('button') as HTMLButtonElement[]
    expect(phases().map((b) => b.textContent)).toEqual(['Encontrar', 'Acordar', 'Planear', 'Repartir', 'Construir', 'Revisar', 'Presentar', 'Guardar'])
    expect(group.textContent).toContain('Las 8 fases están en su sitio')
    // In sight while the group is folded; unfolding adds every row.
    expect(within(group).queryByRole('button', { name: '/libretto:evidence' })).toBeNull()
    await user.click(phases()[1]!)
    expect(screen.getByRole('complementary', { name: '/libretto:write-spec' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(phases()[1])
    await user.click(within(group).getByRole('button', { expanded: false }))
    expect(within(group).getAllByRole('button', { name: /^\/libretto:/ })).toHaveLength(9)

    // One missing, one that cannot be read, and a skill of one's own with that name does not count.
    cleanup()
    const some = libretto.filter((i) => i.name !== 'write-plan').map((i) => (i.name === 'review-work' ? { ...i, broken: true as const } : i))
    const two = await room([...some, item('write-plan', 'personal')])
    const bad = within(two.s).getByRole('note')
    expect(bad.textContent).toContain('Falta «Planear»: tus tareas se saltarían ese paso. Y 1 más.')
    expect((within(two.s).getByRole('button', { name: 'Planear: falta' }) as HTMLButtonElement).disabled).toBe(true)
    expect((within(two.s).getByRole('button', { name: 'Revisar: falta' }) as HTMLButtonElement).disabled).toBe(true)
    await two.user.click(within(bad).getByRole('button', { name: 'Descargar Atril' }))
    expect(window.atril.chat.open).toHaveBeenCalledWith('https://github.com/pausf/atril/releases')
    cleanup()
    const none = await room([item('uno', 'personal')])
    expect(within(none.s).getByRole('note').textContent).toContain('Falta «Encontrar»: tus tareas se saltarían ese paso. Y 7 más.')
    cleanup()
    const one = await room(libretto.slice(0, 7))
    expect(within(one.s).getByRole('note').textContent).toMatch(/^Falta «Guardar»: tus tareas se saltarían ese paso\.Descargar/)
  })

  it("each row of one's own has its switch", async () => {
    const items = [
      item('uno', 'personal', { writesTo: '/h/settings.json' }),
      item('dos', 'project', { state: 'off', writesTo: '/r/settings.local.json' }),
      item('fija', 'personal', { lockedBy: '/etc/managed.json' }),
      item('tapada', 'project', { shadowedBy: 'personal' }),
      item('changelog', 'plugin', { plugin: 'release@acme' }),
      ...libretto
    ]
    let done: (l: SkillsList) => void = () => undefined
    const set = vi.fn(() => new Promise<SkillsList>((ok) => (done = ok)))
    const { user, s } = await room(items, { set })
    const sw = (n: string): HTMLButtonElement => within(s).getByRole('switch', { name: `/${n} activa` }) as HTMLButtonElement
    expect(within(s).getAllByRole('switch', { name: /activa$/ }).filter((b) => b.getAttribute('aria-label')!.startsWith('/')).map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-checked')])).toEqual([['/fija activa', 'true'], ['/uno activa', 'true'], ['/dos activa', 'false']])
    expect(sw('fija').disabled).toBe(true)
    expect(sw('fija').title).toBe('Lo fija /etc/managed.json')

    // The first write asks, like any other.
    await user.click(sw('uno'))
    expect(set).not.toHaveBeenCalled()
    const dlg = screen.getByRole('dialog', { name: 'Atril va a cambiar tus ajustes de Claude Code' })
    await user.click(within(dlg).getByRole('checkbox'))
    await user.click(within(dlg).getByRole('button', { name: 'Cambiar' }))
    expect(set).toHaveBeenLastCalledWith({ origin: 'personal', name: 'uno', repoId: 'shop-web', state: 'off' })
    // Held without `disabled`, which would throw the focus away.
    expect(sw('dos').getAttribute('aria-disabled')).toBe('true')
    await user.click(sw('dos'))
    expect(set).toHaveBeenCalledTimes(1)
    done({ items: items.map((i) => (i.name === 'uno' ? { ...i, state: 'off' as const } : i)), warnings: [] })
    // It says so without opening anything.
    expect((await within(s).findByText(/^Hecho\. Las sesiones nuevas/)).getAttribute('role')).toBe('status')
    expect(screen.queryByRole('complementary', { name: '/uno' })).toBeNull()
    expect(sw('uno').getAttribute('aria-checked')).toBe('false')
    await user.click(sw('dos'))
    expect(set).toHaveBeenLastCalledWith({ origin: 'project', name: 'dos', repoId: 'shop-web', state: 'on' })
    done({ items, warnings: [] })
    await waitFor(() => expect(sw('dos').getAttribute('aria-disabled')).toBeNull())

    // What it said stays behind when the tab changes.
    expect(within(s).getByText(/^Hecho/)).toBeTruthy()
    await user.click(within(s).getByRole('tab', { name: /Por instalar/ }))
    expect(within(s).queryByText(/^Hecho/)).toBeNull()
    await user.click(within(s).getByRole('tab', { name: /Instaladas/ }))

    // The arrows go from row to row, also from a switch.
    sw('fija').disabled = false
    sw('fija').focus()
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(within(s).getByRole('button', { name: '/uno' }))
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(within(s).getByRole('button', { name: '/dos' }))
  })

  it('a skill is deleted after asking and can come back', async () => {
    const items = [item('uno', 'personal'), item('dos', 'project'), item('changelog', 'plugin', { plugin: 'release@acme' })]
    const without = (n: string) => ({ items: items.filter((i) => i.name !== n), warnings: [] })
    const trash = vi.fn(async (): Promise<{ list: SkillsList; undo?: string }> => ({ list: without('uno'), undo: 'u1' }))
    const untrash = vi.fn(async (): Promise<SkillsList> => ({ items, warnings: [] }))
    const { user, s } = await room(items, { trash, untrash, read: vi.fn(async () => 'texto') })
    const open = (n: string) => user.click(within(s).getByRole('button', { name: `/${n}` }))
    const press = (name: string) => user.click(screen.getByRole('button', { name }))
    const detail = (n: string) => screen.queryByRole('complementary', { name: `/${n}` })

    await user.click(within(within(s).getByRole('group', { name: 'release@acme' })).getByRole('button', { expanded: false }))
    await open('release:changelog')
    expect(screen.queryByRole('button', { name: 'Borrar' })).toBeNull()

    // Asked in place; «Cancelar» and Escape leave the detail open.
    await open('dos')
    await press('Borrar')
    expect(detail('dos')!.textContent).toContain('¿Borrar /dos?')
    expect(detail('dos')!.textContent).toContain('Va a la papelera del Mac, por si cambias de idea.')
    expect(detail('dos')!.textContent).toContain('Está en el repo: tu equipo también la tiene.')
    await press('Cancelar')
    expect(detail('dos')!.textContent).not.toContain('¿Borrar')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Borrar' }))
    await press('Borrar')
    await user.keyboard('{Escape}')
    expect(detail('dos')!.textContent).not.toContain('¿Borrar')
    expect(trash).not.toHaveBeenCalled()

    // Unsaved text goes with it, without the question about losing it.
    await open('uno')
    await press('Editar')
    await user.type(await screen.findByRole('textbox', { name: 'Texto de uno' }), 'x')
    await press('Borrar')
    expect(detail('uno')!.textContent).not.toContain('tu equipo')
    await user.click(within(detail('uno')!).getAllByRole('button', { name: 'Borrar' }).at(-1)!)
    expect(trash).toHaveBeenLastCalledWith({ path: '/x/personal/uno', repoId: 'shop-web' })
    const said = await within(s).findByText('/uno está en la papelera.')
    expect(said.closest('[role="status"]')).toBeTruthy()
    expect(detail('uno')).toBeNull()
    expect(document.activeElement).toBe(within(s).getByRole('searchbox'))
    expect(within(s).queryByRole('button', { name: '/uno' })).toBeNull()

    await press('Deshacer')
    expect(untrash).toHaveBeenLastCalledWith('u1')
    expect(await within(s).findByRole('button', { name: '/uno' })).toBeTruthy()
    expect(within(s).queryByText('/uno está en la papelera.')).toBeNull()
    expect(document.activeElement).toBe(within(s).getByRole('searchbox'))
    await open('uno')
    await press('Editar')
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Texto de uno' })).value).toBe('texto')

    // No copy, no «Deshacer»; a refusal says why and deletes nothing.
    const remove = async (): Promise<void> => {
      await press('Borrar')
      await user.click(within(detail('uno')!).getAllByRole('button', { name: 'Borrar' }).at(-1)!)
    }
    trash.mockRejectedValueOnce(new Error('sin permiso'))
    await remove()
    expect((await screen.findByText('No he podido borrarla.')).closest('[role="alert"]')!.textContent).toContain('sin permiso')
    expect(detail('uno')).toBeTruthy()
    trash.mockResolvedValueOnce({ list: without('uno') })
    await remove()
    await within(s).findByText('/uno está en la papelera.')
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()

    // What cannot come back says so.
    cleanup()
    const two = await room(items, { trash, untrash: vi.fn(async () => Promise.reject(new Error('Ya hay algo en su sitio'))) })
    await two.user.click(within(two.s).getByRole('button', { name: '/uno' }))
    await two.user.click(screen.getByRole('button', { name: 'Borrar' }))
    await two.user.click(screen.getAllByRole('button', { name: 'Borrar' }).at(-1)!)
    await two.user.click(await screen.findByRole('button', { name: 'Deshacer' }))
    expect((await screen.findByText('No he podido deshacerlo.')).closest('[role="alert"]')!.textContent).toContain('Ya hay algo en su sitio')
  })

  it('what it says with a way back stays ten seconds, and longer while it is looked at', () => {
    vi.useFakeTimers()
    try {
      const gone = vi.fn()
      render(createElement(Said, { text: 'Hecho.', onUndo: () => undefined, onGone: gone }))
      const box = screen.getByRole('status')
      const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
      wait(9_000)
      fireEvent.mouseEnter(box)
      wait(60_000)
      expect(gone).not.toHaveBeenCalled()
      fireEvent.focus(screen.getByRole('button', { name: 'Deshacer' }))
      fireEvent.mouseLeave(box)
      wait(60_000)
      expect(gone).not.toHaveBeenCalled()
      fireEvent.blur(screen.getByRole('button', { name: 'Deshacer' }))
      wait(9_999)
      expect(gone).not.toHaveBeenCalled()
      wait(1)
      expect(gone).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a piece that is not yours gives you a copy', async () => {
    const items = [item('uno', 'personal'), item('rota', 'personal', { broken: true }), item('changelog', 'plugin', { plugin: 'release@acme' }), ...libretto]
    const mine = item('uno-copia', 'personal')
    const copy = vi.fn(async () => ({ list: { items: [...items, mine], warnings: [] }, path: mine.path }))
    const read = vi.fn(async () => 'texto')
    const { user, s } = await room(items, { copy, read })
    const open = (n: string) => user.click(within(s).getByRole('button', { name: `/${n}` }))
    const detail = (n: string) => screen.getByRole('complementary', { name: `/${n}` })

    await open('rota')
    expect(within(detail('rota')).queryByRole('button', { name: 'Duplicar' })).toBeNull()
    await user.click(within(s).getByRole('button', { name: 'Acordar' }))
    expect(detail('libretto:write-spec').textContent).toContain('Se actualiza con Libretto, así que no se edita. ¿Quieres cambiarla? Haz tu copia.')
    await user.click(within(within(s).getByRole('group', { name: 'release@acme' })).getByRole('button', { expanded: false }))
    await open('release:changelog')
    expect(detail('release:changelog').textContent).toContain('Se actualiza con el plugin, así que no se edita.')
    copy.mockRejectedValueOnce(new Error('pasa de 50 MB'))
    await user.click(screen.getByRole('button', { name: 'Hacer mi copia' }))
    expect(copy).toHaveBeenLastCalledWith({ path: items[2]!.path, repoId: 'shop-web' })
    expect((await screen.findByText('No he podido hacer la copia.')).closest('[role="alert"]')!.textContent).toContain('pasa de 50 MB')

    await open('uno')
    expect(detail('uno').textContent).not.toContain('Se actualiza con')
    // Text dropped to make a copy stays dropped when the copy fails: no editor is left that would not ask.
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await user.type(await screen.findByRole('textbox', { name: 'Texto de uno' }), 'x')
    copy.mockRejectedValueOnce(new Error('pasa de 50 MB'))
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))
    await screen.findByText('No he podido hacer la copia.')
    expect(screen.queryByRole('textbox', { name: 'Texto de uno' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    expect(copy).toHaveBeenLastCalledWith({ path: items[0]!.path, repoId: 'shop-web' })
    expect(await screen.findByRole('textbox', { name: 'Texto de uno-copia' })).toBeTruthy()
    expect(read).toHaveBeenLastCalledWith({ path: mine.path, repoId: 'shop-web' })
    expect(within(s).getByRole('button', { name: '/uno-copia' })).toBeTruthy()
  })

  it('what nobody uses goes off at once and comes back', async () => {
    const at = { writesTo: '/h/settings.json' }
    const items = [
      item('usada', 'personal', at),
      item('uno', 'personal', at),
      item('dos', 'personal', { ...at, state: 'name-only' }),
      item('tres', 'project', { writesTo: '/r/settings.local.json' }),
      // None of these can go: off, only by hand, fixed, hidden, a plugin's, and one that Libretto also has.
      item('apagada', 'personal', { ...at, state: 'off' }),
      item('a-mano', 'personal', { ...at, state: 'user-invocable-only' }),
      item('fija', 'personal', { ...at, lockedBy: '/etc/managed.json' }),
      item('tapada', 'project', { shadowedBy: 'personal' }),
      item('changelog', 'plugin', { plugin: 'release@acme' }),
      item('write-plan', 'personal', at),
      ...libretto
    ]
    const names = ['uno', 'dos', 'tres']
    const off = { items: items.map((i) => (names.includes(i.name) ? { ...i, state: 'off' as const } : i)), warnings: [] }
    const setMany = vi.fn(async (_repo: string | undefined, to: { state: string }[]): Promise<SkillsList> => (to.every((x) => x.state === 'off') ? off : { items, warnings: [] }))
    const usage = vi.fn(async () => ({ usage: { usada: { last: '2026-12-24', days: [1] } } }))
    const { api, user, s } = await room(items, { setMany, usage })
    const top = () => within(s).queryByRole('region', { name: 'Lo que no usas' })
    await waitFor(() => expect(top()).toBeTruthy())
    expect(top()!.textContent).toContain('Hay 3 que no usas. Aun así, el agente lee su resumen en cada conversación.')

    // Which ones, each opening its detail.
    const which = within(top()!).getByRole('button', { name: 'Ver cuáles' })
    expect(which.getAttribute('aria-expanded')).toBe('false')
    await user.click(which)
    expect(which.getAttribute('aria-expanded')).toBe('true')
    expect(within(within(top()!).getByRole('list')).getAllByRole('button').map((b) => b.textContent)).toEqual(['/dos', '/tres', '/uno'])
    await user.click(within(top()!).getByRole('button', { name: '/dos' }))
    expect(screen.getByRole('complementary', { name: '/dos' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(within(top()!).getByRole('button', { name: '/dos' }))
    await user.click(which)
    expect(within(top()!).queryByRole('list')).toBeNull()

    // A narrowed list says nothing of it.
    await user.click(within(s).getByRole('button', { name: 'Comandos' }))
    expect(top()).toBeNull()
    await user.click(within(s).getByRole('button', { name: 'Todo' }))

    // The first write names each file once and how many go in it.
    await user.click(within(top()!).getByRole('button', { name: 'Apagarlas' }))
    const dlg = () => screen.getByRole('dialog', { name: 'Atril va a cambiar tus ajustes de Claude Code' })
    expect([...dlg().querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['/h/settings.json', 'skillOverrides: 2 skills', 'off', '/r/settings.local.json', 'skillOverrides: 1 skill', 'off'])
    await user.click(within(dlg()).getByRole('button', { name: 'Cancelar' }))
    expect(setMany).not.toHaveBeenCalled()
    await user.click(within(top()!).getByRole('button', { name: 'Apagarlas' }))
    await user.click(within(dlg()).getByRole('checkbox'))
    await user.click(within(dlg()).getByRole('button', { name: 'Cambiar' }))
    expect(api.ui.set).toHaveBeenCalledWith({ skillsWriteOk: true })
    expect(setMany).toHaveBeenLastCalledWith('shop-web', [
      { origin: 'personal', name: 'dos', state: 'off' },
      { origin: 'project', name: 'tres', state: 'off' },
      { origin: 'personal', name: 'uno', state: 'off' }
    ])
    await within(s).findByText('3 apagadas.')
    expect(top()).toBeNull()
    expect(document.activeElement).toBe(within(s).getByRole('searchbox'))
    let back: (l: SkillsList) => void = () => undefined
    setMany.mockImplementationOnce(() => new Promise<SkillsList>((ok) => (back = ok)))
    await user.click(within(s).getByRole('button', { name: 'Deshacer' }))
    // Nothing else writes while it comes back.
    expect(within(s).getByRole('switch', { name: '/usada activa' }).getAttribute('aria-disabled')).toBe('true')
    back({ items, warnings: [] })
    expect(setMany).toHaveBeenLastCalledWith('shop-web', [
      { origin: 'personal', name: 'dos', state: 'name-only' },
      { origin: 'project', name: 'tres', state: 'on' },
      { origin: 'personal', name: 'uno', state: 'on' }
    ])
    await waitFor(() => expect(top()).toBeTruthy())

    // Allowed once: no more questions; a refusal is said like any other.
    setMany.mockRejectedValueOnce(new Error('settings.json no es un objeto JSON'))
    await user.click(within(top()!).getByRole('button', { name: 'Apagarlas' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect((await screen.findByText('No he podido cambiar tus ajustes de Claude Code.')).closest('[role="alert"]')!.textContent).toContain('no es un objeto JSON')

    // One alone, and none while the usage has not answered.
    cleanup()
    const one = await room([item('uno', 'personal', at)], { setMany: vi.fn(async () => ({ items: [item('uno', 'personal', { ...at, state: 'off' })], warnings: [] })), usage: vi.fn(async () => ({ usage: {} })) })
    const box = await within(one.s).findByRole('region', { name: 'Lo que no usas' })
    expect(box.textContent).toContain('Hay 1 que no usas.')
    await one.user.click(within(box).getByRole('button', { name: 'Apagarla' }))
    await one.user.click(within(dlg()).getByRole('button', { name: 'Cambiar' }))
    await within(one.s).findByText('1 apagada.')
    cleanup()
    const mute = await room([item('uno', 'personal', at)], { usage: vi.fn(async () => ({ error: 'x' })) })
    expect(within(mute.s).queryByRole('region', { name: 'Lo que no usas' })).toBeNull()
  })

  it('a plugin says what it brings before installing', async () => {
    const at = { marketplace: 'acme' }
    const available = [
      { ...at, pluginId: 'uno@acme', name: 'uno', by: 'Ana', page: 'https://acme.dev/uno', brings: { skills: 2, commands: 1, agents: 0, runs: false } },
      { ...at, pluginId: 'dos@acme', name: 'dos', brings: { skills: 1, commands: 2, agents: 3, runs: true } },
      { ...at, pluginId: 'tres@acme', name: 'tres', brings: { skills: 0, commands: 0, agents: 1, runs: true } },
      { ...at, pluginId: 'cuatro@acme', name: 'cuatro' }
    ]
    const { user, s } = await room([item('uno', 'personal')], { catalog: vi.fn(async () => ({ catalog: { installed: [], available } })) })
    await user.click(await within(s).findByRole('tab', { name: 'Por instalar 4' }))
    const [uno, dos, tres, cuatro] = within(s).getAllByRole('listitem') as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]
    expect(uno.textContent).toContain('Ana · acme')
    expect(uno.textContent).toContain('2 skills · 1 comando')
    expect(uno.textContent).toContain('Solo son instrucciones: no ejecuta nada por su cuenta')
    expect(dos.textContent).toContain('1 skill · 2 comandos · 3 agentes')
    expect(dos.textContent).toContain('Puede ejecutar programas en tu Mac')
    expect(dos.textContent).not.toContain(' · acme')
    expect(tres.textContent).toContain('1 agente')
    expect(tres.textContent).not.toMatch(/0|skill|comando/)
    expect(cuatro.textContent).toContain('Hasta instalarlo no puedo ver qué trae.')
    expect(within(s).getAllByRole('button', { name: /^Ver la página de/ })).toHaveLength(1)
    await user.click(within(uno).getByRole('button', { name: 'Ver la página de uno' }))
    expect(window.atril.chat.open).toHaveBeenLastCalledWith('https://acme.dev/uno')
  })
})
