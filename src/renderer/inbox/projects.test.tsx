// @vitest-environment jsdom
import { useState } from 'react'
import { act, cleanup, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { InboxResult, JiraIssue, PlaceResult, RepoView } from '../../preload/api'
import { App } from '../App'
import { issue as mockIssue, mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Inbox, useInbox } from './Inbox'

afterEach(cleanup)

const repo = (id: string): RepoView => ({ id, path: `/r/${id}`, mode: 'worktree', reason: '', health: 'ok' })
const task = (key: string, repoId?: string, more: Partial<JiraIssue> = {}): JiraIssue => {
  const i = { ...mockIssue(key, 'todo'), ...more }
  if (repoId) i.repoId = repoId
  else delete i.repoId
  return i
}
const list = (issues: JiraIssue[]): InboxResult => ({
  issues,
  groups: [
    { id: 'todo', title: 'Por empezar', folded: false, keys: issues.filter((i) => i.group === 'todo').map((i) => i.key) },
    { id: 'doing', title: 'En curso', folded: false, keys: issues.filter((i) => i.group === 'doing').map((i) => i.key) }
  ]
})
const row = (key: string) => screen.getByText(key).closest<HTMLElement>('.task')!
const select = (key: string) => within(row(key)).getByRole<HTMLSelectElement>('combobox', { name: `Proyecto de ${key}` })
const start = (key: string) => within(row(key)).getByRole<HTMLButtonElement>('button', { name: `Empezar ${key}` })

function show(issues: JiraIssue[]) {
  const api = mockApi()
  const place = vi.spyOn(api.jira, 'place')
  const reveal = vi.spyOn(window.atril, 'revealState').mockResolvedValue(true)
  const onOpenProject = vi.fn()
  const onStart = vi.fn()
  let read: (r: InboxResult) => void = () => {}
  const Screen = () => {
    const [result, setResult] = useState(list(issues))
    read = setResult
    return (
      <Inbox
        inbox={{ result, issues: 'issues' in result ? result.issues : [], loading: false, refresh: async () => {}, show: setResult }}
        repos={[repo('shop'), repo('api'), { ...repo('old'), health: 'missing' }, { ...repo('plain'), health: 'not-git' }]}
        works={[workspace('w1', 'PF-9'), { ...workspace('w2', 'PF-8'), merged: true }]}
        states={{ w1: 'needs-you' }}
        onStart={onStart}
        onOpenWorkspace={() => {}}
        onNewTask={() => {}}
        onOpenProject={onOpenProject}
      />
    )
  }
  render(<Screen />)
  return { place, reveal, onOpenProject, onStart, read: (r: InboxResult) => act(() => read(r)), user: userEvent.setup() }
}

it('each row says its project or asks for it', async () => {
  const { onStart, user } = show([
    task('PF-1', undefined, { components: ['cart', 'pay'] }),
    task('PF-2', 'shop', { components: ['cart', 'pay'] }),
    task('PF-9', 'api', { workspaceId: 'w1', group: 'doing' }),
    task('PF-8', 'api', { workspaceId: 'w2', group: 'doing' }),
    task('PF-7', 'api', { workspaceId: 'w-gone', group: 'doing' }),
    task('PF-6', 'api', { type: 'Bug' })
  ])
  expect(Array.from(select('PF-1').options, (o) => o.text)).toEqual(['¿De qué proyecto es?', 'shop', 'api', 'old · carpeta no encontrada', 'plain · no es un repo git', 'Abrir otro proyecto…'])
  expect(Array.from(select('PF-1').options, (o) => o.disabled)).toEqual([false, false, false, true, true, false])
  expect([select('PF-1').value, select('PF-1').title]).toEqual(['', ''])
  expect([select('PF-1'), select('PF-6')].map((s) => [s.className, s.value])).toEqual([
    ['task-proj ask', ''],
    ['task-proj', 'api']
  ])
  expect([row('PF-6'), row('PF-1')].map((r) => r.querySelector('.tag')!.className)).toEqual(['tag bug', 'tag'])
  expect([start('PF-1').disabled, start('PF-1').title]).toEqual([true, 'Elige antes el proyecto'])

  expect(Array.from(select('PF-2').options, (o) => o.text)).toEqual(['shop', 'api', 'old · carpeta no encontrada', 'plain · no es un repo git', 'Abrir otro proyecto…'])
  expect([select('PF-2').value, select('PF-2').title]).toEqual(['shop', 'Las tareas de PF · cart van a este proyecto. Cámbialo si esta no.'])
  expect([start('PF-2').disabled, start('PF-2').title]).toEqual([false, 'Lo que empieces sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar'])
  await user.click(start('PF-2'))
  expect(onStart).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-2' }), false)

  // With a work: where it is and how it goes, nothing to choose.
  expect(within(row('PF-9')).queryByRole('combobox')).toBeNull()
  expect(row('PF-9').querySelector('.about')!.textContent).toContain('api te necesita')
  expect(row('PF-8').querySelector('.about')!.textContent).toMatch(/api Fusionad/)
  expect(row('PF-7').querySelector('.state')).toBeNull()
})

it('choosing a project says what it placed', async () => {
  const cart = { components: ['cart'] }
  const { place, reveal, onOpenProject, user } = show([task('PF-1', undefined, cart), task('PF-2', undefined, cart), task('PF-3', undefined, cart), task('PF-4', 'api')])
  const answers = (...r: PlaceResult[]): void => r.forEach((x) => void place.mockResolvedValueOnce(x))
  answers(
    { list: list([task('PF-1', 'shop', cart), task('PF-2', 'shop', cart), task('PF-3', 'shop', cart), task('PF-4', 'api')]) },
    { list: list([task('PF-1', 'api', cart), task('PF-2', 'shop', cart), task('PF-3', undefined, cart), task('PF-4', 'api')]) },
    { list: list([task('PF-1', 'api', cart), task('PF-2', 'shop', cart), task('PF-3', 'shop', cart), task('PF-4', 'api')]) }
  )
  await user.selectOptions(select('PF-1'), 'shop')
  expect(place).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'PF-1', components: ['cart'] }), 'shop')
  expect(screen.getByRole('status').textContent).toBe('Las tareas de PF · cart irán a shop. También he colocado 2 más.')
  expect(select('PF-3').value).toBe('shop')
  await user.selectOptions(select('PF-1'), 'api')
  expect(screen.getByRole('status').textContent).toBe('Solo PF-1 pasa a api.')

  // One more, and by the dialog that opens a project.
  await user.selectOptions(select('PF-3'), 'Abrir otro proyecto…')
  expect(place).toHaveBeenCalledTimes(2)
  await vi.waitFor(() => expect(onOpenProject).toHaveBeenCalledTimes(1))
  onOpenProject.mock.calls[0]![0]('shop')
  expect(await screen.findByText('Las tareas de PF · cart irán a shop.')).toBeTruthy()
  expect(place).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'PF-3' }), 'shop')

  // Refused, damaged file, no answer: said, and the task stays where it was.
  answers({ error: 'No hay ningún repo «api»' }, { error: 'repos.json está dañado', detail: 'línea 1', fix: 'reveal', file: 'repos' })
  await user.selectOptions(select('PF-3'), 'api')
  expect(screen.getByRole('alert').textContent).toContain('No hay ningún repo «api»')
  expect(screen.queryByRole('status')).toBeNull()
  expect(within(screen.getByRole('alert')).queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
  expect(screen.getByRole('alert').querySelector('details')).toBeNull()
  expect(select('PF-3').value).toBe('shop')
  await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Cerrar aviso' }))
  expect(screen.queryByRole('alert')).toBeNull()
  await user.selectOptions(select('PF-3'), 'api')
  await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Mostrar en Finder' }))
  expect(reveal).toHaveBeenCalledWith('repos')
  place.mockRejectedValueOnce(new Error('gone'))
  await user.selectOptions(select('PF-3'), 'api')
  expect(screen.getByRole('alert').textContent).toContain('Atril no ha podido guardar el proyecto de PF-3.')
  expect(screen.getByRole('alert').querySelector('code')!.textContent).toBe('gone')
  answers({ list: list([task('PF-3', 'api', cart)]) })
  await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
  expect(screen.getByRole('status').textContent).toBe('Solo PF-3 pasa a api.')
})

