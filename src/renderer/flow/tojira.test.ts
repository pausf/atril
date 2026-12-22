// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowStage, ToJiraResult } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

const flow = (change: string): FlowStage => ({ stage: 'construir', change, others: [] })
const panel = () => within(document.querySelector('.col.right') as HTMLElement)
const button = (key = 'WEB-1') => panel().queryByRole('button', { name: `Publicar en ${key}` }) as HTMLButtonElement | null

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('contract to Jira', () => {
  it('the panel publishes the contract on the task', async () => {
    mockApi({
      jira: { saved: false },
      workspaces: [
        { ...workspace('aaaaaaa1', 'PF-1', false), jiraKey: 'WEB-1' },
        { ...workspace('bbbbbbb2', 'PF-2', false), jiraKey: 'WEB-2' },
        workspace('ccccccc3', 'PF-3', false)
      ],
      states: { aaaaaaa1: 'working', bbbbbbb2: 'working', ccccccc3: 'working' },
      flows: { aaaaaaa1: flow('add-x'), bbbbbbb2: flow('add-y'), ccccccc3: flow('add-z') }
    })
    const waits: { yes: (a: ToJiraResult) => void; no: (e: Error) => void }[] = []
    const toJira = vi.fn<(id: string) => Promise<ToJiraResult>>(() => new Promise<ToJiraResult>((yes, no) => void waits.push({ yes, no })))
    window.atril.flow.toJira = toJira
    const answer = (a: ToJiraResult) => act(async () => waits.shift()!.yes(a))
    const user = userEvent.setup()
    const pick = async (name: string) => user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }))
    render(createElement(App))
    await screen.findAllByText('PF-1')

    // No task, no button.
    await pick('PF-3')
    await panel().findByText('add-z')
    expect(panel().queryByRole('button', { name: /^Publicar en/ })).toBeNull()

    await pick('PF-1')
    await panel().findByText('add-x')
    const names = panel().getAllByRole('button').map((b) => b.textContent)
    expect(names.indexOf('Publicar en WEB-1')).toBe(names.indexOf('Copiar informe') + 1)
    await user.click(button()!)
    expect(button()!.disabled).toBe(true)
    await user.click(button()!)
    expect(toJira.mock.calls).toEqual([['aaaaaaa1']])
    await answer({ key: 'WEB-1' })
    expect(panel().getByRole('status').textContent).toBe('Publicado')
    expect(button()!.disabled).toBe(false)

    // Refused: what it stops, the detail folded and the fix.
    await user.click(button()!)
    expect(panel().queryByText('Publicado')).toBeNull()
    await answer({ error: 'Jira no responde.', detail: 'HTTP 503', fix: 'retry' })
    const alert = () => within(panel().getByRole('alert'))
    alert().getByText('Jira no responde.')
    alert().getByText('El contrato no ha llegado a Jira.')
    expect(alert().getByText('HTTP 503').closest('details')!.open).toBe(false)
    await user.click(alert().getByRole('button', { name: 'Volver a comprobar' }))
    expect(toJira).toHaveBeenCalledTimes(3)
    await answer({ error: 'Este trabajo no tiene tarea de Jira.' })
    expect(alert().queryByRole('button')).toBeNull()
    expect(alert().queryByText('Ver detalle')).toBeNull()

    // A rejected call.
    await user.click(button()!)
    await act(async () => waits.shift()!.no(new Error('boom')))
    alert().getByText('No he podido publicar el contrato.')
    alert().getByText('boom')
    alert().getByRole('button', { name: 'Volver a comprobar' })

    // The answer of a work no longer selected is dropped.
    await user.click(button()!)
    await pick('PF-2')
    await panel().findByText('add-y')
    expect(button('WEB-2')!.disabled).toBe(false)
    await user.click(button('WEB-2')!)
    await answer({ key: 'WEB-1' })
    expect(panel().queryByText('Publicado')).toBeNull()
    expect(button('WEB-2')!.disabled).toBe(true)
    await answer({ key: 'WEB-2' })
    panel().getByText('Publicado')

    // The report beside it: a problem with nothing more to say has nothing to unfold.
    window.atril.flow.report = async () => ({ error: 'No he podido copiar el informe.' })
    await user.click(panel().getByRole('button', { name: 'Copiar informe' }))
    await panel().findByText('No he podido copiar el informe.')
    expect(panel().queryByText('Ver detalle')).toBeNull()
    await pick('PF-1')
    await pick('PF-2')
    await panel().findByText('add-y')

    // Not connected: Settings.
    await user.click(button('WEB-2')!)
    await answer({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
    await user.click(alert().getByRole('button', { name: 'Abrir Ajustes' }))
    await screen.findByRole('heading', { name: 'Ajustes' })
    await screen.findByPlaceholderText('https://tuempresa.atlassian.net')

    // jsdom lays nothing out: the rule that keeps the change's name readable is read from the styles.
    const css = readFileSync(join(process.cwd(), 'src/renderer/styles.css'), 'utf8')
    expect(css).toMatch(/\.crow:has\(\.report-copy\) \{\s*flex-wrap: wrap;/)
    expect(css).toMatch(/\.crow:has\(\.report-copy\) \.cname \{\s*flex: 1 0 60%;/)
  })
})
