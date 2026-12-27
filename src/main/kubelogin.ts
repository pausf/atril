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
const quoted = (flag: string, name: string): string | null => (/['\p{Cc}]/u.test(name) ? null : `${flag}='${name}'`)

function flagOf({ args, env }: Program, flags: string[], variable: string): string | undefined {
  const list = args ?? []
  const at = list.findIndex((a) => flags.includes(a))
  const joined = list.find((a) => flags.some((f) => a.startsWith(`${f}=`)))
  return joined?.slice(joined.indexOf('=') + 1) ?? (at < 0 ? undefined : list[at + 1]) ?? env?.find((e) => e.name === variable)?.value
}

function programOf(json: string): Program | undefined {
  try {
    const { users } = JSON.parse(json) as { users?: { user?: { exec?: Program } }[] | null }
    return users?.[0]?.user?.exec
  } catch {
    return undefined
  }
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

type Known = { loud: boolean; state: 'in' | PodsProblem }
/** What is known of each cluster, by who runs kubectl: one of the app's. */
const seen = new WeakMap<Runner, Map<string, Known>>()
const knownOf = (run: Runner): Map<string, Known> => seen.get(run) ?? seen.set(run, new Map()).get(run)!

/** P51: what is said again of one that is not to be asked. */
export function held(cluster: string, run: Runner): PodsProblem | undefined {
  const was = knownOf(run).get(cluster)
  return was?.loud && was.state !== 'in' ? was.state : undefined
}

/** P51: every question to a cluster goes through here, so that one whose program opens the browser does not open it again and again. */
export async function asked<T extends object>(cluster: string, run: Runner, pressed: boolean, question: () => Promise<T | PodsProblem>): Promise<T | PodsProblem> {
  const known = knownOf(run)
  const again = pressed ? undefined : held(cluster, run)
  if (again) return again
  const got = await question()
  if (!('trouble' in got) || got.trouble === 'not-allowed') {
    known.set(cluster, { loud: false, state: 'in' })
    return got
  }
  const { command, quiet } = await wayIn(cluster, run)
  const problem: PodsProblem = { ...got, ...(command && (got.trouble === 'signed-out' || !quiet) && { way: quiet ? 'back' : 'press' }) }
  known.set(cluster, { loud: !quiet, state: problem })
  return problem
}

/** P45. */
export async function check(cluster: string, run: Runner, pressed: boolean, question: () => Promise<object | PodsProblem>): Promise<KubeState> {
  if (!pressed && !(await wayIn(cluster, run)).quiet) return knownOf(run).get(cluster)?.state ?? 'unasked'
  const got = await asked(cluster, run, pressed, question)
  return 'trouble' in got && got.trouble !== 'not-allowed' ? got : 'in'
}

/** P44: what is typed is Atril's, but for the one name. */
export async function signIn(cluster: string, run: Runner): Promise<void> {
  const { command } = await wayIn(cluster, run)
  if (!command) throw new Error(t('Atril does not know how to sign in to {cluster}.', { cluster }))
  const r = await inTerminal(command, run)
  if ('error' in r) throw new Error(r.error)
}
