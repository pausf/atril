import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { CiState, MrItem, MrListName, MrScoreState, NetFix } from '../../preload/api'
import { Blank } from '../components/Blank'
import { FoldSection } from '../components/Fold'
import { Problem, fixLabel } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { ago } from '../flow/ActivityFeed'
import { NavigationContext } from '../settings/navigation'
import { useT, useUi } from '../ui'
import { Branches, useBranches } from './Branches'
import { ForgeTabs, NAME, type ForgeChoice } from './ForgeTabs'
import { MrPage } from './MrPage'
import { createdText, NewMr, type Created } from './NewMr'
import { Criticality, levelName } from './Criticality'
import { criticalityOf, groupsOf, isSerious, type Criticality as Level, type GroupId } from './groups'
import { isStale } from './ScoreView'
import type { MrsState } from './useMrs'

/** `openUrl`: a row to open in its page once it is listed (an Notices notice). */
export function MrScreen({ mrs, openUrl }: { mrs: MrsState; openUrl?: string | null }) {
  const { result, loading, broken, refresh, scores, score, known, serious, setSerious } = mrs
  const [opened, setOpened] = useState<string | null>(null)
  const [tab, setTab] = useState<'mrs' | 'branches'>('mrs')
  const branches = useBranches(tab === 'branches')
  // M89: the work whose MR is being made, the one just left, and what was created.
  const [making, setMaking] = useState<string | null>(null)
  const [left, setLeft] = useState<string | null>(null)
  const [created, setCreated] = useState<Created | null>(null)
  // M43: the row of the MR just left stays marked and focused until another MR opens.
  const [last, setLast] = useState<string | null>(null)
  const [merged, setMerged] = useState<{ title: string; list?: { error: string; detail: string; fix: NetFix } } | null>(null)
  const dirty = useRef(false)
  const escape = useRef<(() => boolean) | null>(null)
  const { openSettings, openConnection } = useContext(NavigationContext)
  const t = useT()
  const { ui, setMrForge } = useUi()
  const [picked, setPicked] = useState<{ forge: ForgeChoice; pressed: boolean } | null>(null)
  // Read at each drawing, never copied: ui.json may arrive after the lists.
  const kept: ForgeChoice = ui?.mrForge ?? 'all'
  const wanted = picked?.forge ?? kept
  const chosen = result?.connected.find((f) => f === wanted) ?? 'all'
  const inSight = (rows: MrItem[]): MrItem[] => rows.filter((m) => chosen === 'all' || m.forge === chosen)
  // M43: leaving the page, for the inbox or another row, asks first while a reply waits unsent.
  const go = (url: string | null): void => {
    if (url === opened) return
    if (dirty.current && !window.confirm(t('You have an unsent reply. Leave and discard it?'))) return
    dirty.current = false
    if (url) setMerged(null)
    if (url !== created?.created) setCreated(null)
    setMaking(null)
    setLast(url ? null : opened)
    setOpened(url)
  }
  const goRef = useRef(go)
  goRef.current = go
  const stepRef = useRef<(d: number) => string | undefined>(() => undefined)
  // M43: Escape closes only the topmost layer: the page's own (menu, confirmation), else the page.
  // M52: J/K open the next or previous MR, unless typing, held, modified or under a menu or dialog.
  useEffect(() => {
    if (!opened) return
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.defaultPrevented) return
      if (e.key === 'Escape') {
        if (document.querySelector('[aria-modal="true"]') || escape.current?.()) return
        return goRef.current(null)
      }
      if ((e.key !== 'j' && e.key !== 'k') || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (document.querySelector('[aria-modal="true"], [role="menu"]')) return
      const el = document.activeElement as HTMLElement | null
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return
      const next = stepRef.current(e.key === 'j' ? 1 : -1)
      if (!next) return
      e.preventDefault()
      goRef.current(next)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [opened])
  useEffect(() => {
    if (!opened && last) document.querySelector<HTMLElement>('.mr-row[aria-current="true"]')?.focus()
  }, [opened, last])
  // M9: opening the screen loads the lists again.
  useEffect(() => void refresh(), [refresh])
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr-score|mr-thread|mr-lens opens the first row of Mías for a photo.
  useEffect(() => {
    const first = result?.mine[0]
    if (first) void window.atril.snapshotView().then((v) => /^mr-(score|thread|lens)$/.test(v ?? '') && setOpened((cur) => cur ?? first.url))
  }, [result])
  // M92: its page opens once the listing has it.
  useEffect(() => {
    if (making && created && listOf(created.created)) goRef.current(created.created)
  }, [result, making, created])
  useEffect(() => {
    if (!making && left) [...document.querySelectorAll<HTMLElement>('[data-new-mr]')].find((b) => b.dataset['newMr'] === left)?.focus()
  }, [making, left])
  const handled = useRef<string | null>(null)
  useEffect(() => {
    const m = result && [...result.mine, ...result.review, ...result.following].find((r) => r.url === openUrl)
    if (!m || handled.current === openUrl) return
    handled.current = m.url
    setLast(null)
    setTab('mrs')
    setMaking(null)
    setOpened(m.url)
  }, [result, openUrl])
  const listOf = (url: string): MrListName | undefined => (['mine', 'review', 'following'] as const).find((l) => result?.[l].some((r) => r.url === url))
  // M108: every forge answered and none of them has the one asked for.
  const gone = !opened && !!openUrl && handled.current !== openUrl && !loading && result?.errors.length === 0 && result.connected.length > 0 && !listOf(openUrl)
  const titles: Record<GroupId, string> = { you: t('Your turn@@mr'), others: t('Waiting for others'), ready: t('Ready to merge'), following: t('Following') }
  const openList = opened ? listOf(opened) : undefined
  const openRow = opened && openList ? result![openList].find((r) => r.url === opened) : undefined
  const levelOf = (m: MrItem) => criticalityOf(known[m.url])
  // M117: opened from outside the list, one of the forge out of sight still has its place.
  const openForge = openRow?.forge
  useEffect(() => {
    if (openForge && chosen !== 'all' && openForge !== chosen) setPicked({ forge: 'all', pressed: false })
  }, [openForge, chosen])
  const groups = result
    ? groupsOf({ ...result, mine: inSight(result.mine), review: inSight(result.review), following: inSight(result.following) }, known).map((g) => {
        const shown = g.rows.filter((m) => g.id === 'following' || !serious || isSerious(levelOf(m)))
        return { ...g, shown, hidden: g.rows.length - shown.length }
      })
    : []
  // M43, M70: as they are on screen; the open one stays in its place even when the filter hides it.
  const order = [...new Set(groups.flatMap((g) => g.rows.filter((m) => g.shown.includes(m) || m.url === opened).map((m) => m.url)))]
  // M73: the ones with no score that nobody is scoring, as they are on screen.
  const unscored = groups.flatMap((g) => (g.id === 'following' ? [] : g.shown)).filter((m) => !known[m.url] && ['none', 'error'].includes(scores[m.url]?.state ?? 'none'))
  const at = opened ? order.indexOf(opened) : -1
  stepRef.current = (d) => (at >= 0 ? order[at + d] : undefined)
  const onBranches = !opened && tab === 'branches'
  // The arrows of a tab list: the other one, selected and focused.
  const tabKeys = (e: KeyboardEvent<HTMLElement>): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    setTab(tab === 'mrs' ? 'branches' : 'mrs')
    e.currentTarget.querySelector<HTMLElement>('[aria-selected="false"]')!.focus()
  }
  return (
    <section className={`tasks-screen mr-screen${opened ? ' open' : ''}`} data-tour="mr">
      <ScreenHeader title={t('MR')} lead={opened || making ? undefined : t('Your open MRs, the ones you have to review and those in the projects you follow on GitHub and GitLab.')}>
        {/* M7: with no forge there is nothing to refresh, as in Tasks. */}
        {making ? null : onBranches ? (
          <button className="refresh" onClick={branches.refresh} disabled={branches.loading}>
            {branches.loading ? t('Updating…') : t('Refresh')}
          </button>
        ) : (
          !(result && result.connected.length === 0) && (
            <button className="refresh" onClick={() => void refresh()} disabled={loading}>
              {loading ? t('Updating…') : t('Refresh')}
            </button>
          )
        )}
      </ScreenHeader>
      {merged && (
        <p className="f-note mr-merged" role="status">
          {t('Merged: {title}', { title: merged.title })}
        </p>
      )}
      {merged?.list && (
        <Problem what={merged.list.error} cant={t('I cannot show you your MRs up to date.')} fix={fixLabel(t, merged.list.fix)} onFix={merged.list.fix === 'settings' ? openSettings : () => void refresh()} detail={merged.list.detail} />
      )}
      {result?.errors.map((e) => (
        <Problem
          key={e.forge}
          what={e.error}
          cant={t("I can't show you your {forge} MRs.", { forge: NAME[e.forge] })}
          fix={fixLabel(t, e.fix)}
          onFix={e.fix === 'settings' ? openSettings : () => void refresh()}
          detail={e.detail}
        />
      ))}
      {gone && (
        <p className="f-note mr-merged" role="status">
          {t('This MR is no longer in the list')}
        </p>
      )}
      {opened && created?.created === opened && created.missing.length > 0 && (
        <p className="f-note mr-merged" role="status">
          {createdText(t, created.missing)}
        </p>
      )}
      {!opened && !making && (
        <div className="mr-tabs mr-views" role="tablist" onKeyDown={tabKeys}>
          {(['mrs', 'branches'] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              {id === 'mrs' ? t('MR') : t('Branches')}
            </button>
          ))}
        </div>
      )}
      <div className={opened ? 'mr-layout' : undefined}>
      {opened ? null : making ? (
        <NewMr
          key={making}
          id={making}
          onBack={() => (setLeft(making), setCreated(null), setMaking(null))}
          onCreated={(r) => {
            setCreated(r)
            void refresh()
          }}
        />
      ) : onBranches ? (
        <Branches b={branches} lists={result} onMr={go} onNew={setMaking} />
      ) : !result && broken !== null ? (
        <Problem what={t('Atril could not read your MRs.')} cant={t('I cannot show you your MRs up to date.')} fix={t('Check again')} onFix={() => void refresh()} detail={broken} />
      ) : !result ? (
        <div className="empty">{t('Loading your MRs…')}</div>
      ) : result.connected.length === 0 ? (
        <Blank
          icon="mr"
          title={t('Your reviews, without leaving Atril')}
          example={[
            { title: t('Delivery date skips the holidays'), sub: `shop-web · ${t('3 threads waiting for you')}`, tag: { text: levelName(t).high, tone: 'crit high' } },
            { title: t('New filter by brand'), sub: `shop-web · ${t('CI is failing')}`, tag: { text: levelName(t).medium, tone: 'crit medium' } },
            { title: t('Retry the charge when the bank does not answer'), sub: `shop-web · ${t('Ready to approve')}`, tag: { text: levelName(t).low, tone: 'crit low' } }
          ]}
        >
          <p>{t('You will see which ones are your turn, how risky each MR is and the comments waiting for a reply.')}</p>
          {(['github', 'gitlab'] as const).map((id) => (
            <button key={id} type="button" className={id === 'github' ? 'btn p' : 'btn'} onClick={() => (openConnection ?? openSettings)(id)}>
              {id === 'github' ? t('Connect GitHub') : t('Connect GitLab')}
            </button>
          ))}
        </Blank>
      ) : (
        <>
        <div className="mr-forges">
          <ForgeTabs
            connected={result.connected}
            failed={result.errors.map((e) => e.forge)}
            rows={[...result.mine, ...result.review, ...result.following]}
            chosen={chosen}
            onChoose={(forge) => setPicked({ forge, pressed: true })}
            onConnect={openConnection ?? openSettings}
          />
          {picked?.pressed && chosen !== kept && (
            <button
              type="button"
              className="linklike"
              onClick={(e) => {
                // It goes once pressed, and would take the focus with it.
                e.currentTarget.parentElement!.querySelector<HTMLElement>('[aria-pressed="true"]')!.focus()
                setMrForge(chosen === 'all' ? undefined : chosen)
              }}
            >
              {t('Always open on {name}', { name: chosen === 'all' ? t('All@@mr') : NAME[chosen] })}
            </button>
          )}
        </div>
        <div className="mr-tools">
          <button type="button" className="btn" aria-pressed={serious} onClick={() => setSerious(!serious)}>
            {t('Only high and critical')}
          </button>
          {unscored.length > 0 && (
            <>
              <button type="button" className="btn" onClick={() => unscored.forEach((m) => score(m.url))}>
                {unscored.length === 1 ? t('Score the one left') : t('Score the {n} left', { n: unscored.length })}
              </button>
              <span className="f-note">{t('It uses your Claude plan')}</span>
            </>
          )}
        </div>
        {groups.filter((g) => g.id !== 'following' || g.rows.length > 0).map(({ id, rows, shown, hidden }) => (
          <FoldSection key={id} id={`mr-${id}`} title={titles[id]} count={rows.length} className="tgroup">
            {/* M6: while a forge failed, an empty section may just be the missing part. */}
            {rows.length === 0 && !result.errors.some((e) => chosen === 'all' || e.forge === chosen) && <p className="f-note">{t('Nothing here.')}</p>}
            {shown.map((m) => (
              <div key={m.url} className="mr-line">
                <Row m={m} list={listOf(m.url)!} forge={chosen === 'all' && result.connected.length > 1 ? NAME[m.forge] : undefined} level={levelOf(m)} current={last === m.url} onOpen={() => go(m.url)} />
                {/* M12: never «Sigo». */}
                {id !== 'following' && (
                  <ScoreCell m={m} state={scores[m.url] ?? { state: 'none' }} onScore={() => score(m.url)} onView={() => go(m.url)} tour={!openRow} />
                )}
              </div>
            ))}
            {hidden > 0 && <p className="f-note">{t('{n} more, less critical', { n: hidden })}</p>}
          </FoldSection>
        ))}
        {[...new Set(Object.values(result.more).flat())].filter((f) => chosen === 'all' || f === chosen).map((f) => (
          <p key={f} className="f-note">
            {t('There are more: open them on {forge}', { forge: NAME[f] })}
          </p>
        ))}
        </>
      )}
      {opened &&
        (openRow && openList ? (
          <MrPage key={opened} m={openRow} list={openList} pos={at >= 0 ? { i: at + 1, n: order.length } : undefined} score={scores[openRow.url] ?? { state: 'none' }} known={known[openRow.url]} onScore={() => score(openRow.url)} onLeave={() => go(null)}
            onMerged={(r) => {
              // M42: back to the inbox; main listed again, so the window reads that listing unless it failed.
              dirty.current = false
              setLast(opened)
              setOpened(null)
              setMerged({ title: openRow.title, ...(r.list && { list: r.list }) })
              if (!r.list) void refresh()
            }}
            onRelist={() => void refresh()}
            dirty={dirty}
            escape={escape}
          />
        ) : (
          result && (
            <section className="mr-page" aria-label={t('MR')}>
              <button type="button" className="back" onClick={() => go(null)}>
                {t('‹ Your MRs')}
              </button>
              {/* M51, W52: main only opens what its latest listing holds. */}
              <Problem what={t('This MR is no longer in the list')} cant={t("I cannot show you this MR's code.")} fix={t('Check again')} onFix={() => void refresh()} detail="" />
            </section>
          )
        ))}
      </div>
    </section>
  )
}

