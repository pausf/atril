import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import type { Automation, AutomationDraft, AutomationResult, AutomationRun, Automations, When } from '../preload/api'
import type { Findings } from './automations-checks'
import { t } from './lang'
import { atrilHome } from './paths'

const KEEP = 200
const HOUR = 3_600_000
const TICK_MS = 30_000
export const LIMITS: readonly number[] = [25, 50, 75, 90]

interface Stored {
  items: Automation[]
  runs: AutomationRun[]
  limit: number
}

const file = (): string => join(atrilHome(), 'automations.json')
const int = (v: unknown, from: number, to: number): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to

function whenOf(raw: unknown): When | null {
  const w = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  if (w['every'] === 'hour') return { every: 'hour' }
  if (w['every'] === 'weekdays' && int(w['at'], 0, 23)) return { every: 'weekdays', at: w['at'] }
  if (w['every'] === 'week' && int(w['at'], 0, 23) && int(w['day'], 0, 6)) return { every: 'week', day: w['day'], at: w['at'] }
  if (w['on'] === 'merged' || w['on'] === 'ci') return { on: w['on'] }
  return null
}

/** AU1: the draft with only its own fields, or what is wrong and where. */
export function draftOf(raw: unknown, repos: readonly string[]): AutomationDraft | Extract<AutomationResult, { error: string }> {
  const d = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const name = typeof d['name'] === 'string' ? d['name'].trim() : ''
  const kind = (['repo', 'stuck', 'ask'] as const).find((k) => k === d['kind'])
  if (!kind || name === '' || name.length > 80) return { error: t('Give it a name of 80 characters at most.'), field: 'name' }
  const repoId = kind === 'stuck' ? undefined : repos.find((r) => r === d['repoId'])
  if (kind !== 'stuck' && !repoId) return { error: t('Choose one of your projects.'), field: 'repoId' }
  const when = whenOf(d['when'])
  if (!when || (kind === 'stuck' && 'on' in when)) return { error: t('Choose when it runs.'), field: 'when' }
  const text = typeof d['text'] === 'string' ? d['text'].trim() : ''
  if (kind === 'ask' && (text === '' || text.length > 2000 || text.includes('\0'))) return { error: t('Say what it has to do, in 2000 characters at most.'), field: 'text' }
  const b = d['bot'] as Record<string, unknown> | null | undefined
  const bot = b ? { id: b['id'], name: b['name'], ask: typeof b['ask'] === 'string' ? b['ask'].trim() : '' } : undefined
  if (bot && (kind === 'ask' || typeof bot.id !== 'string' || typeof bot.name !== 'string' || bot.ask === '' || bot.ask.length > 2000)) return { error: t('Say what to ask the bot, in 2000 characters at most.'), field: 'bot' }
  return { name, kind, when, ...(repoId && { repoId }), ...(kind === 'ask' && { text }), ...(bot && { bot: bot as NonNullable<AutomationDraft['bot']> }) }
}

/** AU2: whether one of its times lies between `since` and `now`; an event has none. */
export function due(when: When, since: number, now: number): boolean {
  if (!('at' in when)) return 'every' in when && now - since >= HOUR
  const d = new Date(now)
  d.setHours(when.at, 0, 0, 0)
  const fits = (): boolean => (when.every === 'week' ? d.getDay() === when.day : d.getDay() % 6 !== 0)
  // The last of its times up to now; the calendar, not 24 h, so that a change of hour does not move it.
  while (d.getTime() > now || !fits()) d.setDate(d.getDate() - 1)
  return d.getTime() > since
}

/** AU7: a run of that automation that ended, and was not skipped. */
const ofThe = (id: string) => (r: AutomationRun): boolean => r.automationId === id && r.state !== 'skipped' && r.state !== 'running'
/** The forges answer in no fixed order. */
const same = (lines: string[]): string => JSON.stringify([...lines].sort())

/** AU18: another bot, or another request, is another yes; none needs none. */
const sameBot = (to: AutomationDraft, from: AutomationDraft): boolean => !to.bot || (to.bot.id === from.bot?.id && to.bot.ask === from.bot.ask)

interface Deps {
  repos: () => Promise<string[]>
  /** The two free checks. */
  check: (a: Automation) => Promise<Findings>
  /** BT7: sends a bot what was found. */
  wake: (botId: string, ask: string, lines: string[]) => Promise<{ ok: true } | { error: string }>
  /** AU6: opens the work; its id, or why not. AU3: `url`, the MR of the event. */
  open: (a: Automation, url?: string) => Promise<{ id: string } | { error: string }>
  /** Whether that work is still in the list. */
  isOpen: (workspaceId: string) => Promise<boolean>
  /** Percent of the week spent; null when unknown. */
  week: () => number | null
  tell: (run: AutomationRun) => void
  changed: () => void
  now?: () => number
}

