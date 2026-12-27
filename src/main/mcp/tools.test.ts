import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ES } from '../../preload/i18n-es'
import { ACTS, LEFT_OUT, LOOKS, type Tool } from './tools'

it('nothing of Atril is forgotten', () => {
  // Under `pnpm mutate` the file on disk is Stryker's instrumented copy.
  const invoked = [...new Set([...readFileSync('src/preload/index.ts', 'utf8').matchAll(/invoke\((?:stryMutAct_[^']*)?'(atril:[\w:-]+)'/g)].map((m) => m[1]!))]
  expect(invoked.length).toBeGreaterThan(200)
  const placed = [...LOOKS.map((t) => t.channel), ...new Set(ACTS.map((t) => t.channel)), ...Object.keys(LEFT_OUT)]
  expect(placed.filter((c, i) => placed.indexOf(c) !== i), 'in two places').toEqual([])
  expect(invoked.filter((c) => !placed.includes(c)), 'make each a tool, or say in src/main/mcp/tools.ts why not').toEqual([])
  expect(placed.filter((c) => !invoked.includes(c)), 'the window no longer calls it').toEqual([])
  expect(Object.entries(LEFT_OUT).filter(([, why]) => why.length < 20)).toEqual([])
  const names = [...LOOKS, ...ACTS].map((t) => t.name)
  expect(names.filter((n, i) => names.indexOf(n) !== i || !/^[a-z]+(_[a-z]+)*$/.test(n))).toEqual([])
  expect([...LOOKS, ...ACTS].filter((t) => t.say.length < 10 || t.args.some(([, k]) => !('is' in k) && !k.description))).toEqual([])
})

it('what can be looked at', () => {
  const names = LOOKS.map((t) => t.name)
  for (const n of ['list_works', 'list_projects', 'read_conversation', 'list_mrs', 'list_tasks', 'work_tests', 'list_notices', 'list_bots', 'list_automations', 'list_pods', 'list_skills', 'plan_usage']) expect(names).toContain(n)
})

const tool = (name: string): Tool => ACTS.find((t) => t.name === name)!
const LEAVE = `allow_agent close_work forget_work clean_up_work go_back start_task fix_lines create_split tell_task work_to_jira idea_to_jira drop_idea prepare_project take_out_of_line turn_line
  comment_line reply_thread resolve_thread react approve_mr merge_mr apply_change create_mr update_branch publish_draft send_draft add_target report_failure publish_report
  tell_bot answer_bot allow_bot instruct_bot add_routine run_routine turn_routine save_automation run_automation turn_automation delete_automation limit_automations
  set_skill set_skills create_skill save_skill copy_skill delete_skill change_plugin add_marketplace
  add_project add_named_project remove_project set_project_carry set_project_mode clone_project create_repository why_pod sign_in_cluster set_notices disconnect_forge disconnect_jira`.split(/\s+/)

it('another AI sees what is watched', () => {
  expect(LOOKS.find((t) => t.name === 'list_watched_pods')).toMatchObject({ channel: 'atril:pods:watched', args: [] })
})

it('another AI marks what is watched', () => {
  const t = tool('watch_pod')
  expect([t.channel, t.leave, t.args.map(([name]) => name)]).toEqual(['atril:pods:watch', undefined, ['thing', 'on']])
  expect(t.args[0]![1]).toMatchObject({ required: ['cluster', 'ns', 'of'], additionalProperties: false })
})

it('another AI asks what changed and what to tell', () => {
  const [change, brief] = ['pod_change', 'pod_brief'].map((n) => LOOKS.find((x) => x.name === n)!)
  expect([change!.channel, change!.args.map(([name]) => name)]).toEqual(['atril:pods:change', ['cluster', 'ns', 'of']])
  expect([brief!.channel, brief!.args.map(([name, k]) => [name, 'or' in k])]).toEqual(['atril:pods:brief', [['cluster', false], ['ns', false], ['pod', false], ['said', true]]])
})

it('another AI asks what a pod uses', () => {
  const usage = LOOKS.find((x) => x.name === 'pod_usage')!
  expect([usage.channel, usage.args.map(([name]) => name)]).toEqual(['atril:pods:usage', ['cluster', 'ns', 'pod']])
})

it('another AI follows a deployment', () => {
  const t = LOOKS.find((x) => x.name === 'list_rollouts')!
  expect([t.channel, t.args.map(([name]) => name)]).toEqual(['atril:pods:rollouts', ['cluster']])
})

it('another AI searches the logs of a service', () => {
  const t = LOOKS.find((x) => x.name === 'search_logs')!
  // Without the sixth, the press: it is only the person's.
  expect([t.channel, t.args.map(([name, k]) => [name, k.or])]).toEqual(['atril:pods:logs', [['cluster', undefined], ['ns', undefined], ['of', undefined], ['minutes', 60], ['find', '']]])
  expect(t.args[3]![1]['enum']).toEqual([15, 60, 360])
})

it('another AI compares two environments', () => {
  const [compare, left] = ['compare_environments', 'left_to_deploy'].map((n) => LOOKS.find((x) => x.name === n)!)
  // Without the third, the press: it is only the person's.
  expect([compare!.channel, compare!.leave, compare!.args.map(([name]) => name)]).toEqual(['atril:pods:compare', undefined, ['from', 'to']])
  expect(compare!.args.map(([, k]) => [k['required'], k['additionalProperties']])).toEqual([[['cluster'], false], [['cluster'], false]])
  expect([left!.channel, left!.leave, left!.args.map(([name]) => name)]).toEqual(['atril:pods:left', undefined, ['from', 'to']])
})

it('another AI asks why a pod is down', () => {
  const t = tool('why_pod')
  expect([t.channel, t.leave, t.when, t.args.map(([name]) => name)]).toEqual(['atril:pods:why', 'Send the last lines of a pod to Claude', undefined, ['cluster', 'ns', 'pod']])
})

it('another AI turns the switch with permission', () => {
  const t = tool('turn_pod_why')
  expect([t.channel, t.leave, t.args.map(([name]) => name)]).toEqual(['atril:pods:turn-why', 'Send to Claude what a watched pod says when it goes down', ['on']])
  expect([t.when!({ on: true }, {}), t.when!({ on: false }, {})]).toEqual([true, false])
  expect(LOOKS.find((x) => x.name === 'list_watched_pods')!.say).toMatch(/whether Claude looks into why/)
})

it('another AI asks to sign in to a cluster', () => {
  const t = tool('sign_in_cluster')
  expect([t.channel, t.leave, t.when, t.args.map(([name]) => name)]).toEqual(['atril:pods:sign-in', 'Open the sign-in of a cluster in the Terminal', undefined, ['cluster']])
})

it('what asks for leave', () => {
  expect(ACTS.filter((t) => t.leave && !t.when).map((t) => t.name).sort()).toEqual([...LEAVE].sort())
  expect(ACTS.filter((t) => t.when).map((t) => t.name)).toEqual(['write_to_agent', 'answer_question', 'fix_target', 'turn_pod_why'])
  const { leave, when } = tool('write_to_agent')
  expect(leave).toBeTruthy()
  const needs = (text: string, work = {}) => when!({ work: 'w', text }, work)
  expect([needs('go on'), needs('is this ok? /yes!'), needs('!rm x'), needs('  /plugin'), needs('\u0001!rm x'), needs('go on', { auto: true }), needs('go on', { auto: false })]).toEqual([false, false, true, true, true, true, false])
  // Words of its own to an agent that asks nobody; one of the options, never.
  const answers = (answer: object, auto: boolean) => tool('answer_question').when!({ work: 'w', answer }, { auto })
  expect([answers({ question: 0, other: 'x' }, true), answers({ question: 0, other: 'x' }, false), answers({ question: 0, option: 1 }, true), answers({ continue: true }, true)]).toEqual([true, false, false, false])
  expect(['install-node', 'open-xcode'].map((fix) => tool('fix_target').when!({ work: 'w', fix }, undefined))).toEqual([true, false])
  // What the band says is said in both languages.
  expect(ACTS.flatMap((t) => (t.leave && !ES[t.leave] ? [t.leave] : []))).toEqual([])
})

it('nobody starts an agent in auto mode from outside', () => {
  const inside = (k: unknown): [string, Record<string, unknown>][] =>
    typeof k !== 'object' || k === null ? [] : Object.entries(k).flatMap(([name, v]) => [...(typeof v === 'object' && v !== null && !Array.isArray(v) ? [[name, v] as [string, Record<string, unknown>]] : []), ...inside(v)])
  const offered = (t: Tool) => t.args.filter(([, k]) => !('is' in k)).flatMap(([name, k]) => [[name, k as Record<string, unknown>] as const, ...inside(k)])
  expect(ACTS.filter((t) => offered(t).some(([name]) => name === 'auto')).map((t) => t.name)).toEqual([])
  // Where any field gets in, none of them starts an agent but an automation, seen whole.
  expect(ACTS.filter((t) => offered(t).some(([, k]) => k['type'] === 'object' && !k['oneOf'] && k['additionalProperties'] !== false)).map((t) => t.name)).toEqual(['apply_change', 'create_mr', 'answer_bot', 'dress_bot', 'add_routine', 'save_automation', 'set_skill', 'set_notices'])
  const fixed = (name: string) => Object.fromEntries(tool(name).args.flatMap(([n, k]) => ('is' in k ? [[n, k.is]] : [])))
  expect([fixed('open_work'), fixed('reopen_work'), fixed('propose_start')]).toEqual([{ agent: 'claude', auto: false, worktree: undefined }, { more: false }, { auto: false }])
  expect(['approve_mr', 'merge_mr', 'apply_change', 'create_mr'].map((n) => fixed(n))).toEqual([1, 2, 3, 4].map(() => ({ confirmed: true })))
  expect([fixed('allow_agent'), fixed('refuse_agent')]).toEqual([{ answer: { allow: true } }, { answer: { deny: true } }])
})

it('what is behind each name is shown', () => {
  const work = [{ id: 'w', title: 'Cart', branch: 'b', jiraKey: 'SHOP-1', path: '/p', auto: true, baseCommit: 'c' }, { id: 'v' }]
  const theWork = { title: 'Cart', branch: 'b', jiraKey: 'SHOP-1', path: '/p', auto: true }
  const autos = { items: [{ id: 'a', name: 'Health', kind: 'ask', when: 'daily', text: 'look', bot: 'b', repoId: 'web', on: true, auto: false, since: 1 }] }
  const routines = [{ id: 'r', name: 'Nightly', instruction: 'look', schedule: '0 3 * * *', active: true }]
  const drafts = { stale: false, drafts: [{ id: 'd', file: 'a.ts', line: 3, text: 'hm', state: 'open' }] }
  const bots = { state: 'ok', bots: [{ id: 'b', name: 'Ada', waits: [{ id: 'first', kind: 'allow', what: 'delete' }, { id: 'q', kind: 'allow', what: 'install' }] }] }
  const ideas = { queued: [{ name: 'other', ask: 'no' }, { name: 'n', date: 'd', ask: 'do it', reading: 'this', started: false }] }
  const threads = { threads: [{ id: 'other', comments: [] }, { id: 't', file: 'a.ts', line: 3, comments: [{ id: 'c1', author: 'eva', body: 'why?', at: 'x' }, { id: 'c2', author: 'jon', body: 'so', at: 'y' }] }] }
  const args = { thread: 't', comment: 'c2', work: 'w', automation: 'a', routine: 'r', draft: 'd', bot: 'b', request: 'q', name: 'n', project: 'p' }
  const cases: [string, string, unknown, unknown, unknown][] = [
    ...['write_to_agent', 'answer_question', 'close_work', 'forget_work', 'clean_up_work', 'go_back', 'work_to_jira', 'tell_task', 'create_mr', 'update_branch', 'add_target', 'report_failure'].map((n): [string, string, unknown, unknown, unknown] => [n, 'ws:list', work, theWork, []]),
    ...['run_automation', 'turn_automation', 'delete_automation'].map((n): [string, string, unknown, unknown, unknown] => [n, 'auto:get', autos, { name: 'Health', kind: 'ask', when: 'daily', text: 'look', bot: 'b', repoId: 'web', on: true, auto: false }, { items: [] }]),
    ...['run_routine', 'turn_routine'].flatMap((n): [string, string, unknown, unknown, unknown][] => [[n, 'bots:routines', routines, { name: 'Nightly', instruction: 'look', schedule: '0 3 * * *', active: true }, { error: 'x' }], [n, 'bots:get', bots, { bot: 'Ada' }, { state: 'off' }]]),
    ...['tell_bot', 'instruct_bot', 'add_routine'].map((n): [string, string, unknown, unknown, unknown] => [n, 'bots:get', bots, { bot: 'Ada' }, { state: 'off' }]),
    ...['reply_thread', 'resolve_thread'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:threads', threads, { file: 'a.ts', line: 3, author: 'eva', body: 'why?' }, { error: 'x' }]),
    ...['react', 'apply_change'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:threads', threads, { file: 'a.ts', line: 3, author: 'jon', body: 'so' }, { threads: [] }]),
    ...['publish_draft', 'send_draft'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:draftsOf', drafts, { file: 'a.ts', line: 3, text: 'hm' }, { error: 'x' }]),
    ...['answer_bot', 'allow_bot'].map((n): [string, string, unknown, unknown, unknown] => [n, 'bots:get', bots, { bot: 'Ada', id: 'q', kind: 'allow', what: 'install' }, { state: 'off' }]),
    ...['idea_to_jira', 'drop_idea'].map((n): [string, string, unknown, unknown, unknown] => [n, 'libretto:state', ideas, { ask: 'do it', reading: 'this' }, { none: true }]),
    ['allow_agent', 'status:wait', { kind: 'permission', permission: { tool: 'Bash', summary: 'rm' }, since: 5, idle: false }, { permission: { tool: 'Bash', summary: 'rm' }, since: new Date(5000).toLocaleTimeString() }, { kind: 'question' }],
    ['allow_agent', 'ws:list', work, theWork, []],
    ...['merge_mr', 'approve_mr'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:page', { head: 'a', about: { body: 'why' }, files: [] }, { head: 'a', about: { body: 'why' } }, { error: 'x' }]),
    ['publish_report', 'ws:list', work, theWork, []],
    ['publish_report', 'qa:report', { criteria: [1], entries: [2], head: 'a', at: 5 }, { criteria: [1], entries: [2], head: 'a' }, null],
    ['remove_project', 'repos:list', [{ id: 'p', path: '/p', mode: 'worktree' }], { path: '/p' }, []]
  ]
  for (const [name, channel, answer, seen, nothing] of cases) {
    const one = tool(name).sees!.find((s) => s.channel === `atril:${channel}`)!
    const given = name === 'apply_change' ? { change: { thread: 't', comment: 'c2' } } : args
    expect(one?.pick(answer, given), name).toEqual(seen)
    expect(one.pick(nothing, given), name).toBeUndefined()
  }
  const { sees } = tool('turn_line')
  expect(sees![0]!.pick({ on: true, why: 'x', tasks: [{ id: 't', text: 'do', repoId: 'p', branch: 'b', model: 'opus', auto: true, at: 1 }] }, {})).toEqual({ on: true, tasks: [{ text: 'do', repoId: 'p', branch: 'b', model: 'opus', auto: true }] })
  // What it does not have is not said; a comment that is not there is nothing.
  const pick = (name: string) => tool(name).sees![0]!.pick
  expect(Object.keys(pick('close_work')([{ id: 'w', title: 'Cart' }], args)!)).toEqual(['title'])
  expect(pick('react')(threads, { change: { thread: 't', comment: 'c9' } })).toBeUndefined()
  expect(ACTS.flatMap((t) => (t.sees ?? []).map(() => t.name)).sort()).toEqual([...cases.map(([n]) => n), 'turn_line'].sort())
  // Each looks through what the other AI could look at itself.
  expect(ACTS.flatMap((t) => (t.sees?.some((s) => !LOOKS.some((l) => l.channel === s.channel && l.args.length >= s.args.length)) ? [t.name] : []))).toEqual([])
})
