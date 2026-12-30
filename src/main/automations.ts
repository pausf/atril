import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import type { Automation, AutomationDraft, AutomationResult, AutomationRun, Automations, CleanLine, DiskEntry, ScriptTried, ScriptWritten, When } from '../preload/api'
import { sizeText } from '../preload/size'
import type { Findings } from './automations-checks'
import { getLang, t } from './lang'
import { atrilHome } from './paths'

const KEEP = 200
const HOUR = 3_600_000
/** AU47: how many failures in a row turn a script off. */
const FAILS = 3
const GB = 1e9
const TICK_MS = 30_000
export const LIMITS: readonly number[] = [25, 50, 75, 90]
const ENTRIES: readonly DiskEntry[] = ['packages', 'builds', 'downloads', 'snapshots', 'emulators']
const FREE_GB: readonly unknown[] = [10, 20, 50, 100]

interface Stored {
  items: Automation[]
  runs: AutomationRun[]
  limit: number
}

const onlyYou = (): string => t('Only you can set, or change, one that deletes by itself: do it in Atril.')
const file = (): string => join(atrilHome(), 'automations.json')
const int = (v: unknown, from: number, to: number): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to

function whenOf(raw: unknown): When | null {
  const w = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  if (w['every'] === 'hour') return { every: 'hour' }
  if (w['every'] === 'weekdays' && int(w['at'], 0, 23)) return { every: 'weekdays', at: w['at'] }
  if (w['every'] === 'week' && int(w['at'], 0, 23) && int(w['day'], 0, 6)) return { every: 'week', day: w['day'], at: w['at'] }
  if (w['every'] === 'days' && int(w['days'], 1, 60) && int(w['at'], 0, 23)) return { every: 'days', days: w['days'], at: w['at'] }
  if (FREE_GB.includes(w['free'])) return { free: w['free'] as number }
  if (w['on'] === 'merged' || w['on'] === 'ci') return { on: w['on'] }
  return null
}

export const SCRIPT = 20_000
const noScript = (): string => t('Write the script, in 20,000 characters at most.')
export const isText = (v: unknown, most: number): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= most && !v.includes('\0')

/** AU39: what the person says yes to: the text, where it runs and what is done with what it finds; of a Claude, with what it is asked. */
function seal(shown: unknown): string {
  const { script, repoId, bot, opens, text } = Object(shown) as Partial<AutomationDraft>
  return createHash('sha256').update(JSON.stringify([script, repoId, bot ? [bot.id, bot.ask] : null, opens ? text : null])).digest('hex')
}
/** Asked each time: the file may have been changed by others. */
const mayRun = (a: Automation): boolean => a.kind !== 'script' || a.approved === seal(a)
const notYet = (): string => t('Read its script and approve it first, in Atril.')

/** AU1: the draft with only its own fields, or what is wrong and where. */
export function draftOf(raw: unknown, repos: readonly string[]): AutomationDraft | Extract<AutomationResult, { error: string }> {
  const d = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const name = typeof d['name'] === 'string' ? d['name'].trim() : ''
  const kind = (['repo', 'stuck', 'disk', 'ask', 'script'] as const).find((k) => k === d['kind'])
  if (!kind || name === '' || name.length > 80) return { error: t('Give it a name of 80 characters at most.'), field: 'name' }
  /** Of one project; `stuck` and `disk` are of the whole Mac. */
  const local = kind === 'repo' || kind === 'ask' || kind === 'script'
  const repoId = local ? repos.find((r) => r === d['repoId']) : undefined
  if (local && !repoId) return { error: t('Choose one of your projects.'), field: 'repoId' }
  const when = whenOf(d['when'])
  if (!when || (!local && 'on' in when) || (kind !== 'disk' && 'free' in when)) return { error: t('Choose when it runs.'), field: 'when' }
  const chosen = Array.isArray(d['entries']) ? (d['entries'] as unknown[]) : []
  const entries = ENTRIES.filter((e) => chosen.includes(e))
  if (kind === 'disk' && (entries.length === 0 || !chosen.every((c) => (ENTRIES as readonly unknown[]).includes(c)))) return { error: t('Choose what it can delete.'), field: 'entries' }
  const text = typeof d['text'] === 'string' ? d['text'].trim() : ''
  if (kind === 'ask' && (text === '' || text.length > 2000 || text.includes('\0'))) return { error: t('Say what it has to do, in 2000 characters at most.'), field: 'text' }
  if (kind === 'script' && !isText(text, 2000)) return { error: t('Say what there is to watch, in 2000 characters at most.'), field: 'text' }
  if (kind === 'script' && !isText(d['script'], SCRIPT)) return { error: noScript(), field: 'script' }
  const b = d['bot'] as Record<string, unknown> | null | undefined
  const bot = b ? { id: b['id'], name: b['name'], ask: typeof b['ask'] === 'string' ? b['ask'].trim() : '' } : undefined
  if (bot && (kind === 'ask' || typeof bot.id !== 'string' || typeof bot.name !== 'string' || bot.ask === '' || bot.ask.length > 2000)) return { error: t('Say what to ask the bot, in 2000 characters at most.'), field: 'bot' }
  const opens = kind === 'script' && d['opens'] === true
  if (opens && bot) return { error: t('Either it tells a bot or it opens a Claude, not both.'), field: 'bot' }
  return { name, kind, when, ...(repoId && { repoId }), ...((kind === 'ask' || kind === 'script') && { text }), ...(kind === 'script' && { script: d['script'] as string }), ...(kind === 'disk' && { entries, erase: d['erase'] === true }), ...(bot && { bot: bot as NonNullable<AutomationDraft['bot']> }), ...(opens && { opens: true as const }) }
}

