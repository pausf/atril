import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { hooksSettings } from './agent'
import { tmp, workThatMergedMain } from './test-helpers'
import { openWorktree } from './workspaces'
import { ask, bash, fireIn, home, idle, permit, repoWithBoxes, stateOf, useHook } from '../../test/hook-harness'
import { until } from '../../test/wait'

useHook()

describe('subagents hook', () => {
  it('the hook says what kind of wait it is', async () => {
    const q = { question: '¿Sigo?', header: 'Seguir', options: [{ label: 'Sí' }, { label: 'No' }] }
    expect(stateOf((await fireIn([ask([q])])).session)).toMatchObject({ state: 'needs-you', kind: 'question' })
    expect(stateOf((await fireIn([bash('ls'), permit()])).session)).toMatchObject({ state: 'needs-you', kind: 'permission' })
    // The older wording without notification_type is a permission too.
    expect(stateOf((await fireIn([bash('ls'), permit({})])).session)).toMatchObject({ state: 'needs-you', kind: 'permission' })
    // A Stop with open boxes past the cap is a turn end (W225); with nothing open, done (W220).
    expect(stateOf((await fireIn([['Stop', { cwd: repoWithBoxes(1) }]], { paused: true })).session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    expect(stateOf((await fireIn([['Stop', {}]])).session)).toMatchObject({ state: 'done' })
    // The idle reminder leaves the kind as it was and only says it has been a while.
    const reminded = stateOf((await fireIn([['Stop', { cwd: repoWithBoxes(1) }], idle], { paused: true })).session)
    expect(reminded).toMatchObject({ state: 'needs-you', kind: 'turn-end', idle: true })
    expect(stateOf((await fireIn([['Stop', {}], idle])).session)).toMatchObject({ state: 'done', idle: true })
    // Any other notification is a wait of no known kind, read by its prefix as before.
    expect(stateOf((await fireIn([['Notification', { message: 'hola' }]])).session).kind).toBeUndefined()
    // Working states carry no kind.
    expect(stateOf((await fireIn([ask([q]), ['PostToolUse', { tool_name: 'AskUserQuestion' }]])).session)).not.toHaveProperty('kind')
  }, 90000)

  it('the hook keeps what an option shows', async () => {
    // W74: a drawing keeps its line breaks and blanks; what is not a drawing leaves nothing.
    const drawing = '+-----+\n|  a  |\n+-----+\n'
    const options = [{ label: 'A', description: 'uno', preview: drawing }, { label: 'B', preview: ' \n ' }, { label: 'C', preview: 7 }, { label: 'D', preview: 'x'.repeat(8001) }]
    const kept = stateOf((await fireIn([ask([{ question: '¿Cuál?', header: 'Vista', options }])])).session)['questions'] as { options: object[] }[]
    expect(kept[0]!.options).toEqual([{ label: 'A', description: 'uno', preview: drawing }, { label: 'B', description: '' }, { label: 'C', description: '' }, { label: 'D', description: '', preview: 'x'.repeat(8000) }])
  })

  it('the hook keeps every question and what a permission is for', async () => {
    const long = `Usar   la\nopción ${'larga '.repeat(12)}`
    const first = {
      question: '¿Cómo   seguimos?',
      header: 'Camino',
      options: [{ label: 'Sí (Recommended)', description: 'Lo  más\ncorto' }, { label: long, description: 'Otra vía' }, { label: 'No' }, { label: 'Quizá' }, { label: 'Quinta' }]
    }
    const second = { question: '¿Qué pruebas?', header: 'Pruebas', options: [{ label: 'Unitarias' }, { label: 'E2E' }], multiSelect: true }
    const flatten = (v: string): string => v.replace(/\s+/g, ' ').trim()
    const stored = [
      { question: '¿Cómo seguimos?', header: 'Camino', multiSelect: false, options: first.options.map((o) => ({ label: flatten(o.label), description: flatten(o.description ?? '') })) },
      { question: '¿Qué pruebas?', header: 'Pruebas', multiSelect: true, options: [{ label: 'Unitarias', description: '' }, { label: 'E2E', description: '' }] }
    ]

    // Every question, in order, labels and descriptions whole with whitespace collapsed.
    const asked = stateOf((await fireIn([ask([first, second])])).session)
    expect(asked).toMatchObject({ state: 'needs-you', kind: 'question', questions: stored })
    expect((asked['questions'] as { options: { label: string }[] }[])[0]!.options[1]!.label.length).toBeGreaterThan(40)

    // A Notification while the question waits, even a permission prompt, keeps it a question.
    expect(stateOf((await fireIn([ask([first, second]), ['Notification', { message: 'hola' }]])).session)).toMatchObject({ kind: 'question', questions: stored })
    expect(stateOf((await fireIn([ask([first, second]), permit()])).session)).toMatchObject({ kind: 'question', questions: stored })
    expect(stateOf((await fireIn([ask([first, second]), permit()])).session)).not.toHaveProperty('permission')

    // They stay while the state stays needs-you: a later Notification or Stop keeps them.
    const kept = stateOf((await fireIn([ask([first, second]), ['Notification', { message: 'hola' }], ['Stop', {}]])).session)
    expect(kept).toMatchObject({ state: 'needs-you', kind: 'turn-end', questions: stored })

    // They go when the state leaves needs-you, and do not come back with the next stop.
    const left = stateOf((await fireIn([ask([first]), ['PostToolUse', { tool_name: 'AskUserQuestion' }], ['Stop', {}]])).session)
    expect(left).toMatchObject({ state: 'done' })
    expect(left).not.toHaveProperty('questions')
    // W228: a pending question is never kept going over, open boxes or not.
    const pending = await fireIn([ask([first]), ['Stop', { cwd: repoWithBoxes(2), stop_hook_active: false }]])
    expect(pending.outs[1]).toBe('')
    expect(stateOf(pending.session)).toMatchObject({ state: 'needs-you', kind: 'turn-end', questions: [stored[0]] })
    const leaving = stateOf((await fireIn([ask([first]), ['UserPromptSubmit', { prompt: 'sigue' }]])).session)
    expect(leaving).toMatchObject({ state: 'working' })
    expect(leaving).not.toHaveProperty('questions')

    // A call with no questions stores none.
    expect(stateOf((await fireIn([ask('raro')])).session)).not.toHaveProperty('questions')

    // What a permission is for: the tool and command it waits on.
    expect(stateOf((await fireIn([bash('git push'), permit()])).session)).toMatchObject({ kind: 'permission', permission: { tool: 'Bash', summary: 'git push' } })
  }, 120000)

  it('a permission names the tool it waits for', async () => {
    // The command for Bash, whole and on its own lines: on one, what follows a `#` would read as a comment.
    const cmd = `rm   -rf\n  build ${'x'.repeat(120)}`
    expect(stateOf((await fireIn([bash(cmd), permit()])).session)['permission']).toEqual({ tool: 'Bash', summary: cmd })
    // The path for Edit, Write and MultiEdit.
    for (const tool of ['Edit', 'Write', 'MultiEdit']) {
      const edit: [string, object] = ['PreToolUse', { tool_name: tool, tool_input: { file_path: '/repo/src/a.ts', old_string: 'SECRET' } }]
      expect(stateOf((await fireIn([edit, permit()])).session)['permission']).toEqual({ tool, summary: '/repo/src/a.ts' })
    }
    // Any other tool: its name and nothing else.
    const web: [string, object] = ['PreToolUse', { tool_name: 'WebFetch', tool_input: { url: 'https://SECRET' } }]
    const s = stateOf((await fireIn([web, permit()])).session)
    expect(s['permission']).toEqual({ tool: 'WebFetch' })
    expect(JSON.stringify(s)).not.toContain('SECRET')
    // The latest PreToolUse of that session wins, a PostToolUse keeps it, and a permission with none known names no tool.
    expect(stateOf((await fireIn([bash('ls'), bash('git status'), ['PostToolUse', { tool_name: 'Bash' }], permit()])).session)['permission']).toEqual({ tool: 'Bash', summary: 'git status' })
    expect(stateOf((await fireIn([permit()])).session)).toMatchObject({ kind: 'permission' })
    expect(stateOf((await fireIn([permit()])).session)).not.toHaveProperty('permission')
  }, 120000)

  it('a big branch is claimed without asking claude', async () => {
    const { claimSize } = await import('../../resources/branchsize.mjs')
    const dir = tmp()
    const gate = join(dir, 'go')
    const hook = (event: string, i: number): string => `${hooksSettings().hooks[event]?.[0]?.hooks[0]?.command ?? ''} <'${join(dir, `in-${i}.json`)}' >'${join(dir, `out-${i}`)}'`
    writeFileSync(join(dir, 'in-0.json'), JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'big.txt' } }))
    writeFileSync(join(dir, 'in-1.json'), JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: 'big.txt' } }))
    const r = await openWorktree({
      repoId: 'demo',
      branch: 'feat/big',
      agent: 'claude',
      argv: ['sh', '-c', `while [ ! -f '${gate}' ]; do sleep 0.02; done; ${hook('PostToolUse', 0)}; ${hook('PostToolUse', 1)}; touch '${join(dir, 'done')}'; sleep 300`]
    })
    if (!('workspace' in r)) throw new Error(r.error)
    const ws = r.workspace
    writeFileSync(join(ws.path, 'big.txt'), 'línea\n'.repeat(500))
    writeFileSync(gate, '')
    await until(() => existsSync(join(dir, 'done')))
    // Past 400 the hook claims the threshold and says nothing to Claude, then or the next time.
    expect(readFileSync(join(dir, 'out-0'), 'utf8')).toBe('')
    expect(readFileSync(join(dir, 'out-1'), 'utf8')).toBe('')
    expect(readdirSync(join(home, 'size', ws.session))).toEqual(['k1'])

    // Each threshold once per session, only above the highest claimed, only after Edit, Write, MultiEdit or Bash.
    const claim = (tool = 'Edit', event = 'PostToolUse'): number | null => claimSize({ home, session: ws.session, event, tool })
    const grow = (n: number): void => writeFileSync(join(ws.path, 'big.txt'), 'línea\n'.repeat(n))
    expect(claim()).toBeNull()
    grow(1300)
    expect(claim('Read')).toBeNull()
    expect(claim('Edit', 'PreToolUse')).toBeNull()
    expect(claim('Write')).toBe(3)
    grow(1400)
    expect(claim('Bash')).toBeNull()
    grow(500)
    expect(claim('MultiEdit')).toBeNull()
    expect(claimSize({ home, session: 'atril-unknown', event: 'PostToolUse', tool: 'Edit' })).toBeNull()
  }, 60000)

  it("the branch size counts from where the work left origin's default branch", async () => {
    const { claimSize } = await import('../../resources/branchsize.mjs')
    // 900 lines arrived through merging main, 100 are the work's own: under 400, nothing to claim.
    const w = workThatMergedMain(900, 100)
    const rec = (extra: object) => ({ id: 'w1', repoId: 'demo', branch: 'feat/w', mode: 'worktree', path: w.path, baseCommit: w.base, agent: 'claude', session: 'atril-w1', paneId: '%1', ...extra })
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec({ baseRef: 'origin/main' })] }))
    expect(claimSize({ home, session: 'atril-w1', event: 'PostToolUse', tool: 'Edit' })).toBeNull()
    // A record from before baseRef still counts from baseCommit, main's lines included.
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [rec({})] }))
    expect(claimSize({ home, session: 'atril-w1', event: 'PostToolUse', tool: 'Edit' })).toBe(2)
  }, 30_000)

  it('the idle reminder keeps the question', async () => {
    const questions = [{ question: '¿Cuál?', header: 'Cuál', multiSelect: false, options: [{ label: 'A', description: '' }, { label: 'B', description: '' }] }]
    const waiting = { state: 'needs-you', at: 1234, text: 'Te pregunta: ¿Cuál?', kind: 'question', questions, permission: { tool: 'Bash', summary: 'ls' } }
    // Text, kind, questions, permission and time exactly as the question left them, and idle set.
    const kept = await fireIn([idle], { state: waiting })
    expect(stateOf(kept.session)).toEqual({ ...waiting, idle: true })
    // The older wording without notification_type counts too.
    const old = await fireIn([['Notification', { message: 'Claude is waiting for your input' }]], { state: waiting })
    expect(stateOf(old.session)).toEqual({ ...waiting, idle: true })
    // A finished turn is kept the same way.
    const finished = { state: 'done', at: 99, text: 'Terminé' }
    const doneKept = await fireIn([idle], { state: finished })
    expect(stateOf(doneKept.session)).toEqual({ ...finished, idle: true })
    // Not waiting: the reminder writes needs-you as before; a real notification still replaces the text and clears idle.
    const fresh = await fireIn([idle], { state: { state: 'working', at: 1 } })
    expect(stateOf(fresh.session)).toMatchObject({ state: 'needs-you', idle: true })
    const real = await fireIn([['Notification', { message: 'Necesito permiso' }]], { state: { ...waiting, idle: true } })
    expect(stateOf(real.session)).toMatchObject({ state: 'needs-you', text: 'Te pregunta: Necesito permiso' })
    expect(stateOf(real.session)).not.toHaveProperty('idle')
  }, 60000)

  it('the idle reminder keeps only a shell wait working', async () => {
    const started = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'Command running in background with ID: b1. Output is being written to: /tmp/x.output.' }] } }
    const transcript = join(tmp(), 't.jsonl')
    writeFileSync(transcript, JSON.stringify(started) + '\n')
    // W600: a stop behind a running shell is working + waiting; the reminder a minute later leaves that file exactly as it was.
    const stopped = await fireIn([['Stop', { cwd: repoWithBoxes(0), stop_hook_active: false, transcript_path: transcript }]])
    const shell = stateOf(stopped.session)
    expect(shell).toMatchObject({ state: 'working', waiting: 'shell' })
    const kept = await fireIn([idle], { state: shell })
    expect(stateOf(kept.session)).toEqual(shell)
    const old = await fireIn([['Notification', { message: 'Claude is waiting for your input' }]], { state: shell })
    expect(stateOf(old.session)).toEqual(shell)
    // W601: any other working state (after an Esc no hook fires, so the reminder is the only signal) still waits, and so does no file at all.
    const interrupted = await fireIn([idle], { state: { state: 'working', at: 1 } })
    expect(stateOf(interrupted.session)).toMatchObject({ state: 'needs-you', idle: true })
    const none = await fireIn([idle], { noState: true })
    expect(stateOf(none.session)).toMatchObject({ state: 'needs-you', idle: true })
    // W1163: an agent at its prompt with nothing given stays as main wrote it.
    const fresh = await fireIn([idle])
    expect(stateOf(fresh.session)).toEqual({ state: 'idle', at: expect.any(Number) })
  }, 90000)
})
