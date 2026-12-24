import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { ForgeId, ForgeRepo, ForgeRepos, NearFolder, StateProblem } from '../../preload/api'
import { ago } from '../flow/ActivityFeed'
import { useModalKeys } from '../flow/modalKeys'
import { AddRepo } from '../settings/AddRepo'
import { useT } from '../ui'
import type { Clones } from './Cloning'
import { fixLabel, Problem, rejection } from './Problem'

type Tab = 'folder' | ForgeId | 'url'
const TABS: readonly Tab[] = ['folder', 'github', 'gitlab', 'url']
const FORGE = { github: 'GitHub', gitlab: 'GitLab' }

/** W1548: the repos of a forge, to pick one. */
function ForgeList({ forge, openSettings, onPick, onUrl }: { forge: ForgeId; openSettings: () => void; onPick: (r: ForgeRepo) => void; onUrl: () => void }) {
  const t = useT()
  const [found, setFound] = useState<ForgeRepos | null>(null)
  const [asked, setAsked] = useState(0)
  const [query, setQuery] = useState('')
  useEffect(() => {
    let live = true
    setFound(null)
    void window.atril.open
      .repos(forge)
      .catch((e: unknown): ForgeRepos => ({ error: t('The list of repos could not be read.'), detail: rejection(e), fix: 'retry' }))
      .then((r) => live && setFound(r))
    return () => void (live = false)
  }, [forge, asked, t])

  if (!found) return <p role="status">{t('Reading your repos…')}</p>
  if ('unconnected' in found)
    return (
      <div className="open-none">
        <p>{t('Connect {forge} in Settings to see your repos here.', { forge: FORGE[forge] })}</p>
        <button type="button" className="btn" onClick={openSettings}>
          {t('Open Settings')}
        </button>
      </div>
    )
  if ('error' in found) return <Problem what={found.error} fix={fixLabel(t, found.fix)} onFix={() => (found.fix === 'settings' ? openSettings() : setAsked(asked + 1))} detail={found.detail} />
  const q = query.trim().toLowerCase()
  const shown = found.repos.filter((r) => r.name.toLowerCase().includes(q))
  return (
    <>
      <input className="open-search" type="search" aria-label={t('Search your repos')} placeholder={t('Search your repos')} spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length > 0 ? (
        <ul className="open-list">
          {shown.map((r) => (
            <li key={r.name}>
              <button type="button" onClick={() => onPick(r)}>
                <span>{r.name}</span>
                {r.at && <small>{ago(t, Date.parse(r.at) / 1000, Date.now())}</small>}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="open-none">
          <p>{t('Not among your {n} latest: paste its URL.', { n: found.repos.length })}</p>
          <button type="button" className="btn" onClick={onUrl}>
            {t('Paste URL')}
          </button>
        </div>
      )}
    </>
  )
}

/** W1458, W1548: a folder of this Mac, a repo of GitHub or GitLab, or a URL becomes a project. */
export function OpenProject({ clones: { clones, start, drop }, then, onSettings, onClose, onOpened }: { clones: Clones; then?: (id: string) => void; onSettings: (forge: ForgeId) => void; onClose: () => void; onOpened: (id: string) => void }) {
  const t = useT()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const [tab, setTab] = useState<Tab>('folder')
  const [problem, setProblem] = useState<StateProblem | null>(null)
  const [places, setPlaces] = useState<{ near: NearFolder[]; folder: string | null }>({ near: [], folder: null })
  const [url, setUrl] = useState('')
  useEffect(() => {
    // Without them there is still the path field, and «Change…» for where a clone goes.
    void window.atril.open.places().then(setPlaces, () => undefined)
  }, [])

  const label = { folder: t('Folder'), github: 'GitHub', gitlab: 'GitLab', url: t('Paste URL') }
  const go = (to: Tab): void => {
    setTab(to)
    document.getElementById(`open-tab-${to}`)?.focus()
  }
  const onTabKey = (e: KeyboardEvent): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    go(TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!)
  }
  const clone = (name: string, address: string): void => {
    start({ name, address, folder: places.folder, then })
    onClose()
  }
  const [refused, setRefused] = useState<{ error: string; detail?: string } | null>(null)
  const send = async (): Promise<void> => {
    const r = await window.atril.open.address(url).catch((e: unknown) => ({ error: t('The clone could not be asked for.'), detail: rejection(e) }))
    if ('error' in r) setRefused(r)
    else clone(r.name, url)
  }
  const pick = async (): Promise<void> => {
    const folder = await window.atril.forge.pickFolder()
    if (folder) setPlaces({ ...places, folder })
  }

  return (
    <div className="modal" onKeyDown={keys}>
      <div className="dlg open" role="dialog" aria-modal="true" aria-labelledby="open-project-title" tabIndex={-1} ref={dialog}>
        <h3 id="open-project-title">{t('Open project')}</h3>
        {clones.map(
          (c) =>
            c.failed && (
              <Problem
                key={c.n}
                what={c.failed.error}
                fix={t('Try again')}
                onFix={() => {
                  drop(c.n)
                  start(c)
                  onClose()
                }}
                detail={c.failed.detail}
                onClose={() => drop(c.n)}
              />
            )
        )}
        <div className="seg" role="tablist" aria-label={t('Where the project is')}>
          {TABS.map((v) => (
            <button key={v} id={`open-tab-${v}`} type="button" role="tab" aria-selected={tab === v} aria-controls="open-panel" tabIndex={tab === v ? 0 : -1} onKeyDown={onTabKey} onClick={() => setTab(v)}>
              {label[v]}
            </button>
          ))}
        </div>
        <div id="open-panel" className="open-panel" role="tabpanel" aria-labelledby={`open-tab-${tab}`}>
          {tab === 'folder' && (
            <>
              <p>{t('The folder of a git repo. Its tasks will hang from it in the sidebar.')}</p>
              {problem ? (
                <Problem
                  what={problem.error}
                  cant={t('Atril leaves the file alone: fix it or move it away and come back here.')}
                  fix={fixLabel(t, problem.fix)}
                  onFix={() => void window.atril.revealState(problem.file)}
                  detail={problem.detail}
                />
              ) : (
                <AddRepo near={places.near} onAdded={onOpened} onProblem={setProblem} />
              )}
            </>
          )}
          {(tab === 'github' || tab === 'gitlab') && <ForgeList key={tab} forge={tab} openSettings={() => (onClose(), onSettings(tab))} onPick={(r) => clone(r.name, r.sshUrl || r.url)} onUrl={() => go('url')} />}
          {tab === 'url' && (
            <form
              className="idask"
              onSubmit={(e) => {
                e.preventDefault()
                void send()
              }}
            >
              <label htmlFor="open-url">{t('URL of a git repo')}</label>
              <div className="idrow">
                <input id="open-url" placeholder="https://github.com/acme/shop" spellCheck={false} value={url} onChange={(e) => (setUrl(e.target.value), setRefused(null))} />
                <button type="submit" className="pill" disabled={url.trim() === ''}>
                  {t('Clone')}
                </button>
              </div>
              {refused && <Problem what={refused.error} detail={refused.detail ?? ''} />}
            </form>
          )}
          {tab !== 'folder' && (
            <div className="open-into">
              <span>{places.folder && t('It is cloned in the background into {folder}', { folder: places.folder })}</span>
              <button type="button" className="btn" onClick={() => void pick()}>
                {t('Change…')}
              </button>
            </div>
          )}
        </div>
        <div className="acts">
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
