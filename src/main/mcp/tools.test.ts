import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { ES } from '../../preload/i18n-es'
import { createAutomations, serveAutomations } from '../automations'
import type { BotTemplates } from '../../preload/bot-templates'
import { serveBots } from '../bots'
import { cleanTmp, tmp } from '../test-helpers'
import { ACTS, LEFT_OUT, LOOKS, type Tool } from './tools'

it('nothing of Atril is forgotten', () => {
  // Under `pnpm mutate` the file on disk is Stryker's instrumented copy.
  const channels = (file: string, call: string): string[] => [...readFileSync(file, 'utf8').matchAll(new RegExp(`${call}\\((?:stryMutAct_[^']*)?'(atril:[\\w:-]+)'`, 'g'))].map((m) => m[1]!)
  const asked = [...readFileSync('src/main/phone/ops.ts', 'utf8').matchAll(/>\((?:stryMutAct_[^']*)?'([a-z]+:[\w-]+)'/g)].map((m) => `atril:${m[1]}`)
  // The window's, those that only a phone asks for, and what the window has without asking.
  const invoked = [...new Set(['atril:bots:templates', ...channels('src/preload/index.ts', 'invoke'), ...channels('src/main/phone/files.ts', 'handle'), ...asked])]
  expect(invoked.length).toBeGreaterThan(200)
  const placed = [...LOOKS.map((t) => t.channel), ...new Set(ACTS.map((t) => t.channel)), ...Object.keys(LEFT_OUT)]
  expect(placed.filter((c, i) => placed.indexOf(c) !== i), 'in two places').toEqual([])
  expect(invoked.filter((c) => !placed.includes(c)), 'make each a tool, or say in src/main/mcp/tools.ts why not').toEqual([])
  expect(placed.filter((c) => !invoked.includes(c)), 'nobody calls it any more').toEqual([])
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
  new_bot forget_new_bot tell_bot answer_bot allow_bot instruct_bot add_routine run_routine turn_routine save_automation run_automation turn_automation delete_automation limit_automations
  set_skill set_skills create_skill save_skill copy_skill delete_skill change_plugin add_marketplace
  add_project add_named_project remove_project set_project_carry set_project_mode clone_project create_repository why_pod sign_in_cluster set_notices disconnect_forge disconnect_jira
  start_idea line_up clean_disk`.split(/\s+/)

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
  expect(ACTS.filter((t) => t.when).map((t) => t.name)).toEqual(['write_to_agent', 'answer_question', 'open_work', 'fix_target', 'turn_pod_why'])
  // W1732: a task goes on alone, plain Claude does not.
  expect([tool('open_work').when!({ task: 'do' }, {}), tool('open_work').when!({}, {})]).toEqual([true, false])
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

it('what is always allowed is read and taken back from outside', () => {
  const look = (name: string) => LOOKS.find((t) => t.name === name)!
  expect([look('work_question').channel, look('work_question').say]).toEqual(['atril:status:wait', expect.stringMatching(/permission.*judged/)])
  expect([look('list_allowed').channel, look('list_allowed').args.map(([n]) => n)]).toEqual(['atril:status:allowed', ['work']])
  const again = tool('ask_again')
  // It only makes Atril ask more: no leave.
  expect([again.channel, again.args.map(([n]) => n), again.leave]).toEqual(['atril:status:askAgain', ['work', 'kind'], undefined])
  // «Always» is not offered by any way in, and the one that allows says why.
  expect(tool('allow_agent').say).toMatch(/once.*“Always” is left out: .*person/)
  const answers = ACTS.filter((t) => t.channel === 'atril:status:answer')
  expect(answers.map((t) => t.name).sort()).toEqual(['allow_agent', 'answer_question', 'refuse_agent'])
  expect(JSON.stringify(answers.map((t) => t.args))).not.toMatch(/"always"/)
  const shapes = (answers.find((t) => t.name === 'answer_question')!.args[1]![1] as unknown as { oneOf: { additionalProperties: boolean }[] }).oneOf
  expect(shapes.map((s) => s.additionalProperties)).toEqual([false, false, false])
})

it('from outside nobody chooses the mode', () => {
  const inside = (k: unknown): [string, Record<string, unknown>][] =>
    typeof k !== 'object' || k === null ? [] : Object.entries(k).flatMap(([name, v]) => [...(typeof v === 'object' && v !== null && !Array.isArray(v) ? [[name, v] as [string, Record<string, unknown>]] : []), ...inside(v)])
  const offered = (t: Tool) => t.args.filter(([, k]) => !('is' in k)).flatMap(([name, k]) => [[name, k as Record<string, unknown>] as const, ...inside(k)])
  expect(ACTS.filter((t) => offered(t).some(([name]) => name === 'auto')).map((t) => t.name)).toEqual([])
  // Where any field gets in, none of them starts an agent but an automation, seen whole.
  expect(ACTS.filter((t) => offered(t).some(([, k]) => k['type'] === 'object' && !k['oneOf'] && k['additionalProperties'] !== false)).map((t) => t.name)).toEqual(['apply_change', 'create_mr', 'answer_bot', 'dress_bot', 'add_routine', 'save_automation', 'set_skill', 'set_notices'])
  const fixed = (name: string) => Object.fromEntries(tool(name).args.flatMap(([n, k]) => ('is' in k ? [[n, k.is]] : [])))
  expect([fixed('open_work'), fixed('reopen_work'), fixed('propose_start')]).toEqual([{ agent: 'claude', auto: undefined, worktree: undefined }, { more: false }, { auto: undefined }])
  expect(['approve_mr', 'merge_mr', 'apply_change', 'create_mr'].map((n) => fixed(n))).toEqual([1, 2, 3, 4].map(() => ({ confirmed: true })))
  expect([fixed('allow_agent'), fixed('refuse_agent')]).toEqual([{ answer: { allow: true } }, { answer: { deny: true } }])
})

it('what is behind each name is shown', () => {
  const work = [{ id: 'w', title: 'Cart', branch: 'b', jiraKey: 'SHOP-1', path: '/p', auto: true, baseCommit: 'c' }, { id: 'v' }]
  const theWork = { title: 'Cart', branch: 'b', jiraKey: 'SHOP-1', path: '/p', auto: true }
  const autos = { items: [{ id: 'a', name: 'Health', kind: 'script', when: 'daily', text: 'look', script: 'echo', opens: true, approved: true, bot: 'b', repoId: 'web', on: true, auto: false, since: 1 }] }
  const routines = [{ id: 'r', name: 'Nightly', instruction: 'look', schedule: '0 3 * * *', active: true }]
  const drafts = { stale: false, drafts: [{ id: 'd', file: 'a.ts', line: 3, text: 'hm', state: 'open' }] }
  const bots = { state: 'ok', bots: [{ id: 'b', name: 'Ada', waits: [{ id: 'first', kind: 'allow', what: 'delete' }, { id: 'q', kind: 'allow', what: 'install' }] }] }
  const ideas = { queued: [{ name: 'other', ask: 'no' }, { name: 'n', date: 'd', ask: 'do it', reading: 'this', started: false }] }
  const threads = { threads: [{ id: 'other', comments: [] }, { id: 't', file: 'a.ts', line: 3, comments: [{ id: 'c1', author: 'eva', body: 'why?', at: 'x' }, { id: 'c2', author: 'jon', body: 'so', at: 'y' }] }] }
  const waits = { ...bots, next: { name: 'Lynx', text: 'look', face: {}, label: 'Payments', icon: 'credit-card' } }
  const args = { thread: 't', comment: 'c2', run: 'run', ids: ['pnpm', 'npm'], work: 'w', automation: 'a', routine: 'r', draft: 'd', bot: 'b', request: 'q', name: 'n', project: 'p' }
  const cases: [string, string, unknown, unknown, unknown][] = [
    ...['write_to_agent', 'answer_question', 'close_work', 'forget_work', 'clean_up_work', 'go_back', 'work_to_jira', 'tell_task', 'create_mr', 'update_branch', 'add_target', 'report_failure'].map((n): [string, string, unknown, unknown, unknown] => [n, 'ws:list', work, theWork, []]),
    ...['run_automation', 'turn_automation', 'delete_automation'].map((n): [string, string, unknown, unknown, unknown] => [n, 'auto:get', autos, { name: 'Health', kind: 'script', when: 'daily', text: 'look', script: 'echo', opens: true, approved: true, bot: 'b', repoId: 'web', on: true, auto: false }, { items: [] }]),
    ...['run_routine', 'turn_routine'].flatMap((n): [string, string, unknown, unknown, unknown][] => [[n, 'bots:routines', routines, { name: 'Nightly', instruction: 'look', schedule: '0 3 * * *', active: true }, { error: 'x' }], [n, 'bots:get', bots, { bot: 'Ada' }, { state: 'off' }]]),
    ['forget_new_bot', 'bots:get', waits, { name: 'Lynx', text: 'look' }, bots],
    ...['tell_bot', 'instruct_bot', 'add_routine'].map((n): [string, string, unknown, unknown, unknown] => [n, 'bots:get', bots, { bot: 'Ada' }, { state: 'off' }]),
    ...['reply_thread', 'resolve_thread'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:threads', threads, { file: 'a.ts', line: 3, author: 'eva', body: 'why?' }, { error: 'x' }]),
    ...['react', 'apply_change'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:threads', threads, { file: 'a.ts', line: 3, author: 'jon', body: 'so' }, { threads: [] }]),
    ...['publish_draft', 'send_draft'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:draftsOf', drafts, { file: 'a.ts', line: 3, text: 'hm' }, { error: 'x' }]),
    ...['answer_bot', 'allow_bot'].map((n): [string, string, unknown, unknown, unknown] => [n, 'bots:get', bots, { bot: 'Ada', id: 'q', kind: 'allow', what: 'install' }, { state: 'off' }]),
    ...['idea_to_jira', 'drop_idea', 'start_idea'].map((n): [string, string, unknown, unknown, unknown] => [n, 'libretto:state', ideas, { ask: 'do it', reading: 'this' }, { none: true }]),
    ['allow_agent', 'status:wait', { kind: 'permission', permission: { tool: 'Bash', summary: 'rm' }, since: 5, idle: false }, { permission: { tool: 'Bash', summary: 'rm' }, since: new Date(5000).toLocaleTimeString() }, { kind: 'question' }],
    ['allow_agent', 'ws:list', work, theWork, []],
    ...['merge_mr', 'approve_mr'].map((n): [string, string, unknown, unknown, unknown] => [n, 'mr:page', { head: 'a', about: { body: 'why' }, files: [] }, { head: 'a', about: { body: 'why' } }, { error: 'x' }]),
    ['publish_report', 'ws:list', work, theWork, []],
    ['publish_report', 'qa:report', { criteria: [1], entries: [2], head: 'a', at: 5 }, { criteria: [1], entries: [2], head: 'a' }, null],
    ['clean_disk', 'auto:get', { runs: [{ id: 'run', name: 'Disk', lines: ['npm: 2,1 GB', 'pnpm: ?', 'I could not look'], clean: [{ id: 'npm' }, { id: 'pnpm' }] }] }, { name: 'Disk', delete: ['pnpm: ?', 'npm: 2,1 GB'] }, { runs: [] }],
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

it('a bot is labelled and asked for from outside', () => {
  expect(LOOKS.find((t) => t.name === 'list_bots')!.say).toMatch(/label.*icon.*next/)
  const label = tool('label_bot')
  const [, to] = label.args[1]! as [string, unknown] as [string, { required: string[]; properties: { icon: { enum: string[] } } }]
  expect([label.channel, label.args.map(([n]) => n), label.leave, to.required]).toEqual(['atril:bots:label', ['bot', 'to'], undefined, ['label']])
  expect([to.properties.icon.enum.length, to.properties.icon.enum[0]]).toEqual([67, 'git-pull-request'])
  // Its own label or none: then its words say it, and Claude is not asked.
  const fresh = tool('new_bot')
  const [, draft] = fresh.args[0]! as [string, unknown] as [string, { required: string[]; properties: object }]
  expect([fresh.channel, draft.required, Object.keys(draft.properties)]).toEqual(['atril:bots:new', ['name', 'text'], ['name', 'text', 'label', 'icon', 'schedule', 'needs']])
  expect([tool('forget_new_bot').channel, tool('forget_new_bot').args]).toEqual(['atril:bots:forget-new', []])
  expect(LEFT_OUT['atril:bots:guess']).toMatch(/plan.*already knows/)
  expect(LEFT_OUT['atril:bots:is-new']).toMatch(/only by the person/)
})

it('another AI makes a bot from a template', async () => {
  const handled = new Map<string, (...a: unknown[]) => unknown>()
  serveBots({ handle: (c: string, f: (...a: unknown[]) => unknown) => void handled.set(c, f), on: () => undefined } as never, {} as never, (() => undefined) as never)
  const all = LOOKS.find((t) => t.name === 'bot_templates')!
  expect([all.channel, all.args, all.say]).toEqual(['atril:bots:templates', [], expect.stringContaining('Spends nothing')])
  const given = (await handled.get(all.channel)!()) as BotTemplates[]
  expect([given.length, given.flatMap((g) => g.items).length, given[0]!.title]).toEqual([6, 28, 'Código'])
  // What it gives is what the other takes.
  const fresh = tool('new_bot')
  const { properties: draft } = fresh.args[0]![1] as unknown as { properties: { schedule: { required: string[]; properties: object }; needs: { enum: string[] } } }
  expect(fresh.say).toMatch(/With `schedule` it also works by itself, and each time spends from the bot's plan/)
  expect([draft.needs.enum, draft.schedule.required]).toEqual([['mail', 'calendar', 'jira', 'github'], ['kind']])
  for (const { schedule } of given.flatMap((g) => g.items)) expect(Object.keys(schedule ?? {}).filter((k) => !(k in draft.schedule.properties))).toEqual([])
})

it('the models of dictation are used from outside', () => {
  const placed = Object.fromEntries([...LOOKS, ...ACTS].filter((t) => t.channel.startsWith('atril:dictation:')).map((t) => [t.name, [t.channel, t.leave, t.args.map(([n]) => n)]]))
  expect(placed).toEqual({
    list_dictation_models: ['atril:dictation:get', undefined, []],
    download_dictation_model: ['atril:dictation:download', undefined, ['model', 'use']],
    cancel_dictation_model: ['atril:dictation:cancel', undefined, []],
    use_dictation_model: ['atril:dictation:use', undefined, ['model']],
    delete_dictation_model: ['atril:dictation:remove', undefined, ['model']]
  })
  expect(LOOKS.filter((t) => t.name.includes('dictation')).map((t) => t.name)).toEqual(['list_dictation_models'])
  expect(LEFT_OUT['atril:dictation:hear']).toMatch(/microphone/)
})

it('a question apart can be asked from outside', () => {
  const aside = ACTS.find((t) => t.name === 'ask_aside')!
  expect([aside.channel, aside.args.map(([n]) => n), /spends quota/.test(aside.say)]).toEqual(['atril:chat:aside', ['work', 'question'], true])
})

it('the lessons tool says what noCheck means', () => {
  const lessons = LOOKS.find((t) => t.name === 'project_lessons')!
  expect([lessons.channel, lessons.say]).toEqual(['atril:libretto:lessons', "A project's lessons; `noCheck` marks the ones without a working check."])
})

it('the card of what goes on alone says so', () => {
  expect(['open_work', 'start_task', 'start_idea', 'line_up'].map((n) => tool(n).leave)).toEqual([
    'Start an agent that goes on alone',
    'Start a task of Jira that goes on alone',
    'Start an idea that goes on alone',
    'Put in line a task that will go on alone'
  ])
})

it('deleting what a clean found asks the person', async () => {
  const t = tool('clean_disk')
  expect([t.channel, t.leave, t.when, t.args.map(([name]) => name)]).toEqual(['atril:auto:clean', 'Delete what a clean of the disk found', undefined, ['run', 'ids']])
  const { pick } = t.sees![0]!
  const answer = { runs: [{ id: 'r', name: 'Disk', lines: ['npm: 2,1 GB'], clean: [{ id: 'npm', text: 'npm', size: 1 }] }] }
  // Each line as its run says it; one it does not have, or a run already cleaned, is nothing to ask about.
  expect(pick(answer, { run: 'r', ids: ['npm'] })).toEqual({ name: 'Disk', delete: ['npm: 2,1 GB'] })
  expect([pick(answer, { run: 'r', ids: ['xcode'] }), pick(answer, { run: 'x', ids: ['npm'] }), pick(answer, { run: 'r', ids: [] }), pick({ runs: [{ ...answer.runs[0], freed: 0 }] }, { run: 'r', ids: ['npm'] })]).toEqual([undefined, undefined, undefined, undefined])
  const run = answer.runs[0]!
  const of = (more: object, ids = ['npm']): unknown => pick({ runs: [{ ...run, ...more }] }, { run: 'r', ids })
  expect([of({ erasing: true }), of({ state: 'failed' }), of({}, ['npm', 'xcode'])]).toEqual([undefined, undefined, undefined])
  expect(tool('turn_automation').sees![0]!.pick({ items: [{ id: 'a', entries: ['packages'], erase: true }] }, { automation: 'a' })).toEqual({ entries: ['packages'], erase: true })

  // Made, run and read as the others are; `erase`, only from the window.
  process.env['ATRIL_HOME'] = tmp()
  try {
    const autos = createAutomations({ repos: async () => [], check: async () => ({ found: [], unread: [] }), erase: async () => ({ freed: 0, left: [] }), room: async () => null, wake: async () => ({ ok: true }), open: async () => ({ id: 'w' }), isOpen: async () => false, week: () => 0, tell: () => undefined, changed: () => undefined })
    const handlers: Record<string, (...a: unknown[]) => Promise<unknown>> = {}
    serveAutomations({ handle: (n: string, fn: never) => void (handlers[n] = fn) } as never, autos, async () => ({ found: [], unread: [] }), async () => ({ script: '' }))
    const from = (id: number) => (name: string, ...a: unknown[]) => handlers[`atril:auto:${name}`]!({ sender: { id } }, ...a)
    const outside = from(-1)
    const window = from(1)
    const draft = { name: 'Disco', kind: 'disk', entries: ['packages'], when: { every: 'days', days: 7, at: 10 } }
    const only = { error: 'Una que borra sola solo la puedes poner o cambiar tú, en Atril.' }
    expect(await outside('save', { ...draft, erase: true })).toEqual(only)
    expect(await outside('save', draft)).toMatchObject({ ok: true })
    const { id } = (await autos.get()).items[0]!
    expect(await window('save', { ...draft, id, erase: true })).toEqual({ ok: true })
    expect([await outside('save', { ...draft, id }), await outside('save', { ...draft, id, erase: true }), await outside('turn', id, true)]).toEqual([only, only, only])
    expect((await autos.get()).items[0]).toMatchObject({ erase: true, on: false })
    expect([await outside('turn', id, false), await window('turn', id, true), await outside('run', id)]).toEqual([{ ok: true }, { ok: true }, { ok: true }])
    await vi.waitFor(async () => expect((await autos.get()).runs.map((r) => r.state)).toEqual(['fine']))
  } finally {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  }
})

it('another ai writes to a subagent', () => {
  const t = tool('write_to_agent')
  expect([t.channel, t.args.map(([name, k]) => [name, 'or' in k])]).toEqual(['atril:status:compose', [['work', false], ['text', false], ['subagent', true], ['summary', true]]])
  expect(t.args[2]![1].description).toMatch(/as work_team gives it/)
  // The same permission as writing to the work.
  const needs = (text: string, work = {}) => t.when!({ work: 'w', text, subagent: 'a1' }, work)
  expect([needs('go on'), needs('!rm x'), needs('go on', { auto: true })]).toEqual([false, true, true])
})

it('what names a subagent goes to it and the rest to the work', async () => {
  const to: unknown[][] = []
  vi.doMock('../status', () => ({ composeAgent: async (...a: unknown[]) => (to.push(['work', a[0], a[1]]), { ok: true }), answerLanded: async () => ({ ok: true }) }))
  vi.doMock('../tell', () => ({ tellSubagent: async (...a: unknown[]) => (to.push(['subagent', ...a.slice(0, 3)]), { ok: true }) }))
  const { serveAnswers } = await import('../answers')
  const handlers = new Map<string, (...a: unknown[]) => unknown>()
  serveAnswers({ handle: (c: string, f: (...a: unknown[]) => unknown) => void handlers.set(c, f) } as never, (() => undefined) as never)
  await handlers.get('atril:status:compose')!(null, 'w', 'hi', undefined)
  await handlers.get('atril:status:compose')!(null, 'w', 'hi', 'a1')
  await handlers.get('atril:status:tell')!(null, 'w', 'a2', 'yo')
  expect(to).toEqual([['work', 'w', 'hi'], ['subagent', 'w', 'a1', 'hi'], ['subagent', 'w', 'a2', 'yo']])
  vi.doUnmock('../status')
  vi.doUnmock('../tell')
})

it('a test can be asked for on some devices only', () => {
  const start = tool('start_tests')
  expect([start.channel, start.args.map(([n]) => n)]).toEqual(['atril:qa:launch', ['work', 'target', 'on']])
  expect(start.args[2]![1]).toMatchObject({ type: 'array', minItems: 1, items: { type: 'string', enum: ['chrome', 'safari', 'android', 'ios'] }, or: undefined })
})

it('another program cannot approve a script', () => {
  expect([LEFT_OUT['atril:auto:approve'], LEFT_OUT['atril:auto:try'], LEFT_OUT['atril:auto:write']]).toEqual([expect.stringMatching(/only they say yes/), expect.stringMatching(/nobody has approved/), expect.stringMatching(/spends the person's plan/)])
  expect([...LOOKS, ...ACTS].filter((t) => ['atril:auto:approve', 'atril:auto:try', 'atril:auto:write'].includes(t.channel))).toEqual([])
  expect(tool('save_automation').say).toMatch(/waits until the person approves it/)
  // Whoever gives the leave to run it reads it.
  const item = { id: 'a', name: 'Pagos', kind: 'script', script: 'echo hola' }
  expect(tool('run_automation').sees![0]!.pick({ items: [item] }, { automation: 'a' })).toEqual({ name: 'Pagos', kind: 'script', script: 'echo hola' })
})
