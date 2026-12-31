/** What can be asked from outside, each tied to the handler the window calls. */
import { HIDES, OWN } from '../../preload/own'
import { ICONS, LABEL_MOST } from '../../preload/bot-labels'
import { MODELS } from '../../preload/models'
import { CONTROL } from '../tmux'
import { NEEDS } from '../../preload/bot-templates'

/** A JSON Schema; with `or`, what goes when it does not come. */
interface Kind {
  type: string
  description: string
  or?: unknown
  /** What always goes, whoever calls, or what it says of the thing seen: it is not offered. */
  is?: unknown | ((seen: unknown) => unknown)
  [more: string]: unknown
}
export interface Tool {
  name: string
  say: string
  channel: string
  /** In the order the handler takes them; one without `or` has to come, and one with `is` never does. */
  args: [string, Kind][]
  /** MC16: what the person reads before saying yes; without it, it is done at once. */
  leave?: string
  /** When it only sometimes needs it. */
  when?: (args: Record<string, unknown>, seen: unknown) => boolean
  /** MC22: what is behind the arguments: the channel that looks, what it takes of them, and what the person has to see. */
  sees?: { channel: string; args: string[]; pick: (answer: unknown, args: Record<string, unknown>) => Record<string, unknown> | undefined }[]
}

const text = (description: string): Kind => ({ type: 'string', description })
const WORK = text('Id of the work, as list_works gives it')
const REPO = text('Id of the project, as list_projects gives it')
const URL = text('Address of the MR, as list_mrs gives it')
const BOT = text('Id of the bot, as list_bots gives it')
const CLUSTER = text('Name of the cluster, as list_clusters gives it')
const SIDE: Kind = { type: 'object', description: 'An environment: a cluster or, with `ns`, one of its namespaces', properties: { cluster: CLUSTER, ns: text('Its namespace') }, required: ['cluster'], additionalProperties: false }

const tool = (name: string, channel: string, say: string, args: Record<string, Kind> = {}): Tool => ({ name, say, channel: `atril:${channel}`, args: Object.entries(args) })

