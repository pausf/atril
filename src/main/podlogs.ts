import { stripVTControlCharacters } from 'node:util'
import type { PodFault, PodLine, PodLogs, PodsProblem } from '../preload/api'
import { asked } from './kubelogin'
import { ask, known, podsOf, troubleOf, wrong } from './pods'
import type { Runner, RunResult } from './run'

const PODS = 10
const AT_ONCE = 3
const EACH = 2000
const ALL = 10_000
const LONGEST = 2000
const FEW = 200
const GROUPS = 50
const TRACE = 30

/** What says that there is none of what goes before it: a value and no more, not the beginning of a sentence. */
const NONE = String.raw`(?!"?\s*[=:]\s*"?(?:0|null|none|nil|false|"")\s*(?:$|[,;}\])]|\w+[=:]))`
/** After what goes with an `=` and dates: said of the line, not in it. */
const LEVEL = /^(?:(?:[^\s=]+=(?:"[^"]*"|[^\s"]\S*|)|[\d:.,TZ+-]+)\s+)*(?:level|severity|lvl)="?(\w+)/i
const BAD = /^(?:err|error|crit|critical|fatal|panic|emerg|emergency|alert)$/i
const FINE = /^(?:trace|debug|verbose|info|information|notice|warn|warning)$/i
const WORD = new RegExp(String.raw`(?<![\w/-])(?<!\b(?:0|no|without) )(?:error|fatal|panic)(?![\w/-])${NONE}`, 'i')
const LOUD = /(?<![\w/-])(?:CRITICAL|ALERT|EMERGENCY)(?![\w/-])/
/** With a capital: `lastError` is a name for something else. */
const NAMED = /\b(?:[A-Z]\w*(?:Exception|Error)|Exception)\b(?![(/])/

function jsonOf(text: string): Record<string, unknown> {
  if (!text.startsWith('{')) return {}
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return {}
  }
}

/** Half an emoji is not one. */
function cut(text: string): string {
  return text.slice(0, LONGEST).replace(/[\uD800-\uDBFF]$/, '')
}

/** P84, P85: whether a line is an error and what it says, read before it is cut. */
export function readingOf(whole: string): { bad: boolean; says: string } {
  const json = jsonOf(whole)
  const text = cut(whole)
  const level = String(json['level_name'] ?? json['levelname'] ?? json['severity'] ?? json['level'] ?? json['lvl'] ?? json['log.level'] ?? LEVEL.exec(text)?.[1] ?? '')
  const says = cut([json['msg'], json['message']].find((m) => typeof m === 'string') ?? text)
  // Pino goes from 10 to 60 and Monolog from 100 to 600.
  const n = /^\d+$/.test(level) ? Number(level) : undefined
  if (n !== undefined) return { bad: n >= 400 || (n >= 50 && n < 100), says }
  return { bad: !FINE.test(level) && (BAD.test(level) || WORD.test(text) || LOUD.test(text) || NAMED.test(text)), says }
}

/** P85: what does not change from one time to another. */
export function shapeOf(text: string, pod: string): string {
  return text
    .replaceAll(pod, '#')
    .replace(/\b\d{4}-\d\d-\d\d[T ][\d:.,]+(?:Z|[+-]\d\d:?\d\d)?/g, '#')
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, '#')
    .replace(/\b0x[0-9a-f]+\b/gi, '#')
    .replace(/\b(?=\w*\d)(?:[0-9a-f]{8,}|\w{20,})\b/gi, '#')
    .replace(/\b(?=[a-f:]*\d)[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}/gi, '#')
    .replace(/\d+(?:[.:]\d+)*/g, '#')
}

interface Said extends PodLine {
  key: string
  /** The container that said it, and whether before it restarted. */
  who: string
  bad: boolean
  says: string
}

/** Each node says its own time zone. Kubernetes leaves out the zeros at the end of the decimals, which are compared as text. */
function keyOf(at: string): string {
  const [, whole, decimals = '', zone] = /([^.Z+]+?)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)/.exec(at) ?? []
  return `${Date.parse(`${whole}${zone}`)}.${decimals}`
}

/** What one `kubectl logs` gave; a container that fails is a line of its own, with no name before it. */
function parse({ code, stdout, stderr }: RunResult, before: boolean): { said: Said[]; more: boolean; wrong: string[] } {
  const by = new Map<string, Said[]>()
  const bad = code === 0 ? [] : [stderr.trim() || `kubectl: ${code}`]
  for (const line of stdout.split('\n')) {
    const [, pod, container, at, text] = /^\[pod\/([^/\]]+)\/([^\]]*)\] (?:(\d{4}-\d\d-\d\dT\S+) ?)?([^]*)/.exec(line) ?? []
    if (at === undefined) {
      // With no date it is not of the pod: it is why there is nothing of it.
      if (text || line.startsWith('error: ')) bad.push(text || line)
      continue
    }
    const who = `${pod} ${container} ${before}`
    const mine = by.get(who) ?? []
    by.set(who, mine)
    // Some end theirs as Windows does.
    const whole = stripVTControlCharacters(text!).trimEnd()
    mine.push({ at, pod: pod!, text: cut(whole), key: keyOf(at), who, ...readingOf(whole) })
  }
  const all = [...by.values()]
  return {
    said: all.flatMap((l) => l.slice(-EACH)),
    more: all.some((l) => l.length > EACH),
    // One that has not begun, or did not run before, has said nothing.
    wrong: bad.filter((w) => !(before ? /waiting to start|previous terminated container .* not found|unable to retrieve container logs/ : /waiting to start/).test(w))
  }
}

