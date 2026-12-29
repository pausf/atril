import { expect, it } from 'vitest'
import type { AgentWait, SubagentEntry, WorkspaceView } from '../../preload/api'
import { workspace } from '../mockApi'
import { keyOf, labelOf, sessionsOf, whom } from './whom'

const work = (id: string, title: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `feat/${id}`, true), repoId: 'shop', title, ...more })
const sub = (id: string, description: string, more: Partial<SubagentEntry> = {}): SubagentEntry => ({ id, type: 'builder', description, startedAt: 1, ...more })
const at = (n: number) => ({ kind: 'edit' as const, text: 'x', at: n })
const project = (...works: WorkspaceView[]) => ({ id: 'shop', works })
const prices = work('a', 'Price list', { jiraKey: 'AB-7' })
const reports = work('b', 'Informe mensual')
const all = sessionsOf(project(prices, reports), {}, {}, { a: [sub('s1', 'Migración de fechas'), sub('s2', 'Old one', { endedAt: 2 })], b: [sub('s3', 'Tests')] }, { 'b/s3': 'feat/canarias' })
const latest = { a: at(10), b: at(20) }
const to = (text: string, sessions = all): string => keyOf(whom(text, sessions, latest)!)

it('it goes to who its words are about', () => {
  expect(all.map(labelOf)).toEqual(['Price list', 'Migración de fechas · Price list', 'Informe mensual', 'Tests · Informe mensual'])
  expect(to('revisa la FECHA de la migracion')).toBe('a/s1')
  expect(to('change the prices')).toBe('a')
  // A plural in «es», either way round.
  expect(to('dos informes')).toBe('b')
  // The subagent's own branch.
  expect(to('mira canarias')).toBe('b/s3')
  // Counted once each: saying one word twice does not beat two.
  expect(to('price price price migración fechas')).toBe('a/s1')
  expect(to('what about ab-7?')).toBe('a')
  // Three letters are not a word.
  expect(to('the old one')).toBe('b')
  // On a draw, the work with the latest activity of those drawn.
  expect(to('price mensual')).toBe('b')
  expect(to('price fechas')).toBe('a')
})

it('with nothing in common it goes to the work with the latest activity', () => {
  expect(to('hello there')).toBe('b')
  expect(to('')).toBe('b')
  expect(keyOf(whom('hello', all, { a: at(30), b: at(20) })!)).toBe('a')
  expect(keyOf(whom('hello', all, {})!)).toBe('a')
  expect(whom('hello', [], latest)).toBeUndefined()
})

it('who waits for an answer is not written to', () => {
  const wait = (kind: AgentWait['kind']): AgentWait => ({ kind, questions: [], next: 0, idle: false })
  const subs = { a: [sub('s1', 'Dates')] }
  const of = (state: 'needs-you' | 'stopped' | 'done', waits: Record<string, AgentWait | null>) => sessionsOf(project(prices), { a: state }, waits, subs, {}).map(keyOf)
  expect([of('needs-you', { a: wait('question') }), of('needs-you', { a: wait('permission') }), of('stopped', {})]).toEqual([[], [], []])
  // Not read yet: it may be asking.
  expect(of('needs-you', {})).toEqual([])
  expect([of('needs-you', { a: wait('turn-end') }), of('done', {})]).toEqual([['a', 'a/s1'], ['a', 'a/s1']])
  // A wait left over from before says nothing of a work that goes on.
  expect(of('done', { a: wait('question') })).toEqual(['a', 'a/s1'])
})