export const LOOKS: Tool[] = [
  tool('list_works', 'ws:list', 'The open works: their project, branch, title and whether their agent is there.'),
  tool('list_states', 'status:list', 'What each agent is doing, by the id of its work: working, done, needs-you…'),
  tool('what_next', 'nextup:get', 'What is up to the person now, in order: agents that wait and tasks.'),
  tool('list_closed_works', 'history:list', 'The works already closed.'),
  tool('list_worktrees', 'ws:trees', 'The worktrees each work has made for itself, by its id: how far each one is and when it last moved.'),
  tool('list_clashes', 'radar:get', 'The works that change the same files.'),
  tool('list_off_plan', 'radar:outside', 'What each work changes that its plan did not name, by the id of the work.'),
  tool('work_background', 'status:background', "What a work's agent left running when it last stopped: a server, long tests.", { work: WORK }),
  tool('work_question', 'status:wait', "What a work's agent is waiting for; null when it waits for nothing. Of a permission, `judged` says whether it looks safe and what it does.", { work: WORK }),
  tool('list_allowed', 'status:allowed', 'The kinds of command a work no longer asks for, since the person said “Always allow”.', { work: WORK }),
  tool('work_request', 'open:request', 'What a work was asked to do.', { work: WORK }),
  tool('work_activity', 'activity:get', "A work's latest steps, the newest first.", { work: WORK }),
  tool('last_activity', 'activity:latest', 'The latest step of every work.'),
  tool('work_team', 'subagents:team', "A work's subagents: what each was asked, did and answered.", { work: WORK }),
  tool('list_subagents', 'subagents:get', "A work's subagents and when each began and ended.", { work: WORK }),
  tool('subagent_log', 'subagents:log', 'What one subagent did, line by line.', { work: WORK, subagent: text('Id of the subagent, as list_subagents gives it') }),
  tool('work_cost', 'cost:get', 'The tokens a work has used and what they would cost.', { work: WORK }),
  tool('work_context', 'cost:context', "How full the agent's context is.", { work: WORK }),
  tool('spend', 'cost:spend', 'The tokens used today and in the last 7 days, by work.'),
  tool('plan_usage', 'usage:get', "How much of the Claude plan is used, and when it comes back."),
  tool('read_conversation', 'chat:page', "A page of a work's conversation, the latest unless `cursor` asks for the one before. It has what was said, the steps, and what happened: an `event` may hold what a command the person ran printed. Of each command of the agent, `command` as it was run (`cut` when longer) and `out`, the end of what it answered, with `more` lines before it; `lost`, it ended and its answer is not known.", { work: WORK, cursor: { ...text('What the page before gave as `cursor`'), or: '' } }),
  tool('find_in_conversation', 'chat:find', "Words said in a work's conversation.", { work: WORK, words: text('What to look for') }),
  tool('find_everywhere', 'chat:find-all', 'Words said in the conversation of any open work.', { words: text('What to look for, three letters or more') }),
  tool('kept_messages', 'chat:kept', 'The messages of a work the person kept.', { work: WORK }),
  tool('conversation_picture', 'chat:shot', 'A picture of the conversation.', { work: WORK, picture: text('One of the `shots` of a message') }),
  tool('work_picture', 'chat:media', "A picture of the work's folder or given to its agent.", { work: WORK, path: text('Its path in the work') }),
  tool('list_files', 'chat:names', "The files of a work's folder.", { work: WORK }),
  tool('describe_links', 'chat:links', 'What up to six links of a conversation are: an MR, a task or a design.', { links: { type: 'array', items: { type: 'string' }, description: 'The addresses' } }),
  tool('work_places', 'out:places', "The task and the MR of a work.", { work: WORK }),
  tool('changed_files', 'code:list', 'The files a work has changed.', { work: WORK }),
  tool('read_file', 'code:file', "A file of a work, with its changes marked.", { work: WORK, path: text('Its path in the work') }),
  tool('list_kept_points', 'back:list', "The points a work's files can go back to.", { work: WORK }),
  tool('look_back', 'back:look', 'What going back to a point would change; it changes nothing.', { work: WORK, to: text('The point, one of `at` of list_kept_points') }),
  tool('work_documents', 'flow:docs', "A work's contract: its proposal and specs.", { work: WORK }),
  tool('work_boxes', 'flow:boxes', "A work's checklist, box by box, with the files of each.", { work: WORK }),
  tool('box_diff', 'flow:boxdiff', 'What one box changed in one file.', { work: WORK, box: { type: 'number', description: 'Its `index` in work_boxes' }, path: text('The file') }),
  tool('work_review', 'flow:review', 'What a work promised and what proved it.', { work: WORK }),
  tool('work_tests', 'flow:tests', "A work's new tests, and whether each was seen red and then green.", { work: WORK }),
  tool('work_proof', 'flow:proof', "The proof video of a work's MR.", { work: WORK, again: { type: 'boolean', description: 'Ask the forge again', or: false } }),
  tool('qa_status', 'qa:status', 'Where the tests of a work stand.', { work: WORK }),
  tool('qa_report', 'qa:report', "The result of a work's tests, criterion by criterion.", { work: WORK }),
  tool('qa_before_and_now', 'qa:before', 'The screen of a criterion, in the run before and in this one.', { work: WORK, criterion: text('Its id in qa_report') }),
  tool('qa_screens', 'qa:live', 'What the browser, the emulator or the iPhone under test shows now.', { work: WORK, only: { type: 'string', enum: ['chrome', 'safari', 'android', 'ios'], description: 'Give the picture of this one', or: undefined } }),
  tool('qa_mr', 'qa:mrFor', "The MR where a work's tests can be posted.", { work: WORK }),
  tool('list_mrs', 'mr:list', "The person's MRs, those to review and those followed, asked of the forge."),
  tool('read_mr', 'mr:page', 'An MR: its description, its files with their diff, its reviewers.', { url: URL }),
  tool('mr_threads', 'mr:threads', 'The comments of an MR, by thread.', { url: URL }),
  tool('mr_commits', 'mr:commits', 'The commits of an MR.', { url: URL }),
  tool('mr_checks', 'mr:checks', 'The checks of an MR.', { url: URL }),
  tool('mr_scores', 'mr:scoreOf', 'How critical each MR was found; it asks for no new score.', { urls: { type: 'array', items: { type: 'string' }, description: 'Addresses, as list_mrs gives them' } }),
  tool('mr_drafts', 'mr:draftsOf', "The comments of Libretto's review of an MR, not posted yet.", { url: URL }),
  tool('mr_work', 'mr:workFor', 'Whether an MR has a work in Atril.', { url: URL }),
  tool('mr_agent', 'mr:ciAgent', "The branch of the agent that works on an MR, or null.", { url: URL }),
  tool('new_mr', 'mr:newStart', 'What a new MR of a work would begin with; it creates nothing.', { work: WORK }),
  tool('find_reviewers', 'mr:newPeople', "People who can review a work's MR.", { work: WORK, name: text('Part of the name') }),
  tool('list_branches', 'mr:branches', 'The branches of each project, and how far each is from the main one.'),
  tool('read_branch', 'mr:branch', "One work's branch.", { work: WORK }),
  tool('list_tasks', 'jira:inbox', "The person's Jira tasks."),
  tool('list_projects', 'repos:list', 'The projects open in Atril.'),
  tool('list_folders', 'open:places', 'Git folders near the open projects.'),
  tool('list_forge_projects', 'open:repos', "The person's projects in a forge.", { forge: { type: 'string', enum: ['github', 'gitlab'], description: 'Which one' } }),
  tool('project_harness', 'harness:get', "What a project gives its agents: instructions, tests, hooks.", { project: REPO }),
  tool('project_carry', 'repos:carrySuggest', 'The files out of git a new work of a project could need.', { project: REPO }),
  tool('project_libretto', 'libretto:state', "A project's ideas in line, changes under way and specs.", { project: REPO }),
  tool('list_libretto', 'libretto:repos', 'How many ideas and changes each project has.'),
  tool('project_lessons', 'libretto:lessons', "A project's lessons; `noCheck` marks the ones without a working check.", { project: REPO }),
  tool('project_specs', 'libretto:specs', "Whether a project's specs still say what its code does.", { project: REPO }),
  tool('list_skills', 'skills:list', 'The skills and commands installed.', { project: { ...REPO, or: undefined } }),
  tool('read_skill', 'skills:read', 'The whole file of a skill or a command.', {
    skill: { type: 'object', description: 'Which one', properties: { path: text('Its `path` in list_skills'), repoId: REPO }, required: ['path'], additionalProperties: false }
  }),
  tool('skills_use', 'skills:usage', 'How much each skill has been used.'),
  tool('list_plugins', 'skills:catalog', 'The plugins installed and those to be had.', { project: { ...REPO, or: undefined } }),
  tool('list_automations', 'auto:get', 'The automations, with what each did last.'),
  tool('list_line', 'line:get', 'The tasks lined up to be done one after another.'),
  tool('list_bots', 'bots:get', "The bots, their messages, what they wait for, and the label and icon that say what each takes care of; `next`, the one that waits to be made in OpenBot."),
  tool('bot_templates', 'bots:templates', 'What a new bot can begin as, by group: name, what it has to do, label, icon, the schedule it suggests and the account it needs. Spends nothing.'),
  tool('bot_routines', 'bots:routines', 'The routines of a bot.', { bot: BOT }),
  tool('bot_instructions', 'bots:instructions', 'The instructions of a bot.', { bot: BOT }),
  tool('list_clusters', 'pods:clusters', "The person's Kubernetes clusters."),
  tool('list_pods', 'pods:list', 'The pods of a cluster: which are down, why and since when.', { cluster: CLUSTER }),
  tool('list_watched_pods', 'pods:watched', 'What is watched in the clusters, and whether Claude looks into why it falls: the person is told when it goes down.'),
  tool('read_pod', 'pods:detail', 'The last lines of a pod and what happened to it.', {
    cluster: CLUSTER,
    pod: {
      type: 'object',
      description: 'As list_pods gives it',
      properties: { ns: text('Its namespace'), name: text('Its name'), container: text('The one to read'), before: { type: 'boolean', description: 'Read the run before' } },
      required: ['ns', 'name', 'container', 'before'],
      additionalProperties: true
    }
  }),
  tool('pod_change', 'pods:change', 'What the last deployment of a pod changed: its versions and, when a project here has them, the commits between with their MRs.', { cluster: CLUSTER, ns: text('Its namespace'), of: text('Its `of` in list_pods') }),
  tool('pod_usage', 'pods:usage', 'What the containers of a pod use now and in what Atril has seen, up to three hours: `measures` are [time in ms, thousandths of a core, bytes], beside their limits.', { cluster: CLUSTER, ns: text('Its namespace'), pod: text('Its name') }),
  tool('list_rollouts', 'pods:rollouts', 'The Deployments of a cluster that are changing their pods, stuck or paused, or ended in the last five minutes: how many pods each wants, how many have the new version and how many do not answer yet. None also when they cannot be read.', { cluster: CLUSTER }),
  tool('compare_environments', 'pods:compare', 'The versions of the Deployments of two environments, side by side: those that are the `same`, and of the others each image with its version in `from` and in `to`. An empty namespace in `ns` is a side that does not have it, or that cannot see it when its `only` is true.', { from: SIDE, to: SIDE }),
  tool('left_to_deploy', 'pods:left', 'The commits, with their MRs, between two versions of an image, both ways: `ahead`, only in the first; `behind`, only in the second. `nowhere` when no single project here has both.', {
    from: text('The first of `ask` in compare_environments'),
    to: text('The second')
  }),
  tool('search_logs', 'pods:logs', 'What all the pods of a service said lately: `groups`, its errors, the same ones together with how many times and in how many pods; and `lines`, the last 200, or the last 200 that have a text. `more`, `wrong` and `kinds`, how many different errors there were, say when something is missing.', {
    cluster: CLUSTER,
    ns: text('Its namespace'),
    of: text('Its `of` in list_pods'),
    minutes: { type: 'integer', enum: [15, 60, 360], description: 'How far back', or: 60 },
    find: { type: 'string', description: 'What the lines have to have', or: '' }
  }),
  tool('pod_brief', 'pods:brief', 'A pod that is down told in a text for a new task, without what looks like a key.', { cluster: CLUSTER, ns: text('Its namespace'), pod: text('Its name'), said: { type: 'string', description: 'What is known already of why it fell', or: undefined } }),
  tool('list_notices', 'notices:list', 'The notices, the newest first.'),
  tool('notice_settings', 'notify:get', 'Which notices reach the Mac, and when.'),
  tool('check_tools', 'doctor', 'Which tools of the Mac that Atril needs are installed.'),
  tool('jira_connection', 'settings:jira:status', 'Whether Jira is connected, never its token.'),
  tool('find_boards', 'settings:jira:searchBoards', 'The Jira boards that can be chosen.', { name: text('Part of the name') }),
  tool('forge_connection', 'settings:forge:status', 'Whether a forge is connected, never its token.', { forge: { type: 'string', enum: ['github', 'gitlab'], description: 'Which one' } }),
  tool('list_dictation_models', 'dictation:get', 'The models that turn the voice into words: what each is good for, its size, whether it is here and which is used.'),
  tool('atril_settings', 'ui:get', "Atril's own choices: theme, language and the like.")
]

