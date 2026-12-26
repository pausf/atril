import { existsSync } from 'node:fs'
import type { BranchActResult, BranchCard, BranchProject, WorkspaceView } from '../../preload/api'
import { t } from '../lang'
import { readRepos } from '../repos'
import { run as defaultRun, type Runner } from '../run'
import { agentState, atRest, replyToAgent, whileAtRest } from '../status'
import { defaultRef, listWorkspacesOrNone } from '../workspaces'
import { gitEnv } from './create'

const COMMITS = 5
const TOLD = 20
const READ_MS = 10_000
const MERGE_MS = 60_000

type Known = Extract<BranchCard, { why?: undefined }>

interface Base {
  /** `origin/main`; null when there is none to compare with. */
  ref: string | null
  origin: string | undefined
  stale: boolean
}

/** `host/group/name` of any way git writes an address, without who signs in. */
const placeOf = (url: string): string =>
  url
    .replace(/^[a-z+]+:\/\//i, '')
    .replace(/^[^@/]*@/, '')
    .replace(/^([^:/]+)(?::\d+\/|:)/, '$1/')
    .replace(/\/+$/, '')
    .replace(/\.git$/, '')

/** The other door that each forge has for ssh. */
const DOORS: Record<string, string> = { 'ssh.github.com': 'github.com', 'altssh.gitlab.com': 'gitlab.com' }

const short = (ref: string): string => ref.slice(ref.indexOf('/') + 1)

/** M83–M87: where the branch of each open work stands against origin's default one. */
export function createBranches(run: Runner = defaultRun) {
  /** Without a password asked, and with a limit. */
  const git: Runner = (cmd, args, o) => run(cmd, args, { timeoutMs: READ_MS, ...o, env: gitEnv() })

  /** `host/group/name` with the name as it is written. An address over ssh may say an alias of the person's: ssh says which host it is, without calling it. */
  async function hosted(url: string): Promise<string> {
    const place = placeOf(url)
    const [, host, rest] = /^([\w.-]+)(\/.*)/.exec(place) ?? []
    if (!host) return place
    if (/^https?:/i.test(url)) return `${host.toLowerCase()}${rest!}`
    const r = await run('ssh', ['-G', '--', host], { timeoutMs: READ_MS })
    const real = ((r.code === 0 && /^hostname (\S+)/m.exec(r.stdout)?.[1]) || host).toLowerCase()
    return `${DOORS[real] ?? real}${rest!}`
  }

  /** Where the project's origin is, to be compared with an MR's; undefined with none. */
  async function origin(path: string): Promise<string | undefined> {
    const url = await git('git', ['-C', path, 'remote', 'get-url', 'origin'])
    return url.code === 0 ? (await hosted(url.stdout.trim())).toLowerCase() : undefined
  }

  /** With `fetch` false, as last fetched. */
  async function baseOf(path: string, fetch: boolean): Promise<Base> {
    let stale = false
    const found = await defaultRef(path, async (cmd, args, o) => {
      if (!args.includes('fetch')) return git(cmd, args, o)
      if (!fetch) return { code: 0, stdout: '', stderr: '' }
      const r = await git(cmd, args, o)
      stale = r.code !== 0
      return r
    })
    return { ref: found?.ref ?? null, stale, origin: await origin(path) }
  }

  async function cardOf(ws: WorkspaceView, { ref, origin }: Base): Promise<BranchCard> {
    const at = (...args: string[]) => git('git', ['-C', ws.path, ...args])
    const own = { id: ws.id, title: ws.title ?? ws.branch, branch: ws.branch }
    if (!ref) return { ...own, why: origin === undefined ? 'origin' : 'main' }
    const head = await at('symbolic-ref', '--short', '-q', 'HEAD')
    // 1 is no branch; anything else, a folder that git cannot read.
    if (head.code > 1) return { ...own, why: 'unread' }
    const on = head.stdout.trim()
    if (on !== ws.branch) return { ...own, why: 'elsewhere', on }
    const [counts, log, status, tree, state, rest] = await Promise.all([
      at('rev-list', '--left-right', '--count', `${ref}...HEAD`),
      at('log', `-${COMMITS}`, '--format=%s', `${ref}..HEAD`),
      at('status', '--porcelain'),
      at('merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', 'HEAD', ref),
      agentState(ws, run),
      atRest(ws, run, true)
    ])
    if (counts.code !== 0 || log.code !== 0 || status.code !== 0) return { ...own, why: 'unread' }
    const [behind = 0, ahead = 0] = counts.stdout.split('\t').map(Number)
    return {
      ...own,
      base: short(ref),
      ahead,
      behind,
      commits: log.stdout.split('\n').filter(Boolean),
      dirty: status.stdout.split('\n').filter(Boolean).length,
      // The first field is the tree's id. Any other end, as an older git's, says nothing.
      clash: tree.code === 0 ? [] : tree.code === 1 ? tree.stdout.split('\0').slice(1).filter(Boolean) : null,
      state,
      rest
    }
  }

  const works = async (): Promise<WorkspaceView[]> => (await listWorkspacesOrNone(run)).filter((w) => w.mode !== 'review' && !w.merged && existsSync(w.path))

  /** Where to read a project from: its own folder, that no work can break. */
  async function rootOf(ws: WorkspaceView): Promise<string> {
    const path = (await readRepos()).find((r) => r.id === ws.repoId)?.path
    return path && existsSync(path) ? path : ws.path
  }

  /** The card as it is now, without a fetch; null when the work is no longer one of the list. */
  async function again(id: string): Promise<{ ws: WorkspaceView; card: BranchCard; ref: string | null } | null> {
    const ws = (await works()).find((w) => w.id === id)
    if (!ws) return null
    const base = await baseOf(await rootOf(ws), false)
    return { ws, card: await cardOf(ws, base), ref: base.ref }
  }

  /** What stops both presses in the folder itself, else the card, which can be compared. */
  function open(card: BranchCard): { no: string } | Known {
    if (card.why === 'elsewhere') return { no: card.on ? t('That folder is now on another branch: {branch}.', { branch: card.on }) : t('That folder is now on no branch.') }
    if (card.why === 'unread') return { no: t('I could not look at that folder.') }
    if (card.why) return { no: t('That work is no longer here: refresh.') }
    return card.dirty ? { no: t('There are uncommitted changes in that folder.') } : card
  }
  const gone = (): BranchActResult => ({ error: t('That work is no longer here: refresh.') })
  const busy = (): BranchActResult => ({ error: t('The agent is busy: wait until it finishes.') })

  async function bring(id: string): Promise<BranchActResult> {
    const now = await again(id)
    if (!now) return gone()
    const { ws, ref } = now
    const card = open(now.card)
    if ('no' in card) return { error: card.no, card: now.card }
    const { base } = card
    if (!card.clash) return { error: t("I don't know whether it clashes with {base}: this git cannot tell.", { base }), card }
    if (card.clash.length > 0) return { error: t('It clashes with {base}: let the AI solve it.', { base }), card }
    const refused = await whileAtRest(ws, run, () => merge(ws, ref!, base))
    if (refused === 'busy' || refused === 'moving') return busy()
    if (refused) return refused
    const after = await again(id)
    return after ? { card: after.card } : gone()
  }

  /** Null when it was merged. */
  async function merge(ws: WorkspaceView, ref: string, base: string): Promise<Extract<BranchActResult, { error: string }> | null> {
    const at = (args: string[], timeoutMs = READ_MS) => git('git', ['-C', ws.path, ...args], { timeoutMs })
    const half = async (): Promise<boolean> => (await at(['rev-parse', '-q', '--verify', 'MERGE_HEAD'])).code === 0
    // One of the person's own shows no change when it is solved: undoing it would lose it.
    if (await half()) return { error: t('There is an unfinished merge in that folder.'), fix: 'terminal' }
    const merged = await at(['merge', '--no-edit', ref], MERGE_MS)
    if (merged.code !== 0) {
      // With nothing halfway it does nothing.
      await at(['merge', '--abort'])
      const status = await at(['status', '--porcelain'])
      const detail = (merged.stderr || merged.stdout).trim()
      if ((await half()) || status.code !== 0 || status.stdout) return { error: t('The merge was left halfway in that folder.'), detail, fix: 'terminal' }
      return { error: t('I could not bring {base}: the folder is as it was.', { base }), detail }
    }
    return null
  }

  async function ask(id: string): Promise<BranchActResult> {
    const now = await again(id)
    if (!now) return gone()
    const { ws, ref } = now
    const card = open(now.card)
    if ('no' in card) return { error: card.no, card: now.card }
    if (!card.clash?.length) return { error: t('It no longer clashes: refresh.'), card }
    if (card.state === 'stopped') return { error: t('Its agent has stopped: open it so it can solve it.'), card }
    if (!(await atRest(ws, run, true))) return busy()
    const files = card.clash.slice(0, TOLD).join(', ')
    const words = t('Merge {ref} into this branch and solve the clashes in: {files}. Keep what both sides wanted, run the tests until they pass and commit it. Do not push.', { ref: ref!, files })
    return (await replyToAgent(id, words, run)) === 'sent' ? { card } : { error: t('I could not write to the agent.') }
  }

  // One thing at a time per work: a second press gets the first one's answer.
  const running = new Map<string, Promise<BranchActResult>>()
  const once = (work: (id: string) => Promise<BranchActResult>) => (id: string): Promise<BranchActResult> => {
    const same = running.get(id)
    if (same) return same
    const p = work(id).finally(() => running.delete(id))
    running.set(id, p)
    return p
  }

  return {
    async branches(): Promise<BranchProject[]> {
      const all = await works()
      const order = [...(await readRepos()).map((r) => r.id), ...all.map((w) => w.repoId)]
      const projects = await Promise.all(
        [...new Set(order)].map(async (id): Promise<BranchProject | null> => {
          const own = all.filter((w) => w.repoId === id)
          if (!own[0]) return null
          const base = await baseOf(await rootOf(own[0]), true)
          const cards = await Promise.all(own.filter((w) => !base.ref || w.branch !== short(base.ref)).map((w) => cardOf(w, base)))
          return cards.length ? { id, stale: base.stale, cards, ...(base.origin !== undefined && { origin: base.origin }) } : null
        })
      )
      return projects.filter((p) => p !== null)
    },
    branch: async (id: string): Promise<BranchCard | null> => (await again(id))?.card ?? null,
    updateBranch: once(bring),
    solveBranch: once(ask),
    look: again,
    hosted,
    origin,
    git
  }
}
