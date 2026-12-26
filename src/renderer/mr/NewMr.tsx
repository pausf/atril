import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ForgeId, NewMrPerson, NewMrRefusal, NewMrResult, NewMrStart } from '../../preload/api'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'
import { Confirm } from './Confirm'

const NAME: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }
const TYPING_MS = 250

interface Words {
  title: string
  body: string
}
interface Draft extends Words {
  draft: boolean
  reviewers: NewMrPerson[]
  /** M91: what both boxes held before Claude wrote. */
  mine?: Words
}
/** M89: what was written for each work, while Atril is open and until its MR is created. */
const drafts = new Map<string, Draft>()

export type Created = Extract<NewMrResult, { created: string }>

/** M89–M94: the page that makes an MR from the branch of a work. */
export function NewMr({ id, onBack, onCreated }: { id: string; onBack: () => void; onCreated: (r: Created) => void }) {
  const t = useT()
  const { openSettings } = useContext(NavigationContext)
  const [start, setStart] = useState<NewMrStart | NewMrRefusal | null>(null)
  const [draft, setDraft] = useState<Draft | undefined>(() => drafts.get(id))
  const [doing, setDoing] = useState<'write' | 'create' | null>(null)
  const [asking, setAsking] = useState(false)
  const [refused, setRefused] = useState<(NewMrRefusal & { pushed?: true }) | null>(null)
  const [done, setDone] = useState<Created | { already: string } | null>(null)
  const here = useRef(true)
  const first = useRef<HTMLInputElement>(null)

  const failure = useCallback((e: unknown): NewMrRefusal => ({ error: t('It could not be done.'), detail: rejection(e) }), [t])
  const read = useCallback(() => {
    setRefused(null)
    setStart(null)
    void window.atril.mr.newStart(id).catch(failure).then((s) => here.current && setStart(s))
  }, [id, failure])
  useEffect(() => {
    here.current = true
    read()
    return () => void (here.current = false)
  }, [read])
  const ready = start && 'head' in start ? start : null
  useEffect(() => first.current?.focus(), [ready])

  const now: Draft = draft ?? { title: ready?.title ?? '', body: ready?.body ?? '', draft: false, reviewers: [] }
  const change = (more: Partial<Draft>): void => {
    // From what is kept and not from what this render saw: an answer comes later.
    const next = { ...(drafts.get(id) ?? now), ...more }
    drafts.set(id, next)
    setDraft(next)
  }

  const leave = useRef(onBack)
  leave.current = () => doing !== 'create' && onBack()
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[aria-modal="true"]')) leave.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const write = async (short: boolean): Promise<void> => {
    setDoing('write')
    setRefused(null)
    const r = await window.atril.mr.newWrite(id, short).catch(failure)
    // Who left and came back may be typing again: its words are not replaced.
    if (!here.current) return
    setDoing(null)
    if ('error' in r) return setRefused(r)
    change({ title: r.title, body: r.body, mine: now.mine ?? { title: now.title, body: now.body } })
  }
  const create = async (): Promise<void> => {
    setAsking(false)
    setDoing('create')
    setRefused(null)
    const r = await window.atril.mr.newCreate(id, { head: ready!.head, title: now.title, body: now.body, draft: now.draft, reviewers: now.reviewers }, true).catch(failure)
    if ('created' in r) drafts.delete(id)
    if (!here.current) return
    setDoing(null)
    if ('error' in r) return setRefused(r)
    setDone(r)
    if ('created' in r) onCreated(r)
  }

  const back = (
    <button type="button" className="back" disabled={doing === 'create'} onClick={onBack}>
      {t('‹ Branches')}
    </button>
  )
  if (done) {
    const url = 'created' in done ? done.created : done.already
    return (
      <section className="mr-page new-mr" aria-label={t('Create MR')}>
        {back}
        <p role="status">{'created' in done ? createdText(t, done.missing) : t('That branch already has an open MR: nothing was sent.')}</p>
        <button type="button" className="btn p" onClick={() => void window.atril.chat.open(url)}>
          {t('Open in {forge} ↗', { forge: NAME[ready!.forge!] })}
        </button>
      </section>
    )
  }
  if (!ready) {
    return (
      <section className="mr-page new-mr" aria-label={t('Create MR')}>
        {back}
        {start && 'error' in start ? <Problem what={start.error} fix={t('Check again')} onFix={read} detail={start.detail ?? ''} /> : <div className="empty">{t('Looking at the branch…')}</div>}
      </section>
    )
  }
  const { qa, clash, dirty, base, branch } = ready
  const checks: Array<[tone: 'ok' | 'bad' | 'calm', text: string]> = [
    !qa ? ['calm', t('No QA run')] : qa.fail ? ['bad', t('QA: {n} of {m} fail', { n: qa.fail, m: qa.of })] : [qa.pass === qa.of ? 'ok' : 'calm', t('QA: {n} of {m} pass', { n: qa.pass, m: qa.of })],
    !clash ? ['calm', t("I don't know whether it clashes with {base}", { base })] : clash.length ? ['bad', t('Clashes with {base}', { base })] : ['ok', t('No clash with {base}', { base })],
    !dirty ? ['ok', t('Everything is committed')] : ['calm', dirty === 1 ? t('1 uncommitted file: it will not go') : t('{n} uncommitted files: they will not go', { n: dirty })]
  ]
  const busy = doing !== null
  return (
    <section className="mr-page new-mr" aria-label={t('Create MR')}>
      {back}
      <div className="mr-page-title">
        <h2>{t('Create MR')}</h2>
      </div>
      <p className="sub">
        <code>{branch}</code> → <code>{base}</code>
      </p>
      <label className="new-field">
        {t('Title@@mr')}
        <input ref={first} type="text" value={now.title} disabled={busy} onChange={(e) => change({ title: e.target.value })} />
      </label>
      <label className="new-field">
        {t('Description')}
        <textarea rows={8} value={now.body} disabled={busy} onChange={(e) => change({ body: e.target.value })} />
      </label>
      <div className="br-acts">
        <button type="button" className="btn" disabled={busy} onClick={() => void write(false)}>
          {doing === 'write' ? t('Writing…') : t('Write with AI')}
        </button>
        {now.mine && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => void write(true)}>
              {t('Shorter')}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => change({ ...now.mine, mine: undefined })}>
              {t('Back to mine')}
            </button>
          </>
        )}
        <span className="f-note">{t('It uses your Claude plan')}</span>
      </div>
      <div className="new-cards">
        <section className="mr-card">
          <h3>{t('Before creating it')}</h3>
          <ul className="new-checks">
            {checks.map(([tone, text]) => (
              <li key={text} data-tone={tone}>
                {text}
              </li>
            ))}
          </ul>
        </section>
        <Reviewers id={id} chosen={now.reviewers} busy={busy || !ready.forge} onChange={(reviewers) => change({ reviewers })} />
      </div>
      {refused && (
        <Problem
          what={refused.error}
          cant={refused.pushed && t('The branch is already pushed.')}
          fix={fixLabel(t, refused.fix)}
          onFix={refused.fix === 'settings' ? openSettings : read}
          detail={refused.detail ?? ''}
        />
      )}
      {ready.forge ? (
        <div className="br-acts">
          <button type="button" className="btn p" disabled={busy || !now.title.trim()} onClick={() => setAsking(true)}>
            {doing === 'create' ? t('Creating it…') : t('Create MR')}
          </button>
          <label className="new-draft">
            <input type="checkbox" checked={now.draft} disabled={busy} onChange={(e) => change({ draft: e.target.checked })} />
            {t('As a draft')}
          </label>
        </div>
      ) : (
        <Problem what={ready.no!.error} fix={fixLabel(t, ready.no!.fix)} onFix={openSettings} detail="" />
      )}
      {asking && <Confirm title={t('Create the MR of {branch}?', { branch })} sub={t('The branch goes up and everybody with access sees it.')} yes={t('Create MR')} busy={false} onYes={() => void create()} onNo={() => setAsking(false)} />}
    </section>
  )
}