/** AU2: whether one of its times lies between `since` and `now`; an event has none. */
export function due(when: When, since: number, now: number): boolean {
  if (!('at' in when)) return 'every' in when && now - since >= HOUR
  if (when.every === 'days') {
    const next = new Date(since)
    // At noon, that every day has.
    next.setHours(12)
    next.setDate(next.getDate() + when.days)
    next.setHours(when.at, 0, 0, 0)
    return now >= next.getTime()
  }
  // The last of its times up to now; the calendar, not 24 h, and each day by itself: an hour that one does not have moves no other.
  for (let back = 0; ; back++) {
    const d = new Date(now)
    d.setHours(12)
    d.setDate(d.getDate() - back)
    const fits = when.every === 'week' ? d.getDay() === when.day : d.getDay() % 6 !== 0
    d.setHours(when.at, 0, 0, 0)
    if (fits && d.getTime() <= now) return d.getTime() > since
  }
}

/** AU7: a run of that automation that ended, and was not skipped. */
const ofThe = (id: string) => (r: AutomationRun): boolean => r.automationId === id && r.state !== 'skipped' && r.state !== 'running'
/** The forges answer in no fixed order. */
const same = (lines: string[]): string => JSON.stringify([...lines].sort())
const wordsOf = (err: unknown): string => (err instanceof Error ? err.message : String(err))

/** AU18: another bot, or another request, is another yes; none needs none. */
const sameBot = (to: AutomationDraft, from: AutomationDraft): boolean => !to.bot || (to.bot.id === from.bot?.id && to.bot.ask === from.bot.ask)
/** AU27: the same for one that deletes by itself and what it deletes. */
const sameErase = (to: AutomationDraft, from: AutomationDraft): boolean => !to.erase || (from.erase === true && same(to.entries!) === same(from.entries!))
/** AU30: the newest run of its automation, `found` and not cleaned yet. */
const cleanable = (s: Stored, r: AutomationRun): boolean => r.state === 'found' && r.freed === undefined && !r.erasing && s.items.some((a) => a.id === r.automationId) && s.runs.find((x) => x.automationId === r.automationId) === r

interface Deps {
  repos: () => Promise<string[]>
  /** The free checks. */
  check: (a: Automation, url?: string) => Promise<Findings>
  /** AU30: deletes those lines of a clean; `snapshots`, the ones it counted. */
  erase: (lines: CleanLine[], snapshots: string[]) => Promise<{ freed: number | null; left: string[] }>
  /** AU28: free bytes of the disk; null when it cannot be read. */
  room: () => Promise<number | null>
  /** BT7: sends a bot what was found. */
  wake: (botId: string, ask: string, lines: string[]) => Promise<{ ok: true } | { error: string }>
  /** AU6: opens the work; its id, or why not. AU3: `url`, the MR of the event. AU46: `found`, what its script printed. */
  open: (a: Automation, url?: string, found?: string[]) => Promise<{ id: string } | { error: string }>
  /** Whether that work is still in the list. */
  isOpen: (workspaceId: string) => Promise<boolean>
  /** Percent of the week spent; null when unknown. */
  week: () => number | null
  tell: (run: AutomationRun) => void
  changed: () => void
  now?: () => number
}

