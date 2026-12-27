import { stripVTControlCharacters } from 'node:util'
import type { PodFault, PodLine, PodLogs, PodsProblem } from '../preload/api'
import { asked } from './kubelogin'
import { ask, known, podsOf, wrong } from './pods'
import type { Runner, RunResult } from './run'

const PODS = 10
const AT_ONCE = 3
const EACH = 2000
const ALL = 10_000
const LONGEST = 2000
const FEW = 200
const GROUPS = 50
const TRACE = 30

/** What says that there is none of what goes before it. */
const NONE = String.raw`(?!"?\s*[=:]\s*"?(?:0|null|none|nil|false|"")(?![\w.]))`
const LEVEL = /\b(?:level(?:_?name)?|severity|lvl)"?\s*[=:]\s*"?(\w+)/i
const BAD = /^(?:err|error|crit|critical|fatal|panic|emerg|emergency|alert)$/i
const FINE = /^(?:trace|debug|verbose|info|information|notice|warn|warning)$/i
const WORD = new RegExp(String.raw`(?<![\w/-])(?<!\b(?:0|no|without) )(?:error|fatal|panic)(?![\w/-])${NONE}`, 'i')
const LOUD = /(?<![\w/-])(?:CRITICAL|ALERT|EMERGENCY)(?![\w/-])/
const NAMED = new RegExp(String.raw`(?:[a-z](?:Exception|Error)|\bException)\b(?![(/])${NONE}`)

/** P84. */
export function isError(text: string): boolean {
  const level = LEVEL.exec(text)?.[1]
  if (level && /^\d+$/.test(level)) {
    // Pino goes from 10 to 60 and Monolog from 100 to 600.
    const n = Number(level)
    return n >= 400 || (n >= 50 && n < 100)
  }
  if (level && FINE.test(level)) return false
  return (level !== undefined && BAD.test(level)) || WORD.test(text) || LOUD.test(text) || NAMED.test(text)
}

/** P85: what does not change from one time to another. */
export const shapeOf = (text: string, pod: string): string =>
  text
    .replaceAll(pod, '#')
    .replace(/\b\d{4}-\d\d-\d\d[T ][\d:.,]+(?:Z|[+-]\d\d:?\d\d)?/g, '#')
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, '#')
    .replace(/\b0x[0-9a-f]+\b/gi, '#')
    .replace(/\b(?=\w*\d)(?:[0-9a-f]{8,}|\w{20,})\b/gi, '#')
    .replace(/\b[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){2,7}/gi, '#')
    .replace(/\d+(?:[.:]\d+)*/g, '#')

interface Said extends PodLine {
  key: string
  /** The container that said it, and whether before it restarted. */
  who: string
}

/** Kubernetes leaves out the zeros at the end of the decimals, and each node says its own time zone. */
function keyOf(at: string): string {
  const [, whole, decimals = '', zone] = /^([^.Z+]+?)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/.exec(at) ?? []
  return `${Date.parse(`${whole}${zone}`)}.${decimals.padEnd(9, '0')}`
}

/** What one `kubectl logs` gave; a container that fails is a line of its own, with no name before it. */
function parse({ code, stdout, stderr }: RunResult, before: boolean): { said: Said[]; more: boolean; wrong: string[] } {
  const by = new Map<string, Said[]>()
  const bad = code === 0 ? [] : [stderr.trim() || `kubectl: ${code}`]
  for (const line of stdout.split('\n')) {
    const [, pod, container, at, text] = /^\[pod\/([^/\]]+)\/([^\]]*)\] (\S+) ?(.*)$/.exec(line) ?? []
    if (pod === undefined) {
      if (line.startsWith('error: ')) bad.push(line)
      continue
    }
    const who = `${pod} ${container} ${before}`
    const mine = by.get(who) ?? []
    by.set(who, mine)
    mine.push({ at: at!, pod, text: stripVTControlCharacters(text!).slice(0, LONGEST), key: keyOf(at!), who })
  }
  const all = [...by.values()]
  return {
    said: all.flatMap((l) => l.slice(-EACH)),
    more: all.some((l) => l.length > EACH),
    // One that has not begun, or did not run before, has said nothing.
    wrong: bad.filter((w) => !/waiting to start|previous terminated container .* not found/.test(w))
  }
}

function saysOf(text: string): string {
  try {
    const { msg, message } = JSON.parse(text) as { msg?: unknown; message?: unknown }
    return [msg, message].find((m) => typeof m === 'string') ?? text
  } catch {
    return text
  }
}

/** P85. */
function groupsOf(lines: Said[]): PodFault[] {
  const groups = new Map<string, PodFault>()
  const seen = new Map<string, Set<string>>()
  /** Of each container, the trace that is being told: null when what it said last was no error. */
  const telling = new Map<string, string[] | null>()
  for (const { who, pod, text, at } of lines) {
    if (/^(?:\s|Caused by:)/.test(text)) {
      const trace = telling.get(who)
      if (trace && trace.length < TRACE) trace.push(text)
      continue
    }
    const trace: string[] | null = isError(text) ? [] : null
    telling.set(who, trace)
    if (!trace) continue
    const shape = shapeOf(text, pod)
    const was = groups.get(shape)
    const pods = (seen.get(shape) ?? new Set<string>()).add(pod)
    seen.set(shape, pods)
    groups.set(shape, { says: saysOf(text), text, trace, times: (was?.times ?? 0) + 1, pods: pods.size, first: was?.first ?? at, last: at })
  }
  return [...groups.values()].sort((a, b) => b.times - a.times || keyOf(b.last).localeCompare(keyOf(a.last))).slice(0, GROUPS)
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
    const next = async (): Promise<void> => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const r = await ask(run, c, ['logs', job.name, `--namespace=${ns}`, '--all-containers', '--prefix', '--timestamps', '--ignore-errors', `--since=${minutes}m`, `--tail=${EACH + 1}`, ...(job.before ? ['--previous'] : [])])
        answers.push({ ...job, code: r.code || 1, ...parse(r, job.before) })
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, next))
    const read = answers.filter((a) => !a.before && (a.wrong.length === 0 || a.said.length > 0)).length
    const failed = answers.find((a) => a.wrong.length > 0)
    if (read === 0 && failed) return wrong({ code: failed.code, stdout: '', stderr: failed.wrong[0]! })
    return { answers, pods: mine.length, read, wrong: [...new Set(answers.flatMap((a) => a.wrong))] }
  })
  if ('trouble' in got) return got
  const said = got.answers.flatMap((a) => a.said).sort((a, b) => a.key.localeCompare(b.key))
  const kept = said.slice(-ALL)
  const lines = kept.filter((l) => l.text.trim() !== '').map(({ at, pod, text }) => ({ at, pod, text }))
  const wanted = typeof find === 'string' ? find.toLowerCase() : undefined
  return {
    pods: got.pods,
    read: got.read,
    more: said.length > ALL || got.answers.some((a) => a.more),
    wrong: got.wrong,
    groups: groupsOf(kept),
    lines: wanted === undefined ? lines : lines.filter((l) => l.text.toLowerCase().includes(wanted)).slice(-FEW)
  }
}
