import { expect, it } from 'vitest'
import type { AgentState, StageName } from '../../preload/api'
import { columnOf, type Where } from './columns'

const at = (more: Partial<Where>): string => columnOf({ merged: false, state: 'stopped', stage: undefined, live: false, tested: false, ...more })

it('where each work goes', () => {
  // Merged comes before everything, a live test before its agent, and what the agent has in hand before what was tested.
  expect(at({ merged: true, live: true, state: 'working' })).toBe('done')
  for (const state of ['working', 'needs-you', 'paused', 'done', 'stopped', 'idle'] as AgentState[]) expect([state, at({ state, live: true })]).toEqual([state, 'test'])
  for (const state of ['working', 'needs-you', 'paused'] as AgentState[]) expect([state, at({ state, stage: 'terminado', tested: true })]).toEqual([state, 'doing'])
  for (const state of ['done', 'stopped', 'idle'] as AgentState[]) {
    expect([state, at({ state, tested: true })]).toEqual([state, 'test'])
    for (const stage of ['terminado', 'aterrizado'] as StageName[]) expect([state, stage, at({ state, stage })]).toEqual([state, stage, 'test'])
    for (const stage of [undefined, 'sin-libretto', 'entrada', 'spec', 'plan', 'construir'] as const) expect([state, stage, at({ state, stage })]).toEqual([state, stage, 'doing'])
  }
})