export function createAutomations({ repos, check, erase, room, wake, open, isOpen, week, tell, changed, now = Date.now }: Deps) {
  let aside: string | undefined
  let state: Promise<Stored> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  const running = new Set<string>()
  let closing = false
  /** AU31: one deletion after the other, and how many there are. */
  let deletions: Promise<unknown> = Promise.resolve()
  let deleting = 0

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
    let out: Stored
    let cut: AutomationRun[]
    try {
      const s = JSON.parse(raw) as Partial<Stored>
      if (!Array.isArray(s.items)) throw new SyntaxError()
      // AU7: nothing runs before the file is read, so what says it does was cut by closing Atril.
      const runs = s.runs!.map((r): AutomationRun => {
        // AU31: how far it got is not known, so it offers nothing and a new run looks again.
        if (r.erasing) {
          const was = { ...r }
          delete was.erasing
          return { ...was, state: 'failed', lines: [t('Atril was closed while it deleted: part of it may be gone. Run it again to look.')] }
        }
        return r.state === 'running' ? { ...r, state: 'failed', lines: [t('Atril was closed while it ran.')] } : r
      })
      out = { items: s.items, runs, limit: LIMITS.includes(s.limit!) ? s.limit! : empty.limit }
      cut = runs.filter((r, i) => r !== s.runs![i])
    } catch {
      aside = `automations.damaged-${now()}.json`
      await rename(file(), join(atrilHome(), aside))
      return empty
    }
    // On disk before it is told, or the next Atril would tell it again. AU36: a write that fails is no damaged file.
    if (cut.length > 0) await write(out).catch(() => undefined)
    cut.forEach(tell)
    return out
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
      // Written or not, it is what there is now.
      await write(s).finally(changed)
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

  /**
   * AU31: deletes `lines` of `during`, the run as it is kept meanwhile, and keeps what came of it.
   * `allowed` is asked when its turn comes; nothing when it says no.
   */
  function deletion(during: AutomationRun, lines: CleanLine[], allowed: (s: Stored) => boolean): Promise<Pick<AutomationRun, 'freed' | 'lines'> | undefined> {
    deleting++
    const put = (s: Stored, r: AutomationRun): void => void (s.runs = s.runs.map((x) => (x.id === r.id ? r : x)))
    const next = deletions.then(async () => {
      let may = false
      // Asked and written down in one go, before the first delete.
      // ponytail: a full disk, the very case, must not stop it: then only memory says it began.
      await change((s) => void ((may = allowed(s)) && put(s, { ...during, erasing: true }))).catch(() => undefined)
      if (!may) return undefined
      const { freed, left } = await erase(lines, during.snapshots ?? []).catch((err: unknown) => ({ freed: null, left: [wordsOf(err)] }))
      const said = freed === null ? t('I could not measure what was freed.') : t('Freed {size}.', { size: sizeText(freed, getLang()) })
      // What it had besides what it found.
      const done = { freed, lines: [said, ...left, ...during.lines.slice(during.clean!.length)] }
      // Kept before it stops counting as under way, so that another press finds it.
      await change((s) => put(s, { ...during, ...done, state: 'found' })).catch(() => undefined)
      return done
    })
    deletions = next.catch(() => undefined)
    return next.finally(() => {
      deleting--
      changed()
    })
  }

  /** `unwritten`: why its beginning is not on disk (AU37), so nothing that spends is started. */
  async function outcome(a: Automation, url?: string, unwritten?: string): Promise<Pick<AutomationRun, 'state' | 'lines' | 'workspaceId' | 'botId' | 'clean' | 'snapshots'> & { sent?: string[] }> {
    if (a.kind === 'ask') {
      if (unwritten) return { state: 'failed', lines: [unwritten] }
      const why = await refusal(a)
      if (why) return { state: 'skipped', lines: [why] }
      const r = await open(a, url)
      return 'error' in r ? { state: 'failed', lines: [r.error] } : { state: 'started', lines: [], workspaceId: r.id }
    }
    const { found, unread, clean, snapshots, failed, worth = found.length > 0 } = await check(a, url)
    if (failed) return { state: 'failed', lines: failed }
    const lines = [...found, ...unread.map((what) => t('I could not look at {what}.', { what }))]
    const state = worth ? 'found' : unread.length ? 'failed' : 'fine'
    const out = { state, lines, ...(clean && { clean }), ...(snapshots && { snapshots }) } as const
    if (!a.bot && !a.opens) return out
    const sent = a.sent ?? []
    // Of a clean the sizes move every time: what is news is another thing to delete.
    const keys = !clean ? found : worth ? clean.map((l) => l.id) : []
    // What went away is news when it is back; what could not be looked at may still be there.
    const still = unread.length ? sent : sent.filter((l) => keys.includes(l))
    if (keys.every((l) => sent.includes(l))) return { ...out, sent: still }
    if (!a.bot) {
      const why = unwritten ?? (await refusal(a))
      const r = why ? { error: why } : await open(a, url, found)
      if ('error' in r) return { ...out, lines: [...lines, t('I did not open Claude: {why}', { why: r.error })], sent: still }
      return { ...out, workspaceId: r.id, sent: [...new Set([...still, ...keys])] }
    }
    const r = unwritten ? { error: unwritten } : await wake(a.bot.id, a.bot.ask, found)
    // Not sent is not told: the next run tries again.
    if ('error' in r) return { ...out, lines: [...lines, t('I could not tell {name}: {why}', { name: a.bot.name, why: r.error })], sent: still }
    return { ...out, botId: a.bot.id, sent: [...new Set([...still, ...keys])] }
  }

  /** `timed`: its time has come, so it may delete by itself. */
  async function run(a: Automation, url?: string, timed?: boolean): Promise<void> {
    if (running.has(a.id)) return
    running.add(a.id)
    const at = now()
    const mine: AutomationRun = { id: randomUUID(), automationId: a.id, name: a.name, ...(a.repoId && { repoId: a.repoId }), at, state: 'running', lines: [] }
    try {
      const unwritten = await change((s) => {
        s.items = s.items.map((i) => (i.id === a.id ? { ...i, since: at } : i))
        s.runs.unshift(mine)
      }).then(() => undefined, (err: unknown) => `${t('I could not save the change.')} ${wordsOf(err)}`)
      const { sent, ...end } = await outcome(a, url, unwritten).catch((err: unknown) => ({ state: 'failed' as const, lines: [wordsOf(err)], sent: undefined }))
      // AU47: what closing cut is not how it ended; the next start says it (AU7).
      if (closing) return
      let done: AutomationRun = { ...mine, ...end, ms: now() - at }
      let erased = false
      if (timed && a.erase && done.state === 'found' && done.clean) {
        // Looking and waiting take a while: turned off, removed or changed meanwhile, it deletes nothing.
        const did = await deletion({ ...done, state: 'running' }, done.clean, (s) => {
          const still = s.items.find((i) => i.id === a.id)
          return !!still?.on && !!still.erase && sameErase(still, a)
        })
        if (did) {
          done = { ...done, ...did, ms: now() - at }
          erased = true
        }
      }
      let news = false
      let off = false
      await change((s) => {
        const mineNow = s.items.find((i) => i.id === a.id)
        // AU47: one approved again meanwhile is another script.
        if (mineNow?.kind === 'script' && mineNow.approved === a.approved) {
          mineNow.fails = done.state === 'failed' ? (mineNow.fails ?? 0) + 1 : 0
          off = mineNow.on && mineNow.fails >= FAILS
          if (off) {
            mineNow.on = false
            done = { ...done, lines: [t('It failed {n} times in a row, so I turned it off.', { n: FAILS }), ...done.lines] }
          }
        }
        const before = s.runs.find(ofThe(a.id))
        s.runs = s.runs.map((r) => (r.id === mine.id ? done : r))
        if (done.workspaceId) s.items = s.items.map((i) => (i.id === a.id ? { ...i, workspaceId: done.workspaceId } : i))
        // One edited meanwhile may name another bot.
        if (sent) s.items = s.items.map((i) => (i.id === a.id && sameBot(i, a) && i.opens === a.opens ? { ...i, sent } : i))
        news = before?.state !== done.state || same(before.lines) !== same(done.lines)
      }).catch(() => undefined)
      // AU31: one that deleted tells what it freed, in place of what it found.
      if (erased || off || (news && (done.state === 'found' || done.state === 'failed'))) tell(done)
    } finally {
      running.delete(a.id)
    }
  }

  /** `fn` says why not, if not; asked and changed in one go. */
  const only = async (id: unknown, fn: (a: Automation, s: Stored) => { error: string } | void): Promise<AutomationResult> =>
    change((s) => {
      const a = s.items.find((i) => i.id === id)
      if (!a) return { error: t('That automation no longer exists.') }
      return fn(a, s) ?? { ok: true as const }
    })

  let timer: NodeJS.Timeout | undefined
  const tick = async (): Promise<void> => {
    const at = now()
    const { items, runs } = await read()
    const free = items.some((a) => a.on && 'free' in a.when) ? await room() : null
    const ripe = (a: Automation): boolean => {
      const last = runs.find((r) => r.automationId === a.id)
      // AU28: a rename, or off and on, does not start the days again.
      if (!('free' in a.when)) return due(a.when, 'every' in a.when && a.when.every === 'days' ? (last?.at ?? a.since) : a.since, at)
      return free !== null && free < a.when.free * GB && (!last || at - last.at >= 24 * HOUR)
    }
    await Promise.all(items.filter((a) => a.on && mayRun(a) && ripe(a) && !(a.kind === 'ask' && week() === null)).map((a) => run(a, undefined, true)))
  }
  const launch = async (id: unknown): Promise<AutomationResult> => {
    const a = (await read()).items.find((i) => i.id === id)
    if (!a) return { error: t('That automation no longer exists.') }
    if (!mayRun(a)) return { error: notYet() }
    if (running.has(a.id)) return { error: t('It is already running.') }
    void run(a)
    return { ok: true }
  }

  return {
    tick,
    /** AU3: the project it happened in. */
    event: async (on: 'merged' | 'ci', repoId: string, url: string): Promise<void> => {
      await Promise.all((await read()).items.filter((a) => a.on && mayRun(a) && a.repoId === repoId && 'on' in a.when && a.when.on === on).map((a) => run(a, url)))
    },
    /** AU3: whether an event is worth asking the forge about. */
    waitsFor: async (on: 'merged' | 'ci'): Promise<boolean> => (await read()).items.some((a) => a.on && 'on' in a.when && a.when.on === on),
    /** AU19: read after what is being written, so a run seen as finished can be run again. */
    get: async (): Promise<Automations> => {
      await queue
      const { items, runs, limit } = await read()
      const said = items.map(({ approved, ...a }) => ({ ...a, ...(approved && mayRun({ ...a, approved }) && { approved: true as const }) }))
      return { items: said, runs, limit, week: week(), ...(aside && { aside }), ...(deleting > 0 && { deleting: true as const }) }
    },
    /** AU34: `outside`, whoever is not the window, neither sets nor changes one that deletes by itself. */
    save: async (raw: unknown, andRun?: unknown, outside?: boolean): Promise<AutomationResult> => {
      const d = draftOf(raw, await repos())
      if ('error' in d) return d
      const id = (raw as { id?: unknown }).id
      if (outside && d.erase) return { error: onlyYou() }
      // Nothing is kept of what is then refused.
      if (andRun === true && running.has(id as string)) return { error: t('It is already running.') }
      const fresh = randomUUID()
      const kept = await (id === undefined
        ? change((s) => (s.items.push({ ...d, id: fresh, on: d.kind !== 'ask' && d.kind !== 'script' && !d.bot && !d.erase, since: now() }), { ok: true as const }))
        : // What it asks changed under a switch that was turned on for something else.
          only(id, (a, s) => {
            if (outside && a.erase) return { error: onlyYou() }
            const yes = d.kind === 'script' && a.approved === seal(d)
            s.items = s.items.map((i) => (i === a ? { ...d, id: a.id, on: a.on && (d.kind !== 'ask' || a.kind === 'ask') && (d.kind !== 'script' || yes) && sameBot(d, a) && sameErase(d, a), since: now(), ...(a.sent && sameBot(d, a) && d.opens === a.opens && { sent: a.sent }), ...(a.workspaceId && { workspaceId: a.workspaceId }), ...(yes && { approved: a.approved, ...(a.fails && { fails: a.fails }) }) } : i))
          }))
      const r = andRun === true && 'ok' in kept ? await launch(id ?? fresh) : kept
      return id === undefined && 'ok' in r ? { ...r, id: fresh } : r
    },
    // Turning it on is the yes to what it deletes, so only the person gives it.
    turn: (id: unknown, on: unknown, outside?: boolean): Promise<AutomationResult> =>
      only(id, (a) => {
        if (outside && on === true && a.erase) return { error: onlyYou() }
        if (on === true && !mayRun(a)) return { error: notYet() }
        Object.assign(a, { on: on === true, since: now(), ...(a.fails && { fails: 0 }) })
      }),
    /** AU39: the yes to what the window shows, that must be what is kept. */
    approve: (id: unknown, shown: unknown): Promise<AutomationResult> =>
      only(id, (a) => {
        const approved = seal(shown)
        if (a.kind !== 'script' || approved !== seal(a)) return { error: t('It has changed since you saw it: read it again.') }
        Object.assign(a, { approved, on: true, since: now(), ...(a.fails && { fails: 0 }) })
      }),
    /** AU30. */
    clean: async (runId: unknown, ids: unknown): Promise<AutomationResult> => {
      await queue
      const s = await read()
      const r = s.runs.find((x) => x.id === runId)
      const chosen = Array.isArray(ids) ? (ids as unknown[]) : []
      if (!r?.clean || !cleanable(s, r) || chosen.length === 0 || !chosen.every((id) => r.clean!.some((l) => l.id === id))) return { error: t('That can no longer be deleted: run it again.') }
      // Nothing is awaited up to where the deletion is counted.
      if (deleting > 0) return { error: t('It is already deleting.') }
      await deletion(r, r.clean.filter((l) => chosen.includes(l.id)), () => true)
      return { ok: true }
    },
    remove: (id: unknown): Promise<AutomationResult> => only(id, (a, s) => void (s.items = s.items.filter((i) => i !== a))),
    run: launch,
    limit: (n: unknown): Promise<AutomationResult> => change((s) => (LIMITS.includes(n as number) ? ((s.limit = n as number), { ok: true as const }) : { error: t('That limit is not one of the choices.') })),
    start: (): void => {
      timer = setInterval(() => void tick().catch(() => undefined), TICK_MS)
    },
    stop: (): void => {
      closing = true
      clearInterval(timer)
    }
  }
}

