import { basename } from 'node:path'
import type { KubeState, PodsProblem } from '../preload/api'
import { inTerminal } from './doctor'
import { t } from './lang'
import type { Runner } from './run'

const LIMIT_MS = 20_000

/** P43: `command` signs in, null when there is nothing to run; `quiet`: asking kubectl is known to open no browser. */
export interface WayIn {
  command: string | null
  quiet: boolean
}
interface Program {
  command: string
  args?: string[] | null
  env?: { name: string; value: string }[] | null
}

/** P44: a name goes after an `=` and in single quotes, so one without them can only be a name. */
function quoted(flag: string, name: string): string | null {
  return (/['\p{Cc}]/u.test(name) ? null : `${flag}='${name}'`)
}

function flagOf({ args, env }: Program, flags: string[], variable: string): string | undefined {
  const list = args ?? []
  const at = list.findIndex((a) => flags.includes(a))
  const joined = list.find((a) => flags.some((f) => a.startsWith(`${f}=`)))
  return joined?.slice(joined.indexOf('=') + 1) ?? (at < 0 ? undefined : list[at + 1]) ?? env?.find((e) => e.name === variable)?.value
}

function programOf(json: string): Program | undefined {
  try {
    return (JSON.parse(json) as { users: { user: { exec?: Program } }[] }).users[0]!.user.exec
  } catch {
    // What cannot be read has none.
  }
  return undefined
}

/** P43: of the kubeconfig, only the program that a cluster goes in with. */
export async function wayIn(cluster: string, run: Runner): Promise<WayIn> {
  const r = await run('kubectl', ['config', 'view', '--minify', `--context=${cluster}`, '-o', 'json'], { timeoutMs: LIMIT_MS, secret: true })
  const exec = programOf(r.stdout)
  if (!exec) return { command: null, quiet: true }
  const program = basename(exec.command)
  if (program === 'gke-gcloud-auth-plugin') return { command: 'gcloud auth login', quiet: true }
  if (program === 'aws') {
    const profile = flagOf(exec, ['--profile'], 'AWS_PROFILE')
    const flag = profile && quoted('--profile', profile)
    return { command: flag === null ? null : ['aws sso login', flag].filter(Boolean).join(' '), quiet: true }
  }
  if (program === 'kubelogin' && flagOf(exec, ['--login', '-l'], 'AAD_LOGIN_METHOD') === 'azurecli') return { command: 'az login', quiet: true }
  const flag = quoted('--context', cluster)
  return { command: flag && `kubectl get pods ${flag}`, quiet: false }
}

/** Of one that may open the browser: its last question, for the next to wait for, and what came of it. */
interface Loud {
  last: Promise<unknown>
  state: KubeState
}
const louds = new WeakMap<Runner, Map<string, Loud>>()
function loudOf(run: Runner, cluster: string): Loud {
  const mine = louds.get(run) ?? new Map<string, Loud>()
  const loud = mine.get(cluster) ?? { last: Promise.resolve(), state: 'unasked' }
  louds.set(run, mine.set(cluster, loud))
  return loud
}
function stateOf(got: object | PodsProblem): KubeState {
  return ('trouble' in got && got.trouble !== 'not-allowed' ? got : 'in')
}

/** P51: every question to a cluster goes through here; one that may open the browser is asked one thing at a time, and not again after a failure. */
export async function asked<T extends object>(cluster: string, run: Runner, pressed: boolean, question: () => Promise<T | PodsProblem>): Promise<T | PodsProblem> {
  const { command, quiet } = await wayIn(cluster, run)
  const ask = async (): Promise<T | PodsProblem> => {
    const got = await question()
    const state = stateOf(got)
    if (typeof state === 'string' || !command || (quiet && state.trouble !== 'signed-out')) return got
    return { ...state, way: quiet ? 'back' : 'press' }
  }
  if (quiet) return ask()
  const loud = loudOf(run, cluster)
  const turn = loud.last.then(async () => {
    if (!pressed && typeof loud.state === 'object') return loud.state
    const got = await ask()
    loud.state = stateOf(got)
    return got
  })
  loud.last = turn.catch(() => undefined)
  return turn
}

/** P45. */
export async function check(cluster: string, run: Runner, pressed: boolean, question: () => Promise<object | PodsProblem>): Promise<KubeState> {
  if (!pressed && !(await wayIn(cluster, run)).quiet) return loudOf(run, cluster).state
  return stateOf(await asked(cluster, run, pressed, question))
}

/** P44: what is typed is Atril's, but for the one name. */
export async function signIn(cluster: string, run: Runner): Promise<void> {
  const { command } = await wayIn(cluster, run)
  if (!command) throw new Error(t('Atril does not know how to sign in to {cluster}.', { cluster }))
  const r = await inTerminal(command, run)
  if ('error' in r) throw new Error(r.error)
}