const act = tool
/** What goes out, deletes, installs or lets something run alone: the title is what the band says. */
const ask = (leave: string, ...args: Parameters<typeof tool>): Tool => ({ ...tool(...args), leave })
type Row = Record<string, unknown>
const obj = (v: unknown): Row => (v ?? {}) as Row
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.map(obj) : [])
const some = (row: Row | undefined, ...fields: string[]): Row | undefined => row && Object.fromEntries(fields.flatMap((f) => (row[f] === undefined ? [] : [[f, row[f]]])))
const seeing = (t: Tool, channel: string, args: string[], pick: NonNullable<Tool['sees']>[number]['pick'], when?: Tool['when']): Tool => ({ ...t, sees: [...(t.sees ?? []), { channel: `atril:${channel}`, args, pick }], ...(when && { when }) })
const byId = (field: string) => (list: unknown, args: Row) => rows(list).find((r) => r['id'] === args[field])
/** Which work, by the names the person knows it by. */
const theWork = (t: Tool, when?: Tool['when']): Tool => seeing(t, 'ws:list', [], (list, args) => some(byId('work')(list, args), 'title', 'branch', 'jiraKey', 'path', 'auto'), when)
const theAutomation = (t: Tool): Tool => seeing(t, 'auto:get', [], (a, args) => some(byId('automation')(obj(a)['items'], args), 'name', 'kind', 'when', 'text', 'script', 'opens', 'approved', 'entries', 'erase', 'bot', 'repoId', 'on', 'auto'))
/** AU34: each line with its size, as its run says it. */
const theClean = (t: Tool): Tool => seeing(t, 'auto:get', [], (a, args) => {
  const run = rows(obj(a)['runs']).find((r) => r['id'] === args['run'])
  const at = rows(run?.['clean']).map((l) => l['id'])
  const ids = Array.isArray(args['ids']) ? (args['ids'] as unknown[]) : []
  if (!run || run['freed'] !== undefined || run['erasing'] || run['state'] === 'failed' || ids.length === 0 || !ids.every((id) => at.includes(id))) return undefined
  return { name: run['name'], delete: ids.map((id) => (run['lines'] as string[])[at.indexOf(id)]) }
})
const theRoutine = (t: Tool): Tool => seeing(t, 'bots:routines', ['bot'], (list, args) => some(byId('routine')(list, args), 'name', 'instruction', 'schedule', 'active'))
const theDraft = (t: Tool): Tool => seeing(t, 'mr:draftsOf', ['mr'], (d, args) => {
  return some(byId('draft')(obj(d)['drafts'], args), 'file', 'line', 'text')
})
const theRequest = (t: Tool): Tool => seeing(t, 'bots:get', [], (b, args) => {
  const bot = byId('bot')(obj(b)['bots'], args)
  const wait = rows(bot?.['waits']).find((w) => w['id'] === args['request'])
  return wait && { bot: bot!['name'], ...wait }
})
const theIdea = (t: Tool): Tool => seeing(t, 'libretto:state', ['project'], (l, args) => some(rows(obj(l)['queued']).find((q) => q['name'] === args['name']), 'ask', 'reading'))
const theBot = (t: Tool): Tool => seeing(t, 'bots:get', [], (b, args) => {
  const bot = byId('bot')(obj(b)['bots'], args)
  return bot && { bot: bot['name'] }
})
const theMr = (t: Tool): Tool => seeing(t, 'mr:page', ['mr'], (p) => (obj(p)['head'] === undefined ? undefined : some(obj(p), 'head', 'about')))
/** Where it is and what it says; what is answered to it meanwhile does not change it. */
const said = (thread: Row | undefined, comment: Row | undefined): Row | undefined => comment && { ...some(thread, 'file', 'line'), ...some(comment, 'author', 'body') }
const theThread = (t: Tool): Tool => seeing(t, 'mr:threads', ['mr'], (m, args) => {
  const change = obj(args['change'])
  const thread = rows(obj(m)['threads']).find((x) => x['id'] === (args['thread'] ?? change['thread']))
  const comments = rows(thread?.['comments'])
  return said(thread, args['change'] ? comments.find((c) => c['id'] === change['comment']) : comments[0])
})
const theComment = (t: Tool): Tool => seeing(t, 'mr:threads', ['mr'], (m, args) => {
  const is = (c: Row): boolean => c['id'] === args['comment']
  const thread = rows(obj(m)['threads']).find((x) => rows(x['comments']).some(is))
  return said(thread, rows(thread?.['comments']).find(is))
})
const none = { type: 'object', description: '' }
const shape = (description: string, properties: Record<string, Kind>, needed = Object.keys(properties)): Kind => ({ type: 'object', description, properties, required: needed, additionalProperties: false })
const oneOf = (description: string, ...values: string[]): Kind => ({ type: 'string', enum: values, description })
const maybe = (k: Kind): Kind => ({ ...k, or: undefined })
const bool = (description: string): Kind => ({ type: 'boolean', description })
const num = (description: string): Kind => ({ type: 'integer', description })
const always = (is: unknown): Kind => ({ ...none, is })
const MODEL = oneOf('Model of Claude; without a version, its latest', ...MODELS)
const EFFORT = oneOf('How much it thinks', 'default', 'low', 'medium', 'high', 'xhigh', 'max')
const PLATFORM = oneOf('Where', 'chrome', 'safari', 'android', 'ios')
const THREAD = text('Id of the thread, as mr_threads gives it')
const DRAFT = text('Id of the draft, as mr_drafts gives it')
const TASK = shape('The task, as list_tasks gives it', { key: text('Its key'), components: { type: 'array', items: { type: 'string' }, description: 'Its components' } })
const SKILL = shape('Which one', { path: text('Its `path` in list_skills'), repoId: REPO }, ['path'])
const AUTOMATION = text('Id of the automation, as list_automations gives it')
const DICTATION = oneOf('Which, as list_dictation_models gives it', 'parakeet', 'whisper-small', 'whisper-turbo')
const LABEL = text(`What it takes care of, in ${LABEL_MOST} characters at most`)
const ICON = oneOf('Its icon; without it, the one its words say', ...ICONS.map((i) => i.id))
const LINED = text('Id of the task, as list_line gives it')
const CHANGE = text('Name of the change, as project_libretto gives it')

