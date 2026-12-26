/** What can be asked from outside, each tied to the handler the window calls. */

/** A JSON Schema; with `or`, what goes when it does not come. */
interface Kind {
  type: string
  description: string
  or?: unknown
  [more: string]: unknown
}
export interface Tool {
  name: string
  say: string
  channel: string
  /** In the order the handler takes them; one without `or` has to come. */
  args: [string, Kind][]
}

const text = (description: string): Kind => ({ type: 'string', description })
const WORK = text('Id of the work, as list_works gives it')
const REPO = text('Id of the project, as list_projects gives it')
const URL = text('Address of the MR, as list_mrs gives it')
const BOT = text('Id of the bot, as list_bots gives it')
const CLUSTER = text('Name of the cluster, as list_clusters gives it')

const tool = (name: string, channel: string, say: string, args: Record<string, Kind> = {}): Tool => ({ name, say, channel: `atril:${channel}`, args: Object.entries(args) })

export const LOOKS: Tool[] = [
  tool('list_works', 'ws:list', 'The open works: their project, branch, title and whether their agent is there.'),
  tool('list_states', 'status:list', 'What each agent is doing, by the id of its work: working, done, needs-you…'),
  tool('what_next', 'nextup:get', 'What is up to the person now, in order: agents that wait and tasks.'),
  tool('list_closed_works', 'history:list', 'The works already closed.'),
  tool('list_clashes', 'radar:get', 'The works that change the same files.'),
  tool('work_question', 'status:wait', "What a work's agent is waiting for; null when it waits for nothing.", { work: WORK }),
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
  tool('read_conversation', 'chat:page', "A page of a work's conversation, the latest unless `cursor` asks for the one before.", { work: WORK, cursor: { ...text('What the page before gave as `cursor`'), or: '' } }),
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
  tool('project_lessons', 'libretto:lessons', "A project's lessons.", { project: REPO }),
  tool('project_specs', 'libretto:specs', "Whether a project's specs still say what its code does.", { project: REPO }),
  tool('list_skills', 'skills:list', 'The skills and commands installed.', { project: { ...REPO, or: undefined } }),
  tool('read_skill', 'skills:read', 'The whole file of a skill or a command.', {
    skill: { type: 'object', description: 'Which one', properties: { path: text('Its `path` in list_skills'), repoId: REPO }, required: ['path'], additionalProperties: false }
  }),
  tool('skills_use', 'skills:usage', 'How much each skill has been used.'),
  tool('list_plugins', 'skills:catalog', 'The plugins installed and those to be had.', { project: { ...REPO, or: undefined } }),
  tool('list_automations', 'auto:get', 'The automations, with what each did last.'),
  tool('list_line', 'line:get', 'The tasks lined up to be done one after another.'),
  tool('list_bots', 'bots:get', "The bots, their messages and what they wait for."),
  tool('bot_routines', 'bots:routines', 'The routines of a bot.', { bot: BOT }),
  tool('bot_instructions', 'bots:instructions', 'The instructions of a bot.', { bot: BOT }),
  tool('list_clusters', 'pods:clusters', "The person's Kubernetes clusters."),
  tool('list_pods', 'pods:list', 'The pods of a cluster: which are down, why and since when.', { cluster: CLUSTER }),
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
  tool('list_notices', 'notices:list', 'The notices, the newest first.'),
  tool('notice_settings', 'notify:get', 'Which notices reach the Mac, and when.'),
  tool('check_tools', 'doctor', 'Which tools of the Mac that Atril needs are installed.'),
  tool('jira_connection', 'settings:jira:status', 'Whether Jira is connected, never its token.'),
  tool('find_boards', 'settings:jira:searchBoards', 'The Jira boards that can be chosen.', { name: text('Part of the name') }),
  tool('forge_connection', 'settings:forge:status', 'Whether a forge is connected, never its token.', { forge: { type: 'string', enum: ['github', 'gitlab'], description: 'Which one' } }),
  tool('atril_settings', 'ui:get', "Atril's own choices: theme, language and the like.")
]

