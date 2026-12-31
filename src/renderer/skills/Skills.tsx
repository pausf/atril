import { useCallback, useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import type { PluginCatalog, PluginCatalogResult, PluginFailure, PluginRequest, SkillCopied, SkillItem, SkillRef, SkillSet, SkillsList, SkillState, SkillTo, SkillTrashed, SkillUse } from '../../preload/api'
import type { SkillPlace } from '../../preload/skill-steps'
import { Problem } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { useLocale, useT } from '../ui'
import { Factory, type Kept } from './Factory'
import { PluginProblem } from './PluginProblem'
import { PluginRemoveDialog } from './PluginRemoveDialog'
import { Idle, Phases, Said, Tabs, type View } from './Room'
import { missingPlugins, Shop } from './Shop'
import { fullName, matches, SkillRow } from './SkillRow'
import { dropDraft, SkillDetail } from './SkillDetail'
import { SkillLeaveDialog } from './SkillLeaveDialog'
import { SkillNewDialog } from './SkillNewDialog'
import { StepPick } from './StepPick'
import { SkillWriteDialog, type Change } from './SkillWriteDialog'

type Kind = 'all' | SkillItem['kind']
type Filter = 'all' | 'on' | 'off' | 'idle' | 'clash'

/** K5: what counts as loaded and what as off; `user-invocable-only` is neither. */
export const isActive = (i: SkillItem): boolean => (i.state === 'on' || i.state === 'name-only') && !i.shadowedBy && i.enabled !== false
export const isOff = (i: SkillItem): boolean => i.state === 'off' || i.enabled === false

const byName = (a: SkillItem, b: SkillItem): number => fullName(a).localeCompare(fullName(b), undefined, { sensitivity: 'base' })

/** K40: a group's header folds it; while the list is narrowed it is forced open and the header is disabled. */
function SkillGroup({ label, title, count, open, narrowed, onFold, controls, top, children }: { label: string; title?: string; count: number; open: boolean; narrowed: boolean; onFold: () => void; controls?: ReactNode; top?: ReactNode; children: ReactNode }) {
  return (
    <section className="skg" role="group" aria-label={label}>
      <div className="skgh">
        <button type="button" className="skg-fold" aria-expanded={open} disabled={narrowed} onClick={onFold}>
          {title ?? label}
          <span className="n">{count}</span>
        </button>
        {controls}
      </div>
      {top}
      {open && children}
    </section>
  )
}

/** Read-only list of what Claude Code loads for a repo: folders and settings, never Claude (K5–K8). */
export function Skills({ factory }: { factory?: Pick<ComponentProps<typeof Factory>, 'works' | 'onWork'> }) {
  const t = useT()
  const locale = useLocale()
  // undefined: still loading; null: the repo list failed.
  const [repos, setRepos] = useState<string[] | null | undefined>(undefined)
  const [repo, setRepo] = useState<string | undefined>(undefined)
  const [data, setData] = useState<SkillsList | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [view, setView] = useState<View>(factory ? 'plan' : 'have')
  const [kind, setKind] = useState<Kind>('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<'recent' | 'name'>('recent')
  // K40: per visit; plugins and Atril start folded. Not reset on a repo pick.
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<SkillItem | null>(null)
  // K37: null until it answers, and when it fails: then nothing is said about use.
  const [usage, setUsage] = useState<Record<string, SkillUse> | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [fail, setFail] = useState<{ error: string; ref: SkillRef } | null>(null)
  const [pluginBusy, setPluginBusy] = useState(false)
  const [pluginNote, setPluginNote] = useState<string | null>(null)
  const [pluginFail, setPluginFail] = useState<(PluginFailure & { req?: PluginRequest }) | null>(null)
  // K49: what was just done and its way back; any other message takes its place.
  const [said, setSaid] = useState<{ text: string; undo?: () => Promise<SkillsList>; repo?: string } | null>(null)
  const [undoFail, setUndoFail] = useState<string | null>(null)
  const [paths, setPaths] = useState<Record<string, string>>({})
  // K33: what the CLI says is installed and what it offers; null until it answers.
  const [catalog, setCatalog] = useState<PluginCatalog | null>(null)
  const [catalogFail, setCatalogFail] = useState<PluginFailure | null>(null)
  const installed = catalog?.installed ?? null
  const [removing, setRemoving] = useState<{ plugin: string; scope: 'user' | 'local' } | null>(null)
  const [kept, setKept] = useState<Kept>()
  /** The repo the items on screen are of: another may be on its way. */
  const [from, setFrom] = useState<string>()
  const [consent, setConsent] = useState(false)
  const [saving, setSaving] = useState(false)
  // K24: set by the detail while its editor holds unsaved text; `leave` is the exit waiting for an answer.
  const dirty = useRef(false)
  const [creating, setCreating] = useState<'personal' | 'project' | null>(null)
  const [autoEdit, setAutoEdit] = useState(false)
  const [leave, setLeave] = useState<(() => void) | null>(null)
  const repoNow = useRef<string | undefined>(undefined)
  repoNow.current = repo
  const [pending, setPending] = useState<{ run: () => void; changes: Change[] } | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  const search = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void window.atril.ui.get().then((u) => {
      setConsent(u.skillsWriteOk === true)
      setKept({ skillSteps: u.skillSteps ?? {}, skillsSeen: u.skillsSeen ?? {} })
    }, () => undefined)
    void window.atril.repos.list().then(
      (l) => {
        const ids = Array.isArray(l) ? l.map((r) => r.id) : null
        setRepos(ids)
        if (Array.isArray(l)) setPaths(Object.fromEntries(l.map((r) => [r.id, r.path])))
        setRepo(ids?.[0])
      },
      () => setRepos(null)
    )
  }, [])

  // K37: once per visit; the use does not depend on the repo, and the list never waits for it.
  useEffect(() => {
    let live = true
    void window.atril.skills.usage().then(
      (r) => live && 'usage' in r && setUsage(r.usage),
      () => undefined
    )
    return () => {
      live = false
    }
  }, [])

  // K43: «/» goes to search unless a field, a select or a dialog has the keys.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]') || document.querySelector('[role="dialog"][aria-modal="true"]')) return
      e.preventDefault()
      search.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const loadCatalog = useCallback(() => {
    if (repos === undefined) return
    const forRepo = repo
    setCatalogFail(null)
    void window.atril.skills.catalog(repo).then(
      (r) => {
        if (forRepo !== repoNow.current) return
        if ('catalog' in r) setCatalog(r.catalog)
        else setCatalogFail(r)
      },
      (e: unknown) => forRepo === repoNow.current && setCatalogFail({ error: String(e), code: 'failed' })
    )
  }, [repos, repo])
  useEffect(() => {
    setCatalog(null)
    loadCatalog()
  }, [loadCatalog])

  /** Every list that lands is of the repo picked: one for another has been dropped. */
  const take = useCallback((d: SkillsList): void => {
    setData(d)
    setFrom(repoNow.current)
  }, [])
  const load = useCallback(() => {
    if (repos === undefined) return
    let live = true
    setError(null)
    window.atril.skills.list(repo).then(
      (d) => {
        if (!live) return
        take(d)
      },
      (e: unknown) => {
        if (!live) return
        setData(null)
        setError(e instanceof Error ? e.message : String(e))
      }
    )
    // A reply for the repo picked before this one must not land under the new one (K11).
    return () => {
      live = false
    }
  }, [repos, repo])
  useEffect(load, [load])
  // K60: one may be installed outside, in a terminal: seen on coming back, never under a change on its way.
  useEffect(() => {
    if (view !== 'plan' || busy || saving || pluginBusy) return
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load, view, busy, saving, pluginBusy])

  /** K15/K17: one write through main; the lists and the open panel come from its answer, never from a guess. */
  const change = async (req: SkillSet, ref: SkillRef): Promise<void> => {
    setBusy(true)
    setFail(null)
    setNote(null)
    setSaid(null)
    try {
      const d = await window.atril.skills.set(req)
      take(d)
      const same = (a: SkillItem, b: SkillItem): boolean => a.origin === b.origin && a.kind === b.kind && a.name === b.name && a.plugin === b.plugin
      const shownNow = open && d.items.find((i) => same(i, open))
      if (shownNow) setOpen(shownNow)
      const now = d.items.find((i) => same(i, { ...i, ...ref } as SkillItem))
      const sharing = now ? d.items.filter((i) => i.name === now.name && !same(i, now) && i.writesTo === now.writesTo && (i.origin === 'personal' || i.origin === 'project')).length : 0
      const done = t('Done. New Claude Code sessions already load it this way.')
      setNote(sharing > 0 ? `${done} ${t('{n} more with the same name also change.', { n: sharing })}` : done)
    } catch (e) {
      setFail({ error: e instanceof Error ? e.message : String(e), ref })
    } finally {
      setBusy(false)
    }
  }
  const repoId = repo || undefined

  /** K32: one plugin operation at a time; a reply for a repo no longer picked is dropped (K11/K18). */
  const pluginOp = async <T extends { list: SkillsList } | PluginCatalogResult>(work: () => Promise<T | PluginFailure>, req?: PluginRequest): Promise<T | undefined> => {
    const forRepo = repoNow.current
    setPluginBusy(true)
    setPluginFail(null)
    setPluginNote(null)
    setSaid(null)
    try {
      const r = await work()
      if (forRepo !== repoNow.current) return undefined
      if ('error' in r) {
        setPluginFail({ ...r, req })
        return undefined
      }
      return r
    } finally {
      setPluginBusy(false)
    }
  }
  const runPlugin = async (action: PluginRequest['action'], plugin: string, scope: 'user' | 'local'): Promise<void> => {
    const req = { action, plugin, scope, repoId }
    const r = await pluginOp(() => window.atril.skills.plugin(req), req)
    if (!r) return
    take(r.list)
    setPluginNote(action === 'install' ? t('Installed. New Claude Code sessions already load it.') : t('Done.'))
    loadCatalog()
  }
  const inTerminal = async (req: PluginRequest): Promise<void> => {
    const r = await window.atril.skills.pluginTerminal(req)
    if ('error' in r) setPluginFail({ error: r.error, code: 'failed' })
  }
  /** K33: the install a bar can act on: the user one, or the local one of the picked repo. */
  const scopeOf = (plugin: string): 'user' | 'local' | null => {
    const mine = (installed ?? []).filter((i) => i.pluginId === plugin)
    if (mine.some((i) => i.scope === 'user')) return 'user'
    const here = repo ? paths[repo] : undefined
    return here && mine.some((i) => i.scope === 'local' && i.projectPath === here) ? 'local' : null
  }
  // K16: the first write of all asks; `consent` comes from Atril's state.
  const allow = (run: () => void, changes: Change[]): void => (consent ? run() : setPending({ run, changes }))
  const ask = (req: SkillSet, ref: SkillRef, file: string | undefined, key: string, value: string): void => allow(() => void change(req, ref), [{ file: file ?? '', key, value }])
  const setState = (i: SkillItem, state: SkillState): void =>
    ask({ origin: i.origin, name: i.name, repoId, state }, { origin: i.origin, name: i.name, kind: i.kind, repoId }, i.writesTo, `skillOverrides.${i.name}`, state)
  const flip = (i: SkillItem): void => setState(i, i.state === 'off' ? 'on' : 'off')
  const setPlugin = (plugin: string, enabled: boolean, file?: string): void =>
    ask({ plugin, enabled, repoId }, { origin: 'plugin', name: '', plugin, repoId }, file, `enabledPlugins.${plugin}`, String(enabled))

  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=skills-state opens the first personal skill's detail, skills-editor the same in «Editar», skills-plugins opens «Por instalar», skills-usage the most used personal skill, for a photo.
  useEffect(() => {
    if (!data) return
    void window.atril.snapshotView().then((v) => {
      if (v === 'skills-state') setOpen((prev) => prev ?? data.items.find((i) => i.origin === 'personal' && !i.lockedBy) ?? null)
      if (v === 'skills-usage' && usage) {
        const uses = (i: SkillItem): number => usage[i.name]?.days.reduce((a, n) => a + n, 0) ?? 0
        setOpen((prev) => prev ?? data.items.filter((i) => i.origin === 'personal').sort((a, b) => uses(b) - uses(a))[0] ?? null)
      }
      if (v === 'skills-plugins') setView('shop')
      if (v === 'skills-editor') {
        setAutoEdit(true)
        setOpen((prev) => prev ?? data.items.find((i) => i.origin === 'personal') ?? null)
      }
    })
  }, [data, usage])

  const guard = useCallback((next: () => void): void => {
    if (dirty.current) setLeave(() => next)
    else next()
  }, [])
  const onDirty = useCallback((d: boolean): void => {
    dirty.current = d
  }, [])
  /** K22: the save's answer, unless the repo moved on meanwhile (K11/K18). */
  const onSaved = (d: SkillsList, forRepo: string | undefined): void => {
    if (forRepo !== repoNow.current) return
    take(d)
    setOpen((prev) => (prev && d.items.find((i) => (i.origin === 'personal' || i.origin === 'project') && i.path === prev.path)) || prev)
  }
  /** What was pressed goes away: the search, or its tab while the list has not come. */
  const toStart = (): void => (search.current ?? document.querySelector<HTMLElement>('.skills [role="tab"][aria-selected="true"]'))?.focus()
  const say = (text: string, undo?: () => Promise<SkillsList>): void => {
    setNote(null)
    setPluginNote(null)
    setUndoFail(null)
    setSaid({ text, undo, repo: repoId })
  }
  // By the time the answer lands another detail may be open: only the deleted one closes.
  const onTrashed = (item: SkillItem, r: SkillTrashed, forRepo: string | undefined): void => {
    const undo = r.undo
    say(t('{name} is in the Trash.', { name: fullName(item) }), undo === undefined ? undefined : () => window.atril.skills.untrash(undo))
    if (forRepo === repoNow.current) take(r.list)
    setOpen((prev) => (prev?.path === item.path ? null : prev))
    toStart()
  }
  const undoSaid = async (undo: () => Promise<SkillsList>, forRepo: string | undefined): Promise<void> => {
    setSaid(null)
    setBusy(true)
    toStart()
    try {
      const d = await undo()
      if (forRepo === (repoNow.current || undefined)) take(d)
    } catch (e) {
      setUndoFail(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const saidGone = useCallback(() => setSaid(null), [])
  const onCopied = (r: SkillCopied, forRepo: string | undefined, here: boolean): void => {
    if (forRepo !== repoNow.current) return
    take(r.list)
    const made = r.list.items.find((i) => i.path === r.path) ?? null
    if (!here) return made ? say(t('The copy is {name}.', { name: fullName(made) })) : undefined
    setNote(null)
    setAutoEdit(true)
    setOpen(made)
  }
  /** K51/K52: all off in one go; «Deshacer» gives each the state it had. */
  const turnOff = async (all: SkillItem[]): Promise<void> => {
    const to = (state?: SkillState): SkillTo[] => all.map((i) => ({ origin: i.origin, name: i.name, state: state ?? i.state }))
    setBusy(true)
    setFail(null)
    setSaid(null)
    try {
      const d = await window.atril.skills.setMany(repoId, to('off'))
      say(all.length === 1 ? t('1 turned off.') : t('{n} turned off.', { n: all.length }), () => window.atril.skills.setMany(repoId, to()))
      if (repoId === (repoNow.current || undefined)) take(d)
      toStart()
    } catch (e) {
      const first = all[0]!
      setFail({ error: e instanceof Error ? e.message : String(e), ref: { origin: first.origin, name: first.name, kind: first.kind, repoId } })
    } finally {
      setBusy(false)
    }
  }
  const askOff = (all: SkillItem[]): void => {
    const names = new Map<string, Set<string>>()
    for (const i of all) names.set(i.writesTo ?? '', (names.get(i.writesTo ?? '') ?? new Set()).add(i.name))
    allow(
      () => void turnOff(all),
      [...names].map(([file, { size }]) => ({ file, key: `skillOverrides: ${size === 1 ? t('1 skill') : t('{n} skills', { n: size })}`, value: 'off' }))
    )
  }
  const close = (): void => {
    setNote(null)
    setOpen(null)
    if (opener.current?.isConnected) return opener.current.focus()
    // K60: in another step now, its row is another one.
    const row = [...document.querySelectorAll<HTMLElement>('button.skr')].find((b) => b.getAttribute('aria-label') === fullName(open!))
    if (row) row.focus()
    else toStart()
  }

  const items = data?.items ?? []
  /** W1923: here at once, and for the next time. */
  const keep = <K extends keyof Kept>(key: K, more: Kept[K]): void => {
    setKept((k) => k && { ...k, [key]: { ...k[key], ...more } })
    void window.atril.ui.set({ [key]: more }).catch(() => undefined)
  }
  const pickStep = (i: SkillItem, place: SkillPlace | null): void => keep('skillSteps', { [fullName(i)]: place })
  const useOf = (i: SkillItem): SkillUse | null | undefined => (usage ? (usage[fullName(i).slice(1)] ?? null) : undefined)
  // K37: what Claude could use and nobody used; «Solo si la llamas tú» counts.
  const isIdle = (i: SkillItem): boolean => i.origin !== 'atril' && !isOff(i) && !i.shadowedBy && useOf(i) === null
  const pass: Record<Filter, (i: SkillItem) => boolean> = { all: () => true, on: isActive, off: isOff, idle: isIdle, clash: (i) => i.shadowedBy !== undefined }
  // K41: newest use first, then unused (shadowed counts as unused) by name; by name until the usage answers.
  const lastOf = (i: SkillItem): string => (i.shadowedBy ? '' : (useOf(i)?.last ?? ''))
  const order = (a: SkillItem, b: SkillItem): number => (sort === 'recent' && usage ? lastOf(b).localeCompare(lastOf(a)) : 0) || byName(a, b)
  const shown = items.filter((i) => matches(i, q) && pass[filter](i) && (kind === 'all' || i.kind === kind)).sort(order)
  const idle = items.filter(isIdle).length
  // K52: what can go off without leaving Libretto short of a step the person installed on their own.
  const spare = items
    .filter((i) => isIdle(i) && (i.origin === 'personal' || i.origin === 'project') && (i.state === 'on' || i.state === 'name-only') && !i.lockedBy && !items.some((o) => o.origin === 'atril' && o.name === i.name))
    .sort(byName)
  const active = items.filter(isActive)
  const tokens = Math.round(active.reduce((n, i) => n + i.name.length + (i.description ?? '').length + (i.whenToUse ?? '').length, 0) / 3.2)
  const repoName = repo ?? ''
  const narrowed = q.trim() !== '' || filter !== 'all' || kind !== 'all'

  const show = (i: SkillItem, el: HTMLButtonElement): void => {
    opener.current = el
    if (i !== open) {
      guard(() => {
        setAutoEdit(false)
        setNote(null)
        setOpen(i)
      })
    }
  }
  const goTo = (v: View): void =>
    guard(() => {
      setOpen(null)
      setNote(null)
      setPluginNote(null)
      setView(v)
    })

  const rowsOf = (rows: SkillItem[], group: string) => (
    <ul className="skrows">
      {rows.map((i, n) => {
        const key = `${group}-${n}-${i.kind}-${i.name}`
        return (
          <SkillRow
            key={key}
            id={`sk-${key}`}
            item={i}
            use={useOf(i)}
            busy={busy}
            onOpen={(el) => show(i, el)}
            onSwitch={() => flip(i)}
          />
        )
      })}
    </ul>
  )
  /** K40: forced open while narrowed (when it has rows), else its own fold; plugins and Atril start folded. */
  const fold = (key: string, rows: SkillItem[], extra: { label: string; title?: string; controls?: ReactNode; top?: ReactNode; footer?: ReactNode; empty?: ReactNode }) => {
    if (narrowed && rows.length === 0) return null
    const isOpen = narrowed || !(folded[key] ?? (key.startsWith('plugin:') || key === 'atril'))
    return (
      <SkillGroup key={key} label={extra.label} title={extra.title} count={rows.length} open={isOpen} narrowed={narrowed} controls={extra.controls} top={narrowed ? undefined : extra.top} onFold={() => setFolded((f) => ({ ...f, [key]: isOpen }))}>
        {rows.length === 0 && !narrowed ? extra.empty : rowsOf(rows, key)}
        {!narrowed && extra.footer}
      </SkillGroup>
    )
  }
  /** K43: ↑/↓ walk the visible rows in order; from the search box ↓ enters the list. */
  const onArrows = (e: KeyboardEvent<HTMLElement>): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = [...(list.current?.querySelectorAll<HTMLButtonElement>('button.skr') ?? [])]
    // From a row's switch the arrows go on from its row (K47).
    const at = rows.findIndex((b) => b.closest('li') === (e.target as Element).closest('li'))
    if (e.target === search.current) {
      if (e.key !== 'ArrowDown' || rows.length === 0) return
      e.preventDefault()
      rows[0]!.focus()
      return
    }
    if (at < 0) return
    e.preventDefault()
    rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]!.focus()
  }
  const newButton = (origin: 'personal' | 'project') => (
    <button type="button" className="btn" onClick={(e) => {
      const pressed = e.currentTarget
      guard(() => {
        opener.current = pressed
        setOpen(null)
        setCreating(origin)
      })
    }}>
      {origin === 'personal' ? t('New personal skill') : t('New project skill')}
    </button>
  )
  const of = (origin: SkillItem['origin']): SkillItem[] => shown.filter((i) => i.origin === origin)
  const plugins = [...new Set(items.filter((i) => i.origin === 'plugin').map((i) => i.plugin ?? ''))]
  const projectTotal = items.filter((i) => i.origin === 'project').length

  return (
    <section className="tasks-screen skills" aria-label={t('Skills')}>
      <ScreenHeader title={t('Skills and commands')} count={items.length} lead={t('The skills and / commands your Claude Code has at hand in every workspace. Read from their folders, without spending quota.')} />
      {data?.warnings.map((w) => (
        <p key={w} className="notice" role="note">
          {w}
        </p>
      ))}
      {repos?.length === 0 && <p className="notice">{t('Add a repo in Settings → Repos to see its skills.')}</p>}
      {error !== null && <Problem what={t('I could not read your skills.')} cant={t('I cannot show you what your Claude Code has at hand.')} fix={t('Try again')} onFix={load} detail={error} />}

      {fail && (
        <Problem
          what={t('I could not change your Claude Code settings.')}
          cant={t('The change was not saved: it stays as it was.')}
          fix={t('Show in Finder@@view')}
          onFix={() => void window.atril.skills.reveal(fail.ref)}
          onClose={() => setFail(null)}
          detail={fail.error}
        />
      )}

      <div className="sk-bar">
        <Tabs view={view} plan={factory !== undefined} have={items.length} shop={catalog && !catalogFail ? missingPlugins(catalog).length : null} onView={goTo} />
        {view !== 'plan' && <input ref={search} type="search" placeholder={t('Search by name or by what it does')} aria-label={t('Search by name or by what it does')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onArrows} />}
        {repos && repos.length > 0 && (
          <select aria-label={t('Project repo')} value={repoName} disabled={busy || saving || pluginBusy} onChange={(e) => {
              const v = e.target.value
              guard(() => {
                setOpen(null)
                setRepo(v)
              })
            }}>
            {repos.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
      </div>
      {view === 'have' && (
        <div className="sk-bar sk-sift">
          <div className="seg" role="group" aria-label={t('Filter')}>
            {(
              [
                ['all', t('All@@neuter')],
                ['skill', t('Skills')],
                ['command', t('Commands')]
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label={t('Order')}>
            {(
              [
                ['recent', t('Recent')],
                ['name', t('Name')]
              ] as const
            ).map(([o, label]) => (
              <button key={o} type="button" aria-pressed={sort === o} onClick={() => setSort(o)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {note && !open && (
        <p className="notice" role="status">
          {note}
        </p>
      )}
      {said && <Said key={said.text} text={said.text} onUndo={said.undo && (() => void undoSaid(said.undo!, said.repo))} onGone={saidGone} />}
      {undoFail !== null && <Problem what={t('I could not undo it.')} detail={undoFail} onClose={() => setUndoFail(null)} />}
      {pluginNote && (
        <p className="notice" role="status">
          {pluginNote}
        </p>
      )}
      {pluginFail && (
        <PluginProblem
          what={t('I could not complete the plugin operation.')}
          failure={pluginFail}
          fix={pluginFail.req ? t('Do it in Terminal') : undefined}
          onFix={() => pluginFail.req && void inTerminal(pluginFail.req)}
          onClose={() => setPluginFail(null)}
        />
      )}

      {view === 'plan' && data && <Factory items={items} repo={from} kept={kept} onSeen={(s) => keep('skillsSeen', s)} onStep={pickStep} useOf={useOf} open={open} onOpen={show} busy={busy || pluginBusy} list={list} onArrows={onArrows} onSwitch={flip} onPlugin={setPlugin} search={search} {...factory!} />}
      {view === 'shop' && (
        <Shop
          catalog={catalog}
          failure={catalogFail}
          q={q}
          repo={repoId}
          busy={pluginBusy}
          onRetry={loadCatalog}
          install={(p, scope) => void runPlugin('install', p, scope)}
          addMarketplace={async (source) => {
            const r = await pluginOp(() => window.atril.skills.marketplace({ source, repoId }))
            if (!r || !('catalog' in r)) return false
            setCatalog(r.catalog)
            return true
          }}
        />
      )}
      {view === 'have' && <div className="sksum" role="group" aria-label={t('Summary')}>
        {(
          [
            ['on', t('On@@femPl'), active.length, <small key="s">{t('~{n} context tokens', { n: tokens.toLocaleString(locale) })}</small>],
            ['off', t('Off@@pl'), items.filter(isOff).length, null],
            ['clash', t('Clashes'), items.filter((i) => i.shadowedBy).length, null],
            ...(usage ? ([['idle', t('Unused in 30 days'), idle, <small key="s">{idle === 0 ? t('all in use') : t('candidates to turn off')}</small>]] as const) : [])
          ] as const
        ).map(([f, label, n, small]) => (
          <button key={f} type="button" className="skct" aria-label={label} aria-pressed={filter === f} onClick={() => setFilter((now) => (now === f ? 'all' : f))}>
            <b>{n}</b>
            <span>{label}</span>
            {small}
          </button>
        ))}
      </div>}

      {view === 'have' && data && narrowed && shown.length === 0 && (
        <div className="empty" role="status">
          {q.trim() ? (
            <>
              {t('Nothing is called “{q}”.', { q: q.trim() })}{' '}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setQ('')
                  toStart()
                }}
              >
                {t('Clear the search')}
              </button>{' '}
              <button type="button" className="btn" onClick={() => goTo('shop')}>
                {t('Search among the ones you do not have')}
              </button>
            </>
          ) : filter === 'on' ? (
            t('You have none on.')
          ) : filter === 'idle' ? (
            t('You have none unused.')
          ) : filter === 'clash' ? (
            t('You have no clashes.')
          ) : filter === 'off' ? (
            t('You have none off.')
          ) : (
            t('You have none.')
          )}
        </div>
      )}
      {view === 'have' && !narrowed && spare.length > 0 && <Idle items={spare} busy={busy} onOff={() => askOff(spare)} onOpen={show} />}
      {view === 'have' && data && (
          <div ref={list} role="tabpanel" id="sk-have" aria-label={t('Installed@@skills')} onKeyDown={onArrows}>
            {fold('atril', of('atril'), {
              label: t('Libretto'),
              controls: <span className="where">{t('read-only')}</span>,
              top: <Phases items={items} onOpen={show} />
            })}
            {fold('personal', of('personal'), { label: t('Personal'), footer: newButton('personal') })}
            {repos &&
              repos.length > 0 &&
              fold('project', of('project'), {
                label: t('Project ({repo})', { repo: repoName }),
                empty: projectTotal === 0 ? <p className="empty">{t('{repo} has no skills of its own yet.', { repo: repoName })}</p> : null,
                footer: newButton('project')
              })}
            {repos === null && (
              <section className="skg" role="group" aria-label={t('Project')}>
                <p className="notice" role="note">
                  {t('I could not read your repo list: the project skills are not shown.')}
                </p>
              </section>
            )}
            {plugins.map((p) => {
              const all = items.filter((i) => i.plugin === p)
              const on = all[0]?.enabled !== false
              const lock = all[0]?.lockedBy
              const scope = scopeOf(p)
              return fold(`plugin:${p}`, of('plugin').filter((i) => i.plugin === p), {
                label: p,
                title: p.split('@')[0],
                controls: (
                  <span className="skp-bar">
                    {t('{plugin} · {n} skills · {state}', { plugin: p, n: all.length, state: on ? t('on') : t('off entirely') })}
                    <button type="button" role="switch" className="sw" aria-checked={on} aria-label={t('On')} aria-busy={busy} disabled={busy || pluginBusy || lock !== undefined} onClick={() => setPlugin(p, !on, all[0]?.writesTo)} />
                    {lock && <span className="where">{t('Fixed by {file}', { file: lock })}</span>}
                    {installed !== null &&
                      (scope ? (
                        <>
                          <button type="button" className="btn" disabled={pluginBusy} onClick={() => void runPlugin('update', p, scope)}>
                            {t('Refresh')}
                          </button>
                          <button type="button" className="btn" disabled={pluginBusy} onClick={() => setRemoving({ plugin: p, scope })}>
                            {t('Remove')}
                          </button>
                        </>
                      ) : (
                        <span className="where">{t('Installed in another scope: managed outside Atril.')}</span>
                      ))}
                  </span>
                )
              })
            })}
          </div>
      )}
      {open && (
        <SkillDetail
          key={open.path}
          autoEdit={autoEdit}
          step={
            factory && kept && open.origin !== 'atril' && !open.broken && !open.shadowedBy && open.enabled !== false ? (
              <StepPick item={open} chosen={kept.skillSteps[fullName(open)]} label={t('Step')} onPick={(p) => pickStep(open, p)} />
            ) : undefined
          }
          item={open}
          use={useOf(open)}
          repo={repoName}
          busy={busy}
          note={note}
          onSet={(st) => setState(open, st)}
          onClose={pending || leave ? () => undefined : () => guard(close)}
          guard={guard}
          onDirty={onDirty}
          onSaving={setSaving}
          onSaved={onSaved}
          onTrashed={(r, forRepo) => onTrashed(open, r, forRepo)}
          onCopied={onCopied}
        />
      )}
      {creating && (
        <SkillNewDialog
          origin={creating}
          onNo={() => {
            setCreating(null)
            opener.current!.focus()
          }}
          create={async (name) => {
            const d = await window.atril.skills.create({ origin: creating, repoId, name })
            if (repoId !== repoNow.current) return
            const made = d.items.find((i) => i.origin === creating && i.name === name && i.kind === 'skill')
            take(d)
            setCreating(null)
            setNote(null)
            setAutoEdit(true)
            if (made) setOpen(made)
          }}
        />
      )}
      {removing && (
        <PluginRemoveDialog
          plugin={removing.plugin}
          onNo={() => setRemoving(null)}
          onYes={() => {
            const r = removing
            setRemoving(null)
            void runPlugin('uninstall', r.plugin, r.scope)
          }}
        />
      )}
      {leave && (
        <SkillLeaveDialog
          onNo={() => setLeave(null)}
          onYes={() => {
            const next = leave
            setLeave(null)
            if (open) dropDraft(open.path)
            dirty.current = false
            next()
          }}
        />
      )}
      {pending && (
        <SkillWriteDialog
          changes={pending.changes}
          onNo={() => setPending(null)}
          onYes={(never) => {
            const p = pending
            setPending(null)
            if (never) {
              setConsent(true)
              void window.atril.ui.set({ skillsWriteOk: true })
            }
            p.run()
          }}
        />
      )}
    </section>
  )
}
