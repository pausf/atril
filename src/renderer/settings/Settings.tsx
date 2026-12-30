import { useCallback, useEffect, useState } from 'react'
import { useT, useUi } from '../ui'
import { Repos } from './Repos'
import { Crashes } from '../crash/Crashes'
import { Diagnostics } from './Diagnostics'
import { Appearance, themeName } from '../components/Appearance'
import { Icon, type IconName } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { ForgeCard } from './Forges'
import { Language } from './Language'
import { Personal } from './Personal'
import { Notifications } from './Notifications'
import { Kube } from './Kube'
import { Dictation } from './Dictation'
import { OtherAi } from './OtherAi'
import { Phone } from './Phone'
import { ConnectSteps, ConnectionRow, Field, Manage, useConnectionState, type OnSaved } from './Connection'
import { ownOf } from '../../preload/own'
import type { BoardSearchResult, CredentialFix, JiraBoard, JiraSettingsStatus, RepoView } from '../../preload/api'
import { sideOf } from '../../preload/themes'
import { rejection } from '../components/Problem'

type Phase = 'idle' | 'checking'

export type ConnectionId = 'jira' | 'github' | 'gitlab'
/** A connection's row or a whole section; `n` changes each time it is asked for, so asking again reopens a folded one. */
export interface Reveal {
  /** What is asked for; anything that is not a section of its own is in the first one. */
  card?: string
  n: number
}

const MIN_LETTERS = 2
const DEBOUNCE_MS = 300

function BoardField({ board, onPicked }: { board?: JiraBoard; onPicked: () => Promise<void> }) {
  const t = useT()
  const [changing, setChanging] = useState(!board)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<BoardSearchResult | null>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < MIN_LETTERS) {
      setFound(null)
      return
    }
    let live = true
    const timer = setTimeout(() => {
      window.atril.settings.jira.searchBoards(q).then(
        (r) => live && setFound(r),
        () => live && setFound({ error: t('Could not search boards.') })
      )
    }, DEBOUNCE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query, t])

  const pick = async (b: JiraBoard): Promise<void> => {
    const r = await window.atril.settings.jira.pickBoard({ id: b.id, name: b.name })
    if ('error' in r) {
      setFound(r)
      return
    }
    setChanging(false)
    setQuery('')
    setFound(null)
    await onPicked()
  }

  if (board && !changing)
    return (
      <div className="board-field">
        <span>{t('Board: {name}', { name: board.name })}</span>
        <button className="btn" onClick={() => setChanging(true)}>
          {t('Change')}
        </button>
      </div>
    )
  return (
    <div className="board-field">
      <div className="srow">
        <label htmlFor="jira-board">{t('Board')}</label>
        <input
          id="jira-board"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Search by name')}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      {found && 'error' in found && (
        <div className="serr" role="alert">
          ✕ {found.error}
        </div>
      )}
      {found && Array.isArray(found) && found.length === 0 && <div className="lockn">{t('No board matches')}</div>}
      {found && Array.isArray(found) && found.length > 0 && (
        <ul className="board-list">
          {found.map((b) => (
            <li key={b.id}>
              <button onClick={() => void pick(b)}>{b.name}</button> <span className="lockn">{b.type}</span>
            </li>
          ))}
        </ul>
      )}
      {board && (
        <button className="btn" onClick={() => setChanging(false)}>
          {t('Keep {name}', { name: board.name })}
        </button>
      )}
    </div>
  )
}

