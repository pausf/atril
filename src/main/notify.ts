import type { Notice, NotifyPermission, NotifySettings, NotifyType, PodsAsked } from '../preload/api'
import { claudeFailed, localiseActivity } from '../preload/activity-i18n'
import { podNews, podTarget } from '../preload/pods-i18n'
import { route, typeOf } from './notices'
import { getLang, t } from './lang'
import type { NoticeReply } from './status'

/** What main hands to Electron's `Notification`. */
export interface Shown {
  title: string
  subtitle?: string
  body: string
  hasReply?: boolean
  replyPlaceholder?: string
  actions?: Array<{ type: 'button'; text: string }>
}

/** The part of Electron's `Notification` main uses. */
export interface NoticeLike {
  on(event: 'click' | 'close', cb: () => void): void
  on(event: 'reply', cb: (e: unknown, text: string) => void): void
  on(event: 'action', cb: (e: unknown, index: number) => void): void
  show(): void
}

/** W194: what the window opens when it comes to the front. */
export type NotifyTarget = { kind: 'workspace'; id: string } | { kind: 'mr'; url: string } | { kind: 'notices' } | { kind: 'fixCi'; url: string } | { kind: 'close'; id: string } | { kind: 'auto'; id: string } | { kind: 'bot'; id: string } | ({ kind: 'pod' } & PodsAsked)

const AGENT_KINDS = new Set(['ask', 'done', 'agent', 'idle'])
/** W177: an MR notice is titled by what happened to it. */
const mrTitle = (kind: Notice['kind']): string =>
  ({
    review: t('Review requested'),
    comment: t('New comment on your MR'),
    ci: t('CI fails on your MR'),
    cipass: t('CI passes again'),
    merged: t('MR merged'),
    closed: t('MR closed'),
    following: t('New MR in what you follow'),
    opened: t('You opened an MR')
  })[kind as string] ?? t('No longer open')

const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** «A, B y C», with « y {k} más» past the first three. */
export function joinNames(names: string[]): string {
  const first = names.slice(0, 3)
  const more = names.length - first.length
  if (more > 0) return t('{list} and {k} more', { list: first.join(', '), k: more })
  if (first.length < 2) return first[0] ?? ''
  return t('{list} and {last}', { list: first.slice(0, -1).join(', '), last: first.at(-1)! })
}

export function qaCounts(p: number, f: number): string {
  return `${p === 1 ? t('1 passes') : t('{p} pass', { p })}, ${f === 1 ? t('1 fails') : t('{f} fail', { f })}.`
}

export function quotaBody(vars: Record<string, unknown>): string {
  const pct = num(vars['pct'])
  const at = new Date(str(vars['resetsAt']))
  if (vars['window'] === 'sevenDay') {
    const day = Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString(getLang(), { weekday: 'long' })
    return t('7 days at {pct} % · resets on {day}', { pct, day })
  }
  const time = Number.isNaN(at.getTime()) ? '' : at.toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit', hour12: false })
  return t('5 h at {pct} % · resets at {time}', { pct, time })
}