/** M15: «En cola», «Puntuando…», the chips or the error. */
/** `tour`: the rows carry the «Puntuar y revisar» step while no page (and its «Revisar ▾») is open. */
function ScoreCell({ m, state, onScore, onView, tour }: { m: MrItem; state: MrScoreState; onScore: () => void; onView: () => void; tour: boolean }) {
  const t = useT()
  if (state.state === 'queued') return <span className="mr-score f-note">{t('Queued')}</span>
  if (state.state === 'running') return <span className="mr-score f-note">{t('Scoring…')}</span>
  if (state.state === 'done') {
    const { metrics, ai } = state.score
    const stale = isStale(m, state.score)
    return (
      <span className="mr-score">
        <button type="button" className="tag mr-chips" title={t('View the score')} onClick={onView}>
          {`${metrics.size} · D${ai.difficulty} · R${ai.risk}`}
        </button>
        {stale && (
          <>
            <span className="f-note">{t('From an earlier commit')}</span>
            <button type="button" className="linklike" onClick={onScore}>
              {t('Score again')}
            </button>
          </>
        )}
      </span>
    )
  }
  return (
    <span className="mr-score" data-tour={tour ? 'mr-tools' : undefined}>
      {state.state === 'error' && <span className="mr-score-error">{state.text}</span>}
      <button type="button" className="linklike" onClick={onScore}>
        {t('Score')}
      </button>
    </span>
  )
}

