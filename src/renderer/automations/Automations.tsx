import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { AgentState, Automation, AutomationDraft, AutomationResult, AutomationRun, Automations as Data, RepoView } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT, type T } from '../ui'
import { AutomationDialog } from './AutomationDialog'
import { Line } from './Line'
import { templates, whenText } from './when'

const LIMITS = [25, 50, 75, 90]
const NEW: AutomationDraft = { name: '', kind: 'ask', when: { every: 'weekdays', at: 9 }, text: '' }

/** What a run came to, in a few words. */
function outcome(t: T, r: AutomationRun): string {
  if (r.state === 'running') return t('Running…')
  if (r.state === 'fine') return t('all fine')
  if (r.state === 'found') return r.lines.length === 1 ? t('1 thing to look at') : t('{n} things to look at', { n: r.lines.length })
  if (r.state === 'started') return t('its work is open')
  return r.state === 'skipped' ? t('it did not start') : t('it could not finish')
}
const wrong = (r: AutomationRun): boolean => r.state === 'found' || r.state === 'failed'
const lasted = (t: T, ms: number): string => (ms < 60_000 ? t('{n} s', { n: Math.max(1, Math.round(ms / 1000)) }) : t('{n} min', { n: Math.round(ms / 60_000) }))

const TABS = ['list', 'runs', 'line'] as const
type Tab = (typeof TABS)[number]
/** AU15: the notice of the line is about no run. */
const tabOf = (id: string): Tab => (id === 'line' ? 'line' : 'runs')

interface Props {
  repos: RepoView[]
  /** V26: the run a notice is about; a new object each time. */
  shown: { id: string } | undefined
  /** The works there are, to know whether a run's is still open. */
  works: ReadonlyMap<string, AgentState>
  onOpenWorkspace: (id: string) => void
  onTask: (repoId: string | undefined, text: string) => void
  onBot: (id: string) => void
}

