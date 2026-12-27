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
type MockSeed = NonNullable<Parameters<typeof mockApi>[0]>
const twoRepos = [...repos, { ...repos[0]!, id: 'cms', path: '/r/cms' }]
const listOf = (items: SkillItem[]): SkillsList => ({ items, warnings: [] })
/** An answer the test gives when it wants to. */
function held<T>(): { promise: Promise<T>; answer: (v: T) => void; refuse: (e: Error) => void } {
  let answer!: (v: T) => void
  let refuse!: (e: Error) => void
  const promise = new Promise<T>((ok, no) => {
    answer = ok
    refuse = no
  })
  return { promise, answer, refuse }
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

async function room(items: SkillItem[], over: object = {}, seed: MockSeed = {}) {
  const api = mockApi({ repos, skills: { 'shop-web': { items, warnings: [] } }, ...seed }, undefined, { skills: { catalog: vi.fn(async () => ({ catalog: { installed: [], available } })), ...over } })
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
    expect(within(s).getByRole('tablist', { name: 'Vista' })).toBeTruthy()
    // Only the selected tab is in the tab order and points at a panel.
    expect([tab(/Instaladas/), tab(/Por instalar/)].map((x) => [x.getAttribute('tabindex'), x.getAttribute('aria-controls')])).toEqual([['0', 'sk-have'], ['-1', null]])
    expect(within(s).queryByRole('status')).toBeNull()
    expect((within(s).getByRole('searchbox') as HTMLInputElement).placeholder).toBe('Buscar por nombre o por lo que hace')
    // Pressing the tab already shown closes nothing.
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(tab(/Instaladas/))
    expect(screen.getByRole('complementary', { name: '/uno' })).toBeTruthy()
    await user.keyboard('{Escape}')
    // Other keys stay with the browser; an arrow that moves does not scroll too.
    expect(fireEvent.keyDown(tab(/Instaladas/), { key: 'ArrowDown' })).toBe(true)
    expect(selected()).toBe('Instaladas 1')
    expect(fireEvent.keyDown(tab(/Instaladas/), { key: 'ArrowRight' })).toBe(false)
    await user.click(tab(/Instaladas/))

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
    // A command with a phase's name is not the phase.
    cleanup()
    const cmd = await room([...libretto.slice(1), item('find-work', 'atril', { kind: 'command' })])
    expect(within(cmd.s).getByRole('button', { name: 'Encontrar: falta' })).toBeTruthy()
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

    // Only one's own have one, also with every group unfolded.
    await user.click(within(within(s).getByRole('group', { name: 'release@acme' })).getByRole('button', { expanded: false }))
    await user.click(within(within(s).getByRole('group', { name: 'Libretto' })).getByRole('button', { expanded: false }))
    expect(within(s).getAllByRole('switch', { name: /^\/.* activa$/ })).toHaveLength(3)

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
      // Nobody looks at it: it goes on its own.
      cleanup()
      const alone = vi.fn()
      render(createElement(Said, { text: 'Hecho.', onGone: alone }))
      wait(10_000)
      expect(alone).toHaveBeenCalledTimes(1)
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
    const shop = await room([item('uno', 'personal', at)], { usage: vi.fn(async () => ({ usage: {} })) })
    await within(shop.s).findByRole('region', { name: 'Lo que no usas' })
    await shop.user.click(within(shop.s).getByRole('tab', { name: /Por instalar/ }))
    expect(within(shop.s).queryByRole('region', { name: 'Lo que no usas' })).toBeNull()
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
    expect(within(uno).getByText('2 skills · 1 comando')).toBeTruthy()
    expect(within(tres).getByText('1 agente')).toBeTruthy()
    // What runs programs stands out.
    expect(within(dos).getByText('Puede ejecutar programas en tu Mac').className).toBe('runs')
    expect(within(uno).getByText('Solo son instrucciones: no ejecuta nada por su cuenta').className).toBe('')
    expect(within(uno).getByRole('button', { name: 'Ver la página de uno' }).textContent).toBe('Ver su página')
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

  it('the shop says it is reading, that nothing matches or that all is installed', async () => {
    const catalog = held<object>()
    const { user, s } = await room([item('uno', 'personal')], { catalog: vi.fn(() => catalog.promise) })
    await user.click(within(s).getByRole('tab', { name: 'Por instalar' }))
    expect(within(s).getByText('Leyendo los marketplaces…')).toBeTruthy()
    expect(within(s).queryByRole('listitem')).toBeNull()
    expect(within(s).queryByRole('status')).toBeNull()
    await act(async () => catalog.answer({ catalog: { installed: [], available: [...available, { pluginId: 'mudo@acme', name: 'mudo', marketplace: 'acme' }] } }))
    expect(within(s).queryByText('Leyendo los marketplaces…')).toBeNull()
    expect(within(s).queryByRole('status')).toBeNull()
    // The whole description is at hand on the cut line; with none there is no line.
    const [lint, mudo] = within(s).getAllByRole('listitem') as [HTMLElement, HTMLElement]
    expect(within(lint).getByTitle('Pasa el linter').textContent).toBe('Pasa el linter')
    expect(mudo.querySelector('p')).toBeNull()
    // Spaces around the words do not count, and a card with no description does not break the search.
    const search = within(s).getByRole('searchbox')
    await user.type(search, 'linter ')
    expect(within(s).getAllByRole('listitem')).toHaveLength(1)
    await user.clear(search)
    await user.type(search, 'zzz ')
    expect(within(s).getByRole('status').textContent).toBe('Nada se llama «zzz».')

    cleanup()
    const all = await room([item('uno', 'personal')], { catalog: vi.fn(async () => ({ catalog: { installed: [], available: [] } })) })
    await all.user.click(await within(all.s).findByRole('tab', { name: 'Por instalar 0' }))
    expect(within(all.s).getByRole('status').textContent).toBe('Ya las tienes todas.')

    cleanup()
    const bad = await room([item('uno', 'personal')], { catalog: vi.fn(async () => Promise.reject(new Error('boom'))) })
    await bad.user.click(within(bad.s).getByRole('tab', { name: 'Por instalar' }))
    expect((await within(bad.s).findByRole('alert')).textContent).toContain('Error: boom')
    expect(within(bad.s).queryByText('Leyendo los marketplaces…')).toBeNull()
    expect(within(bad.s).queryByRole('status')).toBeNull()
  })

  it('the shop grows 48 cards at a time and starts over with another search', async () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ pluginId: `p${i}@acme`, name: `p${i}`, marketplace: 'acme' }))
    const exact = await room([item('uno', 'personal')], { catalog: vi.fn(async () => ({ catalog: { installed: [], available: many(48) } })) })
    await exact.user.click(await within(exact.s).findByRole('tab', { name: 'Por instalar 48' }))
    expect(within(exact.s).getAllByRole('listitem')).toHaveLength(48)
    expect(within(exact.s).queryByRole('button', { name: 'Ver más' })).toBeNull()
    cleanup()
    const { user, s } = await room([item('uno', 'personal')], { catalog: vi.fn(async () => ({ catalog: { installed: [], available: many(100) } })) })
    await user.click(await within(s).findByRole('tab', { name: 'Por instalar 100' }))
    await user.click(within(s).getByRole('button', { name: 'Ver más' }))
    expect(within(s).getAllByRole('listitem')).toHaveLength(96)
    expect(within(s).getByRole('button', { name: 'Ver más' })).toBeTruthy()
    await user.type(within(s).getByRole('searchbox'), 'p')
    expect(within(s).getAllByRole('listitem')).toHaveLength(48)
  })

  it('adding a marketplace takes a written source, once, and keeps it when it fails', async () => {
    const answer = held<object>()
    const marketplace = vi.fn(() => answer.promise)
    const { user, s } = await room([item('uno', 'personal')], { marketplace })
    await user.click(within(s).getByRole('tab', { name: /Por instalar/ }))
    expect(within(s).getByRole('heading', { name: 'Añadir marketplace' })).toBeTruthy()
    const field = within(s).getByRole('textbox', { name: 'owner/repo o URL' }) as HTMLInputElement
    expect(field.placeholder).toBe('owner/repo o URL')
    expect(field.getAttribute('spellcheck')).toBe('false')
    const add = within(s).getByRole('button', { name: 'Añadir' }) as HTMLButtonElement
    const submit = (): boolean => fireEvent.submit(field.closest('form')!)
    expect(add.disabled).toBe(true)
    // The form never navigates away, and nothing blank is sent.
    expect(submit()).toBe(false)
    await user.type(field, '   ')
    expect(add.disabled).toBe(true)
    submit()
    expect(marketplace).not.toHaveBeenCalled()
    await user.type(field, 'acme/tools ')
    await user.click(add)
    expect(marketplace).toHaveBeenLastCalledWith({ source: 'acme/tools', repoId: 'shop-web' })
    submit()
    expect(marketplace).toHaveBeenCalledTimes(1)
    await act(async () => answer.answer({ error: 'no es un marketplace', code: 'failed' }))
    expect(field.value).toBe('   acme/tools ')
    const problem = within(s).getByRole('alert')
    await user.click(within(problem).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(s).queryByRole('alert')).toBeNull()
  })

  it('a detail names where its item comes from', async () => {
    const items = [item('uno', 'personal'), item('dos', 'project'), item('changelog', 'plugin', { plugin: 'release@acme' }), ...libretto]
    const { user, s } = await room(items)
    await user.click(within(within(s).getByRole('group', { name: 'release@acme' })).getByRole('button', { expanded: false }))
    const origin = async (button: string, name: string): Promise<string | null | undefined> => {
      await user.click(within(s).getByRole('button', { name: button }))
      return screen.getByRole('complementary', { name }).querySelector('.skd-chips .tag')?.textContent
    }
    expect(await origin('/uno', '/uno')).toBe('Personal')
    expect(await origin('/dos', '/dos')).toBe('shop-web')
    expect(await origin('/release:changelog', '/release:changelog')).toBe('release')
    expect(await origin('Acordar', '/libretto:write-spec')).toBe('Libretto')
  })

  it('a detail holds its buttons and the repo while it writes', async () => {
    const trash = held<object>()
    const copy = held<object>()
    const save = held<object>()
    const { user, s } = await room([item('uno', 'personal')], { trash: vi.fn(() => trash.promise), copy: vi.fn(() => copy.promise), save: vi.fn(() => save.promise), read: vi.fn(async () => 'texto') })
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    const detail = screen.getByRole('complementary', { name: '/uno' })
    const off = (name: string): boolean[] => within(detail).getAllByRole<HTMLButtonElement>('button', { name }).map((b) => b.disabled)
    const repo = (): boolean => within(s).getByRole<HTMLSelectElement>('combobox', { name: 'Repo del proyecto' }).disabled
    const press = (name: string) => user.click(within(detail).getAllByRole('button', { name }).at(-1)!)
    expect(within(detail).queryByText('Guardado.')).toBeNull()

    await press('Duplicar')
    expect([off('Editar'), off('Duplicar'), off('Borrar'), repo()]).toEqual([[true], [true], [true], true])
    await act(async () => copy.refuse(new Error('disco lleno')))
    expect([off('Editar'), off('Duplicar'), off('Borrar'), repo()]).toEqual([[false], [false], [false], false])

    // The next try takes the old problem away; it can also be dismissed.
    await press('Borrar')
    await press('Borrar')
    expect(within(detail).queryByText('No he podido hacer la copia.')).toBeNull()
    expect([off('Borrar'), off('Cancelar'), off('Duplicar'), repo()]).toEqual([[true, true], [true], [true], true])
    await act(async () => trash.refuse(new Error('sin permiso')))
    expect(repo()).toBe(false)
    await user.click(within(detail).getByRole('button', { name: 'Cerrar aviso' }))
    expect(within(detail).queryByRole('alert')).toBeNull()

    await press('Editar')
    await user.type(await within(detail).findByRole('textbox'), 'x')
    await press('Guardar')
    expect([off('Duplicar'), off('Borrar'), repo()]).toEqual([[true], [true], true])
    await act(async () => save.answer({ list: listOf([item('uno', 'personal')]) }))
    expect([off('Duplicar'), off('Borrar'), repo()]).toEqual([[false], [false], false])
    expect(within(detail).getByText('Guardado.')).toBeTruthy()
  })

  it('a deletion answered after its detail closed still names what went', async () => {
    const items = [item('uno', 'personal'), item('dos', 'personal')]
    const answers = [held<object>(), held<object>()]
    const trash = vi.fn().mockReturnValueOnce(answers[0]!.promise).mockReturnValueOnce(answers[1]!.promise)
    const { user, s } = await room(items, { trash })
    const remove = async (): Promise<void> => {
      await user.click(within(s).getByRole('button', { name: '/uno' }))
      await user.click(screen.getByRole('button', { name: 'Borrar' }))
      await user.click(screen.getAllByRole('button', { name: 'Borrar' }).at(-1)!)
      await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    }
    await remove()
    await act(async () => answers[0]!.answer({ list: listOf(items), undo: 'u1' }))
    expect(within(s).getByText('/uno está en la papelera.')).toBeTruthy()

    // Another detail opened meanwhile stays open.
    await remove()
    await user.click(within(s).getByRole('button', { name: '/dos' }))
    await act(async () => answers[1]!.answer({ list: listOf([items[1]!]), undo: 'u2' }))
    expect(within(s).getByText('/uno está en la papelera.')).toBeTruthy()
    expect(screen.getByRole('complementary', { name: '/dos' })).toBeTruthy()
  })

  it('a copy answered after its detail closed is told, not opened over another', async () => {
    const items = [item('uno', 'personal'), item('dos', 'personal')]
    const made = item('uno-copia', 'personal')
    const answer = held<object>()
    const { user, s } = await room(items, { copy: vi.fn(() => answer.promise) })
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    await user.click(within(s).getByRole('button', { name: '/dos' }))
    await act(async () => answer.answer({ list: listOf([...items, made]), path: made.path }))
    expect(screen.getByRole('complementary', { name: '/dos' })).toBeTruthy()
    expect(within(s).getByText('La copia es /uno-copia.')).toBeTruthy()
    expect(within(s).getByRole('button', { name: '/uno-copia' })).toBeTruthy()
  })

  it('a newer message takes the place of the older one', async () => {
    const at = { writesTo: '/h/settings.json' }
    const items = [item('uno', 'personal', at), item('dos', 'personal', at), item('changelog', 'plugin', { plugin: 'release@acme' })]
    const set = vi.fn(async (): Promise<SkillsList> => listOf(items))
    const refuse = held<SkillsList>()
    const seed = { ui: { skillsWriteOk: true as const } }
    const over = {
      set,
      setMany: vi.fn(() => refuse.promise),
      trash: vi.fn(async () => ({ list: listOf(items), undo: 'u' })),
      untrash: vi.fn(async () => Promise.reject(new Error('ocupado'))),
      plugin: vi.fn(async () => ({ list: listOf(items) })),
      copy: vi.fn(async () => ({ list: listOf(items), path: items[1]!.path })),
      usage: vi.fn(async () => ({ usage: {} })),
      catalog: vi.fn(async () => ({ catalog: { installed: [{ pluginId: 'release@acme', scope: 'user' }], available: [] } }))
    }
    const { user, s } = await room(items, over, seed)
    const done = (): HTMLElement | null => screen.queryByText(/^Hecho\. Las sesiones/)
    const trashed = (): HTMLElement | null => screen.queryByText('/uno está en la papelera.')
    const open = (n: string) => user.click(within(s).getByRole('button', { name: `/${n}` }))
    const remove = async (): Promise<void> => {
      await open('uno')
      await user.click(screen.getByRole('button', { name: 'Borrar' }))
      await user.click(screen.getAllByRole('button', { name: 'Borrar' }).at(-1)!)
    }
    const sw = () => within(s).getByRole('switch', { name: '/dos activa' })
    const refresh = async (): Promise<void> => user.click(await within(s).findByRole('button', { name: 'Actualizar' }))

    // Deleting takes away what the state change said, also when it was said in the detail.
    await open('uno')
    await user.click(screen.getByRole('radio', { name: 'Apagada' }))
    expect(done()).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Borrar' }))
    await user.click(screen.getAllByRole('button', { name: 'Borrar' }).at(-1)!)
    expect(trashed()).toBeTruthy()
    expect(done()).toBeNull()
    // …and a state change takes away the deletion's.
    await user.click(sw())
    expect(trashed()).toBeNull()

    // A plugin action's «Hecho.» and the deletion replace each other; another tab drops it too.
    await refresh()
    expect(screen.getByText('Hecho.').getAttribute('role')).toBe('status')
    await remove()
    expect(screen.queryByText('Hecho.')).toBeNull()
    await refresh()
    expect(trashed()).toBeNull()
    await user.click(within(s).getByRole('tab', { name: /Por instalar/ }))
    expect(screen.queryByText('Hecho.')).toBeNull()
    await user.click(within(s).getByRole('tab', { name: /Instaladas/ }))

    // A way back that failed is forgotten with the next deletion, or dismissed.
    await remove()
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByText('No he podido deshacerlo.')).toBeTruthy()
    await remove()
    expect(screen.queryByText('No he podido deshacerlo.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    await user.click(await screen.findByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByRole('alert')).toBeNull()

    // What a row's change said does not follow into a detail, nor into a copy.
    await user.click(sw())
    await open('uno')
    expect(done()).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Apagada' }))
    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    expect(screen.getByRole('complementary', { name: '/dos' })).toBeTruthy()
    expect(done()).toBeNull()

    // Turning off the unused takes the older message at once, before it answers.
    await remove()
    await user.click(within(s).getByRole('button', { name: 'Apagarlas' }))
    expect(trashed()).toBeNull()
    expect(sw().getAttribute('aria-disabled')).toBe('true')
  })

  it('turning off says why it failed, and a new try starts clean', async () => {
    const items = [item('uno', 'personal'), item('dos', 'personal')]
    const second = held<SkillsList>()
    const setMany = vi.fn().mockRejectedValueOnce(new Error('roto')).mockReturnValueOnce(second.promise)
    const reveal = vi.fn(async () => undefined)
    const { user, s } = await room(items, { setMany, reveal, usage: vi.fn(async () => ({ usage: {} })) })
    const off = async (): Promise<string[]> => {
      await user.click(await within(s).findByRole('button', { name: 'Apagarlas' }))
      const dlg = screen.getByRole('dialog')
      expect([...dlg.querySelectorAll('dt')].map((d) => d.textContent)).toEqual(['Archivo', 'Clave', 'Valor'])
      const said = [...dlg.querySelectorAll('dd')].map((d) => d.textContent ?? '')
      await user.click(within(dlg).getByRole('button', { name: 'Cambiar' }))
      return said
    }
    // With no file known there is none to name, and the two still count as one file's.
    expect(await off()).toEqual(['', 'skillOverrides: 2 skills', 'off'])
    await user.click(await screen.findByRole('button', { name: 'Ver en Finder' }))
    expect(reveal).toHaveBeenLastCalledWith({ origin: 'personal', name: 'dos', kind: 'skill', repoId: 'shop-web' })
    const sw = () => within(s).getByRole('switch', { name: '/uno activa' })
    expect(sw().getAttribute('aria-disabled')).toBeNull()
    // The same from one's own switch.
    await user.click(sw())
    expect([...screen.getByRole('dialog').querySelectorAll('dd')].map((d) => d.textContent)).toEqual(['', 'skillOverrides.uno', 'off'])
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    await off()
    expect(screen.queryByText('No he podido cambiar tus ajustes de Claude Code.')).toBeNull()
  })

  it('a message with a way back leaves on its own', async () => {
    const items = [item('uno', 'personal')]
    const { user, s } = await room(items, { trash: vi.fn(async () => ({ list: listOf([]), undo: 'u' })) })
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(screen.getByRole('button', { name: 'Borrar' }))
    vi.useFakeTimers()
    try {
      await act(async () => void fireEvent.click(screen.getAllByRole('button', { name: 'Borrar' }).at(-1)!))
      expect(screen.getByText('/uno está en la papelera.')).toBeTruthy()
      act(() => void vi.advanceTimersByTime(10_000))
      expect(screen.queryByText('/uno está en la papelera.')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('the catalog of a repo no longer picked is dropped', async () => {
    const asked: ReturnType<typeof held<object>>[] = []
    const catalog = vi.fn(() => (asked.push(held<object>()), asked.at(-1)!.promise))
    const of = (n: number) => ({ catalog: { installed: [], available: Array.from({ length: n }, (_, i) => ({ pluginId: `p${i}@acme`, name: `p${i}`, marketplace: 'acme' })) } })
    const { user, s } = await room([item('uno', 'personal')], { catalog }, { repos: twoRepos })
    const pick = (id: string) => user.selectOptions(within(s).getByRole('combobox', { name: 'Repo del proyecto' }), id)
    const tabs = (): (string | null)[] => within(s).getAllByRole('tab').map((x) => x.textContent)
    await waitFor(() => expect(asked).toHaveLength(1))
    await pick('cms')
    await act(async () => asked[1]!.answer(of(2)))
    await act(async () => asked[0]!.answer(of(5)))
    expect(tabs()[1]).toBe('Por instalar 2')
    // Another repo: no number until its own answers, and a late failure of the one left says nothing.
    await pick('shop-web')
    expect(tabs()[1]).toBe('Por instalar')
    await pick('cms')
    await act(async () => asked[3]!.answer(of(3)))
    await act(async () => asked[2]!.refuse(new Error('tarde')))
    expect(tabs()[1]).toBe('Por instalar 3')
    await user.click(within(s).getByRole('tab', { name: /Por instalar/ }))
    expect(within(s).queryByRole('alert')).toBeNull()
  })

  // The selector waits for a write, but a second one that ends first frees it: the late answer must still be dropped.
  it('what a detail wrote for a repo no longer picked is dropped', async () => {
    const items = [item('uno', 'personal'), item('dos', 'personal')]
    const trash = held<object>()
    const copy = held<object>()
    const mine = (name: string) => listOf([item(name, 'personal')])
    const over = {
      trash: vi.fn().mockReturnValueOnce(trash.promise).mockResolvedValue({ list: listOf(items) }),
      copy: vi.fn().mockResolvedValueOnce({ list: listOf(items), path: items[1]!.path }).mockReturnValueOnce(copy.promise)
    }
    const seed = { repos: twoRepos, skills: { 'shop-web': listOf(items), cms: mine('de-cms') } }
    const { user, s } = await room(items, over, seed)
    const pick = (id: string) => user.selectOptions(within(s).getByRole('combobox', { name: 'Repo del proyecto' }), id)
    const press = (name: string) => user.click(screen.getAllByRole('button', { name }).at(-1)!)
    const rows = (): (string | null)[] => within(s).getAllByRole('button', { name: /^\// }).map((b) => b.getAttribute('aria-label'))

    await press('/uno')
    await press('Borrar')
    await press('Borrar')
    await press('Cerrar')
    await press('/dos')
    await press('Duplicar')
    await pick('cms')
    await within(s).findByRole('button', { name: '/de-cms' })
    await act(async () => trash.answer({ list: mine('tarde') }))
    expect(rows()).toEqual(['/de-cms'])

    await pick('shop-web')
    await within(s).findByRole('button', { name: '/dos' })
    await press('/uno')
    await press('Duplicar')
    await press('Cerrar')
    await press('/dos')
    await press('Borrar')
    await press('Borrar')
    await pick('cms')
    await within(s).findByRole('button', { name: '/de-cms' })
    await act(async () => copy.answer({ list: mine('tarde'), path: '/x/personal/tarde' }))
    expect(rows()).toEqual(['/de-cms'])
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('what a way back or a turning off wrote for a repo no longer picked is dropped', async () => {
    const items = [item('uno', 'personal'), item('dos', 'personal'), item('tres', 'personal')]
    const mine = (name: string) => listOf([item(name, 'personal')])
    const first = held<SkillsList>()
    const many = held<SkillsList>()
    const over = {
      trash: vi.fn(async () => ({ list: listOf(items), undo: 'u' })),
      untrash: vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(listOf(items)),
      setMany: vi.fn(() => many.promise),
      usage: vi.fn(async () => ({ usage: {} }))
    }
    const seed = { repos: twoRepos, skills: { 'shop-web': listOf(items), cms: mine('de-cms') }, ui: { skillsWriteOk: true as const } }
    const { user, s } = await room(items, over, seed)
    const pick = (id: string) => user.selectOptions(within(s).getByRole('combobox', { name: 'Repo del proyecto' }), id)
    const press = (name: string) => user.click(screen.getAllByRole('button', { name }).at(-1)!)
    const rows = (): (string | null)[] => within(s).getAllByRole('button', { name: /^\// }).map((b) => b.getAttribute('aria-label'))
    // A second way back that ends first frees the selector while the first write still runs.
    const deleteAndUndo = async (name: string): Promise<void> => {
      await press(name)
      await press('Borrar')
      await press('Borrar')
      await press('Deshacer')
    }

    await deleteAndUndo('/uno')
    await deleteAndUndo('/dos')
    await pick('cms')
    await within(s).findByRole('button', { name: '/de-cms' })
    await act(async () => first.answer(mine('tarde')))
    expect(rows()).toEqual(['/de-cms'])

    await pick('shop-web')
    await within(s).findByRole('button', { name: '/dos' })
    await press('/uno')
    await press('Borrar')
    await press('Borrar')
    await press('Apagarlas')
    // The way back of that deletion is gone with the turning off: delete again to get one.
    await deleteAndUndo('/dos')
    await pick('cms')
    await within(s).findByRole('button', { name: '/de-cms' })
    await act(async () => many.answer(mine('tarde')))
    expect(rows()).toEqual(['/de-cms'])
  })

  it('the pressed kind and order show, blanks narrow nothing, and a change keeps the open detail', async () => {
    const items = [item('uno', 'personal', { writesTo: '/h/s.json' }), item('dos', 'personal')]
    const { user, s } = await room(items, { set: vi.fn(async () => listOf([items[1]!])) }, { ui: { skillsWriteOk: true }, repos: [], skills: { '': listOf(items) } })
    const pressed = (group: string): (string | null)[] => within(within(s).getByRole('group', { name: group })).getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))
    expect([pressed('Filtro'), pressed('Orden')]).toEqual([['true', 'false', 'false'], ['true', 'false']])
    await user.click(within(s).getByRole('button', { name: 'Nombre' }))
    expect(pressed('Orden')).toEqual(['false', 'true'])
    const search = within(s).getByRole('searchbox')
    await user.type(search, '   ')
    expect(within(s).getByRole('button', { name: 'Nueva skill personal' })).toBeTruthy()
    await user.clear(search)
    await user.type(search, 'uno')
    expect(within(s).queryByRole('status')).toBeNull()
    await user.clear(search)
    await user.type(search, 'zzz')
    expect(within(s).getByRole('status').textContent).toBe('Nada se llama «zzz». Borrar la búsqueda Buscar entre las que no tienes')
    await user.clear(search)

    // The row already open asks nothing about its unsaved text.
    window.atril.skills.read = vi.fn(async () => 'texto')
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    await user.type(await screen.findByRole('textbox', { name: 'Texto de uno' }), 'x')
    await user.click(within(s).getByRole('button', { name: '/uno' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // The open one vanishing from the answer does not close what is being written.
    await user.click(screen.getByRole('radio', { name: 'Apagada' }))
    expect(screen.getByRole('textbox', { name: 'Texto de uno' })).toBeTruthy()
  })

  it('the dev photo of the plugins opens the second view', async () => {
    mockApi({ repos, skills: { 'shop-web': listOf([]) } })
    window.atril.snapshotView = vi.fn(async () => 'skills-plugins')
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Skills/ }))
    await waitFor(() => expect(screen.getByRole('tab', { name: /Por instalar/ }).getAttribute('aria-selected')).toBe('true'))
  })

  it('the dev photos of one skill open the one they ask for', async () => {
    const uses = (n: number) => ({ days: Array<number>(7).fill(0).with(0, n), last: null })
    const items = [item('repo', 'project'), item('fija', 'personal', { lockedBy: '/etc/managed.json' }), item('uno', 'personal'), item('dos', 'personal')]
    // The state one takes the first of one's own that can change; the usage one, the most used.
    for (const [view, name] of [['skills-state', 'uno'], ['skills-usage', 'dos'], ['skills-editor', 'fija']] as const) {
      mockApi({ repos, skills: { 'shop-web': listOf(items) } }, undefined, { skills: { usage: vi.fn(async () => ({ usage: { uno: uses(1), dos: uses(5) } })) } })
      window.atril.snapshotView = vi.fn(async () => view)
      render(createElement(App))
      // It brings its screen by itself.
      await waitFor(() => expect(screen.getByRole('complementary', { name: `/${name}` })).toBeTruthy())
      cleanup()
    }
  })

  it('in English, one unused is said in the singular', async () => {
    mockApi({ repos, skills: { 'shop-web': listOf([item('uno', 'personal')]) }, ui: { language: 'en' } }, undefined, { skills: { usage: vi.fn(async () => ({ usage: {} })) } })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: /Skills/ }))
    expect((await screen.findByRole('region', { name: 'What you do not use' })).textContent).toContain('There is 1 you do not use.')
  })
})
