import { useCallback, useContext, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { ForgeId, MrActResult, MrChangeRef, MrDraft, MrItem, MrListName, MrMergeResult, MrPage as PageData, MrPageFile, MrScore, MrScoreState, MrThread, MrThreads, MrWork, NetFix } from '../../preload/api'
import { Problem, fixLabel } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { useT, useUi } from '../ui'
import { Checks, Commits } from './Checks'
import { CodeView, place } from './CodeView'
import { Criticality, levelName } from './Criticality'
import { criticalityOf } from './groups'
import { Draft, LensDrafts, useDrafts } from './LensDrafts'
import { LineBox } from './LineBox'
import { Confirm, type Question } from './Confirm'
import { bodyOf, digest, pickOf, taken, type Pick } from './range'
import { ReviewMenu, type Level } from './ReviewMenu'
import { SideCards } from './SideCards'
import { Talk } from './Talk'
import type { OnReact } from './Reactions'
import { Box, Thread, type BoxActions, type ReplyState } from './Thread'

const NAME: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }

type Tab = 'talk' | 'code' | 'commits' | 'checks'
type Loaded = PageData | { rejected: true }
/** M65: the box at the end of the conversation, among the threads' boxes. */
const NEW = 'new'
/** M75: the box under the lines pointed at. */
const LINE = 'line'
/** What was added to a box, a quote, since `sent` left it. */
const since = (now: string, sent: string): string => (now.startsWith(sent.trimEnd()) ? now.slice(sent.trimEnd().length).trimStart() : '')

/**
 * M43: one MR as a page across the screen: its line, title and header, Código and Conversación, and the side cards.
 * `pos`: its place in the inbox's order (M52), while listed.
 * `dirty` tells the screen a reply box holds text; `escape` closes the page's own top layer and says whether it did.
 */
