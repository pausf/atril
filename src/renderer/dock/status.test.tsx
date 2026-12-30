// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { AgentState, FlowStage, NextItem } from '../../preload/api'
import { SideButton } from '../components/SideButton'
import { Rail } from '../components/Rail'
import { drawn, mockApi, workspace } from '../mockApi'
import { UiProvider } from '../ui'
import { Status } from './Status'

afterEach(cleanup)
const bar = (): HTMLButtonElement | null => document.querySelector('.bar-status')

/** A finished one has landed and is to be looked at. */
async function says(states: AgentState[], next?: NextItem): Promise<(string | null | undefined)[]> {
  cleanup()
  mockApi({}, { tutorialSeen: true, theme: 'auto', folded: {} })
  window.atril.flow.get = async (id) => (states[Number(id!.slice(-1))] === 'done' ? ({ stage: 'landed' } as FlowStage) : null)
  const works = states.map((_, i) => workspace(`aaaaaaa${i}`, `feat/${i}`))
  render(<UiProvider><Status works={works} states={Object.fromEntries(works.map((w, i) => [w.id, states[i]!]))} next={next} onNext={vi.fn()} /></UiProvider>)
  await act(async () => void (await new Promise((r) => setTimeout(r, 0))))
  return [bar()?.querySelector('b')?.textContent, bar()?.querySelector('span')?.textContent ?? null]
}

it('how the works go is said in words', async () => {
  expect(await says([])).toEqual([undefined, null])
  expect(await says(['idle'])).toEqual([undefined, null])
  expect(await says([], { kind: 'task', key: 'WEB-1' })).toEqual(['Nadie te espera', null])
  expect([bar()!.disabled, bar()!.title]).toEqual([false, '⌘↩ siguiente'])
  expect(await says(['working'])).toEqual(['Nadie te espera', '1 trabaja solo'])
  expect([bar()!.disabled, bar()!.title]).toEqual([true, ''])
  expect(await says(['working', 'working', 'needs-you', 'needs-you'])).toEqual(['2 te esperan', '2 trabajan solos'])
  expect(await says(['needs-you'])).toEqual(['1 te espera', null])
  expect(await says(['done'])).toEqual(['Nadie te espera', '1 listo para ver'])
  expect(await says(['done', 'done', 'working'])).toEqual(['Nadie te espera', '1 trabaja solo · 2 listos para ver'])
  // As many that wait as things to say of the rest.
  expect(await says(['needs-you', 'working'])).toEqual(['1 te espera', '1 trabaja solo'])
})

it('the sections count what waits', async () => {
  const names = (dock?: { waiting: number; tasks: number }): string[] => {
    cleanup()
    render(<Rail screen="work" onChange={() => undefined} batuta={false} dock={dock} />)
    return [...document.querySelectorAll('.ri[aria-label]')].map((b) => `${b.getAttribute('aria-label')} ${b.querySelector('.rbadge')!.textContent}`)
  }
  expect(names({ waiting: 2, tasks: 3 })).toEqual(['Trabajo: 2 te esperan 2', 'Tareas: 3 por empezar 3'])
  expect(names({ waiting: 1, tasks: 1 })).toEqual(['Trabajo: 1 te espera 1', 'Tareas: 1 por empezar 1'])
  expect([...document.querySelectorAll('.ri')].some((b) => b.getAttribute('title') === 'Avisos')).toBe(false)
  expect(names()).toEqual([])
  expect([...document.querySelectorAll('.ri')].map((b) => b.getAttribute('title'))).toContain('Avisos')
  expect(document.querySelectorAll('.ri .sr-only').length).toBe(document.querySelectorAll('.ri').length)
})

it('the button of the side says what it opens', async () => {
  const press = vi.fn()
  const { rerender } = render(<SideButton open fits onClick={press} />)
  const says = (): unknown[] => ((b) => [b.getAttribute('aria-label'), b.title, b.querySelector('svg')!.innerHTML])(document.querySelector<HTMLButtonElement>('.side-toggle')!)
  expect(says()).toEqual(['Barra lateral', 'Barra lateral ⌘B', drawn('panel')])
  rerender(<SideButton open fits onClick={press} dock />)
  expect(says()).toEqual(['Proyectos', 'Proyectos ⌘B', drawn('folder')])
  await userEvent.click(document.querySelector('.side-toggle')!)
  expect(press).toHaveBeenCalledOnce()
})
