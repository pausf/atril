// @vitest-environment jsdom
import { createElement } from 'react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Workspace } from './Workspace'
import { mockApi, workspace } from '../mockApi'
import { menuTemplate } from '../../main/menu'

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    open(): void {}
    loadAddon(): void {}
    write(): void {}
    dispose(): void {}
  }
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))

afterEach(cleanup)

describe('Workspace header', () => {
  it('a work says which ignored files it carried and which failed', async () => {
    mockApi()
    const ws = {
      ...workspace('c1', 'feat/carry', false),
      carried: {
        copied: ['.env', 'web/config.local'],
        failed: [
          { file: 'a.local', why: 'missing' as const },
          { file: 'b', why: 'not-a-file' as const },
          { file: 'c', why: 'outside' as const },
          { file: 'd', why: 'exists' as const },
          { file: 'e', why: 'not-ignored' as const },
          { file: 'f', why: 'failed' as const }
        ]
      }
    }
    const { container, rerender } = render(createElement(Workspace, { ws, flow: null }))
    expect(await screen.findByText('Copiados: .env, web/config.local')).toBeTruthy()
    expect(
      screen.getByText(
        'No copiados: a.local (no encontrado), b (no es un archivo normal), c (fuera del repo), d (ya estaba), e (git no lo ignora), f (no se ha podido copiar)'
      )
    ).toBeTruthy()

    // Only failures: no «Copiados» line. Only copies: no «No copiados» line.
    rerender(createElement(Workspace, { ws: { ...ws, carried: { copied: [], failed: [{ file: '.env', why: 'missing' as const }] } }, flow: null }))
    expect(screen.queryByText(/^Copiados:/)).toBeNull()
    expect(screen.getByText('No copiados: .env (no encontrado)')).toBeTruthy()
    rerender(createElement(Workspace, { ws: { ...ws, carried: { copied: ['.env'], failed: [] } }, flow: null }))
    expect(screen.getByText('Copiados: .env')).toBeTruthy()
    expect(screen.queryByText(/^No copiados:/)).toBeNull()

    // A work without `carried` shows neither line.
    rerender(createElement(Workspace, { ws: workspace('c2', 'feat/plain', false), flow: null }))
    expect(container.querySelector('.carried')).toBeNull()
    expect(screen.queryByText(/Copiados:/)).toBeNull()
  })
})

describe('shortcuts line', () => {
  it('the line under the terminal lists only real shortcuts', () => {
    mockApi()
    const ws = workspace('c1', 'feat/keys', false)
    const { container, rerender } = render(createElement(Workspace, { ws, flow: null }))
    const line = container.querySelector<HTMLElement>('.kbd-line')!
    const text = '⌘1…9 ir a un trabajo · ⌘⇧E ampliar el código · ⌘J panel de Libretto · ⌘L barra lateral · ⌘K buscar · ⌘⇧F modo foco'
    expect(line.textContent).toBe(text)
    expect(line.title).toBe(text)
    // Under the composer.
    const composer = screen.getByRole('textbox', { name: 'Escribe al agente' })
    expect(composer.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Every key it shows is an accelerator of the «Trabajo» menu.
    const keys = Array.from(line.querySelectorAll('kbd')).map((k) => k.textContent!)
    expect(keys).toEqual(['⌘1…9', '⌘⇧E', '⌘J', '⌘L', '⌘K', '⌘⇧F'])
    const work = menuTemplate({ selected: 'c1', count: 9, nextEnabled: false, focusOn: false, focusAvailable: true, overviewAvailable: true, send: () => undefined }).find((m) => m.label === 'Trabajo')!
    const accels = new Set((work.submenu as Array<{ accelerator?: string }>).map((i) => i.accelerator).filter(Boolean))
    const asAccel = (k: string) => `CmdOrCtrl+${k.includes('⇧') ? 'Shift+' : ''}${k.replace(/[⌘⇧]/g, '')}`
    for (const k of keys) {
      const each = k === '⌘1…9' ? Array.from({ length: 9 }, (_, i) => `CmdOrCtrl+${i + 1}`) : [asAccel(k)]
      for (const a of each) expect(accels, `${k} → ${a}`).toContain(a)
    }

    // Each shortcut is a nowrap span with its key; the line wraps between them and never ends in an ellipsis.
    const items = Array.from(line.querySelectorAll(':scope > .kbd-i'))
    expect(items.map((i) => i.querySelector('kbd')?.textContent)).toEqual(keys)
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
    const rule = /\.kbd-line\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).not.toMatch(/nowrap|ellipsis/)
    expect(/\.kbd-i\s*\{([^}]*)\}/.exec(css)?.[1] ?? '').toMatch(/white-space:\s*nowrap/)

    // Not while the code is enlarged, nor with no work selected.
    rerender(createElement(Workspace, { ws, flow: null, big: createElement('div') }))
    expect(container.querySelector('.kbd-line')).toBeNull()
    rerender(createElement(Workspace, { ws: undefined, flow: null }))
    expect(container.querySelector('.kbd-line')).toBeNull()
  })
})
