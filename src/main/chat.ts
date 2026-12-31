import { open, type FileHandle } from 'node:fs/promises'
import { stripVTControlCharacters } from 'node:util'
import type { IpcMain, IpcMainEvent } from 'electron'
import type { ChatEvent, ChatMessage, ChatNews, ChatPage, ChatStep } from '../preload/api'
import { readNew } from './jsonl'
import { toolArg } from './subagent-log'
import { eventOf, tag, toldBy } from './chat-events'
import { serveGiven } from './given'
import { serveMedia } from './media'
import { serveFind } from './chat-find'
import { readRecords } from './workspaces'
import { serveKept } from './kept'
import { serveFound } from './found'
import { serveNames } from './named'
import { LONGEST, list, newest, obj, picturesOf, type Obj, type Picture } from './transcript'

const PAGE = 60
const BLOCK = 256 * 1024
/** The longest line, and the longest `did`, read whole. */
const HELD = 4 * 1024 * 1024
/** The same with the lines that carry a picture: five captures are past `HELD`, and a page of five messages is no page. */
const PICTURED = 32 * 1024 * 1024
const MAX_ARG = 200
/** Results kept from page to page for tools further back; of their words, a few and short: the cursor comes and goes. */
const MAX_ORPHANS = 500
const ORPHAN_OUTS = 5
const ORPHAN_OUT = 1000
const MAX_COMMAND = 20_000
const OUT_LINES = 30
const MAX_OUT = 3000

type Part =
  | { kind: 'person'; text: string; asked?: string; command?: true; queued?: true; shots?: number[]; /** Tells its pictures apart from others'. */ print?: string }
  | { kind: 'agent'; text: string }
  | { kind: 'use'; tool: string; step: ChatStep; /** W1937 */ made?: string }
  | { kind: 'out'; tool: string; tail: Tail }
  | { kind: 'failed'; tool: string }
  | { kind: 'shot'; tool: string; n: number }
  | { kind: 'cut'; tokens?: [number, number] }
  | { kind: 'event'; event: ChatEvent }
/** What one line of the transcript gives; `from` is its byte offset. */
interface Entry {
  from: number
  ino: number
  id: string
  at: string
  parts: Part[]
}