export function MrPage({ m, list, pos, score, known, onScore, onLeave, onMerged, onRelist, dirty, escape }: { m: MrItem; list: MrListName; pos?: { i: number; n: number } | undefined; score: MrScoreState; known: MrScore | undefined; onScore: () => void; onLeave: () => void; onMerged: (r: Extract<MrMergeResult, { merged: true }>) => void; onRelist: () => void; dirty: MutableRefObject<boolean>; escape: MutableRefObject<(() => boolean) | null> }) {
  const t = useT()
  const { openSettings, openRepos = openSettings, openWorkspace } = useContext(NavigationContext)
  const [work, setWork] = useState<MrWork | null>(null)
  const [opening, setOpening] = useState(false)
  const [workError, setWorkError] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const closeMenu = useRef<(() => void) | null>(null)
  const [asking, setAsking] = useState<(Question & { run: () => Promise<void> }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<{ r: Exclude<MrMergeResult, { merged: true }>; cant: string; again: () => void } | null>(null)
  const [approved, setApproved] = useState(false)
  const [data, setData] = useState<Loaded | null>(null)
  const [threads, setThreads] = useState<MrThreads | null>(null)
  const [tab, setTab] = useState<Tab>('talk')
  const [openOnly, setOpenOnly] = useState(false)
  const [replies, setReplies] = useState<Record<string, ReplyState>>({})
  const [pointed, setPick] = useState<Pick | null>(null)
  const [told, setTold] = useState<{ file: MrPageFile; i: number; text: string } | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closeLine = useRef<() => boolean>(() => false)
  const { ui, setSeen } = useUi()
  const lens = useDrafts(m)
  const heading = useRef<HTMLHeadingElement>(null)
  // M107: it is mounted each time an MR is opened, however it was.
  useEffect(() => {
    const held = document.activeElement
    // What is hidden, as the work that was just left, holds nothing.
    if (held?.closest('[hidden]') || !held?.closest('[role$="dialog"], input, textarea, select, [contenteditable]')) heading.current!.focus()
  }, [])

  const load = useCallback(() => {
    setData(null)
    return window.atril.mr.page(m.url).then(
      (d) => d,
      (): Loaded => ({ rejected: true })
    )
  }, [m.url])

  useEffect(() => {
    let live = true
    setTab('talk')
    setOpenOnly(false)
    setReplies({})
    void load().then((d) => live && setData(d))
    void window.atril.mr.threads(m.url).then((d) => live && setThreads(d))
    void window.atril.mr.workFor(m.url).then((w) => live && setWork(w))
    // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr-lens photographs the Código tab.
    void window.atril.snapshotView().then((v) => live && v === 'mr-lens' && setTab('code'))
    return () => {
      live = false
    }
  }, [m.url, load])

  useEffect(() => {
    dirty.current = Object.values(replies).some((r) => r.text.trim())
  }, [replies, dirty])
  useEffect(() => {
    // M43: the menu is the top layer while open; then the box on a line (M75).
    escape.current = () => {
      if (!closeMenu.current) return closeLine.current()
      closeMenu.current()
      return true
    }
    return () => {
      escape.current = null
    }
  }, [escape])

  const reply = (id: string): ReplyState => replies[id] ?? { text: '' }
  const patch = (id: string, p: Partial<ReplyState>): void => setReplies((r) => ({ ...r, [id]: { ...(r[id] ?? { text: '' }), ...p } }))
  const failure = (): { error: string } => ({ error: t('Atril could not do it. Try again.') })
  const send = async (id: string): Promise<void> => {
    const body = reply(id).text
    if (!body.trim()) return
    // M21: a click is a discrete event, so React disables Enviar before a second click lands.
    patch(id, { sending: true })
    const to = id === NEW ? 'general' : id
    const r = await window.atril.mr.reply(m.url, to, body).catch(failure)
    if ('error' in r) return patch(id, { sending: false, error: r.error })
    setReplies((all) => ({ ...all, [id]: { text: since(all[id]!.text, body) } }))
    // M65: it shows, whatever was filtered.
    if (id === NEW) setOpenOnly(false)
    if (!threads || 'error' in threads) return void window.atril.mr.threads(m.url).then(setThreads)
    // The reply is yours: the last word is no longer someone else's.
    setThreads((d) => {
      if (!d || 'error' in d) return d
      if (!d.threads.some((x) => x.id === to)) return { ...d, threads: [...d.threads, { id: to, forge: m.forge, comments: [r.comment], yourTurn: false }] }
      return { ...d, threads: d.threads.map((x) => (x.id === to ? { ...x, comments: [...x.comments, r.comment], yourTurn: false } : x)) }
    })
  }
  // M64: Claude writes in the box; what was typed is its hint, and one press away.
  const suggest = async (id: string): Promise<void> => {
    const { text, written, mine: before } = reply(id)
    // Asked again over its own words, the hint is still the person's.
    const mine = text === written ? (before ?? '') : text
    patch(id, { writing: true, error: '' })
    const r = await window.atril.mr.suggest(m.url, id, mine).catch(failure)
    if ('error' in r) return patch(id, { writing: false, error: r.error })
    setReplies((all) => {
      const more = since(all[id]!.text, text)
      return { ...all, [id]: { ...all[id]!, writing: false, text: more ? `${r.text}\n\n${more}` : r.text, written: r.text, ...(mine.trim() && { mine }) } }
    })
  }
  const resolve = async (id: string, resolved: boolean): Promise<void> => {
    patch(id, { sending: true, error: '' })
    const r = await window.atril.mr.resolve(m.url, id, resolved).catch(failure)
    patch(id, { sending: false, ...('error' in r && { error: r.error }) })
    if ('resolved' in r) setThreads((d) => (d && 'threads' in d ? { ...d, threads: d.threads.map((x) => (x.id === id ? { ...x, resolved: r.resolved } : x)) } : d))
  }
  // M106: what main answers is what shows, in every tab.
  const sent = useRef(new Map<string, ReturnType<OnReact>>())
  const react: OnReact = async (id, emoji, on) => {
    // Another tab draws the comment again, without what it was waiting for.
    const going = sent.current.get(id)
    if (going) return going
    const asked = window.atril.mr.react(m.url, id, emoji, on).catch(failure)
    sent.current.set(id, asked)
    const r = await asked
    sent.current.delete(id)
    if ('reactions' in r) setThreads((d) => (d && 'threads' in d ? { ...d, threads: d.threads.map((x) => ({ ...x, comments: x.comments.map((c) => (c.id === id ? { ...c, reactions: r.reactions } : c)) })) } : d))
    return r
  }
  const fix = async (id: string): Promise<void> => {
    patch(id, { sending: true, error: '', sentTo: '', alone: false })
    const r = await window.atril.mr.fixThread(m.url, id).catch(failure)
    patch(id, { sending: false, ...('sent' in r ? { sentTo: r.sent } : { error: r.error, alone: 'none' in r }) })
  }
  const read = data && 'files' in data ? data : undefined
  const files = read?.files ?? []
  const head = read?.head
  const line = reply(LINE)
  // The code read again may be other code: what was pointed at is let go, and only that.
  const pick = pointed && files.includes(pointed.file) ? pointed : null
  const lines = pick && taken(pick)
  // M75: closed, the focus goes back to its line; words in it are asked about first.
  closeLine.current = () => {
    if (!pick || tab !== 'code') return false
    if (line.sending || (line.text.trim() && !window.confirm(t('You have an unsent reply. Leave and discard it?')))) return true
    setPick(null)
    patch(LINE, { text: '', error: '' })
    opener.current!.focus()
    return true
  }
  const point = (f: MrPageFile, i: number, more: boolean, el: HTMLElement): void => {
    if (line.sending) return
    opener.current = el
    setTold(null)
    setPick(pickOf(f, i, more ? pick : null))
    patch(LINE, { error: '', alone: false, focus: (line.focus ?? 0) + 1 })
  }
  const said = (text: string | null): void => {
    setPick(null)
    setReplies((all) => ({ ...all, [LINE]: { text: '' } }))
    setTold(text ? { file: pick!.file, i: pick!.b, text } : null)
  }
  // M76: the forge says where the comment sits, so the threads are read again.
  const comment = async (): Promise<void> => {
    patch(LINE, { sending: true, error: '', alone: false })
    const { old, to } = lines!
    const r = await window.atril.mr.commentLine(m.url, { head: head!, file: pick!.file.path, oldFile: pick!.file.oldPath, line: to, ...(old && { old }), body: bodyOf(lines!, line.text) }).catch(failure)
    if ('error' in r) return patch(LINE, { sending: false, error: r.error })
    const now = await window.atril.mr.threads(m.url).catch(failure)
    if ('threads' in now) setThreads(now)
    said('threads' in now ? null : t('Posted. You will see it here when you open the MR again.'))
  }
  // M77: nothing reaches the forge.
  const ask = async (): Promise<void> => {
    patch(LINE, { sending: true, error: '' })
    const { from, to, code } = lines!
    const r = await window.atril.mr.fixLines(m.url, { file: pick!.file.path, from, to, code, words: line.text }).catch(failure)
    if ('error' in r) return patch(LINE, { sending: false, error: r.error, alone: 'none' in r })
    said(t('Sent to {branch}', { branch: r.sent }))
  }
  const box = (id: string): BoxActions => ({
    onType: (text) => patch(id, { text }),
    onSend: () => void send(id),
    onSuggest: () => void suggest(id),
    onMine: () => setReplies((all) => ({ ...all, [id]: { text: all[id]!.mine!, open: true } }))
  })
  // The boxes of the other tab are drawn again: none of them takes the focus.
  const show = (to: Tab): void => {
    setReplies((all) => Object.fromEntries(Object.entries(all).map(([id, r]) => [id, { ...r, focus: 0 }])))
    setTab(to)
  }
  // M65: a quote goes to the box at the end, under what is there.
  const quote = (body: string): void => {
    const { text: was, focus = 0 } = reply(NEW)
    show('talk')
    patch(NEW, { text: `${was.trim() ? `${was.trimEnd()}\n\n` : ''}${body.trim().replace(/^/gm, '> ')}\n\n`, focus: focus + 1 })
  }

  const retry = (): void => void load().then(setData)

  // M42: once, confirmed; a refusal or a failure stays on the page with its own button.
  const merge = async (): Promise<void> => {
    const r = await window.atril.mr.merge(m.url, true).catch((): MrMergeResult => ({ error: t('Atril could not merge this MR.'), fix: 'retry' }))
    if ('merged' in r) return onMerged(r)
    setRefusal({ r, cant: t('The MR is still not merged.'), again: onRelist })
  }
  const yes = async (): Promise<void> => {
    setBusy(true)
    await asking!.run()
    setBusy(false)
    setAsking(null)
  }
  const unable = (): MrActResult => ({ ...failure(), fix: 'retry' })
  // The page stays while it is read again: only what comes back takes the place of what is there.
  const again = async (relist: boolean): Promise<void> => {
    if (relist) onRelist()
    const [d, now] = await Promise.all([window.atril.mr.page(m.url).catch(() => null), window.atril.mr.threads(m.url).catch(() => null)])
    if (d) setData(d)
    if (now) setThreads(now)
  }
  // M79: what is applied is worked out in main; from here goes which one, and the head on screen.
  const apply = async (thread: string, change: Omit<MrChangeRef, 'thread' | 'head'>): Promise<void> => {
    patch(thread, { applied: '', refused: undefined })
    const r = await window.atril.mr.applyChange(m.url, { thread, ...change, head: head! }, true).catch(unable)
    if ('error' in r) return patch(thread, { refused: r })
    patch(thread, { applied: m.branch ?? '' })
    void again(true)
  }
  // M81: the listing stays, or the MR would leave from under the person.
  const approve = async (): Promise<void> => {
    setRefusal(null)
    const r = await window.atril.mr.approve(m.url, head!, true).catch(unable)
    if ('error' in r) return setRefusal({ r, cant: t('The MR is still without your approval.'), again: () => void again(true) })
    setApproved(true)
    void again(false)
  }
  const fixRefusal = (r: { fix: NetFix }, retried: () => void): void => (r.fix === 'forge' ? void window.atril.mr.open(m.url) : r.fix === 'settings' ? openSettings() : retried())

  // M34, M35: open the MR in Atril, ending on Trabajo with that workspace; an error stays on the page.
  const openWork = async (): Promise<void> => {
    setOpening(true)
    const r = await window.atril.mr.openWork(m.url)
    setOpening(false)
    if ('error' in r) return setWorkError(r.error)
    setWorkError(null)
    openWorkspace?.(r.workspace.id)
  }
  const mine = list === 'mine'
  const reviewed = lens.data?.head !== undefined
  const levels: Level[] = [
    ...(list !== 'following'
      ? [
          { label: t('Score'), sub: t('score and risk with their reasons'), run: onScore },
          {
            label: lens.data?.stale ? t('Comment again') : t('Comment'),
            sub: t('drafts per lens, on their line'),
            ...(reviewed && !lens.data?.stale && { disabled: t('Already commented on this commit') }),
            run: () => {
              // Its drafts sit on their lines.
              setTab('code')
              void lens.review()
            }
          }
        ]
      : []),
    ...(work?.kind === 'review' ? [{ label: t('In depth'), sub: t('in your repo, with its tests'), run: () => void openWork() }] : []),
    ...(work?.kind === 'existing' && !mine ? [{ label: t('Go to the review'), sub: t('in your repo, with its tests'), run: () => openWorkspace?.(work.workspaceId) }] : [])
  ]
  // M45: with a score and a review both pending, the review's.
  const status = lens.reviewing ? t('Reviewing…') : score.state === 'queued' ? t('Queued') : score.state === 'running' ? t('Scoring…') : ''
  const failed = data && ('rejected' in data ? { error: t('Atril could not open this MR.'), detail: '', fix: 'retry' as const } : 'error' in data ? data : null)
  const seen = ui?.seen?.[m.url] ?? {}
  const got = threads && 'threads' in threads ? threads : undefined
  const all = got?.threads ?? []
  const placed = place(files, all, lens.data?.drafts ?? [])
  const gone = new Set(placed.talk.filter((x) => x.gone).map((x) => x.th.id))
  const yours = all.filter((x) => x.yourTurn).length
  const thread = (th: MrThread, onLine?: boolean) => (
    <Thread
      key={th.id}
      th={th}
      author={m.author}
      note={gone.has(th.id) ? t('That line is no longer in the diff') : undefined}
      file={files.find((f) => f.path === th.file || f.oldPath === th.file)}
      forge={NAME[m.forge]}
      onLine={!!onLine}
      state={reply(th.id)}
      on={{
        ...box(th.id),
        onOpen: () => patch(th.id, { open: true, focus: 1 }),
        onResolve: (resolved) => void resolve(th.id, resolved),
        onFix: mine && th.file ? () => void fix(th.id) : undefined,
        onWork: work?.kind === 'continue' ? () => void openWork() : undefined,
        onQuote: quote,
        onReact: react,
        onApply:
          mine && head
            ? (comment, nth, change) => setAsking({ title: t('Apply this change in {branch}?', { branch: m.branch ?? '' }), sub: t('A commit goes up in your name.'), yes: t('Apply'), run: () => apply(th.id, { comment, nth, change }) })
            : undefined,
        onRefused: () => {
          const { refused } = reply(th.id)
          patch(th.id, { refused: undefined })
          fixRefusal(refused!, () => void again(true))
        }
      }}
    />
  )
  const draft = (d: MrDraft) => (
    <div key={d.id} className="mr-onl">
      <Draft d={d} s={lens} />
    </div>
  )
  const level = criticalityOf(known)
  const whose = list === 'mine' ? t('Yours') : t('By {author}', { author: m.author })
  const branch = m.branch ? ` · ${m.branch}${m.target ? ` → ${m.target}` : ''}` : ''

  return (
    <>
      <section className="mr-page" aria-labelledby="mr-page-title">
        <div className="mr-crumb">
          <button type="button" className="back" onClick={onLeave}>
            {t('‹ Your MRs')}
          </button>
          {pos && <span className="mr-pos">{t('{i} of {n} · J/K', pos)}</span>}
        </div>
        <div className="sub">{`${NAME[m.forge]} · ${m.project} · ${whose}${branch}`}</div>
        <div className="mr-page-title">
          <h2 id="mr-page-title" ref={heading} tabIndex={-1}>
            {m.title}
          </h2>
          {level && <Criticality level={level} />}
          <div className="mr-page-head">
            {work?.kind === 'continue' && (
              <button type="button" className="btn" disabled={opening} onClick={() => void openWork()}>
                {t('Continue in Atril')}
              </button>
            )}
            {work?.kind === 'existing' && mine && (
              <button type="button" className="btn" onClick={() => openWorkspace?.(work.workspaceId)}>
                {t('Go to the work')}
              </button>
            )}
            <ReviewMenu levels={levels} status={status} open={menu} setOpen={setMenu} close={closeMenu} />
            {list === 'review' && head && (approved || read!.approved ? (
              <span className="tag ok">{t('Approved@@mr')}</span>
            ) : (
              <button type="button" className="btn" onClick={() => setAsking({ title: t('Approve «{title}»?', { title: m.title }), sub: t('Everybody will see it.'), yes: t('Approve'), run: approve })}>
                {t('Approve')}
              </button>
            ))}
            {mine && m.mergeable && !m.conflict && (
              <button type="button" className="btn" onClick={() => setAsking({ title: t('Merge «{title}» into {target}?', { title: m.title, target: m.target ?? '' }), yes: t('Merge'), run: merge })}>
                {t('Merge')}
              </button>
            )}
            <button type="button" className="btn" onClick={() => void window.atril.mr.open(m.url)}>
              {t('Open in {forge} ↗', { forge: NAME[m.forge] })}
            </button>
          </div>
        </div>
        {level && known && (
          <p className="mr-why">
            <b>{t('Why it is {level}', { level: levelName(t)[level].toLowerCase() })}</b> {known.ai.why}
          </p>
        )}
        {m.conflict && m.target && <div className="sub mr-conflict">{t('In conflict with {target}', { target: m.target })}</div>}
        {work?.kind === 'none' && (
          <p className="f-note mr-none">
            {work.reason}{' '}
            <button type="button" className="linklike" onClick={openRepos}>
              {t('Settings → Repos')}
            </button>
          </p>
        )}
        {refusal && (
          <Problem
            what={refusal.r.error}
            cant={refusal.cant}
            fix={fixLabel(t, refusal.r.fix, NAME[m.forge])}
            onFix={() => fixRefusal(refusal.r, refusal.again)}
            detail={refusal.r.detail ?? ''}
          />
        )}
        {workError && (
          <p className="mr-score-error" role="alert">
            {workError}
          </p>
        )}
        <div className="mr-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'talk'} className={tab === 'talk' ? 'on' : ''} onClick={() => show('talk')}>
            {`${t('Conversation')} ${all.reduce((n, th) => n + th.comments.length, 0)}${yours > 0 ? ` · ${t('your turn {n}', { n: yours })}` : ''}`}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'code'} className={tab === 'code' ? 'on' : ''} onClick={() => show('code')}>
            {`${t('Code')} ${files.length}`}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'commits'} className={tab === 'commits' ? 'on' : ''} onClick={() => show('commits')}>
            {t('Commits')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'checks'} className={tab === 'checks' ? 'on' : ''} onClick={() => show('checks')}>
            {t('Checks@@mr')}
          </button>
        </div>
        {failed && (
          <Problem
            what={failed.error}
            cant={t("I cannot show you this MR's code.")}
            fix={fixLabel(t, failed.fix ?? 'retry')}
            onFix={failed.fix === 'settings' ? openSettings : retry}
            {...(failed.fix && failed.fix !== 'retry' && { alt: t('Check again'), onAlt: retry })}
            detail={failed.detail ?? ''}
          />
        )}
        {tab === 'commits' ? (
          <Commits key={m.url} m={m} />
        ) : tab === 'checks' ? (
          <Checks key={m.url} m={m} />
        ) : tab === 'code' ? (
          <div role="tabpanel" className="mr-pane">
            <LensDrafts s={lens} drafts={placed.top} />
            {data === null && <div className="empty">{t('Loading the code…')}</div>}
            {data && 'cut' in data && data.cut && <p className="f-note">{t('Too large to show here: open it in {forge}', { forge: NAME[m.forge] })}</p>}
            {files.length > 0 && !lines && !line.sending && line.text.trim() && (
              <p className="f-note" role="status">
                {t('The code has been read again: point at the line once more. Your words are still there.')}
              </p>
            )}
            <CodeView forge={m.forge} files={files} placed={placed} thread={thread} draft={draft}
              on={{
                onPick: head ? point : undefined,
                pick,
                box: lines && (
                  <LineBox
                    at={lines.at}
                    state={line}
                    onType={(text) => patch(LINE, { text })}
                    onSend={() => void comment()}
                    onFix={mine ? () => void ask() : undefined}
                    onWork={work?.kind === 'continue' ? () => void openWork() : undefined}
                    onClose={() => void closeLine.current()}
                  />
                ),
                told,
                seen: (f) => seen[f.path] === digest(f),
                onSeen: (f, yes) => setSeen(m.url, { ...Object.fromEntries(Object.entries(seen).filter(([p]) => p !== f.path)), ...(yes && { [f.path]: digest(f) }) })
              }}
            />
          </div>
        ) : (
          <div role="tabpanel" className="mr-pane">
            {threads && 'error' in threads && (
              <p className="notice" role="alert">
                {threads.error}
              </p>
            )}
            {threads && 'threads' in threads && threads.more && <p className="f-note">{t('There are more on {forge}: “Your turn to reply” may be incomplete', { forge: NAME[m.forge] })}</p>}
            <Talk m={m} about={data && 'files' in data ? data.about : undefined} threads={all} events={got?.events ?? []} cut={got?.eventsCut && t('More has happened on {forge} than fits here', { forge: NAME[m.forge] })} thread={thread} openOnly={openOnly} setOpenOnly={setOpenOnly} onQuote={quote} onReact={react}>
              {threads && 'threads' in threads && all.length === 0 && placed.talkDrafts.length === 0 && <p className="f-note">{t('No comments.')}</p>}
              {placed.talkDrafts.map(draft)}
              <section className="mr-new" aria-label={t('Write a comment')}>
                <Box label={t('Write a comment')} send={t('Comment')} write={t('Let the AI write it')} state={reply(NEW)} on={box(NEW)} />
                {reply(NEW).error && (
                  <p className="mr-score-error" role="alert">
                    {reply(NEW).error}
                  </p>
                )}
              </section>
            </Talk>
          </div>
        )}
      </section>
      {asking && <Confirm {...asking} busy={busy} onYes={() => void yes()} onNo={() => setAsking(null)} />}
      <SideCards m={m} list={list} score={score} onScore={onScore} page={data && !('rejected' in data) ? data : null} threads={all} onRetry={retry} />
    </>
  )
}