/** P85. */
function groupsOf(lines: Said[]): PodFault[] {
  const groups = new Map<string, PodFault>()
  const seen = new Map<string, Set<string>>()
  /** Of each container, the trace that is being told: null when what it said last was no error. */
  const telling = new Map<string, string[] | null>()
  for (const { who, pod, text, at, bad, says } of lines) {
    const told = telling.get(who)
    if (told && /^(?:\s|Caused by:)/.test(text)) {
      if (told.length < TRACE) told.push(text)
      continue
    }
    const trace: string[] | null = bad ? [] : null
    telling.set(who, trace)
    if (!trace) continue
    const shape = shapeOf(text, pod)
    const was = groups.get(shape)
    const pods = (seen.get(shape) ?? new Set<string>()).add(pod)
    seen.set(shape, pods)
    groups.set(shape, { says, text, trace, times: (was?.times ?? 0) + 1, pods: pods.size, first: was?.first ?? at, last: at })
  }
  return [...groups.values()].sort((a, b) => b.times - a.times || keyOf(b.last).localeCompare(keyOf(a.last)))
}

/** P82, P83: what all the pods of a service said lately. */
export async function podLogs(cluster: unknown, ns: unknown, of: unknown, minutes: unknown, find: unknown, pressed: unknown, run: Runner, now = Date.now()): Promise<PodLogs | PodsProblem> {
  if (typeof ns !== 'string' || !/^[a-z0-9][a-z0-9.-]*$/.test(ns) || typeof of !== 'string' || !/^[A-Za-z]+\/[a-z0-9][a-z0-9.-]*$/.test(of) || ![15, 60, 360].includes(minutes as number)) throw new Error('not a service') // i18n-ignore
  const c = await known(cluster, run)
  const got = await asked(c, run, pressed === true, async () => {
    const all = await podsOf(c, ns, run, now)
    if ('trouble' in all) return all
    const mine = all.filter((p) => p.of === of).sort((a, b) => b.born.localeCompare(a.born))
    const jobs = mine.slice(0, PODS).flatMap((p) => [{ name: p.name, before: false }, ...(p.restarts > 0 ? [{ name: p.name, before: true }] : [])])
    const answers: (ReturnType<typeof parse> & { before: boolean; code: number })[] = []
    const out = (): boolean => answers.some((a) => a.wrong.some((w) => troubleOf({ code: a.code, stderr: w }) === 'signed-out'))
    const one = async (): Promise<void> => {
      const job = out() ? undefined : jobs.shift()
      if (!job) return
      const r = await ask(run, c, ['logs', job.name, `--namespace=${ns}`, '--all-containers', '--prefix', '--timestamps', '--ignore-errors', `--since=${minutes}m`, `--tail=${EACH + 1}`, ...(job.before ? ['--previous'] : [])])
      answers.push({ ...job, code: r.code || 1, ...parse(r, job.before) })
    }
    const rest = async (): Promise<void> => {
      while (jobs.length > 0 && !out()) await one()
    }
    // One first: with the session ended, the others would only open more browsers.
    await one()
    await Promise.all(Array.from({ length: AT_ONCE }, rest))
    const read = answers.filter((a) => !a.before && (a.wrong.length === 0 || a.said.length > 0)).length
    // The first is of a pod as it is now, so with none read it says why.
    const [first] = answers
    if (first && read === 0 && answers.every((a) => a.said.length === 0)) {
      const why = wrong({ code: first.code, stdout: '', stderr: first.wrong[0]! })
      // The rest is not of the cluster: it has just given its pods.
      return why.trouble === 'signed-out' ? why : { why }
    }
    return { answers, pods: mine.length, read, wrong: [...new Set(answers.flatMap((a) => a.wrong))] }
  })
  if ('trouble' in got) return got
  if (got.why) return got.why
  const said = got.answers.flatMap((a) => a.said).sort((a, b) => a.key.localeCompare(b.key))
  const kept = said.slice(-ALL)
  const lines = kept.filter((l) => l.text !== '').map(({ at, pod, text }) => ({ at, pod, text }))
  const groups = groupsOf(kept)
  const wanted = typeof find === 'string' ? find.toLowerCase() : undefined
  return {
    pods: got.pods,
    read: got.read,
    more: said.length > ALL || got.answers.some((a) => a.more),
    wrong: got.wrong,
    kinds: groups.length,
    groups: groups.slice(0, GROUPS),
    lines: wanted === undefined ? lines : lines.filter((l) => l.text.toLowerCase().includes(wanted)).slice(-FEW)
  }
}
