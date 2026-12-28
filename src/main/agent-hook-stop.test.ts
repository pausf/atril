import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { tmp } from './test-helpers'
import { ask, bash, fireIn, home, idle, repoWithBoxes, stateOf, stopIn, useHook } from '../../test/hook-harness'

useHook()

describe('subagents hook', () => {
  it('a stop with open boxes keeps the agent going', async () => {
    const cwd = repoWithBoxes(2)
    const { session, outs } = await fireIn([stopIn(cwd, false)])
    const out = JSON.parse(outs[0] ?? '')
    expect(out.decision).toBe('block')
    expect(out.reason).toContain('demo-change')
    expect(out.reason).toContain('2 open')
    const state = stateOf(session)
    expect(state).toMatchObject({ state: 'working', blocks: 1 })
    expect(state).not.toHaveProperty('kind')
  }, 30000)

  it('who reviews or talks is not sent to build', async () => {
    const cwd = repoWithBoxes(2)
    for (const [mode, block] of [['review', false], ['in-place', true]] as const) {
      const { outs, session } = await fireIn([stopIn(cwd, false)], { mode })
      expect([mode, outs[0]!.includes('"block"'), stateOf(session)['state']]).toEqual([mode, block, block ? 'working' : 'done'])
    }
  }, 60000)

  it('only open boxes under the checklist of the repo count', async () => {
    const { openBoxes } = await import('../../resources/keepgoing.mjs')
    const root = tmp()
    mkdirSync(join(root, '.git'))
    const change = (name: string, body: string): void => {
      mkdirSync(join(root, '.agents', 'changes', name), { recursive: true })
      writeFileSync(join(root, '.agents', 'changes', name, 'proposal.md'), body)
    }
    change('a', ['# a', '- [ ] above the checklist', '## Checklist', '- [ ] one', '  * [ ] two', '```', '- [ ] fenced', '```', '- [x] closed', '## After', '- [ ] after'].join('\n'))
    change('b', '# b\n\n## Checklist\n\n- [x] all done\n')
    change('c', '# c, a capture with no checklist\n- [ ] not a task\n')
    expect(openBoxes(join(root, '.agents'))).toEqual([{ change: 'a', open: 2, first: 'one' }])
    // A parent folder's changes are not this repo's.
    const inner = join(root, 'nested')
    mkdirSync(join(inner, '.git'), { recursive: true })
    expect(openBoxes(inner)).toEqual([])
    // A worktree's .git is a file.
    const wt = tmp()
    writeFileSync(join(wt, '.git'), 'gitdir: /elsewhere')
    expect(openBoxes(wt)).toEqual([])
    expect(openBoxes('/')).toEqual([])
    expect(openBoxes(undefined)).toEqual([])
  })

  it('a fresh stop or a prompt restarts the count', async () => {
    const cwd = repoWithBoxes(1)
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), stopIn(cwd, true)])).session)).toMatchObject({ blocks: 3 })
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), stopIn(cwd, false)])).session)).toMatchObject({ blocks: 1 })
    // An absent field carries the count.
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd)])).session)).toMatchObject({ blocks: 2 })
    expect(stateOf((await fireIn([stopIn(cwd, false), stopIn(cwd, true), ['UserPromptSubmit', { prompt: 'x' }], bash('ls')])).session)).toMatchObject({ state: 'working', blocks: 0 })
  }, 90000)

  it('keeping going stops after five blocks in a row', async () => {
    const cwd = repoWithBoxes(1)
    for (const active of [true, undefined]) {
      const { session, outs } = await fireIn([stopIn(cwd, false), ...Array.from({ length: 5 }, () => stopIn(cwd, active))])
      expect(outs.slice(0, 5).every((o) => JSON.parse(o).decision === 'block')).toBe(true)
      expect(outs[5]).toBe('')
      expect(stateOf(session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
    }
  }, 60000)

  it('a permanent agent goes on past five and stops when it goes round', async () => {
    const cwd = repoWithBoxes(1)
    const { decideStop } = await import('../../resources/keepgoing.mjs')
    const said = (text: string): [string, object] => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return ['Stop', { cwd, stop_hook_active: true, transcript_path: path }]
    }
    const blocks = (outs: string[]): boolean[] => outs.map((o) => o.includes('"decision":"block"'))
    // Each go has a tool call and other words: seven in a row, past the cap of five.
    const long = await fireIn(Array.from({ length: 7 }, (_, i) => [bash('ls'), said(`Paso ${i}.`)]).flat(), { permanent: true })
    expect(blocks(long.outs).filter((_, i) => i % 2 === 1)).toEqual(Array.from({ length: 7 }, () => true))
    expect(stateOf(long.session)).toMatchObject({ state: 'working', blocks: 7 })
    // Without a tool call between them, the seventh stops.
    const dry = await fireIn(Array.from({ length: 7 }, (_, i) => said(`Paso ${i}.`)), { permanent: true })
    expect(blocks(dry.outs)).toEqual([true, true, true, true, true, true, false])
    expect(stateOf(dry.session)).toMatchObject({ state: 'needs-you', kind: 'turn-end', why: 'stuck', box: expect.any(String) })
    // The same words three times, tools or not; a prompt from the person starts again.
    const same = await fireIn([bash('ls'), said('Sigo.'), bash('ls'), said('Sigo.'), bash('ls'), said('Sigo.')], { permanent: true })
    expect(blocks(same.outs)).toEqual([false, true, false, true, false, false])
    expect(stateOf(same.session)).toMatchObject({ why: 'stuck' })
    const again = await fireIn([said('Sigo.'), said('Sigo.'), ['UserPromptSubmit', { prompt: 'x' }], said('Sigo.')], { permanent: true })
    expect(blocks(again.outs)).toEqual([true, true, false, true])
    // The ends themselves, and a pause over all.
    const at = (more: object): unknown => decideStop({ open: [{ change: 'a', open: 1 }], active: true, blocks: 9, paused: false, permanent: true, dry: 0, same: 0, ...more })
    expect(at({})).toEqual({ outcome: 'block', blocks: 10 })
    expect(at({ blocks: 99 })).toMatchObject({ outcome: 'block' })
    expect(at({ blocks: 100 })).toEqual({ outcome: 'turn-end', blocks: 100, why: 'stuck' })
    expect(at({ paused: true })).toEqual({ outcome: 'turn-end', blocks: 9 })
    expect(at({ permanent: false })).toEqual({ outcome: 'turn-end', blocks: 9, why: 'cap' })
    expect(at({ permanent: false, blocks: 1, dry: 9, same: 9 })).toMatchObject({ outcome: 'block' })
  }, 90000)

  it('an agent that Claude fails stops working', async () => {
    const fails = (error: unknown, last_assistant_message?: unknown): [string, object] => ['StopFailure', { cwd: repoWithBoxes(1), error, last_assistant_message }]
    const text = 'Se ha parado por un error'
    for (const [error, said, why, line] of [
      ['rate_limit', 'x', 'limit', 'Se ha parado: has llegado al límite de Claude'],
      ['authentication_failed', 'x', 'login', 'Se ha parado: Claude necesita que vuelvas a iniciar sesión'],
      ['server_error', `API Error:\n${'x'.repeat(300)}`, 'failed', `${text}: API Error: ${'x'.repeat(300)}`.slice(0, 199) + '…'],
      ['unknown', undefined, 'failed', text],
      [undefined, 7, 'failed', text]
    ] as const) {
      const { session, outs } = await fireIn([bash('ls'), fails(error, said)])
      expect(outs).toEqual(['', ''])
      expect(stateOf(session)).toMatchObject({ state: 'needs-you', kind: 'turn-end', why, text: line, repeat: 0 })
      const feed = readFileSync(join(home, 'activity', `${session}.jsonl`), 'utf8').trim().split('\n')
      expect(JSON.parse(feed.at(-1)!)).toMatchObject({ kind: 'fail', text: line })
    }
    // A subagent that goes on, or a notice, leaves it as it was; the agent itself, or a permission, does not.
    const sub = { agent_id: 'a1', agent_type: 'explorer' }
    const tool = (more: object): [string, object] => ['PostToolUse', { tool_name: 'Read', tool_input: { file_path: '/a' }, ...more }]
    const late = await fireIn([fails('authentication_failed'), idle, ['PreToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, ...sub }], tool(sub), ['Notification', { message: 'Login successful', notification_type: 'auth_success' }]])
    expect(stateOf(late.session)).toMatchObject({ state: 'needs-you', why: 'login', idle: true, text: 'Se ha parado: Claude necesita que vuelvas a iniciar sesión' })
    expect(stateOf((await fireIn([fails('unknown'), tool({})])).session)).toMatchObject({ state: 'working' })
    expect(stateOf((await fireIn([fails('unknown'), ['Notification', { notification_type: 'permission_prompt', message: 'Claude needs your permission', ...sub }]])).session)).toMatchObject({ kind: 'permission' })
    expect(stateOf((await fireIn([fails('unknown'), ['UserPromptSubmit', { prompt: 'x', ...sub }]])).session)).toMatchObject({ state: 'working' })
    // Without a failure, a subagent's tool counts as before.
    expect(stateOf((await fireIn([['Stop', {}], tool(sub)])).session)).toMatchObject({ state: 'working' })
    // Twice the same failure is no loop, and once it goes on there is no reason left.
    const stop = (): [string, object] => ['Stop', {}]
    const go: [string, object] = ['UserPromptSubmit', { prompt: 'x' }]
    const twice = await fireIn([fails('rate_limit'), go, stop(), go, fails('rate_limit'), go, stop()])
    expect(stateOf(twice.session)).toMatchObject({ state: 'done', repeat: 0 })
    expect(stateOf(twice.session)).not.toHaveProperty('why')
    // The question it had asked is no longer waited for, and a pause is over.
    const asked = await fireIn([ask('¿Sigo?'), fails('rate_limit')], { paused: true })
    expect(stateOf(asked.session)).toMatchObject({ kind: 'turn-end', why: 'limit' })
    expect(stateOf(asked.session)).not.toHaveProperty('questions')
    expect(existsSync(join(home, 'paused', asked.session))).toBe(false)
  }, 90000)

  it('a paused agent is never kept going', async () => {
    const { session, outs } = await fireIn([stopIn(repoWithBoxes(3), false)], { paused: true })
    expect(outs[0]).toBe('')
    expect(stateOf(session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
  }, 30000)

  it('a question in prose is a question wait', async () => {
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    const stopSaying = (text: string, cwd = repoWithBoxes(2)): [string, object] => ['Stop', { cwd, stop_hook_active: false, transcript_path: said(text) }]
    // Open boxes or not, a question to the person is a wait, never a block.
    const { session, outs } = await fireIn([stopSaying('Fase 7 hecha.\n\n  **¿Hago   push y abro la MR?**  \n')])
    expect(outs[0]).toBe('')
    expect(stateOf(session)).toMatchObject({
      state: 'needs-you',
      kind: 'question',
      text: 'Te pregunta: ¿Hago push y abro la MR?',
      questions: [{ question: '¿Hago push y abro la MR?', header: '', options: [], multiSelect: false }]
    })
    const long = `¿${'muy '.repeat(80)}largo?`
    expect((stateOf((await fireIn([stopSaying(long)])).session)['questions'] as { question: string }[])[0]!.question).toHaveLength(200)
    // A question mark that is not at the end is no question: the open boxes keep it going.
    const told = await fireIn([stopSaying('¿Sigo? Sí, sigo con la casilla 2.')])
    expect(JSON.parse(told.outs[0] ?? '').decision).toBe('block')
  }, 60000)

  it('a blocked stop with no words says it keeps going', async () => {
    const lastLine = (session: string): unknown => JSON.parse(readFileSync(join(home, 'activity', `${session}.jsonl`), 'utf8').trim().split('\n').at(-1)!)
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    // Blocked, no words: it keeps going, never «Claude ha terminado».
    const blocked = await fireIn([stopIn(repoWithBoxes(2), false)])
    expect(JSON.parse(blocked.outs[0] ?? '').decision).toBe('block')
    expect(lastLine(blocked.session)).toMatchObject({ kind: 'says', text: 'Sigue: le quedan casillas abiertas' })
    // Blocked with words: its words, as today.
    const words = await fireIn([['Stop', { cwd: repoWithBoxes(2), stop_hook_active: false, transcript_path: said('Sigo con la casilla 2.') }]])
    expect(lastLine(words.session)).toMatchObject({ text: 'Claude dice: Sigo con la casilla 2.' })
    // Not blocked: as today.
    const free = await fireIn([stopIn(repoWithBoxes(0), false)])
    expect(lastLine(free.session)).toMatchObject({ text: 'Claude ha terminado' })
  }, 60000)

  it('a stop with nothing left is done', async () => {
    for (const cwd of [repoWithBoxes(0), undefined]) {
      const { session, outs } = await fireIn([['Stop', { ...(cwd && { cwd }), stop_hook_active: false }]], { paused: true })
      expect(outs[0]).toBe('')
      const state = stateOf(session)
      expect(state).toMatchObject({ state: 'done', text: 'Claude ha terminado' })
      expect(state).not.toHaveProperty('kind')
      // Done is a wait for the pause mark: it goes.
      expect(existsSync(join(home, 'paused', session))).toBe(false)
    }
  }, 60000)

  it('a prompt starts a turn that every event carries', async () => {
    const before = Math.floor(Date.now() / 1000)
    const carried = stateOf((await fireIn([['UserPromptSubmit', { prompt: 'x' }], bash('ls'), ['PostToolUse', { tool_name: 'Bash' }], ['Stop', {}], idle])).session)
    expect(carried).toMatchObject({ state: 'done', idle: true })
    expect(carried['turn']).toBeGreaterThanOrEqual(before)
    expect(carried['turn']).toBeLessThanOrEqual(carried['at'] as number)
    // No prompt yet: no turn.
    expect(stateOf((await fireIn([bash('ls'), ['Stop', {}]])).session)).not.toHaveProperty('turn')
  }, 30000)

  it('a stop while a background shell runs is working', async () => {
    const started = (id: string): object => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: `Command running in background with ID: ${id}. Output is being written to: /tmp/x.output.` }] } })
    const ended = (id: string): object => ({ type: 'user', message: { role: 'user', content: `<task-notification>\n<task-id>${id}</task-id>\n<status>completed</status>\n</task-notification>` } })
    const said = (text: string): object => ({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } })
    const transcript = (...entries: object[]): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, '{"cut half a line\n' + entries.map((e) => JSON.stringify(e)).join('\n') + '\n')
      return path
    }
    const stopWith = (cwd: string, ...entries: object[]): [string, object] => ['Stop', { cwd, stop_hook_active: false, transcript_path: transcript(...entries) }]
    // Running: working, waiting on the shell, no block even with open boxes and no question card even when it asks.
    const running = await fireIn([stopWith(repoWithBoxes(2), started('b1'), started('b2'), ended('b1'), said('Espero a la suite. ¿Sigo?'))])
    expect(running.outs[0]).toBe('')
    expect(stateOf(running.session)).toMatchObject({ state: 'working', waiting: 'shell', blocks: 0 })
    expect(stateOf(running.session)).not.toHaveProperty('kind')
    // Every shell ended: the stop is classified as before (here, open boxes keep it going).
    const over = await fireIn([stopWith(repoWithBoxes(2), started('b1'), ended('b1'), said('Suite en verde.'))])
    expect(JSON.parse(over.outs[0] ?? '').decision).toBe('block')
    expect(stateOf(over.session)).not.toHaveProperty('waiting')
    // Quoted strings are not a shell: an assistant text and a tool's output that only mention them.
    const quoted = await fireIn([
      stopWith(
        repoWithBoxes(0),
        said('Command running in background with ID: zz9'),
        { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', content: 'rg found: Command running in background with ID: zz8' }] } }
      )
    ])
    expect(stateOf(quoted.session)).toMatchObject({ state: 'done' })
    // A pending question still wins (W228).
    const q = { question: '¿Sigo?', header: 'Seguir', options: [{ label: 'Sí' }] }
    const pending = await fireIn([ask([q]), stopWith(repoWithBoxes(0), started('b3'))])
    expect(stateOf(pending.session)).toMatchObject({ state: 'needs-you', kind: 'turn-end' })
  }, 90000)

  it('the keep-going cap names the box it is on', async () => {
    const root = tmp()
    mkdirSync(join(root, '.git'))
    mkdirSync(join(root, '.agents', 'changes', 'add-coupons'), { recursive: true })
    writeFileSync(join(root, '.agents', 'changes', 'add-coupons', 'proposal.md'), `# a\n\n## Checklist\n\n- [x] done\n- [ ]   Apply   the coupon ${'x'.repeat(150)}\n- [ ] later\n`)
    const capped = await fireIn([stopIn(root, false), ...Array.from({ length: 5 }, () => stopIn(root, true))])
    const state = stateOf(capped.session)
    expect(state).toMatchObject({ state: 'needs-you', kind: 'turn-end', why: 'cap' })
    expect(state['box']).toBe(`Apply the coupon ${'x'.repeat(150)}`.slice(0, 119) + '…')
    // A pause is no cap.
    expect(stateOf((await fireIn([stopIn(root, false)], { paused: true })).session)).not.toHaveProperty('why')
  }, 60000)

  it('stops that repeat themselves are counted', async () => {
    const said = (text: string): string => {
      const path = join(tmp(), 't.jsonl')
      writeFileSync(path, JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } }) + '\n')
      return path
    }
    const stop = (text: string): [string, object] => ['Stop', { transcript_path: said(text) }]
    const failed: [string, object] = ['PostToolUse', { tool_name: 'Bash', tool_input: { command: 'pnpm test' }, tool_response: { exit_code: 1 } }]
    // The same last sentence twice, a «Sigue» in between included: a repeat.
    const twice = stateOf((await fireIn([stop('Miro el fallo.\n\nEspero   la suite.'), ['UserPromptSubmit', { prompt: 'Sigue' }], stop('Otra cosa. Espero la suite.')])).session)
    expect(twice).toMatchObject({ said: 'Espero la suite.', repeat: 1 })
    expect(stateOf((await fireIn([stop('Uno.'), stop('Uno.'), stop('Uno.')])).session)).toMatchObject({ repeat: 2 })
    expect(stateOf((await fireIn([stop('Uno.'), stop('Dos.')])).session)).toMatchObject({ said: 'Dos.', repeat: 0 })
    // The same tool error on two stops in a row, whatever was said.
    expect(stateOf((await fireIn([failed, stop('Uno.'), failed, stop('Dos.')])).session)).toMatchObject({ repeat: 1 })
    // A stop clears the error: the next stop without one does not match.
    expect(stateOf((await fireIn([failed, stop('Uno.'), stop('Dos.')])).session)).toMatchObject({ repeat: 0 })
  }, 90000)
})