export function Automations({ repos, shown, works, onOpenWorkspace, onTask, onBot }: Props) {
  const t = useT()
  const locale = useLocale()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState<{ error: string; detail: string; retry?: () => void } | null>(null)
  const [tab, setTab] = useState<Tab>('list')
  const [lit, setLit] = useState<string>()
  const [only, setOnly] = useState('')
  const [form, setForm] = useState<AutomationDraft | Automation | null>(null)
  const row = useRef<HTMLLIElement>(null)

  const load = (): void => {
    window.atril.automations.get().then(
      (d) => (setData(d), setFailed(null)),
      (e: unknown) => setFailed({ error: t('I could not read your automations.'), detail: rejection(e), retry: load })
    )
  }
  useEffect(() => {
    load()
    return window.atril.automations.onChange(load)
  }, [])
  const show = (id: string): void => {
    setTab(tabOf(id))
    setOnly('')
    setLit(id)
  }
  useEffect(() => {
    if (shown) show(shown.id)
  }, [shown])
  useEffect(() => void row.current?.scrollIntoView({ block: 'center' }), [lit, tab, !data])

  const ask = (call: Promise<AutomationResult>): void =>
    void call.then(
      (r) => setFailed('error' in r ? { error: r.error, detail: '' } : null),
      (e: unknown) => setFailed({ error: t('I could not save the automation.'), detail: rejection(e) })
    )
  const go = (to: Tab): void => {
    setTab(to)
    document.getElementById(`auto-tab-${to}`)!.focus()
  }
  const onTabKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    go(TABS[(TABS.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!)
  }

  const items = data?.items ?? []
  const runs = data?.runs ?? []
  const on = items.filter((a) => a.on).length
  const filters = [...new Set(runs.flatMap((r) => r.repoId ?? []))]
  const listed = runs.filter((r) => only === '' || (only === '!' ? wrong(r) : r.repoId === only.slice(1)))
  const cost = ({ kind, bot }: AutomationDraft) => (bot ? <span className="tag">{t("Uses your bot's plan")}</span> : kind === 'ask' ? <span className="tag">{t('Uses your plan')}</span> : <span className="tag">{t('Free')}</span>)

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

  return (
    <section className="tasks-screen autos">
      <ScreenHeader title={t('Automations')} lead={t('What Atril does by itself while it is open. It never merges, pushes or publishes.')}>
        {data && <span className="where">{on === 1 ? t('1 on') : t('{n} on', { n: on })}</span>}
        <button type="button" className="btn p" onClick={() => setForm(NEW)}>
          {t('New automation')}
        </button>
      </ScreenHeader>
      <div>
        <div className="seg" role="tablist" aria-label={t('Automations')}>
          {TABS.map((v) => (
            <button key={v} id={`auto-tab-${v}`} type="button" role="tab" aria-selected={tab === v} aria-controls="auto-panel" tabIndex={tab === v ? 0 : -1} onKeyDown={onTabKey} onClick={() => setTab(v)}>
              {v === 'list' ? t('Automations') : v === 'runs' ? t('Runs@@list') : t('In line')}
            </button>
          ))}
        </div>
      </div>
      {failed && <Problem what={failed.error} detail={failed.detail} {...(failed.retry ? { fix: t('Try again'), onFix: failed.retry } : { onClose: () => setFailed(null) })} />}
      {data?.aside && <p className="notice">{t('The file of your automations was damaged: I kept it as {file} and began a new one.', { file: data.aside })}</p>}
      <div id="auto-panel" role="tabpanel" aria-labelledby={`auto-tab-${tab}`}>
        {data && tab === 'list' && (
          <>
            {items.length > 0 && (
              <ul className="auto-list" aria-label={t('Automations')}>
                {items.map((a) => {
                  const last = runs.find((r) => r.automationId === a.id)
                  return (
                    <li key={a.id}>
                      <button type="button" role="switch" className="sw" aria-checked={a.on} aria-label={a.name} onClick={() => ask(window.atril.automations.turn(a.id, !a.on))} />
                      <div className="auto-what">
                        <b title={a.name}>{a.name}</b>
                        <span className="auto-meta">
                          {cost(a)}
                          <span>{whenText(t, locale, a.when)}</span>
                          <span>{a.repoId ?? t('All the projects')}</span>
                        </span>
                        {(last?.state === 'skipped' || last?.state === 'failed') && <p className="auto-why">{last.lines[0]}</p>}
                      </div>
                      <div className="auto-acts">
                        {last ? (
                          <button type="button" className={`auto-last${wrong(last) ? ' wrong' : ''}`} onClick={() => show(last.id)}>
                            {last.state === 'running' ? outcome(t, last) : `${ago(t, last.at / 1000, Date.now())} · ${outcome(t, last)}`}
                          </button>
                        ) : (
                          <span className="auto-last">{a.on ? t('Not run yet') : t('Off@@switch')}</span>
                        )}
                        <button type="button" className="btn" disabled={last?.state === 'running'} aria-label={t('Run «{name}» now', { name: a.name })} onClick={() => ask(window.atril.automations.run(a.id))}>
                          {t('Run now')}
                        </button>
                        <button type="button" className="btn" aria-label={t('Edit «{name}»', { name: a.name })} onClick={() => setForm(a)}>
                          {t('Edit@@action')}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            {items.some((a) => a.kind === 'ask') && limit}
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
        {tab === 'line' && (
          <>
            <Line works={works} onOpenWorkspace={onOpenWorkspace} onFail={setFailed} />
            {limit}
          </>
        )}
        {data && tab === 'runs' && (
          <>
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
                <li key={r.id} ref={r.id === lit ? row : undefined} className={r.id === lit ? 'lit' : undefined}>
                  <span className={`auto-mark${wrong(r) ? ' wrong' : ''}`} aria-hidden="true">
                    {wrong(r) ? '!' : r.state === 'fine' ? '✓' : '·'}
                  </span>
                  <div className="auto-what">
                    <b>{r.name}</b>
                    <span className="auto-meta">
                      <span className={wrong(r) ? 'wrong' : undefined}>{outcome(t, r)}</span>
                      <span>{r.repoId ?? t('All the projects')}</span>
                      <span title={new Date(r.at).toLocaleString(locale)}>{ago(t, r.at / 1000, Date.now())}</span>
                      {r.ms !== undefined && <span>{lasted(t, r.ms)}</span>}
                    </span>
                    {r.lines.length > 0 && (
                      <ul>
                        {r.lines.map((l) => (
                          <li key={l}>{l}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="auto-acts">
                    {r.state === 'found' && (
                      <button type="button" className="btn" onClick={() => onTask(r.repoId, [`${r.name}:`, ...r.lines.map((l) => `- ${l}`)].join('\n').slice(0, 2000))}>
                        {t('Create task')}
                      </button>
                    )}
                    {r.botId && (
                      <button type="button" className="btn" onClick={() => onBot(r.botId!)}>
                        {t('See the bot')}
                      </button>
                    )}
                    {r.workspaceId && works.has(r.workspaceId) && (
                      <button type="button" className="btn" onClick={() => onOpenWorkspace(r.workspaceId!)}>
                        {t('Open')}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {form && <AutomationDialog from={form} repos={repos} onClose={() => setForm(null)} onSaved={() => (setForm(null), load())} />}
    </section>
  )
}
