import { open, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { ContextReading, DaySpend, WorkCost } from '../preload/api'
import { readNew } from './jsonl'
import { atrilHome } from './paths'
import { LONG_PROMPT, priceOf } from './prices'
import { readRecordsOrNone } from './workspaces'

export interface Usage {
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
}

export interface Totals extends WorkCost {
  models: Record<string, Usage>
}

/** W92: the hook lists here every transcript the session has used, one path per line. */
export const transcriptsFile = (session: string): string => join(atrilHome(), 'transcripts', session)

interface Work {
  /** Bytes already read per file, always at a line's end. */
  offsets: Map<string, number>
  /** One entry per message id: Claude Code repeats a message's usage on each of its lines. */
  messages: Map<string, { model: string; usage: Usage; /** Of its first line. */ day: string | null }>
  anonymous: number
}

const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

const pad = (v: number): string => String(v).padStart(2, '0')
/** The day the person would say it is, not UTC's. */
export const dayOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
/** W1517: today and the six days before it. */
export const lastWeek = (now: Date): string[] => Array.from({ length: 7 }, (_, i) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)))

function take(work: Work, text: string): void {
  for (const line of text.split('\n')) {
    let message: { id?: unknown; model?: unknown; usage?: Record<string, unknown> } | undefined
    let at: number
    try {
      const entry = JSON.parse(line) as { message?: typeof message; timestamp?: unknown }
      message = entry.message
      at = Date.parse(String(entry.timestamp))
    } catch {
      continue
    }
    const u = message?.usage
    if (!message || !u || typeof u !== 'object') continue
    // Without an id there is nothing to deduplicate by: each such line counts once.
    const id = typeof message.id === 'string' ? message.id : `#${work.anonymous++}`
    work.messages.set(id, {
      model: typeof message.model === 'string' ? message.model : '',
      day: work.messages.get(id)?.day ?? (Number.isNaN(at) ? null : dayOf(new Date(at))),
      usage: { input: n(u['input_tokens']), output: n(u['output_tokens']), cacheWrite: n(u['cache_creation_input_tokens']), cacheRead: n(u['cache_read_input_tokens']) }
    })
  }
}

/** W1522: what one whole transcript used, each message once. */
export function spentTokens(text: string): number {
  const work: Work = { offsets: new Map(), messages: new Map(), anonymous: 0 }
  take(work, text)
  return [...work.messages.values()].reduce((sum, { usage: u }) => sum + u.input + u.output + u.cacheWrite + u.cacheRead, 0)
}

/** At API prices; null when the model has none. */
function usdOf(model: string, u: Usage): number | null {
  // A turn cut short leaves a `<synthetic>` message with nothing in it.
  if (Object.values(u).every((v) => v === 0)) return 0
  const base = priceOf(model)
  if (!base) return null
  const p = base.long && u.input + u.cacheWrite + u.cacheRead > LONG_PROMPT ? base.long : base
  return (u.input * p.input + u.output * p.output + u.cacheWrite * p.input * 1.25 + u.cacheRead * (p.cacheRead ?? p.input * 0.1)) / 1e6
}

function daysOf(work: Work): Record<string, DaySpend> {
  const days: Record<string, DaySpend> = {}
  for (const { model, usage: u, day } of work.messages.values()) {
    if (day === null) continue
    const usd = usdOf(model, u)
    addDay((days[day] ??= noSpend()), { reread: u.cacheRead, fresh: u.input + u.cacheWrite, written: u.output, usd, unpriced: usd === null })
  }
  return days
}

export const noSpend = (): DaySpend => ({ reread: 0, fresh: 0, written: 0, usd: null, unpriced: false })
export function addDay(to: DaySpend, d: DaySpend): void {
  to.reread += d.reread
  to.fresh += d.fresh
  to.written += d.written
  if (d.usd !== null) to.usd = (to.usd ?? 0) + d.usd
  to.unpriced ||= d.unpriced
}

// Priced message by message: a long-prompt tier depends on each request, not on the model's total.
function total(work: Work): Totals {
  const models: Record<string, Usage> = {}
  let tokens = 0
  let usd: number | null = null
  const unpriced = new Set<string>()
  for (const { model, usage: u } of work.messages.values()) {
    const m = (models[model] ??= { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 })
    m.input += u.input
    m.output += u.output
    m.cacheWrite += u.cacheWrite
    m.cacheRead += u.cacheRead
    tokens += u.input + u.output + u.cacheWrite + u.cacheRead
    const cost = usdOf(model, u)
    if (cost === null) unpriced.add(model)
    else usd = (usd ?? 0) + cost
  }
  return { tokens, usd, unpriced: [...unpriced], models }
}

const POLL_MS = 30_000

/** W910: only the end of a transcript is read; the last answer is all the context needs. */
const TAIL = 1024 * 1024
const WINDOW = 200_000
const WINDOW_1M = 1_000_000

export interface ContextUse extends ContextReading {
  tokens: number
}

async function readTail(file: string): Promise<string> {
  const fh = await open(file, 'r')
  try {
    const { size } = await fh.stat()
    const len = Math.min(size, TAIL)
    const buf = Buffer.alloc(len)
    await fh.read(buf, 0, len, size - len)
    // Started mid-file: the first line is cut.
    return (len < size ? buf.subarray(buf.indexOf(10) + 1) : buf).toString('utf8')
  } finally {
    await fh.close()
  }
}

type Answer = { tokens: number; model: string } | null

export interface CostOptions {
  emit: (id: string, cost: WorkCost | null) => void
  /** W912: a workspace's context reading, pushed only when it changed. */
  emitContext?: (id: string, reading: ContextReading | null) => void
}

