// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowBoxes, FlowStage, NewTests } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', async () => {
  const { createElement } = await import('react')
  return { Terminal: () => createElement('div', { className: 'xterm-host' }, createElement('textarea', { className: 'xterm-helper-textarea', 'aria-label': 'Terminal' })) }
})

const stage = (s: FlowStage['stage'], withBoxes = true): FlowStage => ({
  stage: s,
  change: 'add-x',
  others: [],
  ...(withBoxes && { checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'T1' } })
})
const BOXES: FlowBoxes = { total: 3, boxes: [{ index: 0, text: 'the main part', state: 'current', files: [] }] }
const FILES: NewTests = {
  files: [
    { path: 'src/main/a.test.ts', seen: 'red-green' },
    { path: 'src/main/b.test.ts', seen: 'green' },
    { path: 'tests/test_c.py', seen: 'red' },
    { path: 'src/d.spec.tsx', seen: null }
  ]
}

async function boot(flow: FlowStage, tests: NewTests | null, boxes: FlowBoxes = BOXES) {
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)], states: { aaaaaaa1: 'working' }, flow, boxes, tests })
  const user = vi.isFakeTimers() ? userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) }) : userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return { api, user }
}

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('new tests', () => {
  it('new tests show a dot per verdict', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api } = await boot(stage('build'), FILES)
    const section = await screen.findByRole('region', { name: 'Pruebas nuevas' })
    // After the boxes.
    const boxes = screen.getByRole('list', { name: /casillas/i })
    expect(boxes.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const rows = within(section).getAllByRole('listitem')
    expect(rows.map((r) => r.querySelector('.rg-name')?.textContent)).toEqual(['a.test.ts', 'b.test.ts', 'test_c.py', 'd.spec.tsx'])
    expect(rows.map((r) => r.querySelector('.rg-name')?.getAttribute('title'))).toEqual(FILES.files.map((f) => f.path))
    const dot = (i: number) => rows[i]!.querySelector('.rg')
    expect(dot(0)?.className).toBe('rg both')
    expect(dot(0)?.getAttribute('aria-label')).toBe('Vista en rojo y luego en verde')
    expect(dot(1)?.className).toBe('rg green')
    expect(dot(1)?.getAttribute('aria-label')).toBe('Solo vista en verde')
    expect(dot(2)?.className).toBe('rg red')
    expect(dot(2)?.getAttribute('aria-label')).toBe('Vista en rojo, aún no en verde')
    expect(dot(3)).toBeNull()
    expect(rows[3]!.getAttribute('aria-label')).toBe('d.spec.tsx: aún no se ha ejecutado')

    // Asked again with each boxes answer, never while one is pending.
    const ask = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    const before = ask.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(ask.mock.calls.length).toBeGreaterThan(before)
    ask.mockImplementation(() => new Promise(() => {}))
    await act(() => vi.advanceTimersByTimeAsync(3000))
    const hung = ask.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(ask.mock.calls.length).toBe(hung)

    // Colours: tokens only, and --ok in every palette block beside --bad.
    const css = readFileSync(join(__dirname, '..', 'styles.css'), 'utf8')
    const rule = (sel: string): string => css.match(new RegExp(`\\n${sel.replace(/\./g, '\\.')}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
    expect(rule('.rg.green')).toMatch(/background:\s*var\(--ok\)/)
    expect(rule('.rg.red')).toMatch(/background:\s*var\(--bad\)/)
    expect(rule('.rg.both')).toMatch(/var\(--bad\) 50%, var\(--ok\) 50%/)
    expect((css.match(/\n\s+--ok:/g) ?? []).length).toBe((css.match(/\n\s+--bad:/g) ?? []).length)
    expect((css.match(/\n\s+--bad:/g) ?? []).length).toBe(14)
  })

  it('a read that fails keeps what was shown and is asked again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api } = await boot(stage('build'), FILES)
    await screen.findByRole('region', { name: 'Pruebas nuevas' })
    const boxes = api.flowApi.boxes as unknown as ReturnType<typeof vi.fn>
    const tests = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    tests.mockRejectedValue(new Error('too slow'))
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(tests.mock.calls.length).toBeGreaterThan(1)
    expect(within(screen.getByRole('region', { name: 'Pruebas nuevas' })).getAllByRole('listitem')).toHaveLength(4)

    boxes.mockRejectedValue(new Error('too slow'))
    const before = boxes.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(boxes.mock.calls.length).toBeGreaterThanOrEqual(before + 3)
    expect(screen.getByRole('list', { name: /casillas/i }).textContent).toContain('the main part')
  })

  it('a list on screen outlives an answer that git could not give', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api } = await boot(stage('build'), FILES)
    await screen.findByRole('region', { name: 'Pruebas nuevas' })
    const tests = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    tests.mockResolvedValue({ error: 'No he podido leer', detail: 'fatal' })
    const before = tests.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(tests.mock.calls.length).toBeGreaterThan(before)
    expect(within(screen.getByRole('region', { name: 'Pruebas nuevas' })).getAllByRole('listitem')).toHaveLength(4)
  })

  it('with no list on screen the problem says the latest failure', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api } = await boot(stage('build'), { error: 'No he podido leer', detail: 'one' })
    await screen.findByText('one')
    ;(api.flowApi.tests as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ error: 'No he podido leer', detail: 'two' })
    await act(() => vi.advanceTimersByTimeAsync(3000))
    await vi.waitFor(() => expect(screen.getByRole('alert').querySelector('code')!.textContent).toBe('two'))
  })

  it('there is no section without files, outside the flow or before construir', async () => {
    await boot(stage('build'), { files: [] })
    await screen.findByRole('list', { name: /casillas/i })
    expect(screen.queryByRole('region', { name: 'Pruebas nuevas' })).toBeNull()
    cleanup()

    await boot(stage('build'), null)
    await screen.findByRole('list', { name: /casillas/i })
    expect(screen.queryByRole('region', { name: 'Pruebas nuevas' })).toBeNull()
    cleanup()

    const { api } = await boot(stage('plan', false), FILES)
    await screen.findByText('add-x')
    expect(screen.queryByRole('region', { name: 'Pruebas nuevas' })).toBeNull()
    expect(api.flowApi.tests).not.toHaveBeenCalled()
    cleanup()

    // Terminado with no checklist still shows it.
    await boot(stage('done', false), FILES, { boxes: [], total: 0 })
    expect(await screen.findByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
    cleanup()

    await boot(stage('landed', false), FILES, { boxes: [], total: 0 })
    expect(await screen.findByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
  })

  it('a failed listing shows a problem that retries', async () => {
    const { api, user } = await boot(stage('build'), { error: 'No he podido leer las pruebas nuevas de este trabajo.', detail: 'fatal: bad revision' })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('No he podido leer las pruebas nuevas de este trabajo.')
    expect(alert.textContent).toContain('Sus puntos rojo y verde no se ven hasta que se lean.')
    expect(within(alert).getByText('Ver detalle')).toBeTruthy()
    expect(alert.querySelector('code')?.textContent).toBe('fatal: bad revision')

    const ask = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    ask.mockResolvedValueOnce(FILES)
    const before = ask.mock.calls.length
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(ask.mock.calls.length).toBe(before + 1)
    expect(await screen.findByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
    expect(screen.queryByText('No he podido leer las pruebas nuevas de este trabajo.')).toBeNull()

    // An error with a list on screen leaves it (W1126); an answer with no files takes it away.
    ask.mockResolvedValueOnce({ error: 'No he podido leer las pruebas nuevas de este trabajo.', detail: 'x' })
    const asked = ask.mock.calls.length
    await vi.waitFor(() => expect(ask.mock.calls.length).toBeGreaterThan(asked), { timeout: 4000 })
    expect(screen.queryByText('No he podido leer las pruebas nuevas de este trabajo.')).toBeNull()
    expect(screen.getByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
    ask.mockResolvedValueOnce({ files: [] })
    await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Pruebas nuevas' })).toBeNull(), { timeout: 4000 })
  })

  it('an error then a null answer leaves nothing, and a rejected ask is a problem', async () => {
    const { api, user } = await boot(stage('build'), { error: 'No he podido leer las pruebas nuevas de este trabajo.', detail: 'x' })
    const ask = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    await screen.findByRole('alert')
    ask.mockResolvedValueOnce(null)
    await user.click(screen.getByRole('button', { name: 'Volver a intentar' }))
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(screen.queryByRole('region', { name: 'Pruebas nuevas' })).toBeNull()

    // A rejected ask shows the same problem with the rejection as its detail, and its retry asks again.
    ask.mockRejectedValueOnce(new Error('workspaces.json is damaged'))
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(alert.textContent).toContain('No he podido leer las pruebas nuevas de este trabajo.')
    expect(alert.querySelector('code')?.textContent).toBe('workspaces.json is damaged')
    ask.mockResolvedValueOnce(FILES)
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(await screen.findByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
  })

  it('volver a intentar asks at once even while a poll ask is pending', async () => {
    const { api, user } = await boot(stage('build'), { error: 'No he podido leer las pruebas nuevas de este trabajo.', detail: 'x' })
    const ask = api.flowApi.tests as unknown as ReturnType<typeof vi.fn>
    const alert = await screen.findByRole('alert')
    // The next ask hangs (a poll's), then the press asks again and its answer shows.
    const asked = ask.mock.calls.length
    ask.mockImplementationOnce(() => new Promise(() => {}))
    await vi.waitFor(() => expect(ask.mock.calls.length).toBe(asked + 1), { timeout: 4000 })
    const before = ask.mock.calls.length
    ask.mockResolvedValueOnce(FILES)
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(ask.mock.calls.length).toBe(before + 1)
    expect(await screen.findByRole('region', { name: 'Pruebas nuevas' })).toBeTruthy()
  })
})