/** W177: one stored notice as the Mac shows it, in the language of this moment (W48). */
export function present(n: Notice, extra: { options?: number; closeWork?: boolean } = {}): Shown {
  const work = n.title
  const v = n.vars ?? {}
  const sub = n.repo ? { subtitle: n.repo } : {}
  const reply = (): Pick<Shown, 'hasReply' | 'replyPlaceholder'> => ({
    hasReply: true,
    replyPlaceholder: extra.options ? t('Reply with 1–{n}', { n: extra.options }) : t('Reply to Claude…')
  })
  switch (n.kind) {
    case 'ask':
    case 'agent': {
      if (claudeFailed(n.detail)) return { title: t('{work} has stopped', { work }), ...sub, body: localiseActivity(n.detail!, t) }
      const q = n.detail?.startsWith('Te pregunta: ') ? n.detail.slice('Te pregunta: '.length) : ''
      return { title: t('{work} asks you', { work }), ...sub, body: q || t('Claude needs you'), ...reply() }
    }
    case 'done':
      return { title: t('{work} finished its turn', { work }), ...sub, body: localiseActivity(n.detail || 'Claude ha terminado', t), ...reply() }
    case 'stuck':
      return { title: t('{work} is stuck', { work }), ...sub, body: localiseActivity(n.detail ?? '', t) }
    case 'idle':
      return { title: t('{work} is waiting for you', { work }), ...sub, body: t('For {m} min. I only remind you once.', { m: num(v['m']) }), ...reply() }
    case 'stopped':
      return { title: t('{work} has stopped', { work }), ...sub, body: t('Its terminal has closed.'), actions: [{ type: 'button', text: t('Reopen@@again') }] }
    case 'qa':
      return { title: t('QA finished in {work}', { work }), ...sub, body: qaCounts(num(v['p']), num(v['f'])) }
    case 'radar': {
      const body = t('{a} and {b} touch {file}', { a: work, b: str(v['b']), file: str(v['file']) })
      const more = num(v['more'])
      return { title: t('Two works touch the same file'), ...sub, body: more ? t('{text} and {n} more', { text: body, n: more }) : body }
    }
    case 'auto': {
      const [first, ...more] = str(n.detail).split('\n') as [string, ...string[]]
      return { title: work, ...sub, body: more.length ? t('{text} and {n} more', { text: first, n: more.length }) : first }
    }
    case 'bot':
      return { title: n.title, body: str(n.detail) }
    case 'leave':
      return { title: t('Another AI asks for permission'), body: t(n.title) }
    case 'pod':
      return podNews(t, n.title, n.vars, getLang())
    case 'quota':
      if (v['share'] !== undefined) return { title: t('{work} has spent its share of the week', { work: str(v['work']) }), body: t('It has used the {n} % you gave it: it goes on without «Permanent».', { n: num(v['share']) }) }
      return { title: t('Claude quota at 80 %'), body: quotaBody(v) }
    default: {
      const actions =
        n.kind === 'ci' ? [{ type: 'button' as const, text: t('Fix with Claude') }] : (n.kind === 'merged' || n.kind === 'closed') && extra.closeWork ? [{ type: 'button' as const, text: t('Close its work') }] : []
      return { title: mrTitle(n.kind), body: n.title, ...(actions.length && { actions }) }
    }
  }
}

/** W194, V6: where a click on a notice takes the window; an external URL opens in the browser instead. */
export function clickTarget(n: Notice): NotifyTarget | { external: string } | null {
  if (n.kind === 'merged' || n.kind === 'closed' || n.kind === 'gone') return n.url ? { external: n.url } : null
  if (n.kind === 'auto') return { kind: 'auto', id: str(n.vars?.['run']) }
  if (n.kind === 'bot') return { kind: 'bot', id: str(n.vars?.['bot']) }
  if (n.kind === 'pod') return podTarget(n)
  if (n.url) return { kind: 'mr', url: n.url }
  if (n.workspaceId) return { kind: 'workspace', id: n.workspaceId }
  return null
}

/** W192: whether macOS lets Atril show notifications, read from `defaults export com.apple.ncprefs -`. */
export function parseNcprefs(xml: string, bundleId: string): NotifyPermission {
  const esc = bundleId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const at = new RegExp(`<key>bundle-id</key>\\s*<string>${esc}</string>`).exec(xml)
  if (!at || !xml.includes('<key>apps</key>')) return 'unknown'
  // The rest of this app's entry: up to the next app's bundle-id.
  const rest = xml.slice(at.index + at[0].length)
  const next = rest.indexOf('<key>bundle-id</key>')
  const flags = /<key>flags<\/key>\s*<integer>(\d+)<\/integer>/.exec(next < 0 ? rest : rest.slice(0, next))
  if (!flags) return 'unknown'
  return Number(flags[1]) & 0x2000000 ? 'allowed' : 'blocked'
}

export interface NotifierDeps {
  make: (opts: Shown) => NoticeLike
  settings: () => Promise<NotifySettings>
  context: () => { focusOn: boolean; windowFocused: boolean }
  now?: () => number
  markRead: (ids: string[]) => void
  front: (target: NotifyTarget | null) => void
  openExternal: (url: string) => void
  /** N3: 'gone' when the workspace or its pane is no longer there. */
  reply: (n: Notice, text: string) => Promise<NoticeReply>
  /** W74: the number of options the session's question offers, 0 for none. */
  options: (n: Notice) => Promise<number>
  /** W141; a refusal's sentence comes back as `error`. */
  reopen: (id: string) => Promise<{ error?: string }>
  /** W187: the non-review workspace of the MR's branch in its repo. */
  closable: (n: Notice) => Promise<string | undefined>
  windowMs?: number
  max?: number
}