export function createAutomations({ repos, check, wake, open, isOpen, week, tell, changed, now = Date.now }: Deps) {
  let aside: string | undefined
  let state: Promise<Stored> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  const running = new Set<string>()

  async function write(s: Stored): Promise<void> {
    await mkdir(atrilHome(), { recursive: true })
    await writeFile(`${file()}.tmp`, JSON.stringify(s, null, 2))
    await rename(`${file()}.tmp`, file())
  }
  async function load(): Promise<Stored> {
    const empty: Stored = { items: [], runs: [], limit: 50 }
    let raw: string
    try {
      raw = String(await readFile(file()))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return empty
      throw err
    }
    try {
      const s = JSON.parse(raw) as Partial<Stored>
      if (!Array.isArray(s.items)) throw new SyntaxError()
      // AU7: nothing runs before the file is read, so what says it does was cut by closing Atril.
      const runs = s.runs!.map((r): AutomationRun => (r.state === 'running' ? { ...r, state: 'failed', lines: [t('Atril was closed while it ran.')] } : r))
      const out = { items: s.items, runs, limit: LIMITS.includes(s.limit!) ? s.limit! : empty.limit }
      const cut = runs.filter((r, i) => r !== s.runs![i])
      // On disk before it is told, or the next Atril would tell it again.
      if (cut.length > 0) await write(out)
      cut.forEach(tell)
      return out
    } catch {
      aside = `automations.damaged-${now()}.json`
      await rename(file(), join(atrilHome(), aside))
      return empty
    }
  }
  const read = async (): Promise<Stored> => {
    // A failed read is not kept: the next one tries again.
    state ??= load().catch((err: unknown) => {
      state = undefined
      throw err
    })
    return state
  }
  /** One change at a time, on disk before the next begins. */
  const change = <T>(fn: (s: Stored) => T): Promise<T> => {
    const next = queue.then(async () => {
      const s = await read()
      const out = fn(s)
      // The last one of each that did something stays whatever its age: it is what the next is compared with.
      s.runs = s.runs.filter((r, i) => i < KEEP || (s.items.some((a) => a.id === r.automationId) && s.runs.findIndex(ofThe(r.automationId)) === i))
      await write(s)
      changed()
      return out
    })
    queue = next.catch(() => undefined)
    return next
  }

  /** AU6: why a request may not spend now; undefined, it may. */
  async function refusal(a: Automation): Promise<string | undefined> {
    const s = await read()
    const spent = week()
    if (spent === null) return t("I can't read how much of your week is spent, so I did not start it.")
    if (spent >= s.limit) return t('{n} % of your week is spent and the limit is {limit} %.', { n: spent, limit: s.limit })
    if (a.workspaceId && (await isOpen(a.workspaceId))) return t('The work of its last run is still open: close it and it will run again.')
    return undefined
  }

  async function outcome(a: Automation, url?: string): Promise<Pick<AutomationRun, 'state' | 'lines' | 'workspaceId' | 'botId'> & { sent?: string[] }> {
    if (a.kind === 'ask') {
      const why = await refusal(a)
      if (why) return { state: 'skipped', lines: [why] }
      const r = await open(a, url)
      return 'error' in r ? { state: 'failed', lines: [r.error] } : { state: 'started', lines: [], workspaceId: r.id }
    }
    const { found, unread } = await check(a)
    const lines = [...found, ...unread.map((what) => t('I could not look at {what}.', { what }))]
    const state = found.length ? 'found' : unread.length ? 'failed' : 'fine'
    if (!a.bot) return { state, lines }
    const sent = a.sent ?? []
    // What went away is news when it is back; what could not be looked at may still be there.
    const still = unread.length ? sent : sent.filter((l) => found.includes(l))
    if (found.every((l) => sent.includes(l))) return { state, lines, sent: still }
    const r = await wake(a.bot.id, a.bot.ask, found)
    // Not sent is not told: the next run tries again.
    if ('error' in r) return { state, lines: [...lines, t('I could not tell {name}: {why}', { name: a.bot.name, why: r.error })], sent: still }
    return { state, lines, botId: a.bot.id, sent: [...new Set([...still, ...found])] }
  }

  async function run(a: Automation, url?: string): Promise<void> {
    if (running.has(a.id)) return
    running.add(a.id)
    const at = now()
    const mine: AutomationRun = { id: randomUUID(), automationId: a.id, name: a.name, ...(a.repoId && { repoId: a.repoId }), at, state: 'running', lines: [] }
    try {
      await change((s) => {
        s.items = s.items.map((i) => (i.id === a.id ? { ...i, since: at } : i))
        s.runs.unshift(mine)
      })
      const { sent, ...end } = await outcome(a, url).catch((err: unknown) => ({ state: 'failed' as const, lines: [err instanceof Error ? err.message : String(err)], sent: undefined }))
      const done = { ...mine, ...end, ms: now() - at }
      const news = await change((s) => {
        const before = s.runs.find(ofThe(a.id))
        s.runs = s.runs.map((r) => (r.id === mine.id ? done : r))
        if (done.workspaceId) s.items = s.items.map((i) => (i.id === a.id ? { ...i, workspaceId: done.workspaceId } : i))
        // One edited meanwhile may name another bot.
        if (sent) s.items = s.items.map((i) => (i.id === a.id && sameBot(i, a) ? { ...i, sent } : i))
        return before?.state !== done.state || same(before.lines) !== same(done.lines)
      })
      if (news && (done.state === 'found' || done.state === 'failed')) tell(done)
    } finally {
      running.delete(a.id)
    }
  }

  const only = async (id: unknown, fn: (a: Automation, s: Stored) => void): Promise<AutomationResult> =>
    change((s) => {
      const a = s.items.find((i) => i.id === id)
      if (!a) return { error: t('That automation no longer exists.') }
      fn(a, s)
      return { ok: true as const }
    })

  let timer: NodeJS.Timeout | undefined
  const tick = async (): Promise<void> => {
    const at = now()
    await Promise.all((await read()).items.filter((a) => a.on && due(a.when, a.since, at) && !(a.kind === 'ask' && week() === null)).map((a) => run(a)))
  }
  const launch = async (id: unknown): Promise<AutomationResult> => {
    const a = (await read()).items.find((i) => i.id === id)
    if (!a) return { error: t('That automation no longer exists.') }
    if (running.has(a.id)) return { error: t('It is already running.') }
    void run(a)
    return { ok: true }
  }

  return {
    tick,
    /** AU3: the project it happened in. */
    event: async (on: 'merged' | 'ci', repoId: string, url: string): Promise<void> => {
      await Promise.all((await read()).items.filter((a) => a.on && a.repoId === repoId && 'on' in a.when && a.when.on === on).map((a) => run(a, url)))
    },
    /** AU3: whether an event is worth asking the forge about. */
    waitsFor: async (on: 'merged' | 'ci'): Promise<boolean> => (await read()).items.some((a) => a.on && 'on' in a.when && a.when.on === on),
    /** AU19: read after what is being written, so a run seen as finished can be run again. */
    get: async (): Promise<Automations> => {
      await queue
      const { items, runs, limit } = await read()
      return { items, runs, limit, week: week(), ...(aside && { aside }) }
    },
    save: async (raw: unknown, andRun?: unknown): Promise<AutomationResult> => {
      const d = draftOf(raw, await repos())
      if ('error' in d) return d
      const id = (raw as { id?: unknown }).id
      // Nothing is kept of what is then refused.
      if (andRun === true && running.has(id as string)) return { error: t('It is already running.') }
      const fresh = randomUUID()
      const kept = await (id === undefined
        ? change((s) => (s.items.push({ ...d, id: fresh, on: d.kind !== 'ask' && !d.bot, since: now() }), { ok: true as const }))
        : // What it asks changed under a switch that was turned on for something else.
          only(id, (a, s) => void (s.items = s.items.map((i) => (i === a ? { ...d, id: a.id, on: a.on && (d.kind !== 'ask' || a.kind === 'ask') && sameBot(d, a), since: now(), ...(a.sent && sameBot(d, a) && { sent: a.sent }), ...(a.workspaceId && { workspaceId: a.workspaceId }) } : i)))))
      const r = andRun === true && 'ok' in kept ? await launch(id ?? fresh) : kept
      return id === undefined && 'ok' in r ? { ...r, id: fresh } : r
    },
    turn: (id: unknown, on: unknown): Promise<AutomationResult> => only(id, (a) => Object.assign(a, { on: on === true, since: now() })),
    remove: (id: unknown): Promise<AutomationResult> => only(id, (a, s) => void (s.items = s.items.filter((i) => i !== a))),
    run: launch,
    limit: (n: unknown): Promise<AutomationResult> => change((s) => (LIMITS.includes(n as number) ? ((s.limit = n as number), { ok: true as const }) : { error: t('That limit is not one of the choices.') })),
    start: (): void => {
      timer = setInterval(() => void tick().catch(() => undefined), TICK_MS)
    },
    stop: (): void => clearInterval(timer)
  }
}

export function serveAutomations(ipc: Pick<IpcMain, 'handle'>, a: ReturnType<typeof createAutomations>): void {
  ipc.handle('atril:auto:get', () => a.get())
  ipc.handle('atril:auto:save', (_e, draft: unknown, andRun: unknown) => a.save(draft, andRun))
  ipc.handle('atril:auto:turn', (_e, id: unknown, on: unknown) => a.turn(id, on))
  ipc.handle('atril:auto:remove', (_e, id: unknown) => a.remove(id))
  ipc.handle('atril:auto:run', (_e, id: unknown) => a.run(id))
  ipc.handle('atril:auto:limit', (_e, n: unknown) => a.limit(n))
}
