// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentState, FlowDocs, FlowStage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { turn } from '../../../test/wait'

const PROPOSAL = '# add-x\n\n## Outcomes\n- a\n\n## Verification criteria\n- **X1** shall\n\n## Approach\nplan v1\n'
const docs = (proposal = PROPOSAL): FlowDocs => ({
  change: 'add-x',
  files: [
    { name: 'proposal.md', text: proposal, mtimeMs: 1 },
    { name: 'spec-other.md', text: '# other\n', mtimeMs: 1 }
  ]
})
const plan: FlowStage = { stage: 'plan', change: 'add-x', others: [] }

async function boot(o: { state?: AgentState; docs?: FlowDocs; flow?: FlowStage; auto?: boolean } = {}) {
  const api = mockApi({
    workspaces: [{ ...workspace('aaaaaaa1', 'PF-1', false), ...(o.auto && { auto: true }) }],
    states: { aaaaaaa1: o.state ?? 'needs-you' },
    flow: o.flow ?? plan,
    docs: o.docs ?? docs()
  })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return { api, user }
}
const editor = (): HTMLTextAreaElement => screen.getByLabelText('Contenido del archivo') as HTMLTextAreaElement

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('flow documents', () => {
  it('stage opens what the agent wrote', async () => {
    const { user } = await boot()
    // Plan stage: Spec and Plan are reachable; Construir and the checklist are not yet.
    expect(screen.queryByRole('button', { name: /^Construir/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Ver checklist/ })).toBeNull()

    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    const dialog = await screen.findByRole('dialog', { name: /Plan/ })
    expect(within(dialog).queryByRole('tab', { name: /spec-other/ })).toBeNull()
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await vi.waitFor(() => expect(editor().selectionStart).toBe(PROPOSAL.indexOf('## Approach')))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()

    // Spec: one tab per file, the cursor at the first section.
    await user.click(screen.getByRole('button', { name: /^Spec/ }))
    const spec = await screen.findByRole('dialog', { name: /Spec/ })
    await vi.waitFor(() => expect(editor().selectionStart).toBe(PROPOSAL.indexOf('## Outcomes')))
    await user.click(within(spec).getByRole('tab', { name: /spec-other\.md/ }))
    expect(editor().value).toBe('# other\n')
  })

  it('document view follows the file live', async () => {
    const { api, user } = await boot()
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))

    // The agent rewrites the plan; the stage does not change.
    vi.mocked(api.flowApi.docs).mockResolvedValue(docs(PROPOSAL.replace('plan v1', 'plan v2')))
    act(() => api.pushFlow('aaaaaaa1', plan))
    await vi.waitFor(() => expect(editor().value).toContain('plan v2'))

    // With unsaved edits, a write from the agent never replaces the person's text.
    await user.type(editor(), ' mío')
    vi.mocked(api.flowApi.docs).mockResolvedValue(docs(PROPOSAL.replace('plan v1', 'plan v3')))
    act(() => api.pushFlow('aaaaaaa1', plan))
    await act(turn)
    expect(editor().value).toContain('plan v2')
    expect(editor().value).toContain(' mío')
  })

  it("a done agent's document is editable", async () => {
    const { user } = await boot({ state: 'done' })
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().readOnly).toBe(false))
    expect(screen.getByText('✎ editable · Claude ha terminado')).toBeTruthy()
  })

  it('edit only while the agent waits', async () => {
    const working = await boot({ state: 'working' })
    await working.user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().readOnly).toBe(true))
    expect(screen.getByText(/solo lectura · Claude está escribiendo/)).toBeTruthy()
    cleanup()

    const { api, user } = await boot({ state: 'needs-you' })
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    expect(editor().readOnly).toBe(false)
    await user.type(editor(), 'X')
    expect(screen.getByRole('tab', { name: /proposal\.md.*sin guardar/ })).toBeTruthy()

    // A refused save keeps the text and says why.
    vi.mocked(api.flowApi.save).mockResolvedValueOnce({ error: 'Claude está escribiendo: no se ha guardado' })
    await user.keyboard('{Meta>}s{/Meta}')
    expect(await screen.findByText('Claude está escribiendo: no se ha guardado')).toBeTruthy()
    expect(editor().value).toContain('X')

    await user.click(screen.getByRole('button', { name: /Guardar/ }))
    await vi.waitFor(() => expect(api.flowApi.save).toHaveBeenCalledTimes(2))
    expect(vi.mocked(api.flowApi.save).mock.calls.at(-1)).toEqual(['aaaaaaa1', 'add-x', 'proposal.md', editor().value, 1])
    await vi.waitFor(() => expect(screen.queryByRole('tab', { name: /sin guardar/ })).toBeNull())
  })

  it('automatic documents are read-only', async () => {
    // Waiting for the person, and still read-only: F15's exception.
    const { user } = await boot({ state: 'needs-you', auto: true })
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    expect(editor().readOnly).toBe(true)
    expect(screen.getByText('🔒 solo lectura · modo automático')).toBeTruthy()
    expect(screen.queryByText(/Claude está escribiendo/)).toBeNull()
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true)
    cleanup()

    // The same state in a manual workspace stays editable.
    const manual = await boot({ state: 'needs-you' })
    await manual.user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    expect(editor().readOnly).toBe(false)
  })

  it('markdown renders as text only', async () => {
    const hostile = '# t\n- <script>alert(1)</script>\n- **<img src=x onerror=alert(1)>**\n```\n<b>x</b>\n```\n## Approach\n'
    const { user } = await boot({ docs: docs(hostile) })
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    const dialog = await screen.findByRole('dialog', { name: /Plan/ })
    await vi.waitFor(() => expect(dialog.textContent).toContain('<script>alert(1)</script>'))
    expect(dialog.querySelector('script, img, b')).toBeNull()
  })

  it('the modal holds the keyboard before its documents arrive', async () => {
    const { api, user } = await boot()
    vi.mocked(api.flowApi.docs).mockReturnValue(new Promise(() => undefined))
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    const dialog = await screen.findByRole('dialog', { name: /Plan/ })
    expect(dialog.contains(document.activeElement)).toBe(true)
    // Tab never leaves the modal.
    for (let i = 0; i < 6; i++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a file changed on disk is never overwritten', async () => {
    const CHANGED = 'El archivo ha cambiado en el disco mientras editabas.'
    // On save: main answers conflict.
    const { api, user } = await boot()
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await user.type(editor(), ' mío')
    vi.mocked(api.flowApi.save).mockResolvedValueOnce({ conflict: true })
    await user.keyboard('{Meta>}s{/Meta}')
    const problem = await screen.findByRole('alert')
    expect(within(problem).getByText(CHANGED)).toBeTruthy()
    expect(within(problem).getByText('Guardar ahora pisaría esa versión, así que no se guarda hasta que elijas. Tu texto sigue aquí.')).toBeTruthy()
    expect(within(problem).getByRole('button', { name: 'Copiar mi texto' })).toBeTruthy()
    expect(within(problem).getByRole('button', { name: 'Volver a cargar' })).toBeTruthy()
    expect(within(problem).queryByText('Ver detalle')).toBeNull()
    expect(editor().value).toBe(PROPOSAL + ' mío')
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true)
    await user.keyboard('{Meta>}s{/Meta}')
    expect(api.flowApi.save).toHaveBeenCalledTimes(1)
    cleanup()

    // Before saving: the documents reload with another mtime under an unsaved draft.
    const live = await boot()
    await live.user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await live.user.type(editor(), ' mío')
    const disk = docs(PROPOSAL.replace('plan v1', 'plan v2'))
    disk.files[0]!.mtimeMs = 5
    vi.mocked(live.api.flowApi.docs).mockResolvedValue(disk)
    act(() => live.api.pushFlow('aaaaaaa1', plan))
    expect(await screen.findByText(CHANGED)).toBeTruthy()
    expect(editor().value).toBe(PROPOSAL + ' mío')
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true)
    await live.user.keyboard('{Meta>}s{/Meta}')
    expect(live.api.flowApi.save).not.toHaveBeenCalled()
  })

  it('copy my text keeps the conflict open', async () => {
    const { api, user } = await boot()
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await user.type(editor(), ' mío')
    vi.mocked(api.flowApi.save).mockResolvedValueOnce({ conflict: true })
    await user.keyboard('{Meta>}s{/Meta}')
    await user.click(await screen.findByRole('button', { name: 'Copiar mi texto' }))
    expect(await navigator.clipboard.readText()).toBe(PROPOSAL + ' mío')
    expect(await screen.findByRole('button', { name: 'Copiado' })).toBeTruthy()
    expect(screen.getByText('El archivo ha cambiado en el disco mientras editabas.')).toBeTruthy()
    expect(editor().value).toBe(PROPOSAL + ' mío')

    // A reload ends it; the next conflict offers the copy again.
    await user.click(screen.getByRole('button', { name: 'Volver a cargar' }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await user.type(editor(), ' otra')
    vi.mocked(api.flowApi.save).mockResolvedValueOnce({ conflict: true })
    await user.keyboard('{Meta>}s{/Meta}')
    expect(await screen.findByRole('button', { name: 'Copiar mi texto' })).toBeTruthy()
  })

  it('reload shows the file on disk', async () => {
    const { api, user } = await boot()
    await user.click(await screen.findByRole('button', { name: /^Plan/ }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    await user.type(editor(), ' mío')
    vi.mocked(api.flowApi.save).mockResolvedValueOnce({ conflict: true })
    await user.keyboard('{Meta>}s{/Meta}')
    const disk = docs(PROPOSAL.replace('plan v1', 'plan v2'))
    disk.files[0]!.mtimeMs = 7
    vi.mocked(api.flowApi.docs).mockResolvedValue(disk)
    await user.click(await screen.findByRole('button', { name: 'Volver a cargar' }))
    await vi.waitFor(() => expect(editor().value).toBe(disk.files[0]!.text))
    expect(screen.queryByText('El archivo ha cambiado en el disco mientras editabas.')).toBeNull()
    expect(screen.queryByRole('tab', { name: /sin guardar/ })).toBeNull()

    await user.type(editor(), 'Y')
    await user.keyboard('{Meta>}s{/Meta}')
    await vi.waitFor(() => expect(api.flowApi.save).toHaveBeenCalledTimes(2))
    expect(vi.mocked(api.flowApi.save).mock.calls.at(-1)).toEqual(['aaaaaaa1', 'add-x', 'proposal.md', disk.files[0]!.text + 'Y', 7])
  })

  it('a file deleted on disk keeps the text', async () => {
    const { api, user } = await boot()
    await user.click(await screen.findByRole('button', { name: /^Spec/ }))
    const dialog = await screen.findByRole('dialog', { name: /Spec/ })
    await user.click(await within(dialog).findByRole('tab', { name: /spec-other\.md/ }))
    await user.type(editor(), 'mío')
    const gone = docs()
    gone.files = gone.files.filter((f) => f.name === 'proposal.md')
    vi.mocked(api.flowApi.docs).mockResolvedValue(gone)
    act(() => api.pushFlow('aaaaaaa1', plan))
    expect(await screen.findByText('El archivo ha cambiado en el disco mientras editabas.')).toBeTruthy()
    expect(editor().value).toBe('# other\nmío')
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Volver a cargar' }))
    await vi.waitFor(() => expect(editor().value).toBe(PROPOSAL))
    expect(screen.queryByText('El archivo ha cambiado en el disco mientras editabas.')).toBeNull()

    // The whole change gone: the text stays too.
    await user.type(editor(), ' mío')
    vi.mocked(api.flowApi.docs).mockResolvedValue(null)
    act(() => api.pushFlow('aaaaaaa1', plan))
    expect(await screen.findByText('El archivo ha cambiado en el disco mientras editabas.')).toBeTruthy()
    expect(editor().value).toBe(PROPOSAL + ' mío')
    expect(api.flowApi.save).not.toHaveBeenCalled()
  })
})