/** What changes something. Each with `leave` waits for the person's yes. */
export const ACTS: Tool[] = [
  theWork(ask('Tell an agent', 'write_to_agent', 'status:compose', "Writes to a work's agent, or to one of its running subagents, as the person would.", { work: WORK, text: text('What to say'), subagent: maybe(text('Id of a running subagent, as work_team gives it; without it, the agent of the work')), summary: maybe(text('The same in 8 words at most, for the person who watches them talk')) }), (args, work) => /^\s*[!/]/.test(String(args['text']).replace(CONTROL, '')) || obj(work)['auto'] === true),
  theWork(ask('Tell an agent', 'answer_question', 'status:answer', "Answers a question of a work's agent, or tells it to go on.", {
    work: WORK,
    answer: {
      description: 'One of its options, other words, or go on',
      type: 'object',
      oneOf: [
        shape('An option', { question: num('Which question, from 0'), option: num('Which option, from 0') }),
        shape('Other words', { question: num('Which question, from 0'), other: text('The words') }),
        shape('Go on', { continue: { type: 'boolean', const: true, description: 'true' } })
      ]
    }
  }), (args, work) => typeof obj(args['answer'])['other'] === 'string' && obj(work)['auto'] === true),
  theWork(seeing(ask('Let an agent do what it asks', 'allow_agent', 'status:answer', 'Says yes once to what an agent asks permission for; work_question tells what. “Always” is left out: it is for the person to stop being asked.', { work: WORK, answer: always({ allow: true }) }), 'status:wait', ['work'], (w) => (obj(w)['kind'] === 'permission' ? { ...some(obj(w), 'permission'), since: new Date(Number(obj(w)['since']) * 1000).toLocaleTimeString() } : undefined))),
  act('refuse_agent', 'status:answer', 'Says no to what an agent asks permission for.', { work: WORK, answer: always({ deny: true }) }),
  act('ask_again', 'status:askAgain', 'Makes a work ask again for a kind of command it no longer asked for.', { work: WORK, kind: text('The kind, as list_allowed gives it') }),
  act('pause_work', 'status:pause', "Stops a work's agent where it is.", { work: WORK }),
  act('resume_work', 'status:resume', 'Lets a paused agent go on.', { work: WORK }),
  act('compact_work', 'status:compact', "Shortens what a work's agent remembers.", { work: WORK }),
  act('tune_work', 'ws:tune', "Changes the model and effort of a work's agent.", { work: WORK, to: shape('Both', { model: MODEL, effort: EFFORT }) }),
  // W1732: with a task it starts an agent that goes on alone; without one, plain Claude.
  { ...ask('Start an agent that goes on alone', 'open_work', 'ws:open', 'Opens a work with an agent of its own.', { project: REPO, branch: text('Name of its branch'), agent: always('claude'), model: maybe(MODEL), task: maybe(text('What to do')), auto: always(undefined), worktree: always(undefined), effort: maybe(EFFORT) }), when: (args) => args['task'] !== undefined },
  act('reopen_work', 'ws:reopen', "Starts a work's agent again where it was.", { work: WORK, more: always(false) }),
  theWork(ask('Close a work', 'close_work', 'ws:remove', 'Closes a work and takes away its folder.', { work: WORK })),
  theWork(ask('Take a work off the list', 'forget_work', 'ws:forget', 'Takes off the list a work whose folder is gone.', { work: WORK })),
  theWork(ask('Clean up a work', 'clean_up_work', 'ws:cleanup', 'Has its agent clean up what a merged work left.', { work: WORK })),
  act('talk_about_project', 'open:talk', 'Opens a conversation about a project, without a task.', { project: REPO }),
  act('keep_message', 'chat:keep', 'Keeps a message of a conversation, or stops keeping it.', {
    work: WORK,
    message: shape('As read_conversation gives it', { id: text('Its id'), at: text('Its time'), who: oneOf('Whose', 'person', 'agent'), text: text('Its text') }),
    keep: bool('false to stop keeping it')
  }),
  theWork(ask('Take the files of a work back', 'go_back', 'back:go', 'Leaves the files of a work as they were at a kept point.', { work: WORK, point: text('The one asked to look_back'), seen: text('The `seen` that look_back gave') })),
  act('settle_back', 'back:settle', 'Gives up undoing the last going back.', { work: WORK }),
  act('ask_aside', 'chat:aside', 'Asks Claude something about a conversation, with the last of what was said in it, without its agent knowing. It spends quota.', { work: WORK, question: text('The question') }),
  act('suggest_request', 'refine:ask', 'Has Claude put a request in better words. It spends quota.', { text: text('The request') }),

  act('propose_start', 'jira:proposeStart', 'What a task would start with: project, branch, folder.', { task: TASK, project: maybe(REPO), model: maybe(MODEL), auto: always(undefined), effort: maybe(EFFORT), branch: maybe(text('A branch of your own instead of the proposed one, to know what it would do')) }),
  act('place_task', 'jira:place', 'Says which project a task belongs to.', { task: TASK, project: REPO }),
  ask('Start a task of Jira that goes on alone', 'start_task', 'jira:start', 'Starts a task of Jira: its work and its agent.', {
    task: shape('With what propose_start gave', { key: text('Its key'), components: { type: 'array', items: { type: 'string' }, description: 'Its components' }, summary: text('Its title'), repoId: REPO, branch: text('Its branch'), model: MODEL, effort: EFFORT }, ['key', 'components', 'repoId', 'branch', 'model'])
  }),
  act('propose_split', 'split:propose', 'Has Claude propose how to divide a big task. It spends quota.', { key: text('Key of the task') }),
  ask('Create tasks in Jira', 'create_split', 'split:create', 'Creates in Jira the pieces of a divided task.', {
    key: text('Key of the task'),
    criteria: { type: 'array', items: { type: 'string' }, description: 'Those propose_split gave' },
    pieces: { type: 'array', items: shape('A piece', { title: text('Its title'), criteria: { type: 'array', items: { type: 'integer' }, description: 'Which criteria, from 0' }, onTop: bool('Whether it builds on the piece before it, so that it starts from its branch; true when not said') }, ['title', 'criteria']), description: 'The pieces' }
  }),
  theWork(ask('Write in a task of Jira', 'tell_task', 'out:task', "Writes a comment in the work's task.", { work: WORK, words: text('What to write') })),
  theWork(ask('Pass a work to Jira', 'work_to_jira', 'flow:toJira', "Writes the work's contract in its task.", { work: WORK })),
  ask('Put in line a task that will go on alone', 'line_up', 'line:add', 'Puts a task in the line, to be started when its turn comes.', { task: shape('The task', { text: text('What to do'), repoId: REPO, branch: text('Its branch'), model: MODEL, effort: EFFORT }, ['text', 'repoId', 'branch']) }),
  act('move_in_line', 'line:move', 'Moves a task in the line.', { task: LINED, by: { ...num('-1, a place sooner; 1, a place later'), enum: [-1, 1] } }),
  ask('Take a task out of the line', 'take_out_of_line', 'line:remove', 'Takes a task out of the line.', { task: LINED }),
  seeing(ask('Start or stop the line', 'turn_line', 'line:turn', 'Lets the line start its tasks by itself, or stops it.', { on: bool('Whether it runs') }), 'line:get', [], (l) => ({ on: obj(l)['on'], tasks: rows(obj(l)['tasks']).map((x) => some(x, 'text', 'repoId', 'branch', 'model', 'auto')) })),

  ask('Write in an MR', 'comment_line', 'mr:commentLine', 'Comments on a line of an MR.', {
    mr: URL,
    note: shape('Where and what', { head: text('Its last commit, as read_mr gives it'), file: text('The file'), oldFile: text('Its name before; the same if it did not change'), line: num('The line'), old: num('The line before the change'), body: text('What to say') }, ['head', 'file', 'oldFile', 'line', 'body'])
  }),
  theThread(ask('Reply in an MR', 'reply_thread', 'mr:reply', 'Replies to a thread of an MR.', { mr: URL, thread: THREAD, text: text('What to say') })),
  theThread(ask('Resolve a thread of an MR', 'resolve_thread', 'mr:resolve', 'Marks a thread as resolved, or opens it again.', { mr: URL, thread: THREAD, resolved: bool('false to open it again') })),
  theComment(ask('React in an MR', 'react', 'mr:react', 'Puts or takes away a reaction to a comment.', { mr: URL, comment: text('Id of the comment'), emoji: text('Which'), on: bool('false to take it away') })),
  theMr(ask('Approve an MR', 'approve_mr', 'mr:approve', 'Approves an MR.', { mr: URL, head: text('Its last commit, as read_mr gives it'), confirmed: always(true) })),
  theMr(ask('Merge an MR', 'merge_mr', 'mr:merge', "Merges one of the person's MRs.", { mr: URL, confirmed: always(true) })),
  theThread(ask('Apply a suggested change', 'apply_change', 'mr:applyChange', 'Commits a change somebody suggested in an MR.', { mr: URL, change: { type: 'object', description: 'As mr_threads gives it, with its thread, comment, place and head', properties: {}, additionalProperties: true }, confirmed: always(true) })),
  theWork(ask('Open an MR', 'create_mr', 'mr:newCreate', "Pushes a work's branch and opens its MR.", {
    work: WORK,
    mr: shape('What it says', { head: text('Its last commit, as new_mr gives it'), title: text('Its title'), body: text('Its description'), draft: bool('As a draft'), reviewers: { type: 'array', items: { type: 'object', description: 'As find_reviewers gives it' }, description: 'Who reviews' } }),
    confirmed: always(true)
  })),
  act('write_mr', 'mr:newWrite', 'Has Claude write the description of an MR. It spends quota.', { work: WORK, short: bool('A short one') }),
  act('open_mr_work', 'mr:openWork', 'Opens a work on the branch of an MR.', { mr: URL }),
  act('fix_checks', 'mr:fixCi', 'Has an agent fix the failed checks of an MR.', { mr: URL }),
  act('fix_thread', 'mr:fixThread', 'Has an agent do what a thread asks.', { mr: URL, thread: THREAD }),
  ask('Tell an agent', 'fix_lines', 'mr:fixLines', 'Has an agent change some lines of an MR.', { mr: URL, lines: shape('Which and how', { file: text('The file'), from: num('First line'), to: num('Last line'), code: text('The lines as they are'), words: text('What to do') }) }),
  theWork(ask('Update a branch with its base', 'update_branch', 'mr:updateBranch', "Brings the base into a work's branch and pushes it.", { work: WORK })),
  act('solve_clash', 'mr:solveBranch', "Has a work's agent solve a clash with the base.", { work: WORK }),
  act('score_mr', 'mr:score', 'Has Claude say how hard and risky an MR is. It spends quota.', { mr: URL }),
  act('review_mr', 'mr:review', 'Has Claude review an MR and leave drafts only the person sees. It spends quota.', { mr: URL }),
  act('suggest_reply', 'mr:suggest', 'Has Claude write a draft reply to a thread. It spends quota.', { mr: URL, thread: THREAD, hint: maybe(text('What it should say')) }),
  act('discard_draft', 'mr:discardDraft', 'Throws away a draft.', { mr: URL, draft: DRAFT }),
  theDraft(ask('Publish a draft in an MR', 'publish_draft', 'mr:publishDraft', 'Publishes a draft on its line.', { mr: URL, draft: DRAFT })),
  theDraft(ask('Send a draft reply in an MR', 'send_draft', 'mr:sendDraft', 'Sends a draft reply to its thread.', { mr: URL, draft: DRAFT })),

  act('take_tests', 'qa:take', "Takes a work's screen to try it by hand.", { work: WORK }),
  act('give_tests', 'qa:give', "Gives a work's screen back to its agent.", { work: WORK }),
  act('start_tests', 'qa:launch', 'Tests a work live. With `on`, only on those devices, and only those are seen; what was being tested elsewhere ends.', { work: WORK, target: maybe(text('Its key, as qa_status gives it')), on: maybe({ type: 'array', items: { type: 'string', enum: ['chrome', 'safari', 'android', 'ios'] }, minItems: 1, description: 'Only where the person said: `chrome` is the web, `ios` an iPhone' }) }),
  act('stop_tests', 'qa:stop', 'Stops what a work is tested on.', { work: WORK }),
  act('test_again', 'qa:retest', 'Has a check of a work tested again.', { work: WORK, check: text('The check') }),
  act('choose_target', 'qa:choose', 'Chooses what a work is tested on.', { work: WORK, target: text('Its key, as qa_status gives it') }),
  act('test_elsewhere', 'qa:other', 'Also tests on another platform, or stops doing it.', { work: WORK, platform: PLATFORM, on: bool('false to stop') }),
  act('touch_screen', 'qa:touch', 'Presses, writes or scrolls in what is under test.', {
    work: WORK,
    platform: PLATFORM,
    act: {
      type: 'object',
      description: 'One thing',
      oneOf: [
        shape('Press', { press: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'Where, from 0 to 1 across and down' } }),
        shape('Write', { write: text('What') }),
        shape('Enter', { enter: { type: 'boolean', const: true, description: 'true' } }),
        shape('Scroll', { scroll: oneOf('Where to', 'up', 'down') })
      ]
    }
  }),
  act('what_is_there', 'qa:point', 'What piece of the app is at a point of the screen under test.', { work: WORK, platform: PLATFORM, at: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'Where, from 0 to 1 across and down' } }),
  { ...ask('Install Node', 'fix_target', 'qa:fix', 'Puts right what a test needs to start.', { work: WORK, fix: oneOf('What qa_status says is missing', 'pick-manual', 'install-node', 'install-android-studio', 'create-avd', 'update-xcode', 'open-xcode', 'open-workspace') }), when: (args) => args['fix'] === 'install-node' },
  theWork(ask('Run a command to test a work', 'add_target', 'qa:manual', 'Says by hand how a work is started to be tested.', { work: WORK, how: shape('How', { platform: PLATFORM, dir: text('Folder'), command: text('Command') }) })),
  act('remove_target', 'qa:unmanual', 'Forgets it.', { work: WORK, target: text('Its key') }),
  theWork(ask('Report a failure', 'report_failure', 'qa:bug', 'Tells a failure to Jira or to the agent.', { work: WORK, failure: shape('Which', { to: oneOf('Whom', 'jira', 'agent'), title: text('Its title'), body: text('What happens') }) })),
  act('prepare_report', 'qa:preparePublish', 'Shows the report of the tests as it would be published, and gives the `token` to do it.', { work: WORK }),
  theWork(seeing(ask('Publish the report of the tests', 'publish_report', 'qa:publish', 'Publishes the report of the tests in its MR.', { work: WORK, token: text('The one prepare_report gave') }), 'qa:report', ['work'], (q) => some(q === null ? undefined : obj(q), 'criteria', 'entries', 'head'))),

  act('queue_idea', 'libretto:queue', 'Keeps an idea in the queue of a project.', { project: REPO, text: text('The idea') }),
  act('edit_idea', 'libretto:edit', 'Changes an idea of the queue.', { project: REPO, name: CHANGE, text: text('What it says now') }),
  theIdea(ask('Throw away an idea', 'drop_idea', 'libretto:drop', 'Throws away an idea of the queue.', { project: REPO, name: CHANGE })),
  theIdea(ask('Start an idea that goes on alone', 'start_idea', 'libretto:start', 'Opens a work for an idea of the queue.', { project: REPO, name: CHANGE })),
  theIdea(ask('Create a task in Jira', 'idea_to_jira', 'libretto:jira', 'Creates in Jira the task of an idea.', { project: REPO, name: CHANGE })),
  act('spend_lessons', 'libretto:retro', 'Has an agent spend the lessons of a project.', { project: REPO }),
  ask('Prepare a project for Libretto', 'prepare_project', 'libretto:init', 'Writes in a project what Libretto needs.', { project: REPO }),
  act('save_document', 'flow:save', "Saves a document of a work's change.", { work: WORK, change: CHANGE, name: text('Its name'), text: text('What it says now'), read: num('The `mtimeMs` work_documents gave') }),

  theBot(ask('Send a message to a bot', 'tell_bot', 'bots:send', 'Writes to a bot.', { bot: BOT, text: text('What to say') })),
  theRequest(ask('Answer a bot', 'answer_bot', 'bots:answer', 'Answers what a bot asks.', { bot: BOT, request: text('Id of what it asks'), answers: { type: 'object', description: 'Its answers, by question', properties: {}, additionalProperties: { type: 'array', items: { type: 'string' } } } })),
  theRequest(ask('Let a bot do what it asks', 'allow_bot', 'bots:allow', 'Says yes or no to what a bot asks permission for.', { bot: BOT, request: text('Id of what it asks'), yes: bool('Whether it may') })),
  theBot(ask('Change what a bot is told', 'instruct_bot', 'bots:instruct', 'Changes the instructions of a bot.', { bot: BOT, text: text('What it is told now'), before: text('What bot_instructions gave') })),
  act('name_bot', 'bots:profile', 'Changes the name, title or description of a bot.', { bot: BOT, to: shape('Which', { name: text('Its name'), title: text('Its title'), description: text('What it does') }, []) }),
  act('label_bot', 'bots:label', 'Changes what a bot is said to take care of; an empty label takes it off.', { bot: BOT, to: shape('Which', { label: LABEL, icon: ICON }, ['label']) }),
  ask('Ask for a new bot', 'new_bot', 'bots:new', "Keeps a bot as the one that waits to be made, copies its instructions in the person's clipboard and opens OpenBot, where the person makes it; one at a time. With `schedule` it also works by itself, and each time spends from the bot's plan.", { bot: shape('Which', { name: text('Its name'), text: text('What it has to do: its instructions'), label: LABEL, icon: ICON, schedule: shape('As bot_templates gives it: `minute` with hourly, `time` with the others, and `weekday` too, 0 for Sunday, with weekly', { kind: oneOf('How often', 'hourly', 'daily', 'weekdays', 'weekly'), minute: num('Of each hour'), time: text('HH:MM'), weekday: num('0 to 6') }, ['kind']), needs: oneOf('The account it needs, that the person connects in OpenBot', ...NEEDS) }, ['name', 'text']) }),
  seeing(ask('Forget the new bot', 'forget_new_bot', 'bots:forget-new', 'Forgets the bot that waits to be made; one that is already there stays.'), 'bots:get', [], (b) => some(obj(b)['next'] as Row | undefined, 'name', 'text')),
  act('dress_bot', 'bots:face', 'Changes the face of a bot.', { bot: BOT, face: { type: 'object', description: 'As list_bots gives it', properties: {}, additionalProperties: true } }),
  theBot(ask('Give a bot a routine', 'add_routine', 'bots:add-routine', 'Has a bot do something every so often.', { bot: BOT, routine: { type: 'object', description: 'Its name, instruction and schedule', properties: { name: text('Its name'), instruction: text('What to do'), schedule: { type: 'object', description: 'As bot_routines gives it' } }, required: ['name', 'instruction', 'schedule'], additionalProperties: false } })),
  theBot(theRoutine(ask('Run a routine of a bot', 'run_routine', 'bots:run-routine', 'Has a bot do a routine now.', { bot: BOT, routine: text('Its id'), name: { ...none, is: (seen: unknown) => obj(seen)['name'] } }))),
  theBot(theRoutine(ask('Turn a routine on or off', 'turn_routine', 'bots:turn-routine', 'Turns a routine of a bot on or off.', { bot: BOT, routine: text('Its id'), on: bool('Whether it runs') }))),

  ask('Keep an automation', 'save_automation', 'auto:save', 'Creates or changes an automation. One of kind `script` (`text`, what to watch; `script`, for /bin/bash: each line it prints is a finding; `opens`: true, a Claude looks at what it finds) waits until the person approves it in Atril.', { automation: { type: 'object', description: 'As list_automations gives it; without `id`, a new one', properties: {}, additionalProperties: true }, run: { ...bool('Also run it now'), or: false } }),
  theAutomation(ask('Run an automation', 'run_automation', 'auto:run', 'Runs an automation now.', { automation: AUTOMATION })),
  theAutomation(ask('Turn an automation on or off', 'turn_automation', 'auto:turn', 'Turns an automation on or off.', { automation: AUTOMATION, on: bool('Whether it runs') })),
  theAutomation(ask('Delete an automation', 'delete_automation', 'auto:remove', 'Deletes an automation.', { automation: AUTOMATION })),
  theClean(ask('Delete what a clean of the disk found', 'clean_disk', 'auto:clean', 'Deletes some of what the last clean of the disk found; list_automations gives its runs.', { run: text('Id of the run'), ids: { type: 'array', items: { type: 'string' }, description: 'Ids of its `clean` lines' } })),
  ask('Change what automations may spend', 'limit_automations', 'auto:limit', 'Changes how much of the plan automations may spend.', { percent: num('Of the week') }),

  ask('Turn a skill on or off', 'set_skill', 'skills:set', 'Changes whether a skill or a plugin is used.', { to: { type: 'object', description: 'A skill with `origin`, `name` and `state` (on, name-only, user-invocable-only, off), or a plugin with `plugin` and `enabled`; with `repoId`, only there', properties: {}, additionalProperties: true } }),
  ask('Turn several skills on or off', 'set_skills', 'skills:setMany', 'Changes several at once.', { project: { ...REPO, or: undefined }, skills: { type: 'array', items: shape('One', { origin: oneOf('Whose', 'personal', 'project', 'plugin', 'atril'), name: text('Its name'), state: oneOf('How', 'on', 'name-only', 'user-invocable-only', 'off') }), description: 'Which' } }),
  ask('Create a skill', 'create_skill', 'skills:create', 'Creates an empty skill.', { skill: shape('Which', { origin: oneOf('Whose', 'personal', 'project'), repoId: REPO, name: text('Its name') }, ['origin', 'name']) }),
  ask('Change a skill', 'save_skill', 'skills:save', 'Changes what a skill says.', { skill: shape('Which and how', { path: text('Its `path` in list_skills'), repoId: REPO, base: text('The `base` read_skill gave'), text: text('What it says now') }, ['path', 'base', 'text']) }),
  ask('Copy a skill to change it', 'copy_skill', 'skills:copy', "Copies a skill of Atril's or of a plugin among the person's.", { skill: SKILL }),
  ask('Delete a skill', 'delete_skill', 'skills:trash', 'Deletes a skill; its answer has the `undo` to bring it back.', { skill: SKILL }),
  act('bring_back_skill', 'skills:untrash', 'Brings a deleted skill back.', { undo: text('The one delete_skill gave') }),
  ask('Install or remove a plugin', 'change_plugin', 'skills:plugin', 'Installs, updates or removes a plugin of Claude Code.', { plugin: shape('Which and what', { action: oneOf('What', 'install', 'uninstall', 'update'), plugin: text('Its name'), scope: oneOf('For what', 'user', 'local'), repoId: REPO }, ['action', 'plugin', 'scope']) }),
  ask('Add a store of plugins', 'add_marketplace', 'skills:marketplace', 'Adds a place plugins are installed from.', { store: shape('Which', { source: text('Its address'), repoId: REPO }, ['source']) }),

  ask('Open a project', 'add_project', 'repos:addPath', 'Adds a folder of this Mac to the projects.', { path: text('Its path') }),
  ask('Open a project', 'add_named_project', 'repos:addWithId', 'Adds a folder under a name, when its own is taken.', { path: text('Its path'), id: text('The name') }),
  seeing(ask('Take a project off the list', 'remove_project', 'repos:remove', 'Takes a project off the list; its folder stays.', { project: REPO }), 'repos:list', [], (list, args) => some(byId('project')(list, args), 'path')),
  ask('Choose what each work gets copied', 'set_project_carry', 'repos:setCarry', 'Which ignored files are copied into each work.', { project: REPO, files: { type: 'array', items: { type: 'string' }, description: 'Their paths' } }),
  ask('Choose where the works of a project live', 'set_project_mode', 'repos:setOverride', 'Whether the works of a project have a folder of their own.', { project: REPO, mode: { ...oneOf('How; without it, as Atril sees fit', 'worktree', 'in-place'), or: null } }),
  ask('Download a project', 'clone_project', 'open:clone', 'Downloads a project of GitHub or GitLab and opens it.', { address: text('Its address'), folder: maybe(text('Where')) }),
  ask('Create a repository', 'create_repository', 'forge:create', 'Creates a repository in GitHub or GitLab.', { repository: shape('Which', { forge: oneOf('Where', 'github', 'gitlab'), name: text('Its name'), description: text('What it is'), public: bool('Whether all can see it'), confirmPublic: bool('true, if it is public') }, ['forge', 'name', 'description', 'public']), folder: maybe(text('Where to download it')) }),

  act('watch_pod', 'pods:watch', 'Watches what a pod belongs to, or stops watching it: the person is told when it goes down.', {
    thing: shape('What', { cluster: CLUSTER, ns: text('Its namespace'), of: text('Its `of` in list_pods') }, ['cluster', 'ns', 'of']),
    on: bool('Whether to watch it')
  }),
  ask('Send the last lines of a pod to Claude', 'why_pod', 'pods:why', 'Asks Claude why a pod is down, with its last lines and what happened to it.', { cluster: CLUSTER, ns: text('Its namespace'), pod: text('Its name in list_pods') }),
  { ...ask('Send to Claude what a watched pod says when it goes down', 'turn_pod_why', 'pods:turn-why', 'Whether Claude looks into why by itself when something watched goes down.', { on: bool('Whether it looks') }), when: (args) => args['on'] === true },
  ask('Open the sign-in of a cluster in the Terminal', 'sign_in_cluster', 'pods:sign-in', 'Opens the Terminal for the person to sign in to a cluster whose session has ended.', { cluster: CLUSTER }),
  act('mark_read', 'notices:markRead', 'Marks notices as read.', { notices: { type: 'array', items: { type: 'string' }, description: 'Their ids' } }),
  act('try_notice', 'notify:test', 'Shows a notice on the Mac, to try it.', { kind: maybe(text('Its kind, as notice_settings gives it')) }),
  ask('Change which notices reach the Mac', 'set_notices', 'notify:set', 'Changes which notices reach the Mac, and when.', { to: { type: 'object', description: 'What changes, as notice_settings gives it', properties: {}, additionalProperties: true } }),
  ask('Disconnect GitHub or GitLab', 'disconnect_forge', 'settings:forge:delete', 'Deletes the token of GitHub or GitLab.', { forge: oneOf('Which', 'github', 'gitlab') }),
  ask('Disconnect Jira', 'disconnect_jira', 'settings:jira:delete', 'Deletes the token of Jira.'),
  act('pick_board', 'settings:jira:pickBoard', 'Chooses the Jira board.', { board: { ...shape('As find_boards gives it; without it, none', { id: num('Its id'), name: text('Its name') }), or: null } }),
  act('download_dictation_model', 'dictation:download', 'Downloads a model of dictation; it answers at once, and list_dictation_models tells how it goes.', { model: DICTATION, use: { ...bool('Whether it is the one to use once here'), or: false } }),
  act('cancel_dictation_model', 'dictation:cancel', 'Stops the model of dictation that is coming.'),
  act('use_dictation_model', 'dictation:use', 'Chooses the model that turns the voice into words, among those here.', { model: DICTATION }),
  act('delete_dictation_model', 'dictation:remove', 'Deletes a model of dictation; it can be downloaded again.', { model: DICTATION }),
  act('set_atril', 'ui:set', "Changes Atril's own choices.", { to: shape('What changes', { theme: oneOf('Light, dark or as the Mac', 'light', 'dark', 'auto'), language: oneOf('Language', 'es', 'en', 'system'), view: oneOf('The usual design, or the section with all the projects at once', 'usual', 'batuta'), look: oneOf('How the window looks: the usual bars at the sides, or the dock below', 'usual', 'dock') , own: shape('How it looks to their taste; what is not named stays', { ...Object.fromEntries(Object.entries(OWN).filter(([k]) => k !== 'tone').map(([k, values]) => [k, oneOf(`The first is how Atril comes: ${k}`, ...values)])), hide: { type: 'array', items: { type: 'string', enum: [...HIDES] }, description: 'All that is out of sight' } }, []) }, []) })
]