function Row({ m, list, forge, level, current, onOpen }: { m: MrItem; list: MrListName; forge?: string; level: Level | undefined; current?: boolean; onOpen: () => void }) {
  const t = useT()
  const ci: Record<CiState, string> = { pass: t('Passing'), fail: t('Failing'), running: t('In progress'), none: t('No CI') }
  const files = m.files === undefined ? '—' : t('{n} files', { n: m.files })
  const size = m.added !== undefined && m.removed !== undefined ? `+${m.added} −${m.removed} · ${files}` : files
  return (
    <button className="mr-row" aria-current={current ? 'true' : undefined} onClick={onOpen}>
      <span className="mr-what">
        <span className="s" title={m.title}>
          {m.title}
        </span>
        <small>{[forge, list === 'mine' ? t('Yours') : list === 'review' ? t('{author} asks you to review it', { author: m.author }) : t('By {author}', { author: m.author }), m.project, m.branch].filter(Boolean).join(' · ')}</small>
      </span>
      {list !== 'following' && <Criticality level={level} />}
      {!!m.waiting && <span className="tag your-turn">{t('{n} unanswered', { n: m.waiting })}</span>}
      {m.conflict && <span className="tag conflict">{t('In conflict')}</span>}
      <span className={`tag ci-${m.ci ?? 'unknown'}`}>{m.ci ? ci[m.ci] : '—'}</span>
      <span className="size">{size}</span>
      <span className="age">{ago(t, Date.parse(m.updatedAt) / 1000, Date.now())}</span>
    </button>
  )
}
