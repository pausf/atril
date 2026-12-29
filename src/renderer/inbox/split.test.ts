// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SplitCreated, SplitError, SplitProposal } from '../../preload/api'
import { App } from '../App'
import { issue, mockApi, mockSystemTheme, workspace } from '../mockApi'

const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })
type Answer = SplitProposal | SplitError
const PROPOSAL: SplitProposal = {
  title: 'Tarjetas regalo',
  criteria: ['Se venden', 'Se pagan', 'Se canjean'],
  pieces: [{ title: 'Vender', criteria: [0, 1] }, { title: 'Canjear', criteria: [2] }],
  why: 'Se pueden sacar por separado',
  existing: [],
  cut: false
}
const dialog = () => within(screen.getByRole('dialog', { name: 'Dividir WEB-1' }))
const piece = (n: number) => within(dialog().getByRole('group', { name: `Subtarea ${n}` }))
const loose = () => within(dialog().getByRole('group', { name: 'Sin asignar' }))
const create = () => dialog().getByRole('button', { name: /^Crear \d+ subtareas? en Jira$/ }) as HTMLButtonElement
const notes = () => [...screen.getByRole('dialog').querySelectorAll('.note')]
const options = (s: HTMLElement) => within(s).getAllByRole('option').map((o) => o.textContent)

