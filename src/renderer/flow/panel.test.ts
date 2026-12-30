// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { FileChange, FlowStage, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { stagesOf } from './stages'
import { Steps } from './Steps'

const changes: FileChange[] = [{ path: 'src/A.php', status: 'A', added: 4, removed: 0 }]

async function boot(flow: FlowStage) {
  mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)], states: { aaaaaaa1: 'working' }, flow, changes })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return user
}

const text = (e: Element): string => (e.textContent ?? '').replace(/\s+/g, ' ').trim()

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

it('each stage has its name and its icon', () => {
  const names = ['intake', 'spec', 'plan', 'build', 'done', 'landed']
  expect(stagesOf((s) => s).map((s) => [s.name, s.label, s.icon])).toEqual(names.map((n) => [n, n[0]!.toUpperCase() + n.slice(1), `s-${n}`]))
})

describe('libretto panel', () => {
  it('a document is open only over the work and the change it belongs to', async () => {
    mockApi()
    let view: string | null = 'doc-plan'
    window.atril.snapshotView = async () => view
    const flow: FlowStage = { stage: 'build', change: 'add-x', others: [] }
    const steps = (id: string, f: FlowStage | null) => createElement(Steps, { ws: workspace(id, 'PF-1', false), flow: f })
    const { rerender } = render(steps('a', null))
    await act(async () => undefined)
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(steps('a', flow))
    expect(await screen.findByRole('dialog', { name: /Plan/ })).toBeTruthy()
    // Another work starts with none open.
    view = null
    await act(async () => rerender(steps('b', flow)))
    expect(screen.queryByRole('dialog')).toBeNull()
    view = 'doc-plan'
    await act(async () => rerender(steps('c', flow)))
    expect(await screen.findByRole('dialog', { name: /Plan/ })).toBeTruthy()
  })

  it('the steps show as six named segments on top of the panel', async () => {
    const user = await boot({ stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 3, total: 7, firstOpen: 'T4' } })
    const group = await screen.findByRole('group', { name: 'Pasos de Libretto' })

    // On top of the panel, over what the chosen tab shows; none in the centre.
    const panel = document.querySelector('.col.right')!
    expect(panel.querySelector('h2')!.textContent).toBe('Flujo de Libretto')
    await user.click(within(panel as HTMLElement).getByRole('tab', { name: 'Actividad' }))
    expect(panel.querySelector('h2')!.textContent).toBe('Actividad')
    await user.click(within(panel as HTMLElement).getByRole('tab', { name: 'Libretto' }))
    expect(panel.contains(group)).toBe(true)
    expect(document.querySelector('main .seg6')).toBeNull()
    expect(group.compareDocumentPosition(within(panel as HTMLElement).getByRole('tabpanel')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Six named segments: done full, the current one filled closed/total with the count after its name, pending empty.
    const segs = Array.from(group.querySelectorAll('.stp'))
    expect(segs.map(text)).toEqual(['Entrada hecho', 'Spec hecho', 'Plan hecho', 'Construir ahora', 'Revisar pendiente', 'Aterrizar pendiente'])
    const fill = segs.map((s) => parseFloat((s.querySelector('.stp-bar b') as HTMLElement).style.width))
    expect(fill.map((n) => Math.round(n))).toEqual([100, 100, 100, 43, 0, 0])
    expect(segs.map((s) => s.getAttribute('aria-current'))).toEqual([null, null, null, 'step', null, null])
    expect(segs.map((s) => s.className)).toEqual(['stp d', 'stp d', 'stp d', 'stp c', 'stp p', 'stp p'])

    expect(text(group.querySelector('.stp-line b')!)).toBe('Construir 3/7')
    expect(text(group.querySelector('.stp-line small')!)).toBe('paso 4 de 6')

    // Spec and Plan are buttons as F13 makes them, and open the document; the others are not.
    expect(Array.from(group.querySelectorAll('button')).map(text)).toEqual(['Spec', 'Plan'])
    expect(Array.from(group.querySelectorAll('button')).map((b) => [b.className, b.title])).toEqual(Array(2).fill(['dk', 'Ver y editar lo que ha escrito Claude']))
    await user.click(within(group).getByRole('button', { name: 'Plan' }))
    // Outside the panel, which a narrow window hides with all it holds.
    expect((await screen.findByRole('dialog', { name: /Plan/ })).closest('.col.right')).toBeNull()
    await user.keyboard('{Escape}')

    cleanup()

    // The count belongs to Build, and only with boxes to count.
    const line = async (flow: FlowStage): Promise<string | undefined> => {
      await boot(flow)
      const b = (await screen.findByRole('group', { name: 'Pasos de Libretto' })).querySelector('.stp-line b')
      cleanup()
      return b ? text(b) : undefined
    }
    const checklist = { file: 'proposal.md', closed: 0, total: 0 }
    expect(await line({ stage: 'spec', change: 'add-x', others: [], checklist: { ...checklist, total: 7 } })).toBe('Spec')
    expect(await line({ stage: 'build', change: 'add-x', others: [], checklist })).toBe('Construir')
    expect(await line({ stage: 'build', change: 'add-x', others: [] })).toBe('Construir')
    for (const [stage, says] of [['intake', 'Entrada'], ['plan', 'Plan'], ['done', 'Revisar'], ['landed', 'Aterrizar']] as const) expect(await line({ stage, change: 'add-x', others: [] })).toBe(says)
    expect(await line({ stage: 'no-libretto', change: 'add-x', others: [] })).toBeUndefined()

    // Spec reached, Plan not yet: one button. Without a change, or without Libretto, no steps at all.
    await boot({ stage: 'spec', change: 'add-x', others: [] })
    expect(Array.from((await screen.findByRole('group', { name: 'Pasos de Libretto' })).querySelectorAll('button')).map(text)).toEqual(['Spec'])
    cleanup()
    await boot({ stage: 'intake', others: [] })
    await screen.findByRole('heading', { name: 'PF-1' })
    expect(screen.queryByRole('group', { name: 'Pasos de Libretto' })).toBeNull()
    cleanup()
    await boot({ stage: 'no-libretto', others: [] })
    await screen.findByText('Libretto aún no ha empezado en este trabajo: aquí saldrán sus pasos.')
    expect(screen.queryByRole('group', { name: 'Pasos de Libretto' })).toBeNull()
  })

  it('other changes lead to Libretto', async () => {
    const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
    const repo = (id: string) => ({ id, path: `/r/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })
    const open = async (others: string[]) => {
      mockApi(
        {
          repos: [repo('web'), repo('api')],
          workspaces: [{ ...workspace('aaaaaaa1', 'PF-1', false), repoId: 'api' }],
          states: { aaaaaaa1: 'working' },
          flow: { stage: 'plan', change: 'add-x', others },
          libretto: { web: { none: true }, api: { queued: [], inFlight: [] } }
        },
        stored
      )
      const user = userEvent.setup()
      render(createElement(App))
      await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
      await screen.findByRole('group', { name: 'Pasos de Libretto' })
      return user
    }

    // Its count, no names, and a button that stores the repo and opens the screen.
    const user = await open(['fix-cart-rounding', 'tidy-css'])
    expect(await screen.findByText('2 cambios más en este repo')).toBeTruthy()
    expect(screen.queryByText('fix-cart-rounding')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Ver en Libretto' }))
    expect(stored.librettoRepo).toBe('api')
    expect(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Libretto/ }).getAttribute('aria-current')).toBe('page')
    cleanup()

    // One other change reads in the singular.
    await open(['tidy-css'])
    expect(await screen.findByText('1 cambio más en este repo')).toBeTruthy()
    cleanup()

    // Nothing else to show: neither the line nor the button.
    await open([])
    expect(screen.queryByText(/cambios más en este repo/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ver en Libretto' })).toBeNull()
  })

  it('the documents read as buttons next to the change', async () => {
    // Spec reached, Plan not yet: only Spec, in the steps above the work.
    const early = await boot({ stage: 'spec', change: 'add-x', others: [] })
    const steps = await screen.findByRole('group', { name: 'Pasos de Libretto' })
    expect(Array.from(steps.querySelectorAll('button')).map(text)).toEqual(['Spec'])
    // The panel names the change and carries no document buttons of its own: only «Copiar informe» (W1042).
    expect(Array.from(screen.getByText('add-x').closest('.fmeta')!.querySelectorAll('button')).map(text)).toEqual(['Copiar informe'])
    await early.click(within(steps).getByRole('button', { name: 'Spec' }))
    expect(await screen.findByRole('dialog', { name: /Spec/ })).toBeTruthy()
    cleanup()

    // From Plan on, both, with the document icon; they open the same documents.
    const user = await boot({ stage: 'plan', change: 'add-x', others: [] })
    const both = await screen.findByRole('group', { name: 'Pasos de Libretto' })
    expect(Array.from(both.querySelectorAll('button')).map(text)).toEqual(['Spec', 'Plan'])
    for (const b of both.querySelectorAll('button')) expect(b.querySelector('.icon')).not.toBeNull()
    await user.click(within(both).getByRole('button', { name: 'Plan' }))
    expect(await screen.findByRole('dialog', { name: /Plan/ })).toBeTruthy()
  })
})