it('what the last choice said goes with the next one, and one other placed is counted', async () => {
  const { place, user } = show([task('PF-1'), task('PF-2'), task('WEB-1', undefined, { project: 'WEB' })])
  place.mockResolvedValueOnce({ list: list([task('PF-1', 'shop'), task('PF-2', 'shop'), task('WEB-1')]) })
  await user.selectOptions(select('PF-1'), 'shop')
  expect(screen.getByRole('status').textContent).toBe('Las tareas de PF irán a shop. También he colocado 1 más.')
  place.mockReturnValueOnce(new Promise(() => {}))
  await user.selectOptions(select('PF-1'), 'api')
  expect(screen.queryByRole('status')).toBeNull()
})

it('a list that could not be read does not take the filter away', async () => {
  vi.spyOn(mockApi().jira, 'inbox').mockResolvedValue({ error: 'unconfigured' })
  const { result, unmount } = renderHook(useInbox)
  await vi.waitFor(() => expect(result.current).toMatchObject({ result: { error: 'unconfigured' }, issues: [] }))
  unmount()
  const issues = [task('PF-1', 'shop'), task('PF-2', 'api')]
  const { read, user } = show(issues)
  const pressed = () => within(screen.getByRole('group', { name: 'Filtrar por proyecto' })).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])
  await user.click(screen.getByRole('button', { name: 'api' }))
  read({ error: 'failed', message: 'x', detail: '', fix: 'retry' })
  expect(screen.queryByText('PF-2')).toBeNull()
  read(list(issues))
  expect(pressed()).toEqual([
    ['Todas', 'false'],
    ['api', 'true'],
    ['shop', 'false']
  ])
})

