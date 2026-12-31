import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Automation, AutomationDraft, AutomationResult, Automations as Data, RepoView } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useLocale, useT } from '../ui'
import { AutomationDialog } from './AutomationDialog'
import { AutomationList, type Pick } from './AutomationList'
import { CleanBox } from './CleanBox'
import { Line } from './Line'
import { RunRow, wrong, type RunActions } from './RunRow'
import { Week } from './Week'
import { templates, waits, whenText } from './when'

const LIMITS = [25, 50, 75, 90]
const NEW: AutomationDraft = { name: '', kind: 'script', when: { every: 'hour' }, text: '', script: '' }
const ASK: AutomationDraft = { name: '', kind: 'ask', when: { every: 'weekdays', at: 9 }, text: '' }

/** AU23: the first with something to look at, else the first. */
function choose({ items, runs }: Data): Pick {
  const found = items.find((a) => a.on && wrong(runs.find((r) => r.automationId === a.id)))
  const one = found ?? items[0]
  return one ? { id: one.id } : 'new'
}

interface Props extends RunActions {
  repos: RepoView[]
  /** V26: the run a notice is about; a new object each time. */
  shown: { id: string } | undefined
  /** AU21: the bots, and whether there is a sidebar to put them in. */
  bots: ReactNode
  sidebar: boolean
  /** AU49: with the dock it opens on the week. */
  dock: boolean
}