/** W93: each workspace's usage over its transcripts and their subagents', reading only what was appended since. */
export function createCost({ emit, emitContext }: CostOptions) {
  const works = new Map<string, Work>()
  const known = new Map<string, string>()
  const knownContext = new Map<string, string>()
  /** W911: sessions whose context went past 200k since Atril started: their window is 1M. */
  const big = new Set<string>()
  /** W912: each session's last answer, with what it was read from. */
  const answers = new Map<string, { path: string; size: number; at: number; last: Answer }>()
  let timer: NodeJS.Timeout | undefined
  // One read at a time: the poll and a window's `get` must not both read from the same offset.
  let queue: Promise<unknown> = Promise.resolve()
  const forSession = (session: string): Promise<Totals | null> => {
    const next = queue.then(() => readSession(session))
    queue = next.catch(() => undefined)
    return next
  }

  async function readSession(session: string): Promise<Totals | null> {
    const raw = await readFile(transcriptsFile(session), 'utf8').catch(() => '')
    const transcripts = raw.split('\n').filter((p) => p.endsWith('.jsonl'))
    if (transcripts.length === 0) return null
    let work = works.get(session)
    if (!work) works.set(session, (work = { offsets: new Map(), messages: new Map(), anonymous: 0 }))
    for (const transcript of transcripts) {
      const dir = join(transcript.slice(0, -'.jsonl'.length), 'subagents')
      const subs = await readdir(dir).catch(() => [] as string[])
      for (const file of [transcript, ...subs.filter((f) => f.endsWith('.jsonl')).map((f) => join(dir, f))]) {
        const got = await readNew(file, work.offsets.get(file) ?? 0).catch(() => undefined)
        if (got === null) {
          works.delete(session)
          return readSession(session)
        }
        if (!got) continue
        take(work, got.text)
        work.offsets.set(file, got.next)
      }
    }
    return total(work)
  }

  function lastAnswer(session: string, text: string): Answer {
    let last: Answer = null
    for (const line of text.split('\n')) {
      let entry: { type?: unknown; subtype?: unknown; message?: { model?: unknown; usage?: Record<string, unknown> } } | undefined
      try {
        entry = JSON.parse(line)
      } catch {
        continue
      }
      if (entry?.type === 'system' && entry.subtype === 'compact_boundary') {
        last = null
        continue
      }
      const u = entry?.message?.usage
      if (!u || typeof u !== 'object') continue
      const tokens = n(u['input_tokens']) + n(u['cache_creation_input_tokens']) + n(u['cache_read_input_tokens'])
      if (tokens === 0) continue
      if (tokens > WINDOW) big.add(session)
      last = { tokens, model: typeof entry?.message?.model === 'string' ? entry.message.model : '' }
    }
    return last
  }

  /** W910, W911: the newest answer's input tokens in the newest transcript's tail. */
  async function contextFor(session: string): Promise<ContextUse | null> {
    const raw = await readFile(transcriptsFile(session), 'utf8').catch(() => '')
    const path = raw.split('\n').filter((p) => p.endsWith('.jsonl')).at(-1)
    if (!path) return null
    // Asked before reading: what is written meanwhile is read the next time.
    const now = await stat(path).catch(() => null)
    if (!now) return null
    let kept = answers.get(session)
    if (kept?.path !== path || kept.size !== now.size || kept.at !== now.mtimeMs) {
      const text = await readTail(path).catch(() => null)
      if (text === null) return null
      answers.set(session, (kept = { path, size: now.size, at: now.mtimeMs, last: lastAnswer(session, text) }))
    }
    const { last } = kept
    if (!last) return null
    const window = last.model.endsWith('[1m]') || big.has(session) ? WINDOW_1M : WINDOW
    return { tokens: last.tokens, window, percent: Math.min(100, Math.floor((100 * last.tokens) / window)) }
  }
  const reading = (c: ContextUse | null): ContextReading | null => c && { percent: c.percent, window: c.window }

  const view = (t: Totals | null): WorkCost | null => t && { tokens: t.tokens, usd: t.usd, unpriced: t.unpriced }

  async function refresh(): Promise<void> {
    for (const ws of await readRecordsOrNone()) {
      const cost = view(await forSession(ws.session))
      const body = JSON.stringify(cost)
      if (body === (known.get(ws.id) ?? 'null')) continue
      known.set(ws.id, body)
      emit(ws.id, cost)
    }
    if (!emitContext) return
    const all = await readRecordsOrNone()
    for (const session of answers.keys()) if (!all.some((w) => w.session === session)) answers.delete(session)
    for (const ws of all) {
      const r = reading(await contextFor(ws.session))
      const body = JSON.stringify(r)
      if (body === (knownContext.get(ws.id) ?? 'null')) continue
      knownContext.set(ws.id, body)
      emitContext(ws.id, r)
    }
  }

  return {
    forSession,
    /** W1516: null like forSession, when nobody said where the transcript is. */
    daysFor: async (session: string): Promise<Record<string, DaySpend> | null> => ((await forSession(session)) ? daysOf(works.get(session)!) : null),
    contextFor,
    context: async (id: string): Promise<ContextReading | null> => {
      const ws = (await readRecordsOrNone()).find((w) => w.id === id)
      return ws ? reading(await contextFor(ws.session)) : null
    },
    refresh,
    get: async (id: string): Promise<WorkCost | null> => {
      const ws = (await readRecordsOrNone()).find((w) => w.id === id)
      return ws ? view(await forSession(ws.session)) : null
    },
    start(): void {
      void refresh().catch(() => undefined)
      timer = setInterval(() => void refresh().catch(() => undefined), POLL_MS)
    },
    stop(): void {
      clearInterval(timer)
    }
  }
}
