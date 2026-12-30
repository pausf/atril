import { Fragment, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { LessonGroup, LibrettoCounts, LibrettoState, RepoView, WorkFix } from '../../preload/api'
import { fixLabel, Problem, rejection, sharedFix } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { NavigationContext } from '../settings/navigation'
import { Blank } from '../components/Blank'
import { useT, useUi } from '../ui'
import { SpecCheck } from './SpecCheck'
import { goesAlone } from '../inbox/ModePicker'

type Loaded = Exclude<LibrettoState, { error: string }>
type Mode = 'edit' | 'confirm'

/** W653: main's refusal (its fix, if any) or a rejected call (`retry` repeats it); `cant` is what it stops. */
type LbError = { error: string; cant: string; detail?: string; fix?: WorkFix; retry?: () => void }

const ISO = /^\d{4}-\d{2}-\d{2}$/
const day = (iso: string): string => `${iso.slice(8)}/${iso.slice(5, 7)}`

export function Libretto({ part, onOpenProject }: { /** W1900: only its ideas, or only what was learnt; without it, all. */ part?: 'ideas' | 'lessons';  /** W1823: what the sidebar's «Open project» does. */ onOpenProject: () => void }) {
  const t = useT()
  const { ui, setLibrettoRepo } = useUi()
  const { openWorkspace } = useContext(NavigationContext)
  const [repos, setRepos] = useState<RepoView[] | null>(null)
  const [counts, setCounts] = useState<Record<string, LibrettoCounts>>({})
  const [jiraReady, setJiraReady] = useState(false)
  const [state, setState] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState<LbError | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [queueError, setQueueError] = useState<LbError | null>(null)
  // One row at a time is being edited or confirmed; `pending` is the one waiting for main.
  const [row, setRow] = useState<{ name: string; mode: Mode } | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [rowError, setRowError] = useState<(LbError & { name: string }) | null>(null)
  const [created, setCreated] = useState<Record<string, string>>({})
  const [initBusy, setInitBusy] = useState(false)
  const [initError, setInitError] = useState<LbError | null>(null)
  const [lessons, setLessons] = useState<LessonGroup[] | null>(null)
  const [lessonsError, setLessonsError] = useState<LbError | null>(null)
  const [retroBusy, setRetroBusy] = useState(false)
  const [retroError, setRetroError] = useState<LbError | null>(null)
  const latest = useRef(0)
  const press = useRef(0)
  const retroFor = useRef(0)
  const noRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let live = true
    void window.atril.repos.list().then((l) => live && Array.isArray(l) && setRepos(l), () => undefined)
    void window.atril.settings.jira.status().then((s) => live && setJiraReady(s.saved && s.board !== undefined), () => undefined)
    return () => {
      live = false
    }
  }, [])

  // The remembered repo only counts while it is still registered.
  const repoId = ui === null || repos === null ? null : (repos.find((r) => r.id === ui.librettoRepo) ?? repos[0])?.id ?? null

  const read = useCallback(async (): Promise<void> => {
    if (repoId === null) return
    const mine = ++latest.current
    setRetroError(null)
    void window.atril.libretto.repos().then((c) => mine === latest.current && setCounts(c), () => undefined)
    const lcant = t('I cannot show you its lessons.')
    void window.atril.libretto
      .lessons(repoId)
      .catch((e: unknown): LbError => ({ error: t("I couldn't read this repo's lessons."), cant: lcant, detail: rejection(e) }))
      .then((l) => {
        if (mine !== latest.current) return
        setLessonsError('error' in l ? { cant: lcant, ...l, retry: () => void read() } : null)
        setLessons('error' in l ? null : l.groups)
      })
    const cant = t('I cannot show you its queue.')
    const s = await window.atril.libretto.state(repoId).catch((e: unknown): LbError => ({ error: t("I couldn't read this repo's Libretto."), cant, detail: rejection(e), retry: () => void read() }))
    if (mine !== latest.current) return
    if ('error' in s) {
      setLoadError({ cant, ...s })
      setState(null)
    } else {
      setLoadError(null)
      setState(s)
    }
  }, [repoId])

  useEffect(() => {
    press.current++
    setLessons(null)
    setLessonsError(null)
    setRetroError(null)
    setRetroBusy(false)
    retroFor.current++
    setState(null)
    setLoadError(null)
    setInitBusy(false)
    setInitError(null)
    setRow(null)
    setRowError(null)
    setCreated({})
    setQueueError(null)
    void read()
  }, [read])

  useEffect(() => {
    if (row?.mode === 'confirm') noRef.current?.focus()
  }, [row])

  const queue = async (): Promise<void> => {
    if (repoId === null || text.trim() === '' || busy) return
    setBusy(true)
    const cant = t('The idea is not in the queue.')
    const r = await window.atril.libretto.queue(repoId, text).catch((e: unknown): LbError => ({ error: t("I couldn't put the idea in the queue."), cant: t('Your text is still in the box.'), detail: rejection(e), retry: () => void queue() }))
    setBusy(false)
    if ('error' in r) return setQueueError({ cant, ...r })
    setQueueError(null)
    setText('')
    await read()
  }

  // W1062: an answer is dropped once the repo changed after its press, even back to the same one.
  const init = async (): Promise<void> => {
    if (repoId === null || initBusy) return
    const id = repoId
    const mine = ++press.current
    setInitBusy(true)
    setInitError(null)
    const cant = t('The repo is still without Libretto.')
    const r = await window.atril.libretto.init(id).catch((e: unknown): LbError => ({ error: t("I couldn't start Libretto."), cant, detail: rejection(e), retry: () => void init() }))
    if (mine !== press.current) return
    setInitBusy(false)
    if ('error' in r) return setInitError({ cant, ...r })
    await read()
  }

  // Disables the row's buttons until the answer; an error stays in the row, which keeps its mode.
  const act = async (name: string, call: () => Promise<object>, cant = t('The idea stays as it was.')): Promise<void> => {
    if (repoId === null || pending !== null) return
    setPending(name)
    setRowError(null)
    const again = (): void => void act(name, call, cant)
    const r: object = await call().catch((e: unknown): LbError => ({ error: t("I couldn't do that with the idea."), cant: t('The idea stays as it was.'), detail: rejection(e), retry: again }))
    setPending(null)
    if ('error' in r) setRowError({ name, cant, ...(r as Omit<LbError, 'cant'>) })
    else setRow(null)
  }

  const start = (name: string): Promise<void> =>
    act(name, async () => {
      const r = await window.atril.libretto.start(repoId as string, name)
      if ('error' in r) return r
      openWorkspace?.(r.workspace.id)
      await read()
      return r
    }, t("I haven't created the work."))

  const save = (name: string): Promise<void> =>
    act(name, async () => {
      const r = await window.atril.libretto.edit(repoId as string, name, draft)
      if (!('error' in r)) await read()
      return r
    })

  const drop = (name: string): Promise<void> =>
    act(name, async () => {
      const r = await window.atril.libretto.drop(repoId as string, name)
      if (!('error' in r)) await read()
      return r
    })

  const toJira = (name: string): Promise<void> =>
    act(name, async () => {
      const r = await window.atril.libretto.jira(repoId as string, name)
      if ('key' in r) setCreated((c) => ({ ...c, [name]: r.key }))
      await read()
      return 'detail' in r ? { error: r.error, detail: r.detail, fix: r.fix } : r.error === undefined ? {} : { error: r.error }
    })

  const retro = async (): Promise<void> => {
    if (repoId === null || retroBusy) return
    setRetroBusy(true)
    setRetroError(null)
    const cant = t("I haven't created the work.")
    const mine = retroFor.current
    const r = await window.atril.libretto.retro(repoId).catch((e: unknown): LbError => ({ error: t("I couldn't start the retro."), cant, detail: rejection(e), retry: () => void retro() }))
    // Another repo picked meanwhile: neither its refusal nor a jump to its work belongs on this screen.
    if (mine !== retroFor.current) return
    setRetroBusy(false)
    if ('error' in r) return setRetroError({ cant, ...r })
    openWorkspace?.(r.workspace.id)
  }

  return (
    <section className="tasks-screen libretto" data-tour="libretto">
      <ScreenHeader title={part === 'ideas' ? t('Queued ideas') : part === 'lessons' ? t('Lessons') : t('Libretto')} lead={part === 'lessons' ? t('What each repo has learnt from what went wrong, and whether its papers still tell the truth.') : t('The idea queue and what is in flight in each repo, read from its .agents folder.')}>
        <button className="refresh" onClick={() => void read()} disabled={repoId === null}>
          {t('Refresh')}
        </button>
      </ScreenHeader>
      {repos !== null && repos.length === 0 && (
        <Blank icon="libretto" title={t('Follow every idea until it lands')}>
          <p>{t('Open a project and you will see the ideas in the queue, the ones under way and what each one taught.')}</p>
          <button type="button" className="btn p" onClick={onOpenProject}>
            {t('Open project')}
          </button>
        </Blank>
      )}
      {repoId !== null && repos !== null && (
        <div className="lbrepos" role="group" aria-label={t('Repo')}>
          {repos.map((r) => {
            const c = counts[r.id]
            return (
              <button key={r.id} type="button" className={`lbrepo${c?.none ? ' off' : ''}`} aria-pressed={r.id === repoId} onClick={() => setLibrettoRepo(r.id)}>
                <b>{r.id}</b>
                {r.health === 'missing' ? (
                  <span>{t('folder not found')}</span>
                ) : r.health === 'not-git' ? (
                  <span>{t('not a git repo')}</span>
                ) : c !== undefined && <span>{c.none ? t('no Libretto') : [c.queued > 0 && t('{n} queued', { n: c.queued }), c.inFlight > 0 && t('{n} in flight', { n: c.inFlight })].filter(Boolean).join(' · ') || t('nothing going on')}</span>}
              </button>
            )
          })}
        </div>
      )}
      {loadError !== null && <LbProblem e={loadError} repoId={repoId} />}
      {state !== null && 'none' in state && (
        <div className="empty lbnone">
          <div>{t('This repo does not use Libretto')}</div>
          <p className="lbhint">{t('Creates .agents/ with specs/, changes/ and lessons.md at the repo root, without committing.')}</p>
          <button type="button" className="refresh" disabled={initBusy} onClick={() => void init()}>
            {initBusy ? t('Starting…@@libretto') : t('Start Libretto')}
          </button>
          {initError !== null && <LbProblem e={initError} repoId={repoId} />}
        </div>
      )}
      {state !== null && 'queued' in state && (
        <>
          {state.untracked && (
            <p className="lbhint lbuntracked">
              {t('.agents/ is not in git yet: new works start from the default branch and will not see it until you commit it.')}{' '}
              <button type="button" className="lnk" onClick={() => repoId && void window.atril.workspaces.terminal({ repoId })}>
                {t('Open in Terminal')}
              </button>
            </p>
          )}
          {part !== 'ideas' && <SpecCheck key={repoId} repoId={repoId as string} />}
          {part !== 'lessons' && (<>
          <div className="lbcomp">
            <textarea
              aria-label={t('New idea')}
              placeholder={t('Jot down an idea… it is saved exactly as you write it')}
              rows={1}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = `${e.target.scrollHeight}px`
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void queue()
              }}
            />
            <button type="button" className="refresh" disabled={text.trim() === '' || busy} onClick={() => void queue()}>
              {t('Queue')}
            </button>
          </div>
          <p className="lbhint">{t('⌘↩ queues the idea. It commits only its file, on the repo’s current branch.')}</p>
          {queueError !== null && <LbProblem e={queueError} repoId={repoId} />}
          <h2 className="lbh">
            {t('Queued')}
            <span className="n">{state.queued.length}</span>
          </h2>
          {state.queued.length === 0 && <div className="empty">{t('Nothing queued.')}</div>}
          {state.queued.some((q) => !q.started) && <p className="lbhint">{goesAlone(t)}</p>}
          <ul className="lb-list" aria-label={t('Queued')}>
            {state.queued.map((q) => {
              const mine = row?.name === q.name ? row.mode : null
              const wait = pending === q.name
              const key = created[q.name]
              return (
                <li key={q.name} className="lbr">
                  <div>
                    <b>{q.name}</b>
                    {mine === 'edit' ? (
                      <textarea className="lb-edit" aria-label={t('Edit request')} rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
                    ) : (
                      <span>{q.reading !== undefined ? `${day(q.date)} · ${q.reading}` : day(q.date)}</span>
                    )}
                  </div>
                  <span className="lbact">
                    {q.started ? (
                      <span className="k">{t('Started · {branch}', { branch: `feat/${q.name}` })}</span>
                    ) : mine === 'edit' ? (
                      <Fragment key="edit">
                        <button type="button" className="lnk" disabled={wait || draft.trim() === ''} onClick={() => void save(q.name)}>
                          {t('Save')}
                        </button>
                        <button type="button" className="lnk" disabled={wait} onClick={() => setRow(null)}>
                          {t('Cancel')}
                        </button>
                      </Fragment>
                    ) : mine === 'confirm' ? (
                      <Fragment key="confirm">
                        <span className="k">{t('Delete {name}?', { name: q.name })}</span>
                        <button type="button" className="lnk" disabled={wait} onClick={() => void drop(q.name)}>
                          {t('Yes')}
                        </button>
                        <button type="button" className="lnk" ref={noRef} disabled={wait} onClick={() => setRow(null)}>
                          {t('No')}
                        </button>
                      </Fragment>
                    ) : (
                      <Fragment key="idle">
                        {key !== undefined && <span className="k">{t('Created {key}', { key })}</span>}
                        <button
                          type="button"
                          className="lnk"
                          disabled={wait}
                          onClick={() => {
                            setDraft(q.ask)
                            setRowError(null)
                            setRow({ name: q.name, mode: 'edit' })
                          }}
                        >
                          {t('Edit@@action')}
                        </button>
                        <button
                          type="button"
                          className="lnk"
                          disabled={wait}
                          onClick={() => {
                            setRowError(null)
                            setRow({ name: q.name, mode: 'confirm' })
                          }}
                        >
                          {t('Delete')}
                        </button>
                        {jiraReady && key === undefined && (
                          <button type="button" className="lnk" disabled={wait} onClick={() => void toJira(q.name)}>
                            {t('Send to Jira')}
                          </button>
                        )}
                        <button type="button" className="refresh" disabled={wait} onClick={() => void start(q.name)}>
                          {t('Start')}
                        </button>
                      </Fragment>
                    )}
                  </span>
                  {rowError?.name === q.name && <LbProblem e={rowError} repoId={repoId} />}
                </li>
              )
            })}
            {Object.entries(created)
              .filter(([name]) => !state.queued.some((q) => q.name === name))
              .map(([name, key]) => (
                <li key={name} className="lbr">
                  <div>
                    <b>{name}</b>
                    <span>{t('Created {key}', { key })}</span>
                  </div>
                </li>
              ))}
          </ul>
          <h2 className="lbh">
            {t('In progress')}
            <span className="n">{state.inFlight.length}</span>
          </h2>
          {state.inFlight.length === 0 && <div className="empty">{t('Nothing in flight.')}</div>}
          <ul className="lb-list" aria-label={t('In progress')}>
            {state.inFlight.map((f) => (
              <li key={f.name} className="lbr">
                <div>
                  <b>{f.name}</b>
                  <span>{f.total === 0 ? t('No checklist') : f.closed === f.total ? t('Ready to land') : `${t('Next:')} ${f.firstOpen ?? ''}`}</span>
                </div>
                {f.total > 0 && <span className="k">{`${f.closed}/${f.total}`}</span>}
              </li>
            ))}
          </ul>
          </>)}
        </>
      )}
      {part !== 'ideas' && repoId !== null && (lessons !== null || lessonsError !== null) && !(lessons?.length === 0 && ((state !== null && 'none' in state) || loadError?.fix === 'settings' || (state === null && loadError === null))) && (
        <section className="lbles" aria-labelledby="lbles-h">
          <div className="lbles-head">
            <h2 className="lbh" id="lbles-h">
              {t('Lessons')}
              {lessons !== null && <span className="n">{lessons.reduce((n, g) => n + g.lessons.length, 0)}</span>}
            </h2>
            {lessons !== null && lessons.length > 0 && (
              <button type="button" className="refresh" disabled={retroBusy} onClick={() => void retro()}>
                {t('Retro')}
              </button>
            )}
          </div>
          {lessonsError !== null && <LbProblem e={lessonsError} repoId={repoId} />}
          {retroError !== null && <LbProblem e={retroError} repoId={repoId} />}
          {lessons !== null && lessons.length === 0 && <div className="empty">{t('No lessons in this repo yet.')}</div>}
          {lessons !== null && lessons.length > 0 && (
            <>
              <LessonsDebt groups={lessons} />
              <p className="lbhint">{t('Retro opens a new work that runs /libretto:libretto-retro over these lessons.')}</p>
              {lessons.map((g) => (
                <details key={g.seam} className="lbles-g">
                  <summary>
                    {g.seam === '' ? t('No seam') : g.seam}
                    <span className="n">{g.lessons.length}</span>
                  </summary>
                  <ul className="lb-list">
                    {g.lessons.map((l, i) => (
                      <li key={i} className="lbr lbles-l">
                        <div>
                          <span>
                            {`${ISO.test(l.date) ? day(l.date) : l.date} · ${l.change}`}
                            {l.noCheck && <span className="k lbles-words">{t('no check@@lesson')}</span>}
                            {l.resolved && <span className="k lbles-done">{t('resolved@@lesson')}</span>}
                          </span>
                          <p>{l.text}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </>
          )}
        </section>
      )}
    </section>
  )
}

/** W1723: how many lessons are still only words. */
function LessonsDebt({ groups }: { groups: LessonGroup[] }) {
  const t = useT()
  const all = groups.flatMap((g) => g.lessons)
  const n = all.filter((l) => l.noCheck).length
  if (n === 0) return null
  const total = all.length
  return (
    <p className="lbhint">
      {total === 1 ? t('The only lesson has no check yet') : n === 1 ? t('1 of {total} lessons has no check yet', { total }) : t('{n} of {total} lessons have no check yet', { n, total })}
    </p>
  )
}

/** W653: Terminal at the repo for git, W159's two shared fixes, «Volver a intentar» for a rejected call; nothing else gets a button. */
function LbProblem({ e, repoId }: { e: LbError; repoId: string | null }) {
  const t = useT()
  const { openSettings, openRepos = openSettings } = useContext(NavigationContext)
  const fix = e.fix === 'terminal' || e.fix === 'settings' || e.fix === 'git' ? e.fix : undefined
  return (
    <Problem
      what={e.error}
      cant={e.cant}
      fix={e.retry ? t('Try again') : fixLabel(t, fix)}
      onFix={() => (e.retry ? e.retry() : sharedFix(fix, openRepos) || void (repoId && window.atril.workspaces.terminal({ repoId })))}
      detail={e.detail ?? ''}
    />
  )
}
