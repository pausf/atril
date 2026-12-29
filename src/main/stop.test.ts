import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentState, AgentWait, FlowStage, WaitQuestion, WorkspaceView } from '../preload/api'
import { run } from './run'
import { cleanTmp, git, tmp } from './test-helpers'
import { stopOf } from './stop'

const q = (labels: string[], multiSelect = false): WaitQuestion => ({ question: '¿Seguimos?', header: 'Parada', multiSelect, options: labels.map((label) => ({ label, description: '' })) })
const ask = (questions: WaitQuestion[], next = 0): AgentWait => ({ kind: 'question', questions, next, idle: false })
const building = (closed: number, total = 4): FlowStage => ({ stage: 'build', change: 'c', others: [], checklist: { file: 'proposal.md', total, closed } })
const STOP = ['Carry on to phase 6 — box 1 (Recommended)', 'Change the document first', 'Stop here']

describe('stop', () => {
  it('a stop is a stop-worded question before the first box', () => {
    // The skill's three options: the recommended one approves, «Stop here» halts.
    expect(stopOf(ask([q(STOP)]), building(0))).toEqual({ question: 0, approve: 0, halt: 2 })
    // Spanish words, the mark elsewhere, «Para» followed by a non-letter.
    expect(stopOf(ask([q(['Cambiar el documento', 'Seguir con la fase 6 (Recomendado)', 'Para aquí'])]), building(0))).toEqual({ question: 0, approve: 1, halt: 2 })
    expect(stopOf(ask([q(['Go on', ' Stop here'])]), building(0))).toEqual({ question: 0, approve: 0, halt: 1 })
    for (const word of ['STOP', 'halt now', 'Parar', 'Detener', 'detente ya', 'Stop'])
      expect(stopOf(ask([q(['Go on', word])]), building(0))?.halt).toBe(1)
    // No mark: the first option approves.
    expect(stopOf(ask([q(['Build it', 'Stop'])]), building(0))).toEqual({ question: 0, approve: 0, halt: 1 })
    // The question due now is the one read.
    expect(stopOf(ask([q(['A', 'B']), q(STOP)], 1), building(0))).toEqual({ question: 1, approve: 0, halt: 2 })

    // No stop: a word that only starts with the letters, no stop option, the approve option is the stop one.
    expect(stopOf(ask([q(['Go on', 'Paragraph first'])]), building(0))).toBeUndefined()
    expect(stopOf(ask([q(['Go on', 'Stopwatch'])]), building(0))).toBeUndefined()
    expect(stopOf(ask([q(['Go on', 'Change the document'])]), building(0))).toBeUndefined()
    expect(stopOf(ask([q(['Stop here (Recommended)', 'Go on'])]), building(0))).toBeUndefined()
    expect(stopOf(ask([q(['Stop', 'Go on'])]), building(0))).toBeUndefined()
    // Multi-select, no question due now, not a question.
    expect(stopOf(ask([q(STOP, true)]), building(0))).toBeUndefined()
    expect(stopOf(ask([q(STOP)], 1), building(0))).toBeUndefined()
    expect(stopOf({ kind: 'permission', questions: [q(STOP)], next: 0, idle: false }, building(0))).toBeUndefined()
    // The stage: a closed box, no boxes, another stage, no stage.
    expect(stopOf(ask([q(STOP)]), building(1))).toBeUndefined()
    expect(stopOf(ask([q(STOP)]), building(0, 0))).toBeUndefined()
    expect(stopOf(ask([q(STOP)]), { stage: 'plan', change: 'c', others: [] })).toBeUndefined()
    expect(stopOf(ask([q(STOP)]), null)).toBeUndefined()
  })

  describe('wait', () => {
    let home: string
    beforeEach(() => {
      home = tmp()
      process.env['ATRIL_HOME'] = home
      vi.resetModules()
    })
    afterEach(() => {
      delete process.env['ATRIL_HOME']
      cleanTmp()
    })

    it('a limit says when the plan refills', async () => {
      const { waitWithStop } = await import('./stop')
      const ws = { id: 'w', session: 'atril-w', path: tmp(), baseCommit: '' }
      for (const dir of ['state', 'transcripts']) mkdirSync(join(home, dir), { recursive: true })
      const wait = (why: string): void => writeFileSync(join(home, 'state', 'atril-w.json'), JSON.stringify({ state: 'needs-you', at: 1, kind: 'turn-end', why, text: 'x' }))
      wait('limit')
      // With no conversation, or one that says no time, there is none to wait for.
      expect(await waitWithStop(ws, run)).not.toHaveProperty('until')
      const file = join(tmp(), 't.jsonl')
      writeFileSync(join(home, 'transcripts', 'atril-w'), `${file}\n`)
      const failed = (resetsAt: number, uuid: string): string => JSON.stringify({ type: 'assistant', uuid, isApiErrorMessage: true, error: 'rate_limit', quotaLimits: { resetsAt }, message: { content: [{ type: 'text', text: 'You have hit your limit' }] } })
      writeFileSync(file, `${failed(1_000, 'a')}\n${JSON.stringify({ type: 'user', uuid: 'b', message: { content: 'go on' } })}\n${failed(2_000, 'c')}\n`)
      expect((await waitWithStop(ws, run))?.until).toBe(new Date(2_000_000).toISOString())
      // What came after the limit has no time of its own, and does not hide the limit's.
      const later = { type: 'assistant', uuid: 'd', isApiErrorMessage: true, error: 'server_error', message: { content: [{ type: 'text', text: 'API Error' }] } }
      writeFileSync(file, `${failed(2_000, 'c')}\n${JSON.stringify(later)}\n`)
      expect((await waitWithStop(ws, run))?.until).toBe(new Date(2_000_000).toISOString())
      wait('failed')
      expect(await waitWithStop(ws, run)).not.toHaveProperty('until')
    })

    it('the wait carries the stop only at the work stage', async () => {
      const path = tmp()
      git(path, 'init', '-q')
      writeFileSync(join(path, 'a.txt'), 'x')
      git(path, 'add', '.')
      git(path, 'commit', '-q', '-m', 'init')
      const base = git(path, 'rev-parse', 'HEAD').trim()
      const ws = { id: 'w1', session: 'atril-w1', path, baseCommit: base } as WorkspaceView
      mkdirSync(join(home, 'state'), { recursive: true })
      const questions = [{ question: '¿Seguimos?', header: 'Parada', multiSelect: false, options: STOP.map((label) => ({ label, description: '' })) }]
      writeFileSync(join(home, 'state', 'atril-w1.json'), JSON.stringify({ state: 'needs-you', at: 5, kind: 'question', questions }))
      const { atStop, waitWithStop } = await import('./stop')
      const at = async (state: AgentState, works = [ws]): Promise<string[]> => [...(await atStop([{ id: 'w0', state: 'working' }, { id: 'w1', state }], works, run))]

      // Before the checklist: a plain question.
      const dir = join(path, '.agents', 'changes', 'c')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'proposal.md'), '## Verification criteria\n- X\n\n## Approach\nDo it\n')
      expect((await waitWithStop(ws, run))?.stop).toBeUndefined()
      expect(await at('needs-you')).toEqual([])

      // The checklist written, no box closed: the stop.
      writeFileSync(join(dir, 'proposal.md'), '## Verification criteria\n- X\n\n## Approach\nDo it\n\n## Checklist\n- [ ] 1. One\n- [ ] 2. Two\n')
      expect((await waitWithStop(ws, run))?.stop).toEqual({ question: 0, approve: 0, halt: 2 })
      expect([await at('needs-you'), await at('working'), await at('needs-you', [{ ...ws, id: 'w2' }])]).toEqual([['w1'], [], []])

      // On another work, a checklist it started with is not its own.
      git(path, 'add', '.')
      git(path, 'commit', '-q', '-m', 'below')
      const onTop = { ...ws, baseCommit: git(path, 'rev-parse', 'HEAD').trim(), on: { key: 'WEB-1', branch: 'below' } }
      expect((await waitWithStop(onTop, run))?.stop).toBeUndefined()

      // Not waiting: nothing.
      writeFileSync(join(home, 'state', 'atril-w1.json'), JSON.stringify({ state: 'working', at: 6 }))
      expect(await waitWithStop(ws, run)).toBeNull()
      expect(await at('needs-you')).toEqual([])
    })
  })
})