/** A slot of the grouper: one notice, or W179's several stops shown as one. */
type Slot = Notice[]

/** W177, W186–W191, W193, W194: the Mac side of the notices. */
export function createNotifier(d: NotifierDeps) {
  const now = d.now ?? Date.now
  const max = d.max ?? 50
  const windowMs = d.windowMs ?? 120_000
  // W191: a Notification nobody references can be collected before it is clicked.
  const shown: NoticeLike[] = []
  const hold = (n: NoticeLike): void => {
    shown.push(n)
    if (shown.length > max) shown.shift()
  }
  const drop = (n: NoticeLike): void => {
    const i = shown.indexOf(n)
    if (i >= 0) shown.splice(i, 1)
  }

  /** Shows one notification; `ids` are the stored notices it stands for, marked read by a click (V12). */
  function display(opts: Shown, ids: string[], click: NotifyTarget | { external: string } | null, on: { reply?: (text: string) => void; action?: () => void } = {}): void {
    const n = d.make(opts)
    let repliedAt = 0
    n.on('click', () => {
      drop(n)
      // ponytail: macOS may follow a reply with a click; one within 1 s of a reply is ignored (N3).
      if (now() - repliedAt < 1000) return
      if (ids.length) d.markRead(ids)
      if (click && 'external' in click) d.openExternal(click.external)
      else d.front(click)
    })
    n.on('reply', (_e, text) => {
      drop(n)
      repliedAt = now()
      on.reply?.(text)
    })
    n.on('action', () => {
      drop(n)
      on.action?.()
    })
    n.on('close', () => drop(n))
    hold(n)
    n.show()
  }

  const say = (title: string, body: string): void => display({ title, body }, [], null)

  async function showOne(a: Notice): Promise<void> {
    const type = typeOf(a.kind)
    const closeWork = a.kind === 'merged' || a.kind === 'closed' ? await d.closable(a) : undefined
    const opts = present(a, { options: AGENT_KINDS.has(a.kind) ? await d.options(a) : 0, closeWork: closeWork !== undefined })
    const on: { reply?: (text: string) => void; action?: () => void } = {}
    if (opts.hasReply)
      on.reply = (text) =>
        void d.reply(a, text).then((r) => {
          if (r === 'gone') say(t('{work}: could not send, that work is gone', { work: a.title }), '')
          else if (typeof r === 'object') say(t('{work}: {why}', { work: a.title, why: r.error }), '')
        })
    if (type === 'ci' && a.url) {
      const url = a.url
      on.action = () => d.front({ kind: 'fixCi', url })
    }
    if (closeWork) on.action = () => d.front({ kind: 'close', id: closeWork })
    if (a.kind === 'stopped' && a.workspaceId) {
      const id = a.workspaceId
      on.action = () =>
        void d.reopen(id).then((r) => {
          if (r.error) say(t('{work} could not be reopened', { work: a.title }), r.error)
        })
    }
    display(opts, [a.id], clickTarget(a), on)
  }

  async function showSlot(slot: Slot): Promise<void> {
    if (slot.length === 1) return showOne(slot[0]!)
    display({ title: t('{n} works have stopped', { n: slot.length }), body: joinNames(slot.map((a) => a.title)) }, slot.map((a) => a.id), { kind: 'notices' })
  }

  // W189: at most one notification per window while «Agrupar» is on.
  let last = -Infinity
  let held: Notice[] = []
  let timer: NodeJS.Timeout | undefined
  const isMac = async (a: Notice): Promise<boolean> => route(typeOf(a.kind), await d.settings(), { now: now(), ...d.context() }) === 'mac'

  async function release(): Promise<void> {
    timer = undefined
    const due = held
    held = []
    // Routed again: what focus or quiet hours silenced meanwhile stays in Notices.
    const still: Notice[] = []
    for (const a of due) if (await isMac(a)) still.push(a)
    if (still.length === 0) return
    last = now()
    if (still.length === 1) return showOne(still[0]!)
    const agents = still.every((a) => a.workspaceId)
    display(
      { title: agents ? t('{n} agents need you', { n: still.length }) : t('{n} new notices', { n: still.length }), body: joinNames(still.map((a) => a.title || present(a).title)) },
      still.map((a) => a.id),
      { kind: 'notices' }
    )
  }

  async function push(slot: Slot): Promise<void> {
    if (!(await d.settings()).group) return showSlot(slot)
    if (held.length === 0 && now() - last >= windowMs) {
      last = now()
      return showSlot(slot)
    }
    held.push(...slot)
    timer ??= setTimeout(() => void release(), Math.max(0, last + windowMs - now()))
  }

  return {
    /** New stored notices: those `route` sends to the Mac show, one by one or grouped. */
    async notify(added: Notice[]): Promise<void> {
      for (const a of added) if (await isMac(a)) await push([a])
    },
    /** W179: the stops of one pass; two or more that go to the Mac are one notification. */
    async stopped(added: Notice[]): Promise<void> {
      const mac: Notice[] = []
      for (const a of added) if (await isMac(a)) mac.push(a)
      if (mac.length) await push(mac)
    },
    /** W193: the type's example, past every rule, stored nowhere; `blocked` when macOS will not show it. */
    async test(type: NotifyType, permission: () => Promise<NotifyPermission>): Promise<'shown' | 'blocked'> {
      display(present(example(type), { closeWork: type === 'merged' }), [], null)
      return (await permission()) === 'blocked' ? 'blocked' : 'shown'
    },
    held: (): number => shown.length,
    stop: (): void => clearTimeout(timer)
  }
}

