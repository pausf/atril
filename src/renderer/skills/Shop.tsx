import { useEffect, useState } from 'react'
import type { PluginCatalog, PluginFailure } from '../../preload/api'
import { useT } from '../ui'
import { PluginProblem } from './PluginProblem'

type Available = PluginCatalog['available'][number]
const PAGE = 48

/** What the marketplaces offer and is not installed (K45). */
export const missingPlugins = (c: PluginCatalog): Available[] => {
  const have = new Set(c.installed.map((i) => i.pluginId))
  return c.available.filter((p) => !have.has(p.pluginId))
}

/** K32: what is not installed, as cards; the scope is asked per install. */
export function Shop({ catalog, failure, q, repo, busy, onRetry, install, addMarketplace }: {
  catalog: PluginCatalog | null
  failure: PluginFailure | null
  q: string
  repo: string | undefined
  busy: boolean
  onRetry: () => void
  install: (plugin: string, scope: 'user' | 'local') => void
  addMarketplace: (source: string) => Promise<boolean>
}) {
  const t = useT()
  const [picked, setPicked] = useState<string | null>(null)
  const [source, setSource] = useState('')
  const [upTo, setUpTo] = useState(PAGE)
  const needle = q.trim().toLowerCase()
  useEffect(() => setUpTo(PAGE), [needle])
  const found = catalog ? missingPlugins(catalog).filter((p) => !needle || [p.name, p.description].some((s) => s?.toLowerCase().includes(needle))) : []

  const card = (p: Available) => (
    <li key={p.pluginId} className="skcard">
      <b>{p.name}</b>
      <small>{p.marketplace}</small>
      {p.description && <p title={p.description}>{p.description}</p>}
      {picked === p.pluginId ? (
        <span className="skcard-scope">
          <button type="button" className="btn" autoFocus disabled={busy} onClick={() => install(p.pluginId, 'user')}>
            {t('For me, in every repo')}
          </button>
          {repo && (
            <button type="button" className="btn" disabled={busy} onClick={() => install(p.pluginId, 'local')}>
              {t('Only for me in {repo}', { repo })}
            </button>
          )}
        </span>
      ) : (
        <button type="button" className="btn" disabled={busy} aria-label={t('Install {name}', { name: p.name })} onClick={() => setPicked(p.pluginId)}>
          {t('Install')}
        </button>
      )}
    </li>
  )
  return (
    <div className="skshop">
      {failure && <PluginProblem what={t('I could not read the marketplaces.')} failure={failure} fix={t('Try again')} onFix={onRetry} />}
      {!failure && !catalog && <p className="empty">{t('Reading the marketplaces…')}</p>}
      {!failure && catalog && found.length === 0 && <p className="empty" role="status">{needle ? t('Nothing is called “{q}”.', { q: q.trim() }) : t('You already have them all.')}</p>}
      {!failure && <ul className="skgrid">{found.slice(0, upTo).map(card)}</ul>}
      {!failure && found.length > upTo && (
        <button type="button" className="btn" onClick={() => setUpTo((n) => n + PAGE)}>
          {t('See more')}
        </button>
      )}
      <form
        className="skshop-add"
        onSubmit={(e) => {
          e.preventDefault()
          if (!source.trim() || busy) return
          void addMarketplace(source.trim()).then((ok) => ok && setSource(''))
        }}
      >
        <h2>{t('Add marketplace')}</h2>
        <input type="text" aria-label={t('owner/repo or URL')} placeholder={t('owner/repo or URL')} value={source} onChange={(e) => setSource(e.target.value)} autoComplete="off" spellCheck={false} />
        <button type="submit" className="btn" disabled={busy || !source.trim()}>
          {t('Add')}
        </button>
      </form>
    </div>
  )
}