/** MC10: who comes through the door, or from a phone, has a number under zero. */
const isOutside = (e: unknown): boolean => ((e as { sender?: { id: number } }).sender?.id ?? 0) < 0

/** AU40: runs a text that is not kept. */
type Try = (repoId: unknown, script: string) => Promise<Findings>
/** AU43. */
type Write = (ask: unknown) => Promise<ScriptWritten>

export function serveAutomations(ipc: Pick<IpcMain, 'handle'>, a: ReturnType<typeof createAutomations>, attempt: Try, write: Write): void {
  const byWindow = () => ({ error: t('Only you can, and in the window of Atril.') })
  ipc.handle('atril:auto:approve', (e, id: unknown, shown: unknown) => (isOutside(e) ? byWindow() : a.approve(id, shown)))
  ipc.handle('atril:auto:try', async (e, repoId: unknown, script: unknown): Promise<ScriptTried> => {
    if (isOutside(e)) return byWindow()
    if (!isText(script, SCRIPT)) return { error: noScript() }
    const { found, failed } = await attempt(repoId, script)
    return { lines: failed ?? found, ok: !failed }
  })
  // It spends the person's plan: another AI writes its own.
  ipc.handle('atril:auto:write', (e, ask: unknown) => (isOutside(e) ? byWindow() : write(ask)))
  ipc.handle('atril:auto:get', () => a.get())
  ipc.handle('atril:auto:save', (e, draft: unknown, andRun: unknown) => (isOutside(e) ? a.save(draft, andRun, true) : a.save(draft, andRun)))
  ipc.handle('atril:auto:turn', (e, id: unknown, on: unknown) => (isOutside(e) ? a.turn(id, on, true) : a.turn(id, on)))
  ipc.handle('atril:auto:clean', (_e, run: unknown, ids: unknown) => a.clean(run, ids))
  ipc.handle('atril:auto:remove', (_e, id: unknown) => a.remove(id))
  ipc.handle('atril:auto:run', (_e, id: unknown) => a.run(id))
  ipc.handle('atril:auto:limit', (_e, n: unknown) => a.limit(n))
}