async function boot(split: (key: string) => Answer | Promise<Answer>) {
  const api = mockApi({ jira: { saved: false }, repos: [{ id: 'web', path: '/w', mode: 'worktree', reason: '', health: 'ok' }], proposal: { repoId: 'web', branch: 'WEB-1', mode: 'worktree', reason: '', command: 'claude' }, issues: [issue('WEB-1', 'todo'), { ...issue('WEB-2', 'todo'), subtask: true }, { ...issue('WEB-3', 'todo'), workspaceId: 'aaaaaaa1' }], split })
  // A group may name a task that is not in the list.
  const inbox = api.jira.inbox
  api.jira.inbox = async (...a) => {
    const r = await inbox(...a)
    if ('groups' in r) r.groups[0]!.keys.push('WEB-404')
    return r
  }
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(rail(/^Tareas/))
  const row = (await screen.findByText('Resumen de WEB-1')).closest('article')!
  return { user, row, open: () => user.click(within(row).getByRole('button', { name: 'Dividir WEB-1' })) }
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('split a task', () => {
  it('dividing a task shows what Claude proposes', async () => {
    const waits: { yes: (a: Answer) => void; no: (e: Error) => void }[] = []
    const { user, row, open } = await boot(() => new Promise((yes, no) => void waits.push({ yes, no })))
    const answer = (a: Answer) => act(async () => waits.shift()!.yes(a))
    const propose = vi.mocked(window.atril.split.propose)

    // Before «Empezar», and not on a sub-task or a task with its work.
    expect(within(row).getAllByRole('button').map((b) => b.textContent)).toEqual(['Dividir…', 'Empezar ▸'])
    expect(screen.queryByRole('button', { name: 'Dividir WEB-2' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Dividir WEB-3' })).toBeNull()

    expect(within(row).getByRole('button', { name: 'Dividir WEB-1' }).title).toBe('Claude Sonnet lee la tarea y propone subtareas')
    await open()
    expect(screen.getByRole('dialog').tabIndex).toBe(-1)
    expect(propose.mock.calls).toEqual([['WEB-1']])
    expect(dialog().getByRole('status').textContent).toBe('Claude está leyendo la tarea…')
    // Closed while it waits: the answer goes nowhere, and opening again asks again.
    await user.keyboard('{Escape}')
    await answer(PROPOSAL)
    expect(screen.queryByRole('dialog')).toBeNull()

    await open()
    await answer({ error: 'Claude ha fallado.', detail: 'exit 3', fix: 'retry' })
    const alert = () => within(dialog().getByRole('alert'))
    alert().getByText('Claude ha fallado.')
    alert().getByText('No he creado nada en Jira.')
    expect(alert().getByText('exit 3').closest('details')!.open).toBe(false)
    await user.click(alert().getByRole('button', { name: 'Volver a comprobar' }))
    expect(propose).toHaveBeenCalledTimes(3)
    expect(dialog().queryByRole('alert')).toBeNull()
    await act(async () => waits.shift()!.no(new Error('boom')))
    alert().getByText('Claude ha fallado.')
    alert().getByText('boom')
    await user.click(alert().getByRole('button', { name: 'Volver a comprobar' }))

    // Several pieces, the task already with sub-tasks, and only its start read.
    await answer({ ...PROPOSAL, existing: [{ key: 'WEB-7', title: 'Vieja' }, { key: 'WEB-8', title: 'Otra' }], cut: true })
    expect(dialog().queryByRole('status')).toBeNull()
    dialog().getByText('Se pueden sacar por separado')
    dialog().getByText('Ya tiene 2 subtareas: WEB-7 Vieja, WEB-8 Otra')
    dialog().getByText('La tarea es muy larga: Claude solo ha leído el principio.')
    expect((piece(1).getByRole('textbox', { name: 'Título de la subtarea 1' }) as HTMLInputElement).value).toBe('Vender')
    expect(piece(1).getByRole('button', { name: 'Quitar la subtarea 1' }).textContent).toBe('Quitar')
    expect(notes()).toHaveLength(2)
    piece(1).getByText('Se venden')
    piece(1).getByText('Se pagan')
    piece(2).getByText('Se canjean')
    await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // One piece: the reason, its criteria and the way on.
    await open()
    await answer({ ...PROPOSAL, pieces: [], why: 'Es pequeña' })
    expect(notes()).toHaveLength(0)
    dialog().getByText('Es una sola pieza')
    dialog().getByText('Es pequeña')
    dialog().getByText('Se canjean')
    expect(dialog().queryByText(/Ya tiene/)).toBeNull()
    expect(dialog().queryByText(/muy larga/)).toBeNull()
    expect(dialog().queryByRole('button', { name: /en Jira/ })).toBeNull()
    await user.click(dialog().getByRole('button', { name: 'Empezar WEB-1' }))
    await screen.findByRole('dialog', { name: /Empezar/ })
    expect(window.atril.jira.start).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: 'Dividir WEB-1' })).toBeNull()
    await user.keyboard('{Escape}')

    // Not connected: Jira's row in Settings.
    await open()
    await answer({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
    expect(alert().queryByText('Ver detalle')).toBeNull()
    await user.click(alert().getByRole('button', { name: 'Abrir Ajustes' }))
    await screen.findByRole('heading', { name: 'Ajustes' })
    await screen.findByLabelText('Dirección')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('the person edits the split and creates it', async () => {
    const { user, open } = await boot(() => PROPOSAL)
    const inbox = vi.spyOn(window.atril.jira, 'inbox')
    const waits: ((a: SplitCreated) => void)[] = []
    const make = vi.fn<typeof window.atril.split.create>(() => new Promise((r) => void waits.push(r)))
    window.atril.split.create = make
    const answer = (a: SplitCreated) => act(async () => waits.shift()!(a))
    await open()
    await waitFor(() => piece(2))
    expect(create().textContent).toBe('Crear 2 subtareas en Jira')
    expect(create().disabled).toBe(false)

    // Move one: out, then into the other piece.
    const move = (within_: ReturnType<typeof piece>, text: string) => within_.getByRole('combobox', { name: `Mover «${text}» a…` })
    expect(options(move(piece(1), 'Se pagan'))).toEqual(['Mover a…', 'Canjear', 'Sin asignar'])
    await user.selectOptions(move(piece(1), 'Se pagan'), 'Sin asignar')
    expect(create().disabled).toBe(true)
    expect(loose().getAllByText('Sin asignar')[0]!.tagName).toBe('B')
    dialog().getByText('1 criterio sin asignar')
    expect(options(move(loose(), 'Se pagan'))).toEqual(['Mover a…', 'Vender', 'Canjear'])
    await user.selectOptions(move(loose(), 'Se pagan'), 'Canjear')
    piece(2).getByText('Se pagan')
    expect(dialog().queryByRole('group', { name: 'Sin asignar' })).toBeNull()

    // Titles: none, then the same as another.
    const title = (n: number) => piece(n).getByRole('textbox') as HTMLInputElement
    await user.clear(title(2))
    dialog().getByText('La subtarea 2 no tiene título')
    expect(dialog().queryByRole('group', { name: 'Sin asignar' })).toBeNull()
    await user.type(title(2), ' ')
    expect(options(move(piece(1), 'Se venden'))).toEqual(['Mover a…', 'Subtarea 2', 'Sin asignar'])
    await user.clear(title(2))
    await user.type(title(2), 'Vender')
    dialog().getByText('La subtarea 2 repite el título de otra')
    await user.clear(title(2))
    await user.type(title(2), 'Canjear')

    // One more, empty until it gets a criterion the person adds; six at most.
    await user.click(dialog().getByRole('button', { name: 'Añadir subtarea' }))
    dialog().getByText('La subtarea 3 no tiene criterios · La subtarea 3 no tiene título')
    const extra = dialog().getByRole('textbox', { name: 'Falta un criterio' })
    const add = dialog().getByRole('button', { name: 'Añadir criterio' }) as HTMLButtonElement
    expect((extra as HTMLInputElement).placeholder).toBe('Falta un criterio')
    await user.type(extra, '  {Enter}')
    expect(add.disabled).toBe(true)
    expect(dialog().queryByRole('group', { name: 'Sin asignar' })).toBeNull()
    await user.type(extra, '  Caducan al año {Enter}')
    expect((extra as HTMLInputElement).value).toBe('')
    expect(options(move(loose(), 'Caducan al año'))).toEqual(['Mover a…', 'Vender', 'Canjear', 'Subtarea 3'])
    await user.selectOptions(move(loose(), 'Caducan al año'), 'Subtarea 3')
    await user.type(title(3), 'Caducar')
    for (let i = 0; i < 3; i++) await user.click(dialog().getByRole('button', { name: 'Añadir subtarea' }))
    expect((dialog().getByRole('button', { name: 'Añadir subtarea' }) as HTMLButtonElement).disabled).toBe(true)
    for (let i = 0; i < 3; i++) await user.click(piece(4).getByRole('button', { name: 'Quitar la subtarea 4' }))
    // Removing one with criteria leaves them to be placed.
    await user.click(piece(1).getByRole('button', { name: 'Quitar la subtarea 1' }))
    loose().getByText('Se venden')
    await user.click(piece(2).getByRole('button', { name: 'Quitar la subtarea 2' }))
    dialog().getByText('2 criterios sin asignar · Hacen falta al menos dos subtareas')
    await user.click(dialog().getByRole('button', { name: 'Añadir subtarea' }))
    await user.type(title(2), 'Vender')
    await user.selectOptions(move(loose(), 'Se venden'), 'Vender')
    await user.selectOptions(move(loose(), 'Caducan al año'), 'Vender')

    // Created part way: what is made is locked, the rest can go on.
    await user.click(create())
    expect(make.mock.calls).toEqual([['WEB-1', ['Se venden', 'Se pagan', 'Se canjean', 'Caducan al año'], [{ title: 'Canjear', criteria: [2, 1], onTop: false }, { title: 'Vender', criteria: [0, 3], onTop: true }]]])
    for (const c of [...dialog().getAllByRole('button'), ...dialog().getAllByRole('textbox'), ...dialog().getAllByRole('combobox')]) expect((c as HTMLButtonElement).disabled).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('dialog'))
    await user.keyboard('{Escape}')
    dialog()
    const before = inbox.mock.calls.length
    await answer({ created: [{ key: 'WEB-20', piece: 0 }], error: 'Jira está fallando ahora mismo.', detail: 'HTTP 503', fix: 'retry' })
    within(dialog().getByRole('alert')).getByText('Jira ha confirmado 1 de 2 subtareas.')
    expect(dialog().queryByRole('button', { name: 'Volver a comprobar' })).toBeNull()
    piece(1).getByText('WEB-20')
    expect(piece(1).queryByRole('textbox')).toBeNull()
    expect(piece(1).queryByRole('combobox')).toBeNull()
    expect(piece(1).queryByRole('button')).toBeNull()
    expect(options(move(piece(2), 'Se venden'))).toEqual(['Mover a…', 'Sin asignar'])
    expect(create().textContent).toBe('Crear 1 subtarea en Jira')
    await user.click(create())
    expect(make.mock.calls[1]![2]).toHaveLength(2)
    await answer({ created: [{ key: 'WEB-20', piece: 0 }, { key: 'WEB-21', piece: 1 }] })
    piece(2).getByText('WEB-21')
    expect(dialog().queryByRole('alert')).toBeNull()
    expect(dialog().queryByRole('button', { name: /en Jira/ })).toBeNull()
    expect(inbox.mock.calls.length).toBe(before)
    await user.click(dialog().getByRole('button', { name: 'Listo' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(inbox.mock.calls.length).toBe(before + 1)

    // Closed after a failure: refreshed only if something was made; a rejected call says so.
    make.mockRejectedValueOnce(new Error('boom'))
    await open()
    await waitFor(() => piece(2))
    await user.click(create())
    within(await dialog().findByRole('alert')).getByText('No he podido crear las subtareas.')
    dialog().getByText('Jira ha confirmado 0 de 2 subtareas.')
    await user.click(dialog().getByRole('button', { name: 'Cancelar' }))
    expect(inbox.mock.calls.length).toBe(before + 1)
    await open()
    await waitFor(() => piece(2))
    await user.click(create())
    await answer({ created: [{ key: 'WEB-30', piece: 0 }], error: 'x', fix: 'settings' })
    dialog().getByRole('button', { name: 'Abrir Ajustes' })
    // Removing the one that failed leaves its criteria to be placed: never «Listo» with something left out.
    await user.click(piece(2).getByRole('button', { name: 'Quitar la subtarea 2' }))
    expect(dialog().queryByRole('button', { name: 'Listo' })).toBeNull()
    loose().getByText('Se canjean')
    await user.click(dialog().getByRole('button', { name: 'Añadir subtarea' }))
    expect(options(move(loose(), 'Se canjean'))).toEqual(['Mover a…', 'Subtarea 2'])
    await user.click(dialog().getByRole('button', { name: 'Cerrar' }))
    expect(inbox.mock.calls.length).toBe(before + 2)
  })
  it('one sub-task is said in singular, and twenty criteria are the most', async () => {
    const { user, open } = await boot(() => ({ ...PROPOSAL, existing: [{ key: 'WEB-7', title: 'Vieja' }], criteria: Array.from({ length: 19 }, (_, i) => `c${i}`) }))
    await open()
    await waitFor(() => piece(2))
    dialog().getByText('Ya tiene 1 subtarea: WEB-7 Vieja')
    const extra = dialog().getByRole('textbox', { name: 'Falta un criterio' }) as HTMLInputElement
    const add = dialog().getByRole('button', { name: 'Añadir criterio' }) as HTMLButtonElement
    await user.type(extra, 'el veinte')
    expect(add.disabled).toBe(false)
    await user.click(add)
    await user.type(extra, 'uno de más{Enter}')
    expect(add.disabled).toBe(true)
    expect(extra.value).toBe('uno de más')
    loose().getByText('el veinte')
    expect(dialog().queryByText('uno de más')).toBeNull()
  })

  it('each piece says if it builds on the one before', async () => {
    const { user, open } = await boot(() => PROPOSAL)
    let answer: (a: SplitCreated) => void = () => undefined
    const make = vi.fn<typeof window.atril.split.create>(() => new Promise((r) => void (answer = r)))
    window.atril.split.create = make
    await open()
    await waitFor(() => piece(2))
    const tick = () => piece(2).getByRole('checkbox', { name: 'Se apoya en la anterior' }) as HTMLInputElement
    expect(piece(1).queryByRole('checkbox')).toBeNull()
    expect(tick().checked).toBe(true)
    await user.click(tick())
    await user.click(create())
    expect(make.mock.calls[0]![2].map((p) => p.onTop)).toEqual([false, false])
    expect(tick().disabled).toBe(true)
    await act(async () => answer({ created: [{ key: 'WEB-20', piece: 0 }], error: 'x' }))
    expect(tick().disabled).toBe(false)
    await user.click(tick())
    await user.click(create())
    expect(make.mock.calls[1]![2].map((p) => p.onTop)).toEqual([false, true])
    await act(async () => answer({ created: [{ key: 'WEB-20', piece: 0 }, { key: 'WEB-21', piece: 1 }] }))
    expect(tick().disabled).toBe(true)
  })

  it('it says which sub-tasks Jira has wrong', async () => {
    const { user, open } = await boot(() => PROPOSAL)
    window.atril.split.create = async () => ({ created: [{ key: 'WEB-20', piece: 0 }, { key: 'WEB-21', piece: 1 }], unordered: ['WEB-20', 'WEB-21'], unsaved: true })
    await open()
    await waitFor(() => piece(2))
    expect(dialog().queryByText(/El orden|Atril no ha podido/)).toBeNull()
    await user.click(create())
    dialog().getByText('El orden en Jira no ha quedado bien en: WEB-20, WEB-21.')
    dialog().getByText('Atril no ha podido guardar el orden de estas subtareas.')
  })

  it('a row says what its work sits on and which one is next', async () => {
    mockApi({
      issues: [
        { ...issue('WEB-1', 'todo'), workspaceId: 'aaaaaaa1' },
        { ...issue('WEB-2', 'todo'), next: { after: 'WEB-1' } },
        issue('WEB-3', 'todo')
      ],
      workspaces: [{ ...workspace('aaaaaaa1', 'WEB-1'), on: { key: 'WEB-9', branch: 'WEB-9' } }]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(rail(/^Tareas/))
    const row = async (key: string) => (await screen.findByText(`Resumen de ${key}`)).closest('article')!
    expect(within(await row('WEB-1')).getByText('encima de WEB-9')).toBeTruthy()
    expect(within(await row('WEB-2')).getByText('siguiente').className).toBe('why-inline')
    expect((await row('WEB-3')).textContent).not.toMatch(/encima|siguiente/)
    expect((await row('WEB-1')).textContent).not.toContain('siguiente')
  })

  it('a row with no work says what it will go on top of', async () => {
    mockApi({
      issues: [
        { ...issue('WEB-1', 'todo'), goesOn: 'WEB-8', next: { after: 'WEB-8' } },
        { ...issue('WEB-2', 'todo'), goesOn: 'WEB-1' },
        { ...issue('WEB-3', 'todo'), next: { after: 'WEB-2' } },
        { ...issue('WEB-4', 'todo'), goesOn: 'WEB-3', workspaceId: 'aaaaaaa1' }
      ],
      workspaces: [{ ...workspace('aaaaaaa1', 'WEB-4'), on: { key: 'WEB-3', branch: 'WEB-3' } }]
    })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(rail(/^Tareas/))
    const said = async (key: string) => ((await screen.findByText(`Resumen de ${key}`)).closest('article')!.textContent!.match(/irá encima de WEB-\d|encima de WEB-\d|siguiente/g) ?? []).join(' + ')
    expect([await said('WEB-1'), await said('WEB-2'), await said('WEB-3'), await said('WEB-4')]).toEqual(['irá encima de WEB-8 + siguiente', 'irá encima de WEB-1', 'siguiente', 'encima de WEB-3'])
  })

  it('one line says what a ticked piece does', async () => {
    const { open, user } = await boot(() => PROPOSAL)
    await open()
    await waitFor(() => piece(2))
    const hint = dialog().getByText('Las marcadas empiezan desde la rama de la anterior, sin esperar a que se fusione.')
    expect(piece(2).getByRole('checkbox').getAttribute('aria-describedby')).toBe(hint.id)
    expect(hint.id).not.toBe('')
    await user.click(piece(2).getByRole('button', { name: 'Quitar la subtarea 2' }))
    expect(dialog().queryByText(/Las marcadas/)).toBeNull()
  })
})