const IN_FRONT = 'it opens a page or a program in front of the person'
const CHOOSER = 'it opens a chooser in front of the person; its sibling takes a path'
const CLIPBOARD = "it writes in the person's clipboard; other tools tell the same"
const BY_HAND = "a token goes in only by the person's own hand"
const DOOR = 'nobody opens the door they came in by, copies its key or gives leave to themselves'
const MICROPHONE = "it takes what the person says to the window's microphone; another AI has none here"
const PHOTOS = 'it is only for taking photos of Atril'

/** What stays out, and why: without a reason it is a hole. */
const BY_ITSELF = "whoever uses the MCP finds and reads the Mac's files by itself"
export const LEFT_OUT: Record<string, string> = {
  'atril:away:visit': "it says which work the person has in front",
  'atril:away:last': 'it is how the window opens on the work it had in front',
  'atril:auto:approve': 'a script runs with the rights of the person, so only they say yes to it, reading it in the window',
  'atril:auto:try': 'it runs a text nobody has approved: save_automation keeps it for the person to read',
  'atril:auto:write': "it spends the person's plan, and another AI can write a script by itself",
  'atril:bots:draw': 'what it answers is for the window to paint; dress_bot takes any picture',
  'atril:bots:guess': "it spends the person's plan on something the other AI already knows: new_bot takes its label",
  'atril:bots:is-new': 'which of the bots is the one that was asked for is known only by the person who made it',
  'atril:bots:open': IN_FRONT,
  'atril:chat:open': IN_FRONT,
  'atril:chat:key': 'a key is given by the person, in the window; no program keeps nor reads one',
  'atril:chat:known': 'it is for the box a person types in; the lists of MRs and tasks have their own tools',
  'atril:chat:trial': 'the page is for the window to show; the message that has it is in read_chat',
  'atril:code:edit': IN_FRONT,
  // What a search shows a phone may read: only a phone's own searches count.
  'atril:files:find': BY_ITSELF,
  'atril:files:read': BY_ITSELF,
  'atril:crash:openLast': "it opens a window on the Mac",
  'atril:chat:give': 'it takes the bytes of a file; a path in the message tells the agent the same',
  'atril:diagnostics:copy': CLIPBOARD,
  'atril:dictation:discard': MICROPHONE,
  'atril:dictation:hear': MICROPHONE,
  'atril:dictation:privacy': IN_FRONT,
  'atril:doctor:install': IN_FRONT,
  'atril:flow:get': "it also chooses which work the window watches; `flow:boxes` and `flow:review` tell the same",
  'atril:flow:report': CLIPBOARD,
  'atril:forge:open': IN_FRONT,
  'atril:forge:pickFolder': CHOOSER,
  'atril:harness:doc': IN_FRONT,
  'atril:libretto:open': IN_FRONT,
  'atril:leave:answer': DOOR,
  'atril:leave:list': DOOR,
  'atril:mcp:acts': DOOR,
  'atril:mcp:copy': DOOR,
  'atril:mcp:get': DOOR,
  'atril:mcp:renew': DOOR,
  'atril:chat:file': IN_FRONT,
  'atril:chat:where': "it only says whether a file named in a message can be pressed",
  'atril:mcp:turn': DOOR,
  'atril:mr:open': IN_FRONT,
  'atril:notices:closable': "it only says whether a button of the window is shown",
  'atril:notices:seen': "it says what the person has in front",
  'atril:notify:openSystem': IN_FRONT,
  'atril:notify:permission': "it only asks macOS about its own notices",
  'atril:open:claude': IN_FRONT,
  'atril:open:address': "it only tidies what is typed in a box",
  'atril:out:picture': IN_FRONT,
  'atril:out:share': IN_FRONT,
  'atril:phone:code': DOOR,
  'atril:phone:get': DOOR,
  'atril:phone:remove': DOOR,
  'atril:phone:turn': DOOR,
  'atril:pods:check': 'list_pods says how a cluster is',
  'atril:pods:install': IN_FRONT,
  'atril:qa:simulator': IN_FRONT,
  'atril:repos:add': CHOOSER,
  'atril:repos:relocate': CHOOSER,
  'atril:settings:forge:openTokenPage': IN_FRONT,
  'atril:settings:forge:save': BY_HAND,
  'atril:settings:jira:save': BY_HAND,
  'atril:settings:openKeychain': IN_FRONT,
  'atril:settings:openTokenPage': IN_FRONT,
  'atril:skills:plugin-terminal': IN_FRONT,
  'atril:skills:reveal': IN_FRONT,
  'atril:snapshot-view': PHOTOS,
  'atril:snapshot-ws': PHOTOS,
  'atril:state:reveal': IN_FRONT,
  'atril:term:attach': "the terminal is drawn, not read; the conversation says what is in it",
  'atril:usage:fix': IN_FRONT,
  'atril:usage:last': 'the same as plan_usage, as it was last read: it is for the phone, that looks each little while',
  'atril:ws:terminal': IN_FRONT,
  'atril:ws:tree-reveal': IN_FRONT,
  'atril:status:tell': 'write_to_agent does it, with its `subagent`'
}