/** Those that change something, or spend: they come with `mcp-acts`, with the person's leave. */
export const ACTS_NEXT: string[] = [
  'atril:auto:limit', 'atril:auto:remove', 'atril:auto:run', 'atril:auto:save', 'atril:auto:turn', 'atril:back:go', 'atril:back:settle', 'atril:bots:add-routine', 'atril:bots:allow',
  'atril:bots:answer', 'atril:bots:face', 'atril:bots:instruct', 'atril:bots:profile', 'atril:bots:run-routine', 'atril:bots:send', 'atril:bots:turn-routine', 'atril:chat:give', 'atril:chat:keep',
  'atril:doctor:install', 'atril:flow:save', 'atril:flow:toJira', 'atril:forge:create', 'atril:jira:place', 'atril:jira:proposeStart', 'atril:jira:start', 'atril:libretto:drop',
  'atril:libretto:edit', 'atril:libretto:init', 'atril:libretto:jira', 'atril:libretto:queue', 'atril:libretto:retro', 'atril:libretto:start', 'atril:line:add', 'atril:line:move',
  'atril:line:remove', 'atril:line:turn', 'atril:mr:applyChange', 'atril:mr:approve', 'atril:mr:commentLine', 'atril:mr:discardDraft', 'atril:mr:fixCi', 'atril:mr:fixLines', 'atril:mr:fixThread',
  'atril:mr:merge', 'atril:mr:newCreate', 'atril:mr:newWrite', 'atril:mr:openWork', 'atril:mr:publishDraft', 'atril:mr:react', 'atril:mr:reply', 'atril:mr:resolve', 'atril:mr:review',
  'atril:mr:score', 'atril:mr:sendDraft', 'atril:mr:solveBranch', 'atril:mr:suggest', 'atril:mr:updateBranch', 'atril:notices:markRead', 'atril:notify:set', 'atril:notify:test', 'atril:open:claude',
  'atril:open:clone', 'atril:open:talk', 'atril:out:task', 'atril:qa:bug', 'atril:qa:choose', 'atril:qa:fix', 'atril:qa:give', 'atril:qa:launch', 'atril:qa:manual', 'atril:qa:other',
  'atril:qa:point', 'atril:qa:preparePublish', 'atril:qa:publish', 'atril:qa:retest', 'atril:qa:stop', 'atril:qa:take', 'atril:qa:touch', 'atril:qa:unmanual', 'atril:refine:ask',
  'atril:repos:addPath', 'atril:repos:addWithId', 'atril:repos:remove', 'atril:repos:setCarry', 'atril:repos:setOverride', 'atril:settings:forge:delete', 'atril:settings:jira:delete',
  'atril:settings:jira:pickBoard', 'atril:skills:copy', 'atril:skills:create', 'atril:skills:marketplace', 'atril:skills:plugin', 'atril:skills:save', 'atril:skills:set', 'atril:skills:setMany',
  'atril:skills:trash', 'atril:skills:untrash', 'atril:split:create', 'atril:split:propose', 'atril:status:answer', 'atril:status:compact', 'atril:status:compose', 'atril:status:pause',
  'atril:status:resume', 'atril:ui:set', 'atril:ws:cleanup', 'atril:ws:forget', 'atril:ws:open', 'atril:ws:remove', 'atril:ws:reopen', 'atril:ws:tune'
]

const IN_FRONT = 'it opens a page or a program in front of the person'
const CHOOSER = 'it opens a chooser in front of the person; its sibling takes a path'
const CLIPBOARD = "it writes in the person's clipboard; other tools tell the same"
const BY_HAND = "a token goes in only by the person's own hand"
const DOOR = 'nobody opens, shuts or copies the key of the door they came in by'
const PHOTOS = 'it is only for taking photos of Atril'

/** What stays out, and why: without a reason it is a hole. */
export const LEFT_OUT: Record<string, string> = {
  'atril:away:visit': "it says which work the person has in front",
  'atril:bots:open': IN_FRONT,
  'atril:chat:open': IN_FRONT,
  'atril:code:edit': IN_FRONT,
  'atril:crash:openLast': "it opens a window on the Mac",
  'atril:diagnostics:copy': CLIPBOARD,
  'atril:flow:get': "it also chooses which work the window watches; `flow:boxes` and `flow:review` tell the same",
  'atril:flow:report': CLIPBOARD,
  'atril:forge:open': IN_FRONT,
  'atril:forge:pickFolder': CHOOSER,
  'atril:harness:doc': IN_FRONT,
  'atril:libretto:open': IN_FRONT,
  'atril:mcp:copy': DOOR,
  'atril:mcp:get': DOOR,
  'atril:mcp:renew': DOOR,
  'atril:mcp:turn': DOOR,
  'atril:mr:open': IN_FRONT,
  'atril:notices:closable': "it only says whether a button of the window is shown",
  'atril:notices:seen': "it says what the person has in front",
  'atril:notify:openSystem': IN_FRONT,
  'atril:notify:permission': "it only asks macOS about its own notices",
  'atril:open:address': "it only tidies what is typed in a box",
  'atril:out:picture': IN_FRONT,
  'atril:out:share': IN_FRONT,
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
  'atril:ws:terminal': IN_FRONT
}