export function Automations({ repos, shown, bots, sidebar, dock, ...actions }: Props) {
  const t = useT()
  const locale = useLocale()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState<{ error: string; detail: string; retry?: () => void } | null>(null)
  const [pick, setPick] = useState<Pick>()
  const [lit, setLit] = useState<string>()
  const [byDays, setByDays] = useState(dock)
  /** AU51: under the week, only what was asked for. */
  const [under, setUnder] = useState(false)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const [asked, setAsked] = useState<{ id: string }>()
  const [only, setOnly] = useState('')
  const [form, setForm] = useState<AutomationDraft | Automation | null>(null)
  /** AU47: what the script in the form failed with, for Claude to mend it. */
  const [mend, setMend] = useState<string>()
  const row = useRef<HTMLLIElement>(null)
  const pane = useRef<HTMLElement>(null)
  const pressed = useRef(false)

  const items = data?.items ?? []
  const runs = data?.runs ?? []
  const week = dock && byDays && (!data || items.length > 0)

  const load = (saved?: string): void => {
    window.atril.automations.get().then(
      (d) => {
        setData(d)
        setFailed(null)
        if (saved) setUnder(true)
        setPick((was) => {
          const now = saved ? { id: saved } : was
          const kept = typeof now === 'string' || d.items.some((a) => a.id === now?.id)
          return kept ? now : choose(d)
        })
      },
      (e: unknown) => setFailed({ error: t('I could not read your automations.'), detail: rejection(e), retry: () => load(saved) })
    )
  }
  useEffect(() => {
    load()
    return window.atril.automations.onChange(() => load())
  }, [])
  useEffect(() => {
    // App forgets it on the way in: what was asked waits here for what has to be read.
    if (shown) setAsked(shown)
  }, [shown])
  // AU25: once what the notice is about has been read.
  useEffect(() => {
    if (!asked) return
    setByDays(false)
    if (asked.id === 'line') {
      setPick('line')
    } else {
      if (!data) return
      const run = data.runs.find((r) => r.id === asked.id)
      const own = data.items.find((a) => a.id === run?.automationId)
      setPick(own ? { id: own.id } : 'runs')
      setOnly('')
      setLit(run?.id)
      if (run) setOpened((o) => new Set(o).add(run.id))
    }
    setAsked(undefined)
  }, [asked, data])
  useEffect(() => void row.current?.scrollIntoView({ block: 'center' }), [lit, pick])
  // AU26: under a long list, what was pressed would be out of sight.
  useEffect(() => {
    if (pressed.current && (week || !sidebar)) pane.current!.scrollIntoView({ block: 'nearest' })
    pressed.current = false
  }, [pick, lit])

  /** Once one is kept, what opened its form may be gone, and the focus with it. */
  const kept = useRef(false)
  useEffect(() => {
    if (!kept.current || form || document.activeElement !== document.body) return
    kept.current = false
    pane.current!.focus()
  }, [pick, data, form])

  // The buttons are drawn again in their new place: the focus goes with them.
  const ways = useRef<HTMLDivElement>(null)
  const switched = useRef(false)
  const see = (days: boolean): void => {
    switched.current = true
    setByDays(days)
  }
  useEffect(() => {
    if (switched.current) ways.current!.querySelector<HTMLElement>('[aria-pressed="true"]')!.focus()
    switched.current = false
  }, [byDays])

  const go = (to: Pick, run?: string): void => {
    kept.current = false
    pressed.current = true
    setUnder(true)
    setPick(to)
    setLit(run)
    if (run) setOpened((o) => new Set(o).add(run))
  }
  const ask = (call: Promise<AutomationResult>): void =>
    void call.then(
      (r) => setFailed('error' in r ? { error: r.error, detail: '' } : null),
      (e: unknown) => setFailed({ error: t('I could not save the automation.'), detail: rejection(e) })
    )
  const toggle = (id: string): void =>
    setOpened((o) => {
      const next = new Set(o)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const close = (): void => {
    setForm(null)
    setMend(undefined)
  }

  const one = typeof pick === 'object' ? items.find((a) => a.id === pick.id) : undefined
  const [newest, ...older] = one ? runs.filter((r) => r.automationId === one.id) : []
  // AU33: while main would take it.
  const boxed = one?.kind === 'disk' && newest?.state === 'found' && newest.freed === undefined && newest.clean !== undefined
  const filters = [...new Set(runs.flatMap((r) => r.repoId ?? []))]
  const listed = runs.filter((r) => only === '' || (only === '!' ? wrong(r) : r.repoId === only.slice(1)))
  const cost = ({ kind, bot, opens }: AutomationDraft) => (opens ? <span className="tag">{t('Uses your plan when it finds something')}</span> : bot ? <span className="tag">{t("Uses your bot's plan")}</span> : kind === 'ask' ? <span className="tag">{t('Uses your plan')}</span> : <span className="tag">{t('Free')}</span>)
  const head = (title: string, more?: ReactNode): ReactNode => (
    <header className="auto-head">
      <h2 title={title}>{title}</h2>
      {more}
    </header>
  )

  const limit = data && (
    <p className="auto-limit">
      <label>
        {t('Those that use your plan stop when your week is at')}{' '}
        <select value={data.limit} onChange={(e) => ask(window.atril.automations.limit(Number(e.target.value)))}>
          {LIMITS.map((n) => (
            <option key={n} value={n}>
              {t('{n} %', { n })}
            </option>
          ))}
        </select>
      </label>{' '}
      {data.week === null ? t('I cannot read how much you have spent, so for now they wait.') : t('Now it is at {n} %.', { n: data.week })}
    </p>
  )

  const said = (
    <>
      {failed && <Problem what={failed.error} detail={failed.detail} {...(failed.retry ? { fix: t('Try again'), onFix: failed.retry } : { onClose: () => setFailed(null) })} />}
      {data?.aside && <p className="notice">{t('The file of your automations was damaged: I kept it as {file} and began a new one.', { file: data.aside })}</p>}
    </>
  )
  const views = dock && items.length > 0 && (
    <div ref={ways} className="seg auto-views" role="group" aria-label={t('How to see them')}>
      <button type="button" aria-pressed={week} onClick={() => (see(true), setUnder(false))}>
        {t('Week')}
      </button>
      <button type="button" aria-pressed={!week && pick !== 'runs'} onClick={() => (see(false), pick === 'runs' && go(choose(data!)))}>
        {t('List')}
      </button>
      <button type="button" aria-pressed={!week && pick === 'runs'} onClick={() => (see(false), go('runs'))}>
        {t('All the runs')}
      </button>
    </div>
  )

  return (
    <div className={sidebar && !week ? 'autos' : 'autos flat'}>
      {!week ? (
        <AutomationList items={items} runs={runs} on={data ? items.filter((a) => a.on).length : undefined} pick={pick} onPick={go} sidebar={sidebar} bots={bots} views={views} />
      ) : (
        data && <Week items={items} runs={runs} on={items.filter((a) => a.on).length} chosen={under ? one?.id : undefined} onPick={(id, run) => go({ id }, run)} onNew={() => go('new')} views={views} said={said} />
      )}
      <section key={typeof pick === 'object' ? pick.id : pick} ref={pane} tabIndex={-1} className="tasks-screen auto-pane">
        {!week && said}
        <div id="auto-panel" hidden={week && !under}>
          {one && (
            <>
              {head(one.name, !waits(one) && <button type="button" role="switch" className="sw" aria-checked={one.on} aria-label={one.name} onClick={() => ask(window.atril.automations.turn(one.id, !one.on))} />)}
              <p className="auto-meta auto-about">
                {cost(one)}
                <span>{whenText(t, locale, one.when)}</span>
                <span>{one.repoId ?? (one.kind === 'disk' ? t('The whole Mac') : t('All the projects'))}</span>
              </p>
              <div className="auto-acts">
                {waits(one) ? (
                  <button type="button" className="btn p" onClick={() => setForm(one)}>
                    {t('Read and approve')}
                  </button>
                ) : (
                  <button type="button" className="btn" disabled={newest?.state === 'running'} aria-label={t('Run «{name}» now', { name: one.name })} onClick={() => ask(window.atril.automations.run(one.id))}>
                    {t('Run now')}
                  </button>
                )}
                <button type="button" className="btn" aria-label={t('Edit «{name}»', { name: one.name })} onClick={() => setForm(one)}>
                  {t('Edit@@action')}
                </button>
                {one.kind === 'script' && newest?.state === 'failed' && (
                  <button type="button" className="btn" onClick={() => (setMend(newest.lines.join('\n')), setForm(one))}>
                    {t('Fix it with Claude')}
                  </button>
                )}
              </div>
              {(one.kind === 'ask' || one.opens) && limit}
              {newest ? (
                <ul className="auto-list runs" aria-label={t('Runs@@list')}>
                  <RunRow key={newest.id} run={newest} lit={newest.id === lit} row={row} boxed={boxed} {...actions} />
                </ul>
              ) : (
                <div className="empty">{waits(one) ? t('Waits for your approval: it does not run until you read its script.') : one.on ? t('It has not run yet. Scheduled: {when}.', { when: whenText(t, locale, one.when) }) : t('It has not run yet, and it is off.')}</div>
              )}
              {boxed && <CleanBox key={newest!.id} run={newest!} wait={data?.deleting === true} onFail={setFailed} />}
              {older.length > 0 && (
                <>
                  <h3 className="auto-g">{t('Before')}</h3>
                  <ul className="auto-list runs" aria-label={t('Before')}>
                    {older.map((r) => (
                      <RunRow key={r.id} run={r} lit={r.id === lit} row={row} open={opened.has(r.id)} onToggle={() => toggle(r.id)} {...actions} />
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          {pick === 'new' && (
            <>
              {head(t('New automation'))}
              <p className="lead">{t('What Atril does by itself while it is open. It never merges, pushes or publishes.')}</p>
              {data && (
                <>
                  <button type="button" className="btn p" onClick={() => setForm(NEW)}>
                    {t('Write my own')}
                  </button>
                  <h2 className="auto-h">{t('Start from a template')}</h2>
                  {templates(t).map(({ title, items: some }) => (
                    <section key={title} aria-label={title}>
                      <h3 className="auto-g">{title}</h3>
                      <div className="auto-tpls">
                        {some.map(({ about, ...draft }) => (
                          <button key={draft.name} type="button" onClick={() => setForm(draft)}>
                            <b>{draft.name}</b>
                            <span>{about}</span>
                            {cost(draft)}
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </>
              )}
            </>
          )}
          {pick === 'line' && (
            <>
              {head(t('In line'))}
              <Line works={actions.works} onOpenWorkspace={actions.onOpenWorkspace} onFail={setFailed} />
              {limit}
            </>
          )}
          {pick === 'runs' && (
            <>
              {head(t('All the runs'))}
              {runs.length > 0 && (
                <div className="seg" role="group" aria-label={t('Filter the runs')}>
                  {[['', t('All@@runs')], ['!', t('With something to look at')], ...filters.map((r) => [`:${r}`, r])].map(([k, label]) => (
                    <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k!)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {listed.length === 0 && <div className="empty">{runs.length ? t('Nothing like that.') : t('Nothing has run yet. Here you will see what each one found.')}</div>}
              <ul className="auto-list runs" aria-label={t('Runs@@list')}>
                {listed.map((r) => (
                  <RunRow key={r.id} run={r} lit={r.id === lit} row={row} {...actions} />
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
      {form && <AutomationDialog key={form.kind} from={form} mend={mend} repos={repos} onAgent={(typed) => setForm({ ...ASK, ...typed })} onClose={close} onSaved={(id = form.id) => ((kept.current = true), close(), load(id))} />}
    </div>
  )
}