/** M92, M94: that it is there, and who the forge left out. */
export function createdText(t: ReturnType<typeof useT>, missing: string[]): string {
  if (!missing.length) return t('The MR is created.')
  const names = missing.join(', ')
  return missing.length === 1 ? t('The MR is created, but {names} is not listed as a reviewer.', { names }) : t('The MR is created, but {names} are not listed as reviewers.', { names })
}

function Reviewers({ id, chosen, busy, onChange }: { id: string; chosen: NewMrPerson[]; busy: boolean; onChange: (all: NewMrPerson[]) => void }) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ people: NewMrPerson[] } | NewMrRefusal | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const words = query.trim()
  useEffect(() => {
    setFound(null)
    if (words.length < 2) return
    let live = true
    const wait = setTimeout(() => {
      void window.atril.mr
        .newPeople(id, words)
        .catch((e: unknown): NewMrRefusal => ({ error: t('It could not be done.'), detail: rejection(e) }))
        .then((r) => live && setFound(r))
    }, TYPING_MS)
    return () => {
      live = false
      clearTimeout(wait)
    }
  }, [id, words, t])
  const others = found && 'people' in found ? found.people.filter((p) => !chosen.some((c) => c.id === p.id)) : null
  const add = (p: NewMrPerson): void => {
    onChange([...chosen, p])
    setQuery('')
    box.current?.focus()
  }
  return (
    <section className="mr-card">
      <h3 id="new-who">{t('Who reviews it')}</h3>
      {chosen.length === 0 ? (
        <p className="f-note">{t('Nobody reviews it yet')}</p>
      ) : (
        <ul className="new-people" aria-labelledby="new-who">
          {chosen.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="tag"
                disabled={busy}
                aria-label={t('Take {name} off', { name: p.name })}
                onClick={() => {
                  onChange(chosen.filter((c) => c.id !== p.id))
                  box.current?.focus()
                }}
              >
                {p.name} ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={box}
        type="search"
        aria-label={t('Look for somebody')}
        placeholder={t('Look for somebody')}
        value={query}
        disabled={busy}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !query) return
          e.preventDefault()
          setQuery('')
        }}
      />
      {found && 'error' in found && <p className="mr-score-error" role="alert">{found.error}</p>}
      {others && (others.length === 0 ? <p className="f-note">{t('Nobody by that name.')}</p> : (
        <ul className="new-found">
          {others.map((p) => (
            <li key={p.id}>
              <button type="button" className="linklike" disabled={busy} onClick={() => add(p)}>
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </section>
  )
}
