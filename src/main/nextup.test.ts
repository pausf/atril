import { describe, expect, it } from 'vitest'
import type { InboxGroup, InboxResult, JiraIssue } from '../preload/api'
import { nextUp } from './nextup'

const issue = (key: string): JiraIssue => ({ key, summary: key, type: 'Story', status: '', statusId: '', project: 'WEB', components: [], group: 'todo' })
const group = (id: string, ...keys: string[]): InboxGroup => ({ id, title: id, folded: false, keys })
const inbox = (groups: InboxGroup[]): InboxResult => ({ issues: groups.flatMap((g) => g.keys.map(issue)), groups })

describe('next up', () => {
  it('orders waiting agents before tasks', () => {
    const states = [
      { id: 'late', state: 'needs-you' as const, at: 500 },
      { id: 'busy', state: 'working' as const, at: 1 },
      { id: 'early', state: 'needs-you' as const, at: 100 },
      { id: 'dead', state: 'stopped' as const, at: 2 }
    ]
    // WEB-2 already has a workspace; WEB-4 sits in the second column and WEB-5 outside the board.
    const board = inbox([group('col-0', 'WEB-1', 'WEB-2', 'WEB-3'), group('col-1', 'WEB-4'), group('outside', 'WEB-5')])
    const records = [{ jiraKey: 'WEB-2' }, {}]

    expect(nextUp(states, board, records)).toEqual([
      { kind: 'agent', id: 'early' },
      { kind: 'agent', id: 'late' },
      { kind: 'task', key: 'WEB-1' },
      { kind: 'task', key: 'WEB-3' }
    ])

    // I18 (no board, or it could not be read): the «Por empezar» category stands in for the first column.
    const categories = inbox([group('todo', 'WEB-6', 'WEB-7'), group('doing', 'WEB-8')])
    expect(nextUp(states, categories, [{ jiraKey: 'WEB-7' }])).toEqual([
      { kind: 'agent', id: 'early' },
      { kind: 'agent', id: 'late' },
      { kind: 'task', key: 'WEB-6' }
    ])

    // Jira unreachable: the agents still wait for the person.
    expect(nextUp(states, { error: 'failed', message: 'x', detail: 'HTTP 500', fix: 'retry' }, [])).toEqual([
      { kind: 'agent', id: 'early' },
      { kind: 'agent', id: 'late' }
    ])
    expect(nextUp([], null, [])).toEqual([])
  })

  it('a task with a work by branch is not next', () => {
    // N1: the same link Tareas shows (I9): WEB-1 by its branch, WEB-2 by I10's letter; WEB-30 is not WEB-3.
    const board = inbox([group('col-0', 'WEB-1', 'WEB-2', 'WEB-3')])
    const records = [{ branch: 'feat/web-1-filter' }, { branch: 'WEB-2B' }, { branch: 'WEB-30' }]
    expect(nextUp([], board, records)).toEqual([{ kind: 'task', key: 'WEB-3' }])
  })

  it('works at the stop come first, oldest first', () => {
    const states = [
      { id: 'plain-old', state: 'needs-you' as const, at: 10 },
      { id: 'stop-late', state: 'needs-you' as const, at: 300 },
      { id: 'stop-early', state: 'needs-you' as const, at: 200 },
      { id: 'plain-new', state: 'needs-you' as const, at: 400 },
      // A stop the agent already left behind is not an approval.
      { id: 'stop-gone', state: 'working' as const, at: 1 }
    ]
    const stops = new Set(['stop-late', 'stop-early', 'stop-gone'])
    expect(nextUp(states, inbox([group('col-0', 'WEB-1')]), [], stops)).toEqual([
      { kind: 'agent', id: 'stop-early', stop: true },
      { kind: 'agent', id: 'stop-late', stop: true },
      { kind: 'agent', id: 'plain-old' },
      { kind: 'agent', id: 'plain-new' },
      { kind: 'task', key: 'WEB-1' }
    ])
  })
})