it('the filters show the tasks of one project', async () => {
  const { place, user } = show([task('PF-1', 'shop'), task('PF-2'), task('PF-3', 'api', { group: 'doing' }), task('PF-4', 'shop', { group: 'doing' })])
  const only = () => screen.getByRole('group', { name: 'Filtrar por proyecto' })
  const names = () => within(only()).getAllByRole('button').map((b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`)
  const keys = () => Array.from(document.querySelectorAll('.task .k'), (k) => k.textContent)
  const press = (name: string) => user.click(within(only()).getByRole('button', { name }))
  expect(names()).toEqual(['Todas*', 'api', 'shop', 'Sin proyecto 1'])
  await press('shop')
  expect(names()).toEqual(['Todas', 'api', 'shop*', 'Sin proyecto 1'])
  expect(keys()).toEqual(['PF-1', 'PF-4'])
  expect(Array.from(document.querySelectorAll('.tgroup .n'), (n) => n.textContent)).toEqual(['1', '1'])
  await press('api')
  expect(keys()).toEqual(['PF-3'])
  expect(document.querySelectorAll('.tgroup')).toHaveLength(1)
  await press('Sin proyecto 1')
  expect(keys()).toEqual(['PF-2'])
  // The last one placed: back to all, and nothing left to say about none.
  place
    .mockResolvedValueOnce({ list: list([task('PF-1', 'shop'), task('PF-2', 'shop')]) })
    .mockResolvedValueOnce({ list: list([task('PF-1', 'api'), task('PF-2', 'shop'), task('PF-5')]) })
  await user.selectOptions(select('PF-2'), 'shop')
  expect(keys()).toEqual(['PF-1', 'PF-2'])
  // One project for them all: nothing to filter, and the empty section stays as it always did.
  expect(screen.queryByRole('group', { name: 'Filtrar por proyecto' })).toBeNull()
  expect(document.querySelectorAll('.tgroup')).toHaveLength(2)
  // Another one with no project comes: nobody asked for only those again.
  await user.selectOptions(select('PF-1'), 'api')
  expect(names()).toEqual(['Todas*', 'api', 'shop', 'Sin proyecto 1'])
  expect(keys()).toEqual(['PF-1', 'PF-2', 'PF-5'])
})

it('another project is opened from the row and the task goes to it', async () => {
  mockSystemTheme(false, true)
  const api = mockApi({ issues: [task('PF-1')], repos: [repo('shop')], addPath: async () => ({ repo: repo('nuevo'), path: '/x/nuevo' }) })
  const place = vi.spyOn(api.jira, 'place').mockResolvedValue({ list: list([task('PF-1', 'nuevo')]) })
  const user = userEvent.setup()
  render(<App />)
  await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /^Tareas/ }))
  await screen.findByText('PF-1')
  expect(Array.from(select('PF-1').options, (o) => o.text)).toContain('shop')
  await user.selectOptions(select('PF-1'), 'Abrir otro proyecto…')
  const dialog = await screen.findByRole('dialog', { name: 'Abrir proyecto' })
  await user.type(within(dialog).getByRole('textbox'), '/x/nuevo{Enter}')
  expect(await screen.findByText('Las tareas de PF irán a nuevo.')).toBeTruthy()
  expect(place).toHaveBeenCalledWith(expect.objectContaining({ key: 'PF-1' }), 'nuevo')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('a status is not repeated under a section that already says it', () => {
  const { read } = show([])
  const issues = [task('PF-1', 'shop', { status: 'en revision' }), task('PF-2', 'shop', { status: 'Probando' })]
  read({ issues, groups: [{ id: 'col-1', title: ' En Revisión ', folded: false, keys: ['PF-1', 'PF-2'] }] })
  expect(['PF-1', 'PF-2'].map((k) => Array.from(row(k).querySelectorAll('.tag'), (e) => e.textContent))).toEqual([['Story'], ['Story', 'Probando']])
})