function JiraCard({ reveal, startOpen, onSaved }: { reveal?: number; startOpen: boolean; onSaved: OnSaved }) {
  const t = useT()
  const [status, setStatus] = useState<JiraSettingsStatus | null>(null)
  const [open, setOpen] = useState(startOpen)
  const [replacing, setReplacing] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<string | undefined>()
  const [fix, setFix] = useState<CredentialFix | undefined>()
  const [tried, setTried] = useState(false)
  const [site, setSite] = useState('')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const state = useConnectionState(status, true)

  const refresh = useCallback(async () => {
    try {
      const r = await window.atril.settings.jira.status()
      setStatus(r)
      onSaved('jira', r.saved)
    } catch (err) {
      setStatus({ saved: false })
      // W658: the sentence is ours; the rejection goes folded.
      setError(t("I couldn't read your Jira connection."))
      setDetail(rejection(err))
    }
  }, [onSaved])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (reveal) setOpen(true)
  }, [reveal])

  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setDetail(undefined)
    setFix(undefined)
    setTried(true)
    if (!site || !email || !token) return
    setPhase('checking')
    try {
      const r = await window.atril.settings.jira.save({ site, email, token })
      if ('error' in r) {
        setError(r.error)
        setDetail(r.detail)
        setFix(r.fix)
        return
      }
      setToken('')
      setTried(false)
      setReplacing(false)
      await refresh()
    } catch (err) {
      setError(t("I couldn't check the Jira token. It was not saved."))
      setDetail(rejection(err))
    } finally {
      setPhase('idle')
    }
  }

  const remove = async (): Promise<void> => {
    await window.atril.settings.jira.delete()
    setOpen(false)
    await refresh()
  }

  const startReplacing = (): void => {
    setSite(status?.site ?? '')
    setToken('')
    setError(null)
    setTried(false)
    setReplacing(true)
  }

  const need = (value: string, text: string): string | undefined => (tried && !value ? text : undefined)

  return (
    <ConnectionRow
      id="jira"
      name="Jira"
      purpose={t('Your tasks, and starting workspaces')}
      state={state}
      saved={status && status.saved}
      reveal={reveal}
      open={open}
      onToggle={() => {
        setOpen(!open)
        setReplacing(false)
      }}
    >
      {status?.saved && !replacing ? (
        <Manage note={t('The token is never shown. If you lose it, create a new one in Atlassian and press Replace.')} onReplace={startReplacing} onRemove={() => void remove()}>
          <BoardField key={status.board?.id ?? 'none'} board={status.board} onPicked={refresh} />
        </Manage>
      ) : (
        <ConnectSteps
          createLabel={t('Create token in Atlassian')}
          createNote={t('an Atlassian API token')}
          onCreate={() => void window.atril.settings.openTokenPage()}
          fields={
            <>
              <Field id="jira-site" label={t('Address')} value={site} onChange={(e) => setSite(e.target.value)} placeholder={t('https://yourcompany.atlassian.net')} error={need(site, t('The address is missing.'))} />
              <Field id="jira-email" label={t('Email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={need(email, t('The email is missing.'))} />
              <Field id="jira-token" label={t('Token')} type="password" value={token} onChange={(e) => setToken(e.target.value)} error={need(token, t('The token is missing.'))} />
            </>
          }
          error={error}
          detail={detail}
          fix={fix}
          checking={phase === 'checking'}
          onCancel={replacing ? () => setReplacing(false) : undefined}
          onSubmit={(e) => void save(e)}
        />
      )}
    </ConnectionRow>
  )
}

const SECTIONS = ['connections', 'repos', 'kube', 'notices', 'appearance', 'own', 'phone', 'others', 'dictation', 'help'] as const
export type SectionId = (typeof SECTIONS)[number]
const ICONS: Record<SectionId, IconName> = { connections: 'link', repos: 'folder', kube: 'pods', notices: 'notices', phone: 'phone', others: 'bots', dictation: 'mic', appearance: 'look', own: 'smile', help: 'help' }
const sectionOf = (card: Reveal['card']): SectionId => SECTIONS.find((s) => s === card) ?? 'connections'

/** S51: one section at a time; the others stay mounted, so what is half typed in them is not lost. */
export function Settings({ reveal, jiraOpen = false, onRepos }: { onRepos: (repos: RepoView[]) => void; reveal?: Reveal; jiraOpen?: boolean }) {
  const t = useT()
  const { ui } = useUi()
  const [section, setSection] = useState<SectionId>(sectionOf(reveal?.card))
  // S52: asked for again from outside, also on another section; settled before painting, so the tutorial measures it in place.
  const [asked, setAsked] = useState(reveal?.n)
  if (reveal && reveal.n !== asked) {
    setAsked(reveal.n)
    setSection(sectionOf(reveal.card))
  }
  const [saved, setSaved] = useState<Partial<Record<ConnectionId, boolean>>>({})
  const [repos, setRepos] = useState<number | null>(null)
  const [kube, setKube] = useState(0)
  const [mac, setMac] = useState<{ n: number; total: number } | null>(null)
  const [others, setOthers] = useState<'open' | 'shut' | 'stuck' | null>(null)
  const [phone, setPhone] = useState<'open' | 'shut' | 'stuck' | null>(null)
  const [model, setModel] = useState<string | null>()
  const onSaved = useCallback<OnSaved>((id, on) => setSaved((s) => ({ ...s, [id]: on })), [])
  const onMac = useCallback((n: number, total: number) => setMac({ n, total }), [])
  const listed = (r: RepoView[]): void => {
    setRepos(r.length)
    onRepos(r)
  }

  const known = [saved.jira, saved.github, saved.gitlab]
  const theme = { light: t('Light'), dark: t('Dark'), auto: t('Auto') }
  const palette = ui?.palette ?? 'original'
  const language = { es: 'Español', en: 'English', system: t('System') } // i18n-ignore
  const entries: Record<SectionId, { name: string; state: string | null }> = {
    connections: { name: t('Connections'), state: known.every((on) => on !== undefined) ? t('{n} of 3 connected', { n: known.filter(Boolean).length }) : null },
    repos: { name: t('Repos'), state: repos === null ? null : repos === 1 ? t('1 repo') : t('{n} repos', { n: repos }) },
    kube: { name: 'Kubernetes', state: kube === 0 ? null : kube === 1 ? t('1 cluster') : t('{n} clusters', { n: kube }) },
    notices: { name: t('Mac notifications@@section'), state: mac && t('{n} of {total} reach the Mac', mac) },
    phone: { name: t('Phone@@device'), state: phone && { open: t('It can come in'), shut: t('Off@@door'), stuck: t('It cannot come in') }[phone] },
    others: { name: t('Other AIs'), state: others && { open: t('They can come in'), shut: t('Off@@door'), stuck: t('They cannot come in') }[others] },
    dictation: { name: t('Dictation'), state: model === undefined ? null : (model ?? t('No model yet')) },
    appearance: { name: t('Appearance and language'), state: ui && `${sideOf(palette) ? themeName(t)[palette] : theme[ui.theme]} · ${language[ui.language ?? 'system']}` },
    own: { name: t('To your taste'), state: ui && (ownOf(ui.own) ? t('Changed by you') : t('As it comes')) },
    help: { name: t('Help'), state: t('Failures and diagnostics') }
  }
  const revealed = (card: ConnectionId): number | undefined => (reveal?.card === card ? reveal.n : undefined)
  return (
    <main className="tasks-screen settings">
      <ScreenHeader title={t('Settings')} />
      <div className="set-body">
        <nav className="set-index" aria-label={t('Settings sections')}>
          {SECTIONS.map((id) => (
            <button key={id} type="button" aria-current={section === id ? 'true' : undefined} onClick={(e) => (setSection(id), e.currentTarget.closest('main')!.scrollTo?.({ top: 0 }))}>
              <Icon name={ICONS[id]} size={18} />
              <span className="set-name">{entries[id].name}</span>
              {entries[id].state && <span className="set-state">{entries[id].state}</span>}
            </button>
          ))}
        </nav>
        <div className="set-section" hidden={section !== 'connections'}>
          <section className="scard conns" aria-labelledby="conns-h" data-tour="connections">
            <h3 id="conns-h">{t('Connections')}</h3>
            <p className="hint2">
              {t("Your tokens are stored encrypted in your Mac's Keychain.")} <b>{t('Once saved they cannot be seen again')}</b>
              {t(': only replace or delete. Your agents never receive them.')}
            </p>
            <JiraCard reveal={revealed('jira')} startOpen={jiraOpen} onSaved={onSaved} />
            <ForgeCard forge="github" reveal={revealed('github')} onSaved={onSaved} />
            <ForgeCard forge="gitlab" reveal={revealed('gitlab')} onSaved={onSaved} />
          </section>
        </div>
        <div className="set-section" hidden={section !== 'repos'}>
          <Repos onList={listed} />
        </div>
        <div className="set-section" hidden={section !== 'kube'}>
          <Kube shown={section === 'kube'} onCount={setKube} />
        </div>
        <div className="set-section" hidden={section !== 'notices'}>
          <Notifications onMac={onMac} />
        </div>
        <div className="set-section" hidden={section !== 'appearance'}>
          <Appearance />
          <Language />
        </div>
        <div className="set-section wide" hidden={section !== 'own'}>
          {section === 'own' && <Personal />}
        </div>
        <div className="set-section" hidden={section !== 'phone'}>
          <Phone onState={setPhone} />
        </div>
        <div className="set-section" hidden={section !== 'others'}>
          <OtherAi onState={setOthers} />
        </div>
        <div className="set-section" hidden={section !== 'dictation'}>
          <Dictation onChosen={setModel} />
        </div>
        <div className="set-section" hidden={section !== 'help'}>
          <Crashes />
          <Diagnostics />
        </div>
      </div>
    </main>
  )
}