/** S42's examples, as stored notices that never reach the feed. */
export function example(type: NotifyType): Notice {
  const base = { id: 'test', at: 0, read: false, repo: 'shop-web' }
  const mr = (kind: Notice['kind'], title: string): Notice => ({ ...base, kind, title, url: 'https://example.com' })
  switch (type) {
    case 'ask':
      return { ...base, kind: 'ask', title: 'WEB-3535', detail: `Te pregunta: ${t("Do I use the BOE table or the API's?")}` }
    case 'done':
      return { ...base, kind: 'done', title: 'SHOP-2630', detail: `Claude dice: ${t('Plan ready, 9 tasks.')}` }
    case 'stopped':
      return { ...base, kind: 'stopped', title: 'OPS-4131' }
    case 'idle':
      return { ...base, kind: 'idle', title: 'WEB-3535', vars: { m: 15 } }
    case 'radar':
      return { ...base, kind: 'radar', title: 'WEB-3535', vars: { b: 'PF-4870', file: 'src/Delivery/PromiseDate.php', more: 0 } }
    case 'qa':
      return { ...base, kind: 'qa', title: 'WEB-3535', vars: { p: 5, f: 1 } }
    case 'auto':
      return { ...base, kind: 'auto', title: t('Repo health'), detail: t('1 dependency has a serious hole ({file})', { file: 'pnpm-lock.yaml' }) }
    case 'bot':
      return { ...base, kind: 'bot', title: 'Ada', detail: t('It asks for your permission: {what}', { what: 'pnpm install' }) }
    case 'leave':
      return { ...base, kind: 'leave', title: 'Merge an MR' }
    case 'pod':
      return { ...base, kind: 'pod', title: 'payments', vars: { cluster: 'shop', ns: 'pay', of: 'Deployment/payments', reason: 'CrashLoopBackOff' } }
    case 'quota':
      return { ...base, kind: 'quota', title: '', vars: { window: 'fiveHour', pct: 82, resetsAt: new Date(new Date().setHours(14, 0, 0, 0)).toISOString() } }
    case 'review':
      return mr('review', t('Persistent filters in the seller list'))
    case 'comment':
      return mr('comment', t('Regional holidays in the promised date'))
    case 'ci':
      return mr('ci', t('Regional holidays in the promised date'))
    case 'cipass':
      return mr('cipass', t('Regional holidays in the promised date'))
    case 'merged':
      return mr('merged', t('Move the stock cron to queues'))
    case 'following':
      return mr('following', t('Remove the old carousel flag'))
    case 'opened':
      return mr('opened', t('Indexes for the offers list'))
  }
}
