import { contextBridge, ipcRenderer, webFrame, webUtils } from 'electron'
import type { Asked, DictationState, ActivityLine, ChatNews, SubagentEntry, AgentState, Notice, AtrilApi, NotifyTarget, FlowStage, HistoryEntry, MenuAction, MrScoreState, NextItem, UsageResult, WorkCost, ContextReading } from './api'

const api: AtrilApi = {
  menu: {
    setState: (selected, count) => ipcRenderer.send('atril:menu:state', selected, count),
    setNext: (enabled) => ipcRenderer.send('atril:menu:next', enabled),
    setFocus: (on, available) => ipcRenderer.send('atril:menu:focus', on, available),
    setOverview: (available) => ipcRenderer.send('atril:menu:overview', available),
    setBig: (available) => ipcRenderer.send('atril:menu:big', available),
    onAction: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, a: MenuAction): void => cb(a)
      ipcRenderer.on('atril:menu:action', h)
      return () => ipcRenderer.removeListener('atril:menu:action', h)
    }
  },
  diagnostics: { copy: () => ipcRenderer.invoke('atril:diagnostics:copy') },
  crash: {
    report: (r) => ipcRenderer.send('atril:crash:report', r),
    openLast: () => ipcRenderer.invoke('atril:crash:openLast')
  },
  zoom: (factor) => webFrame.setZoomFactor(factor),
  ui: {
    get: () => ipcRenderer.invoke('atril:ui:get'),
    set: (patch) => ipcRenderer.invoke('atril:ui:set', patch)
  },
  usage: {
    get: () => ipcRenderer.invoke('atril:usage:get'),
    fix: () => ipcRenderer.invoke('atril:usage:fix'),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, u: UsageResult): void => cb(u)
      ipcRenderer.on('atril:usage:changed', h)
      return () => ipcRenderer.removeListener('atril:usage:changed', h)
    }
  },
  forge: {
    create: (req, clone) => ipcRenderer.invoke('atril:forge:create', req, clone),
    open: (url) => ipcRenderer.invoke('atril:forge:open', url),
    pickFolder: () => ipcRenderer.invoke('atril:forge:pickFolder')
  },
  mr: {
    list: () => ipcRenderer.invoke('atril:mr:list'),
    open: (url) => ipcRenderer.invoke('atril:mr:open', url),
    score: (url) => ipcRenderer.invoke('atril:mr:score', url),
    scoreOf: (urls) => ipcRenderer.invoke('atril:mr:scoreOf', urls),
    threads: (url) => ipcRenderer.invoke('atril:mr:threads', url),
    reply: (url, threadId, body) => ipcRenderer.invoke('atril:mr:reply', url, threadId, body),
    resolve: (url, threadId, resolved) => ipcRenderer.invoke('atril:mr:resolve', url, threadId, resolved),
    react: (url, commentId, emoji, on) => ipcRenderer.invoke('atril:mr:react', url, commentId, emoji, on),
    suggest: (url, threadId, hint) => ipcRenderer.invoke('atril:mr:suggest', url, threadId, hint),
    fixThread: (url, threadId) => ipcRenderer.invoke('atril:mr:fixThread', url, threadId),
    commentLine: (url, note) => ipcRenderer.invoke('atril:mr:commentLine', url, note),
    fixLines: (url, fix) => ipcRenderer.invoke('atril:mr:fixLines', url, fix),
    applyChange: (url, change, confirmed) => ipcRenderer.invoke('atril:mr:applyChange', url, change, confirmed),
    approve: (url, head, confirmed) => ipcRenderer.invoke('atril:mr:approve', url, head, confirmed),
    commits: (url) => ipcRenderer.invoke('atril:mr:commits', url),
    checks: (url) => ipcRenderer.invoke('atril:mr:checks', url),
    newStart: (id) => ipcRenderer.invoke('atril:mr:newStart', id),
    newWrite: (id, short) => ipcRenderer.invoke('atril:mr:newWrite', id, short),
    newPeople: (id, query) => ipcRenderer.invoke('atril:mr:newPeople', id, query),
    newCreate: (id, ask, confirmed) => ipcRenderer.invoke('atril:mr:newCreate', id, ask, confirmed),
    branches: () => ipcRenderer.invoke('atril:mr:branches'),
    branch: (id) => ipcRenderer.invoke('atril:mr:branch', id),
    updateBranch: (id) => ipcRenderer.invoke('atril:mr:updateBranch', id),
    solveBranch: (id) => ipcRenderer.invoke('atril:mr:solveBranch', id),
    review: (url) => ipcRenderer.invoke('atril:mr:review', url),
    draftsOf: (url) => ipcRenderer.invoke('atril:mr:draftsOf', url),
    publishDraft: (url, id) => ipcRenderer.invoke('atril:mr:publishDraft', url, id),
    sendDraft: (url, id) => ipcRenderer.invoke('atril:mr:sendDraft', url, id),
    ciAgent: (url) => ipcRenderer.invoke('atril:mr:ciAgent', url),
    fixCi: (url) => ipcRenderer.invoke('atril:mr:fixCi', url),
    discardDraft: (url, id) => ipcRenderer.invoke('atril:mr:discardDraft', url, id),
    page: (url) => ipcRenderer.invoke('atril:mr:page', url),
    merge: (url, confirmed) => ipcRenderer.invoke('atril:mr:merge', url, confirmed),
    workFor: (url) => ipcRenderer.invoke('atril:mr:workFor', url),
    openWork: (url) => ipcRenderer.invoke('atril:mr:openWork', url),
    onScoreChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, url: string, state: MrScoreState): void => cb(url, state)
      ipcRenderer.on('atril:mr:score-changed', h)
      return () => ipcRenderer.removeListener('atril:mr:score-changed', h)
    }
  },
  notify: {
    get: () => ipcRenderer.invoke('atril:notify:get'),
    set: (patch) => ipcRenderer.invoke('atril:notify:set', patch),
    test: (type) => ipcRenderer.invoke('atril:notify:test', type),
    permission: () => ipcRenderer.invoke('atril:notify:permission'),
    openSystem: () => ipcRenderer.invoke('atril:notify:openSystem'),
    onOpen: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, target: NotifyTarget): void => cb(target)
      ipcRenderer.on('atril:notify:open', h)
      return () => ipcRenderer.removeListener('atril:notify:open', h)
    }
  },
  notices: {
    list: () => ipcRenderer.invoke('atril:notices:list'),
    markRead: (ids) => ipcRenderer.invoke('atril:notices:markRead', ids),
    seen: (id) => ipcRenderer.invoke('atril:notices:seen', id),
    closable: (id) => ipcRenderer.invoke('atril:notices:closable', id),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, items: Notice[]): void => cb(items)
      ipcRenderer.on('atril:notices:changed', h)
      return () => ipcRenderer.removeListener('atril:notices:changed', h)
    }
  },
  libretto: {
    state: (repoId) => ipcRenderer.invoke('atril:libretto:state', repoId),
    queue: (repoId, text) => ipcRenderer.invoke('atril:libretto:queue', repoId, text),
    start: (repoId, name) => ipcRenderer.invoke('atril:libretto:start', repoId, name),
    repos: () => ipcRenderer.invoke('atril:libretto:repos'),
    edit: (repoId, name, text) => ipcRenderer.invoke('atril:libretto:edit', repoId, name, text),
    drop: (repoId, name) => ipcRenderer.invoke('atril:libretto:drop', repoId, name),
    jira: (repoId, name) => ipcRenderer.invoke('atril:libretto:jira', repoId, name),
    lessons: (repoId) => ipcRenderer.invoke('atril:libretto:lessons', repoId),
    retro: (repoId) => ipcRenderer.invoke('atril:libretto:retro', repoId),
    init: (repoId) => ipcRenderer.invoke('atril:libretto:init', repoId),
    specs: (repoId) => ipcRenderer.invoke('atril:libretto:specs', repoId),
    openFile: (repoId, file) => ipcRenderer.invoke('atril:libretto:open', repoId, file)
  },
  flow: {
    get: (id) => ipcRenderer.invoke('atril:flow:get', id),
    docs: (id) => ipcRenderer.invoke('atril:flow:docs', id),
    save: (id, change, name, text, mtimeMs) => ipcRenderer.invoke('atril:flow:save', id, change, name, text, mtimeMs),
    boxes: (id) => ipcRenderer.invoke('atril:flow:boxes', id),
    boxDiff: (id, index, path) => ipcRenderer.invoke('atril:flow:boxdiff', id, index, path),
    report: (id) => ipcRenderer.invoke('atril:flow:report', id),
    review: (id) => ipcRenderer.invoke('atril:flow:review', id),
    toJira: (id) => ipcRenderer.invoke('atril:flow:toJira', id),
    tests: (id) => ipcRenderer.invoke('atril:flow:tests', id),
    proof: (id, fresh) => ipcRenderer.invoke('atril:flow:proof', id, fresh),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, stage: FlowStage): void => cb(id, stage)
      ipcRenderer.on('atril:flow:changed', h)
      return () => ipcRenderer.removeListener('atril:flow:changed', h)
    }
  },
  away: {
    visit: (id) => ipcRenderer.invoke('atril:away:visit', id),
    last: (ids) => ipcRenderer.invoke('atril:away:last', ids)
  },
  activity: {
    get: (id) => ipcRenderer.invoke('atril:activity:get', id),
    latest: () => ipcRenderer.invoke('atril:activity:latest'),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, lines: ActivityLine[]): void => cb(id, lines)
      ipcRenderer.on('atril:activity:changed', h)
      return () => ipcRenderer.removeListener('atril:activity:changed', h)
    }
  },
  subagents: {
    get: (id) => ipcRenderer.invoke('atril:subagents:get', id),
    log: (id, agentId) => ipcRenderer.invoke('atril:subagents:log', id, agentId),
    team: (id) => ipcRenderer.invoke('atril:subagents:team', id),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, entries: SubagentEntry[]): void => cb(id, entries)
      ipcRenderer.on('atril:subagents:changed', h)
      return () => ipcRenderer.removeListener('atril:subagents:changed', h)
    }
  },
  code: {
    list: (id) => ipcRenderer.invoke('atril:code:list', id),
    file: (id, path) => ipcRenderer.invoke('atril:code:file', id, path),
    edit: (id, path) => ipcRenderer.invoke('atril:code:edit', id, path)
  },
  back: {
    list: (id) => ipcRenderer.invoke('atril:back:list', id),
    look: (id, to) => ipcRenderer.invoke('atril:back:look', id, to),
    go: (id, to, seen) => ipcRenderer.invoke('atril:back:go', id, to, seen),
    settle: (id) => ipcRenderer.invoke('atril:back:settle', id)
  },
  chat: {
    follow: (id) => ipcRenderer.send('atril:chat:follow', id),
    shot: (id, ref) => ipcRenderer.invoke('atril:chat:shot', id, ref),
    media: (id, path) => ipcRenderer.invoke('atril:chat:media', id, path),
    names: (id) => ipcRenderer.invoke('atril:chat:names', id),
    where: (id, names) => ipcRenderer.invoke('atril:chat:where', id, names),
    file: (id, name, way) => ipcRenderer.invoke('atril:chat:file', id, name, way),
    give: (id, bytes) => ipcRenderer.invoke('atril:chat:give', id, bytes),
    pathOf: (file) => webUtils.getPathForFile(file),
    page: (id, cursor) => ipcRenderer.invoke('atril:chat:page', id, cursor),
    links: (urls) => ipcRenderer.invoke('atril:chat:links', urls),
    known: () => ipcRenderer.invoke('atril:chat:known'),
    find: (id, words) => ipcRenderer.invoke('atril:chat:find', id, words),
    findAll: (words) => ipcRenderer.invoke('atril:chat:find-all', words),
    kept: (id) => ipcRenderer.invoke('atril:chat:kept', id),
    keep: (id, m, on) => ipcRenderer.invoke('atril:chat:keep', id, m, on),
    places: (id) => ipcRenderer.invoke('atril:out:places', id),
    share: (text, under) => ipcRenderer.invoke('atril:out:share', text, under),
    picture: (part) => ipcRenderer.invoke('atril:out:picture', part),
    toTask: (id, words) => ipcRenderer.invoke('atril:out:task', id, words),
    open: (url) => ipcRenderer.invoke('atril:chat:open', url),
    aside: (id, question) => ipcRenderer.invoke('atril:chat:aside', id, question),
    key: (name, key, replace) => ipcRenderer.invoke('atril:chat:key', name, key, replace),
    trial: (page) => ipcRenderer.invoke('atril:chat:trial', page),
    onNews: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, news: ChatNews): void => cb(id, news)
      ipcRenderer.on('atril:chat:news', h)
      return () => ipcRenderer.removeListener('atril:chat:news', h)
    }
  },
  history: {
    list: () => ipcRenderer.invoke('atril:history:list'),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, entries: HistoryEntry[]): void => cb(entries)
      ipcRenderer.on('atril:history:changed', h)
      return () => ipcRenderer.removeListener('atril:history:changed', h)
    }
  },
  radar: {
    get: () => ipcRenderer.invoke('atril:radar:get'),
    outside: () => ipcRenderer.invoke('atril:radar:outside')
  },
  cost: {
    get: (id) => ipcRenderer.invoke('atril:cost:get', id),
    spend: () => ipcRenderer.invoke('atril:cost:spend'),
    context: (id) => ipcRenderer.invoke('atril:cost:context', id),
    onContext: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, reading: ContextReading | null): void => cb(id, reading)
      ipcRenderer.on('atril:context:changed', h)
      return () => ipcRenderer.removeListener('atril:context:changed', h)
    },
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, cost: WorkCost | null): void => cb(id, cost)
      ipcRenderer.on('atril:cost:changed', h)
      return () => ipcRenderer.removeListener('atril:cost:changed', h)
    }
  },
  qa: {
    status: (id) => ipcRenderer.invoke('atril:qa:status', id),
    live: (id, only) => ipcRenderer.invoke('atril:qa:live', id, only),
    take: (id) => ipcRenderer.invoke('atril:qa:take', id),
    give: (id) => ipcRenderer.invoke('atril:qa:give', id),
    touch: (id, platform, act) => ipcRenderer.invoke('atril:qa:touch', id, platform, act),
    point: (id, platform, at) => ipcRenderer.invoke('atril:qa:point', id, platform, at),
    simulator: (id) => ipcRenderer.invoke('atril:qa:simulator', id),
    launch: (id, key) => ipcRenderer.invoke('atril:qa:launch', id, key),
    stop: (id) => ipcRenderer.invoke('atril:qa:stop', id),
    report: (id) => ipcRenderer.invoke('atril:qa:report', id),
    retest: (id, criterion) => ipcRenderer.invoke('atril:qa:retest', id, criterion),
    before: (id, criterion) => ipcRenderer.invoke('atril:qa:before', id, criterion),
    bug: (id, req) => ipcRenderer.invoke('atril:qa:bug', id, req),
    choose: (id, key) => ipcRenderer.invoke('atril:qa:choose', id, key),
    manual: (id, req) => ipcRenderer.invoke('atril:qa:manual', id, req),
    unmanual: (id, key) => ipcRenderer.invoke('atril:qa:unmanual', id, key),
    other: (id, platform, on) => ipcRenderer.invoke('atril:qa:other', id, platform, on),
    fix: (id, fix) => ipcRenderer.invoke('atril:qa:fix', id, fix),
    mrFor: (id) => ipcRenderer.invoke('atril:qa:mrFor', id),
    preparePublish: (id) => ipcRenderer.invoke('atril:qa:preparePublish', id),
    publish: (id, token) => ipcRenderer.invoke('atril:qa:publish', id, token)
  },
  doctor: () => ipcRenderer.invoke('atril:doctor'),
  installTool: (tool) => ipcRenderer.invoke('atril:doctor:install', tool),
  open: {
    places: () => ipcRenderer.invoke('atril:open:places'),
    repos: (forge) => ipcRenderer.invoke('atril:open:repos', forge),
    address: (text) => ipcRenderer.invoke('atril:open:address', text),
    clone: (address, folder) => ipcRenderer.invoke('atril:open:clone', address, folder),
    talk: (repoId) => ipcRenderer.invoke('atril:open:talk', repoId),
    claude: (repoId) => ipcRenderer.invoke('atril:open:claude', repoId),
    request: (workspaceId) => ipcRenderer.invoke('atril:open:request', workspaceId)
  },
  automations: {
    get: () => ipcRenderer.invoke('atril:auto:get'),
    save: (draft, andRun) => ipcRenderer.invoke('atril:auto:save', draft, andRun),
    turn: (id, on) => ipcRenderer.invoke('atril:auto:turn', id, on),
    remove: (id) => ipcRenderer.invoke('atril:auto:remove', id),
    run: (id) => ipcRenderer.invoke('atril:auto:run', id),
    limit: (percent) => ipcRenderer.invoke('atril:auto:limit', percent),
    clean: (run, ids) => ipcRenderer.invoke('atril:auto:clean', run, ids),
    approve: (id, shown) => ipcRenderer.invoke('atril:auto:approve', id, shown),
    tryScript: (repoId, script) => ipcRenderer.invoke('atril:auto:try', repoId, script),
    writeScript: (ask) => ipcRenderer.invoke('atril:auto:write', ask),
    line: {
      get: () => ipcRenderer.invoke('atril:line:get'),
      add: (task) => ipcRenderer.invoke('atril:line:add', task),
      move: (id, by) => ipcRenderer.invoke('atril:line:move', id, by),
      remove: (id) => ipcRenderer.invoke('atril:line:remove', id),
      turn: (on) => ipcRenderer.invoke('atril:line:turn', on)
    },
    onChange: (cb) => {
      const h = (): void => cb()
      ipcRenderer.on('atril:auto:changed', h)
      return () => ipcRenderer.removeListener('atril:auto:changed', h)
    }
  },
  bots: {
    get: () => ipcRenderer.invoke('atril:bots:get'),
    watch: (on) => ipcRenderer.send('atril:bots:watch', on),
    send: (id, text) => ipcRenderer.invoke('atril:bots:send', id, text),
    answer: (id, request, answers) => ipcRenderer.invoke('atril:bots:answer', id, request, answers),
    allow: (id, request, yes) => ipcRenderer.invoke('atril:bots:allow', id, request, yes),
    routines: (id) => ipcRenderer.invoke('atril:bots:routines', id),
    addRoutine: (id, draft) => ipcRenderer.invoke('atril:bots:add-routine', id, draft),
    turnRoutine: (id, routine, on) => ipcRenderer.invoke('atril:bots:turn-routine', id, routine, on),
    runRoutine: (id, routine, name) => ipcRenderer.invoke('atril:bots:run-routine', id, routine, name),
    setFace: (id, face) => ipcRenderer.invoke('atril:bots:face', id, face),
    label: (id, to) => ipcRenderer.invoke('atril:bots:label', id, to),
    guess: (text) => ipcRenderer.invoke('atril:bots:guess', text),
    create: (draft) => ipcRenderer.invoke('atril:bots:new', draft),
    forgetNew: () => ipcRenderer.invoke('atril:bots:forget-new'),
    isNew: (id, yes) => ipcRenderer.invoke('atril:bots:is-new', id, yes),
    draw: (phrase) => ipcRenderer.invoke('atril:bots:draw', phrase),
    profile: (id, to) => ipcRenderer.invoke('atril:bots:profile', id, to),
    instructions: (id) => ipcRenderer.invoke('atril:bots:instructions', id),
    instruct: (id, text, expected) => ipcRenderer.invoke('atril:bots:instruct', id, text, expected),
    open: (download) => ipcRenderer.invoke('atril:bots:open', download),
    onChange: (cb) => {
      const h = (): void => cb()
      ipcRenderer.on('atril:bots:changed', h)
      return () => ipcRenderer.removeListener('atril:bots:changed', h)
    }
  },
  pods: {
    clusters: () => ipcRenderer.invoke('atril:pods:clusters'),
    list: (cluster, pressed) => ipcRenderer.invoke('atril:pods:list', cluster, pressed),
    check: (cluster, pressed) => ipcRenderer.invoke('atril:pods:check', cluster, pressed),
    signIn: (cluster) => ipcRenderer.invoke('atril:pods:sign-in', cluster),
    detail: (cluster, { ns, name, container, before }) => ipcRenderer.invoke('atril:pods:detail', cluster, { ns, name, container, before }),
    watched: () => ipcRenderer.invoke('atril:pods:watched'),
    watch: ({ cluster, ns, of }, on) => ipcRenderer.invoke('atril:pods:watch', { cluster, ns, of }, on),
    turnWhy: (on) => ipcRenderer.invoke('atril:pods:turn-why', on),
    why: (cluster, ns, name) => ipcRenderer.invoke('atril:pods:why', cluster, ns, name),
    onWatched: (cb) => {
      const heard = (_e: unknown, things: Parameters<typeof cb>[0]): void => cb(things)
      ipcRenderer.on('atril:pods:changed', heard)
      return () => void ipcRenderer.off('atril:pods:changed', heard)
    },
    change: (cluster, ns, of, pressed) => ipcRenderer.invoke('atril:pods:change', cluster, ns, of, pressed),
    usage: (cluster, ns, name) => ipcRenderer.invoke('atril:pods:usage', cluster, ns, name),
    rollouts: (cluster) => ipcRenderer.invoke('atril:pods:rollouts', cluster),
    compare: (from, to) => ipcRenderer.invoke('atril:pods:compare', from, to, true),
    left: (from, to) => ipcRenderer.invoke('atril:pods:left', from, to),
    logs: (cluster, ns, of, minutes) => ipcRenderer.invoke('atril:pods:logs', cluster, ns, of, minutes, undefined, true),
    brief: (cluster, ns, name, said) => ipcRenderer.invoke('atril:pods:brief', cluster, ns, name, said),
    install: () => ipcRenderer.invoke('atril:pods:install')
  },
  dictation: {
    get: () => ipcRenderer.invoke('atril:dictation:get'),
    download: (id, use) => ipcRenderer.invoke('atril:dictation:download', id, use),
    cancel: () => ipcRenderer.invoke('atril:dictation:cancel'),
    use: (id) => ipcRenderer.invoke('atril:dictation:use', id),
    remove: (id) => ipcRenderer.invoke('atril:dictation:remove', id),
    hear: (sound) => ipcRenderer.invoke('atril:dictation:hear', sound),
    discard: () => ipcRenderer.invoke('atril:dictation:discard'),
    openPrivacy: () => ipcRenderer.invoke('atril:dictation:privacy'),
    onChange: (cb) => {
      const heard = (_e: unknown, state: DictationState): void => cb(state)
      ipcRenderer.on('atril:dictation:changed', heard)
      return () => ipcRenderer.removeListener('atril:dictation:changed', heard)
    }
  },
  mcp: {
    get: () => ipcRenderer.invoke('atril:mcp:get'),
    turn: (on) => ipcRenderer.invoke('atril:mcp:turn', on),
    acts: (on) => ipcRenderer.invoke('atril:mcp:acts', on),
    renew: () => ipcRenderer.invoke('atril:mcp:renew'),
    copy: (what) => ipcRenderer.invoke('atril:mcp:copy', what)
  },
  phone: {
    get: () => ipcRenderer.invoke('atril:phone:get'),
    turn: (on) => ipcRenderer.invoke('atril:phone:turn', on),
    code: () => ipcRenderer.invoke('atril:phone:code'),
    remove: (id) => ipcRenderer.invoke('atril:phone:remove', id)
  },
  leave: {
    list: () => ipcRenderer.invoke('atril:leave:list'),
    answer: (id, yes) => ipcRenderer.invoke('atril:leave:answer', id, yes),
    onChange: (cb) => {
      const heard = (_e: unknown, asked: Asked[]): void => cb(asked)
      ipcRenderer.on('atril:leave:changed', heard)
      return () => void ipcRenderer.removeListener('atril:leave:changed', heard)
    }
  },
  harness: {
    get: (repoId) => ipcRenderer.invoke('atril:harness:get', repoId),
    doc: (id) => ipcRenderer.invoke('atril:harness:doc', id)
  },
  repos: {
    list: () => ipcRenderer.invoke('atril:repos:list'),
    add: () => ipcRenderer.invoke('atril:repos:add'),
    addWithId: (path, id) => ipcRenderer.invoke('atril:repos:addWithId', path, id),
    addPath: (text) => ipcRenderer.invoke('atril:repos:addPath', text),
    setOverride: (id, mode) => ipcRenderer.invoke('atril:repos:setOverride', id, mode),
    remove: (id) => ipcRenderer.invoke('atril:repos:remove', id),
    relocate: (id) => ipcRenderer.invoke('atril:repos:relocate', id),
    setCarry: (id, files) => ipcRenderer.invoke('atril:repos:setCarry', id, files),
    carrySuggest: (id) => ipcRenderer.invoke('atril:repos:carrySuggest', id)
  },
  workspaces: {
    list: () => ipcRenderer.invoke('atril:ws:list'),
    open: (repoId, branch, agent, model, task, auto, worktree, effort) => ipcRenderer.invoke('atril:ws:open', repoId, branch, agent, model, task, auto, worktree, effort),
    remove: (id) => ipcRenderer.invoke('atril:ws:remove', id),
    forget: (id) => ipcRenderer.invoke('atril:ws:forget', id),
    tune: (id, choice) => ipcRenderer.invoke('atril:ws:tune', id, choice),
    reopen: (id, more) => ipcRenderer.invoke('atril:ws:reopen', id, more),
    terminal: (target) => ipcRenderer.invoke('atril:ws:terminal', target),
    cleanup: (id) => ipcRenderer.invoke('atril:ws:cleanup', id),
    trees: () => ipcRenderer.invoke('atril:ws:trees'),
    revealTree: (id, path) => ipcRenderer.invoke('atril:ws:tree-reveal', id, path)
  },
  jira: {
    inbox: () => ipcRenderer.invoke('atril:jira:inbox'),
    place: (issue, repoId) => ipcRenderer.invoke('atril:jira:place', issue, repoId),
    proposeStart: (issue, repoId, model, auto, effort, branch) => ipcRenderer.invoke('atril:jira:proposeStart', issue, repoId, model, auto, effort, branch),
    start: (req) => ipcRenderer.invoke('atril:jira:start', req)
  },
  settings: {
    jira: {
      status: () => ipcRenderer.invoke('atril:settings:jira:status'),
      save: (creds) => ipcRenderer.invoke('atril:settings:jira:save', creds),
      delete: () => ipcRenderer.invoke('atril:settings:jira:delete'),
      searchBoards: (query) => ipcRenderer.invoke('atril:settings:jira:searchBoards', query),
      pickBoard: (board) => ipcRenderer.invoke('atril:settings:jira:pickBoard', board)
    },
    openTokenPage: () => ipcRenderer.invoke('atril:settings:openTokenPage'),
    openKeychain: () => ipcRenderer.invoke('atril:settings:openKeychain'),
    forge: {
      status: (forge) => ipcRenderer.invoke('atril:settings:forge:status', forge),
      save: (forge, creds) => ipcRenderer.invoke('atril:settings:forge:save', forge, creds),
      delete: (forge) => ipcRenderer.invoke('atril:settings:forge:delete', forge),
      openTokenPage: (forge, site) => ipcRenderer.invoke('atril:settings:forge:openTokenPage', forge, site)
    }
  },
  status: {
    list: () => ipcRenderer.invoke('atril:status:list'),
    wait: (id) => ipcRenderer.invoke('atril:status:wait', id),
    background: (id) => ipcRenderer.invoke('atril:status:background', id),
    compose: (id, text) => ipcRenderer.invoke('atril:status:compose', id, text),
    tell: (id, agent, text) => ipcRenderer.invoke('atril:status:tell', id, agent, text),
    answer: (id, choice) => ipcRenderer.invoke('atril:status:answer', id, choice),
    allowed: (id) => ipcRenderer.invoke('atril:status:allowed', id),
    askAgain: (id, kind) => ipcRenderer.invoke('atril:status:askAgain', id, kind),
    pause: (id) => ipcRenderer.invoke('atril:status:pause', id),
    resume: (id) => ipcRenderer.invoke('atril:status:resume', id),
    compact: (id) => ipcRenderer.invoke('atril:status:compact', id),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, state: AgentState): void => cb(id, state)
      ipcRenderer.on('atril:status:change', h)
      return () => ipcRenderer.removeListener('atril:status:change', h)
    },
    onOpen: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string): void => cb(id)
      ipcRenderer.on('atril:status:open', h)
      return () => ipcRenderer.removeListener('atril:status:open', h)
    }
  },
  nextup: {
    get: () => ipcRenderer.invoke('atril:nextup:get'),
    onChange: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, items: NextItem[]): void => cb(items)
      ipcRenderer.on('atril:nextup:changed', h)
      return () => ipcRenderer.removeListener('atril:nextup:changed', h)
    }
  },
  term: {
    attach: (id, cols, rows) => ipcRenderer.invoke('atril:term:attach', id, cols, rows),
    resize: (id, cols, rows) => ipcRenderer.send('atril:term:resize', id, cols, rows),
    detach: (id) => ipcRenderer.send('atril:term:detach', id),
    onData: (cb) => {
      const h = (_e: Electron.IpcRendererEvent, id: string, data: string): void => cb(id, data)
      ipcRenderer.on('atril:term:data', h)
      return () => ipcRenderer.removeListener('atril:term:data', h)
    }
  },
  refine: { ask: (text) => ipcRenderer.invoke('atril:refine:ask', text) },
  split: {
    propose: (key) => ipcRenderer.invoke('atril:split:propose', key),
    create: (key, criteria, pieces) => ipcRenderer.invoke('atril:split:create', key, criteria, pieces)
  },
  skills: {
    list: (repoId) => ipcRenderer.invoke('atril:skills:list', repoId),
    usage: () => ipcRenderer.invoke('atril:skills:usage'),
    set: (req) => ipcRenderer.invoke('atril:skills:set', req),
    setMany: (repoId, items) => ipcRenderer.invoke('atril:skills:setMany', repoId, items),
    reveal: (ref) => ipcRenderer.invoke('atril:skills:reveal', ref),
    read: (ref) => ipcRenderer.invoke('atril:skills:read', ref),
    save: (req) => ipcRenderer.invoke('atril:skills:save', req),
    create: (req) => ipcRenderer.invoke('atril:skills:create', req),
    trash: (ref) => ipcRenderer.invoke('atril:skills:trash', ref),
    untrash: (undo) => ipcRenderer.invoke('atril:skills:untrash', undo),
    copy: (req) => ipcRenderer.invoke('atril:skills:copy', req),
    catalog: (repoId) => ipcRenderer.invoke('atril:skills:catalog', repoId),
    plugin: (req) => ipcRenderer.invoke('atril:skills:plugin', req),
    marketplace: (req) => ipcRenderer.invoke('atril:skills:marketplace', req),
    pluginTerminal: (req) => ipcRenderer.invoke('atril:skills:plugin-terminal', req)
  },
  revealState: (file) => ipcRenderer.invoke('atril:state:reveal', file),
  snapshotWorkspace: () => ipcRenderer.invoke('atril:snapshot-ws'),
  snapshotView: () => ipcRenderer.invoke('atril:snapshot-view')
}

contextBridge.exposeInMainWorld('atril', api)