/** Lines Claude Code writes as the person's that nobody typed. */
const NOT_SAID = /^\s*(\[Request interrupted by user|<(task-notification|local-command|bash-|command-))/

type Person = Extract<Part, { kind: 'person' }>
const happened = (event: ChatEvent | null): Part[] => (event ? [{ kind: 'event', event }] : [])
function person(text: string): Person[] {
  if (/^\s*<command-(name|message)>/.test(text)) {
    const command = tag(text, 'command-name')
    if (command) return [{ kind: 'person', text: `${command} ${tag(text, 'command-args')}`.trim(), command: true }]
  }
  return text.trim() === '' || NOT_SAID.test(text) ? [] : [{ kind: 'person', text }]
}

const byPerson = (origin: unknown): boolean => origin === undefined || origin === null || obj(origin)['kind'] === 'human'

interface Tail {
  out: string
  more?: number
}
/** Without the word cut in two: a piece of a path would not be known as one. */
const whole = (text: string, piece: RegExp): string => text.replace(piece, '') || text
/** W1709: the last lines of an answer, and how many are before them. */
export function tailOf(text: string, lines = OUT_LINES, chars = MAX_OUT): Tail {
  const all = text.split('\n')
  const kept = all.slice(-lines).join('\n')
  const end = kept.slice(-chars)
  const out = end === kept ? end : whole(end, /^[^\s"'`:,;()=]+/)
  const more = all.length - out.split('\n').length
  return { out, ...(more && { more }) }
}
/** The same, of a text that already had `before` lines left out. */
export function further({ out, more = 0 }: Tail, before: number): Tail {
  return { out, ...(more + before && { more: more + before }) }
}
/** What a terminal would show of it, but for the colours and the moves. */
function plain(text: string): string {
  return stripVTControlCharacters(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .trimEnd()
}
const textOf = (blocks: Obj[]): string => blocks.flatMap((b) => (b['type'] === 'text' && typeof b['text'] === 'string' ? [b['text']] : [])).join('\n')

/** What the person sent: its text, with the pictures pasted in it. */
function sent(blocks: Obj[], pictures: Picture[]): Person[] {
  const text = textOf(blocks)
  const shots = pictures.flatMap((p, n) => (p.tool === undefined ? [n] : []))
  const said = person(text)
  return shots.length ? [{ ...(said[0] ?? { kind: 'person', text: '' }), shots, print: pictures.map((p) => p.data.length + p.data.slice(-64)).join() }] : said
}

function userParts(line: Obj): Part[] {
  const content = obj(line['message'])['content']
  const mine = byPerson(line['origin'])
  const text = typeof content === 'string' ? content : list(content).flatMap((b) => (typeof b['text'] === 'string' ? [b['text']] : [])).join('\n')
  // What a person sent is theirs, whatever it looks like.
  const told = obj(line['origin'])['kind'] !== 'human' && (mine || obj(line['origin'])['kind'] === 'task-notification') ? happened(toldBy(text)) : []
  if (typeof content === 'string') return mine ? [...told, ...person(content)] : told
  const blocks = list(content)
  const results = blocks.flatMap((b) => (b['type'] === 'tool_result' && typeof b['tool_use_id'] === 'string' ? [{ tool: b['tool_use_id'], bad: b['is_error'] === true, said: b['content'] }] : []))
  const failed = results.flatMap(({ tool, bad }): Part[] => (bad ? [{ kind: 'failed', tool }] : []))
  // The last ones: the place of a part is in its message's id, and there are kept messages.
  const outs = results.map(({ tool, said }): Part => ({ kind: 'out', tool, tail: tailOf(plain(typeof said === 'string' ? said : textOf(list(said)))) }))
  const answers = Object.entries(obj(obj(line['toolUseResult'])['answers'])).flatMap(([asked, a]): Part[] => (typeof a === 'string' && a.trim() ? [{ kind: 'person', text: a, asked }] : []))
  const pictures = picturesOf(line)
  const shown = pictures.flatMap((p, n): Part[] => (p.tool === undefined ? [] : [{ kind: 'shot', tool: p.tool, n }]))
  return [...failed, ...shown, ...answers, ...told, ...(mine ? sent(blocks, pictures) : []), ...outs]
}

function agentParts(line: Obj): Part[] {
  return list(obj(line['message'])['content']).flatMap((b): Part[] => {
    if (b['type'] === 'text' && typeof b['text'] === 'string' && b['text'].trim()) return [{ kind: 'agent', text: b['text'] }]
    if (b['type'] !== 'tool_use' || typeof b['name'] !== 'string' || typeof b['id'] !== 'string' || b['name'] === 'AskUserQuestion') return []
    const plan = b['name'] === 'ExitPlanMode' ? obj(b['input'])['plan'] : ''
    if (typeof plan === 'string' && plan.trim()) return [{ kind: 'agent', text: plan }]
    const made = /^mcp__\w*atril\w*__save_automation$/i.test(b['name']) ? obj(obj(b['input'])['automation'])['name'] : undefined
    const run = b['name'] === 'Bash' ? obj(b['input'])['command'] : undefined
    const command = typeof run !== 'string' ? {} : run.length > MAX_COMMAND ? { command: whole(run.slice(0, MAX_COMMAND), /[^\s"'`:,;()=]+$/), cut: true as const } : { command: run }
    return [{ kind: 'use', tool: b['id'], step: { name: b['name'], arg: toolArg(b['input'], MAX_ARG) ?? '', failed: false, ...command }, ...(typeof made === 'string' && made.trim() && { made: made.trim() }) }]
  })
}

/** W1463: the format is internal and undocumented, so each field is checked by type and the rest gives nothing. */
function partsOf(line: Obj): Part[] {
  if (line['isMeta'] === true || line['isCompactSummary'] === true || line['isSidechain'] === true) return []
  if (line['type'] === 'user') return userParts(line)
  const event = happened(eventOf(line))
  if (event.length) return event
  if (line['type'] === 'assistant') return agentParts(line)
  if (line['type'] === 'system') {
    const { preTokens, postTokens } = obj(line['compactMetadata'])
    const tokens = Number.isFinite(preTokens) && Number.isFinite(postTokens) ? { tokens: [preTokens, postTokens] as [number, number] } : {}
    return line['subtype'] === 'compact_boundary' ? [{ kind: 'cut', ...tokens }] : line['subtype'] === 'local_command' ? person(String(line['content'])).filter((p) => p.command) : []
  }
  if (line['type'] !== 'attachment') return []
  // What was sent while the agent was busy is written here, and only sometimes as a `user` line too.
  const a = obj(line['attachment'])
  if (a['type'] === 'queued_command' && obj(a['origin'])['kind'] === 'task-notification') return typeof a['prompt'] === 'string' ? happened(toldBy(a['prompt'])) : []
  if (a['type'] !== 'queued_command' || a['isMeta'] === true || obj(a['origin'])['kind'] !== 'human') return []
  const said = typeof a['prompt'] === 'string' ? person(a['prompt']) : sent(list(a['prompt']), picturesOf(line))
  // W1934: a goal comes here as it was typed.
  return said.map((p) => ({ ...p, queued: true, ...(p.kind === 'person' && /^\/goal\b/.test(p.text) && { command: true }) }))
}

interface Placed {
  message: ChatMessage
  from: number
  to: number
}

/** What results say of tools: which failed, the pictures each gave, and the end of what a few said; the rest, only that they `ended`. */
interface Results {
  failed: string[]
  shots: Record<string, string[]>
  outs: Record<string, Tail>
  ended: string[]
}
const NOTHING: Results = { failed: [], shots: {}, outs: {}, ended: [] }

const said = (p: Person): string => p.text + (p.print ?? '')
/** By their place in the file, whatever page each result came in. */
const inOrder = (a: string, b: string): number => {
  const [, from = 0, n = 0] = a.split(':').map(Number)
  const [, from2 = 0, n2 = 0] = b.split(':').map(Number)
  return from - from2 || n - n2
}

function messagesOf(entries: Entry[], older: Results): { placed: Placed[]; orphans: Results } {
  const placed: Placed[] = []
  const steps = new Map<string, { step: ChatStep; of: ChatMessage & { kind: 'did' }; made?: string }>()
  const bad = new Set(older.failed)
  const shots = new Map(Object.entries(older.shots))
  const outs = new Map<string, Tail>()
  let queued: string | null = null
  for (const e of entries) {
    e.parts.forEach((p, i) => {
      const ref = (n: number): string => `${e.ino}:${e.from}:${n}`
      if (p.kind === 'failed') return void bad.add(p.tool)
      if (p.kind === 'out') return void outs.set(p.tool, p.tail)
      if (p.kind === 'shot') return void shots.set(p.tool, [...(shots.get(p.tool) ?? []), ref(p.n)])
      const last = placed.at(-1)
      const echo = queued
      queued = null
      const base = { id: `${e.id}:${i}`, at: e.at }
      const add = (message: ChatMessage): void => void placed.push({ message, from: e.from, to: e.from })
      if (p.kind === 'use') {
        // The entries are read again with each news: what a result adds is not theirs.
        const step = { ...p.step }
        const did = last?.message.kind === 'did' ? last.message : { ...base, kind: 'did' as const, steps: [] }
        did.steps.push(step)
        steps.set(p.tool, { step, of: did, made: p.made })
        if (last?.message === did) last.to = e.from
        else add(did)
      } else if (p.kind === 'person') {
        if (p.queued) queued = said(p)
        if (last && echo === said(p) && !p.queued) last.to = e.from
        else add({ ...base, kind: 'person', text: p.text, ...(p.asked !== undefined && { asked: p.asked }), ...(p.command && { command: p.command }), ...(p.shots && { shots: p.shots.map(ref) }) })
      } else if (p.kind === 'event') {
        const { event } = p
        const was = last?.message.kind === 'event' ? last.message : null
        // What a command printed comes on a line of its own.
        if (was?.what === 'ran' && was.command !== undefined && was.text === '' && event.what === 'ran' && event.command === undefined) {
          was.text = event.text
          last!.to = e.from
        } else if (was && was.what === event.what && was.text === event.text && was.command === event.command && was.until === event.until) last!.to = e.from
        else add({ ...base, kind: 'event', ...event })
      } else if (p.kind === 'cut') add({ ...base, kind: 'cut', ...(p.tokens && { tokens: p.tokens }) })
      else add( { ...base, kind: 'agent', text: p.text })
    })
  }
  for (const id of bad) {
    const it = steps.get(id)
    if (it) it.step.failed = true
  }
  for (const [id, refs] of shots) {
    const it = steps.get(id)
    if (it) it.of.shots = [...(it.of.shots ?? []), ...refs].sort(inOrder)
  }
  for (const [id, tail] of [...older.ended.map((id) => [id, { lost: true }] as const), ...Object.entries(older.outs), ...outs]) {
    const { step, made } = steps.get(id) ?? {}
    if (step?.command !== undefined) Object.assign(step, tail)
    if (step && made && !step.failed) step.automation = made
    // W1942
    const server = step && !step.failed && /^mcp__(.+)__authenticate$/.exec(step.name)?.[1]
    const url = server && 'out' in tail && /https:\/\/[^\s"'<>)\]]+/.exec(tail.out ?? '')?.[0]
    if (url && URL.canParse(url)) step.signIn = { server: server.replace(/^claude_ai_/, '').replaceAll('_', ' '), url }
  }
  const left = [...shots].filter(([id]) => !steps.has(id))
  // Only this page's: a tool and its result are never further apart than one page. The first are the nearest to theirs.
  const unheard = [...outs].filter(([id]) => !steps.has(id)).slice(0, MAX_ORPHANS)
  const short = unheard.slice(0, ORPHAN_OUTS).map(([id, { out, more = 0 }]) => [id, further(tailOf(out, OUT_LINES, ORPHAN_OUT), more)] as const)
  return { placed, orphans: { failed: [...bad].filter((id) => !steps.has(id)).slice(0, MAX_ORPHANS), shots: Object.fromEntries(left.slice(0, MAX_ORPHANS)), outs: Object.fromEntries(short), ended: unheard.slice(ORPHAN_OUTS).map(([id]) => id) } }
}

interface Cursor extends Results {
  ino: number
  at: number
}

function cursorOf(raw: string, ino: number, size: number): Cursor | null {
  try {
    const c = obj(JSON.parse(raw))
    const at = c['at'] as number
    if (c['ino'] !== ino || !Number.isInteger(at) || at < 0 || at > size) return null
    const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
    const outs = Object.entries(obj(c['outs'])).flatMap(([tool, v]): [string, Tail][] => {
      const { out, more } = obj(v)
      return typeof out === 'string' ? [[tool, { out, ...(typeof more === 'number' && { more }) }]] : []
    })
    return { ino, at, outs: Object.fromEntries(outs), ended: texts(c['ended']), failed: texts(c['failed']), shots: Object.fromEntries(Object.entries(obj(c['shots'])).map(([tool, refs]) => [tool, texts(refs)])) }
  } catch {
    return null
  }
}

/** Reads whole lines backwards from `end`; what follows the last line break before it is dropped first. `each` stops it by answering true. */
async function backwards(fh: FileHandle, end: number, each: (lines: { text: string; from: number }[]) => boolean): Promise<void> {
  let pos = end
  let tail: Buffer = Buffer.alloc(0)
  let skip = true
  while (pos > 0) {
    const from = Math.max(0, pos - BLOCK)
    const block = Buffer.alloc(pos - from)
    await fh.read(block, 0, block.length, from)
    pos = from
    const whole: Buffer = skip ? block.subarray(0, block.lastIndexOf(10) + 1) : Buffer.concat([block, tail])
    if (skip && whole.length === 0) continue
    skip = false
    // The last byte ends the last line; a line starts after any other break.
    const first = from === 0 ? 0 : whole.indexOf(10) + 1
    if (first === whole.length) {
      skip = whole.length > LONGEST
      tail = skip ? Buffer.alloc(0) : whole
      continue
    }
    tail = whole.subarray(0, first)
    const lines: { text: string; from: number }[] = []
    for (let at = first; at < whole.length; ) {
      const next = whole.indexOf(10, at) + 1
      lines.push({ text: whole.subarray(at, next - 1).toString('utf8'), from: from + at })
      at = next
    }
    if (each(lines)) return
  }
}

/** The lines that say something, as entries, and whether any line was a transcript's. */
function entriesOf(block: { text: string; from: number }[], ino: number): { entries: Entry[]; known: boolean; pictures: number } {
  const entries: Entry[] = []
  let known = false
  let pictures = 0
  for (const { text, from } of block) {
    if (text.length > LONGEST) continue
    let line: Obj
    try {
      line = obj(JSON.parse(text))
    } catch {
      continue
    }
    if (typeof line['type'] === 'string') known = true
    const parts = partsOf(line)
    if (parts.some((p) => p.kind === 'shot' || (p.kind === 'person' && p.shots))) pictures += text.length
    if (parts.length) entries.push({ from, ino, id: typeof line['uuid'] === 'string' ? line['uuid'] : `@${from}`, at: typeof line['timestamp'] === 'string' ? line['timestamp'] : '', parts })
  }
  return { entries, known, pictures }
}

/** Where message `i`, or the first one after it that shares no line with the one before, starts. */
function boundary(placed: Placed[], i: number): number | null {
  while (i < placed.length && placed[i - 1]!.to >= placed[i]!.from) i++
  return placed[i]?.from ?? null
}

interface Read {
  page: ChatPage
  /** What the page was made of, and where the next line will start: a follower goes on from here. */
  entries: Entry[]
  next: number
  ino: number
}

async function readPage(file: string, raw?: string): Promise<Read> {
  const fh = await open(file, 'r')
  try {
    const { size, ino } = await fh.stat()
    const cursor = raw ? cursorOf(raw, ino, size) : null
    // What was before a place in another file is not in this one; following it brings the new page.
    if (raw && !cursor) return { page: EMPTY, entries: [], next: size, ino }
    const end = cursor?.at ?? size
    const older = cursor ?? NOTHING
    let entries: Entry[] = []
    let start: number | null = null
    let next: number | null = null
    let known = false
    let pictures = 0
    await backwards(fh, end, (block) => {
      const last = block.at(-1)!
      next ??= last.from + Buffer.byteLength(last.text) + 1
      const read = entriesOf(block, ino)
      known ||= read.known
      pictures += read.pictures
      entries = [...read.entries, ...entries]
      const { placed } = messagesOf(entries, older)
      const [one] = placed
      const far = end - block[0]!.from
      if (!one || (placed.length <= PAGE && far <= PICTURED && far - pictures <= HELD)) return false
      // The oldest message may go on further back: it is left for the older page, unless it is all there is.
      start = boundary(placed, Math.max(1, placed.length - PAGE)) ?? (one.to - one.from > HELD ? one.from : null)
      return start !== null
    })
    const from: number = start ?? 0
    entries = entries.filter((e) => e.from >= from)
    const { placed, orphans } = messagesOf(entries, older)
    const page: ChatPage =
      next !== null && !known && !cursor
        ? { unreadable: 'no known line' }
        : { messages: placed.map((p) => p.message), more: from > 0, cursor: JSON.stringify({ ino, at: from, ...orphans } satisfies Cursor) }
    return { page, entries, next: next ?? 0, ino }
  } finally {
    await fh.close()
  }
}

const EMPTY: ChatPage = { messages: [], more: false, cursor: '' }

/** W1462, W1465: the last page of a work's conversation, or the one before `cursor`. */
export async function chatPage(id: string, cursor?: string): Promise<ChatPage> {
  const it = await newest(id)
  if (!it) return EMPTY
  if ('missing' in it) return { unreadable: it.missing }
  return readPage(it.file, cursor).then(
    (r) => r.page,
    (e: unknown) => ({ unreadable: String(e) })
  )
}

const POLL_MS = 1000
/** Followed messages kept to compare with: only the end of a conversation changes. */
const KEPT = 300

/** W1466: the last page, then what the transcript gains; answers how to stop. */
export function followChat(id: string, emit: (news: ChatNews) => void, every = POLL_MS): () => void {
  let stopped = false
  let timer: NodeJS.Timeout | undefined
  let on: { ino: number; next: number; entries: Entry[]; sent: Map<string, string> } | null = null
  /** The last page sent with nothing to follow, so it is not sent again every second. */
  let idle = ''
  const send = (news: ChatNews): void => {
    if (!stopped) emit(news)
  }
  const rest = (page: ChatPage): void => {
    on = null
    const text = JSON.stringify(page)
    if (text !== idle) send({ page })
    idle = text
  }
  const mark = (m: ChatMessage): string => JSON.stringify(m)

  async function tick(): Promise<void> {
    const it = await newest(id)
    if (!it) return rest(EMPTY)
    if ('missing' in it) return rest({ unreadable: it.missing })
    const more = on && on.ino === it.ino ? await readNew(it.file, on.next) : null
    if (!on || !more) {
      const { page, entries, next, ino } = await readPage(it.file)
      if ('unreadable' in page) return rest(page)
      on = { ino, next, entries, sent: new Map(page.messages.map((m) => [m.id, mark(m)])) }
      idle = ''
      return send({ page })
    }
    if (more.text === '') return
    let from = on.next
    const lines = more.text.split('\n').map((text) => {
      const line = { text, from }
      from += Buffer.byteLength(text) + 1
      return line
    })
    on.next = more.next
    on.entries.push(...entriesOf(lines, on.ino).entries)
    const { placed } = messagesOf(on.entries, NOTHING)
    const news = placed.map((p) => p.message).filter((m) => on!.sent.get(m.id) !== mark(m))
    for (const m of news) on.sent.set(m.id, mark(m))
    if (placed.length > KEPT * 2) {
      const cut = boundary(placed, KEPT)
      if (cut !== null) on.entries = on.entries.filter((e) => e.from >= cut)
    }
    if (news.length) send({ messages: news })
  }
  const loop = (): void =>
    void tick()
      .catch((e: unknown) => rest({ unreadable: String(e) }))
      .finally(() => {
        if (!stopped) timer = setTimeout(loop, every)
      })
  loop()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}

/** W52: a link of the conversation is untrusted text; only a web address leaves the app. */
export function webAddress(url: unknown): string | null {
  try {
    const u = new URL(String(url))
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

export function serveChat(ipc: Pick<IpcMain, 'handle' | 'on'>, openExternal: (url: string) => Promise<void>): void {
  const stops = new Map<number, () => void>()
  const watched = new Set<number>()
  const stop = (window: number): void => {
    stops.get(window)?.()
    stops.delete(window)
  }
  ipc.on('atril:chat:follow', ({ sender }: IpcMainEvent, id: unknown) => {
    if (!watched.has(sender.id)) {
      watched.add(sender.id)
      sender.once('destroyed', () => {
        stop(sender.id)
        watched.delete(sender.id)
      })
    }
    stop(sender.id)
    if (typeof id === 'string') stops.set(sender.id, followChat(id, (news) => sender.isDestroyed() || sender.send('atril:chat:news', id, news)))
  })
  ipc.handle('atril:chat:page', (_e, id: unknown, cursor: unknown) => chatPage(String(id), String(cursor)))
  serveMedia(ipc)
  serveGiven(ipc)
  serveNames(ipc)
  serveFound(ipc)
  serveFind(ipc, chatPage, readRecords)
  serveKept(ipc)
  ipc.handle('atril:chat:open', async (_e, url: unknown) => {
    const web = webAddress(url)
    if (web) await openExternal(web)
  })
}
