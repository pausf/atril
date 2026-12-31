import { useState, type KeyboardEvent, type RefObject } from 'react'
import type { SkillItem } from '../../preload/api'
import type { SkillPlace } from '../../preload/skill-steps'
import { Icon, type IconName } from '../components/Icon'
import { useT } from '../ui'
import { fullName, matches, SkillRow } from './SkillRow'

export interface Group {
  id: SkillPlace
  label: string
  icon: IconName
  /** The skill of Libretto that is the step. */
  own?: SkillItem
  helpers: SkillItem[]
}

/** K59: all that is in the pieces, a line each with its switch; and the plugins whole. */
export function FactoryList({ groups, items, only, fresh, busy, search, list, onArrows, onAll, onOpen, onSwitch, onPlugin }: {
  groups: Group[]
  items: SkillItem[]
  /** The one step that is left. */
  only: SkillPlace | undefined
  fresh: ReadonlySet<string>
  busy: boolean
  search: RefObject<HTMLInputElement | null>
  list: RefObject<HTMLDivElement | null>
  onArrows: (e: KeyboardEvent<HTMLElement>) => void
  onAll: () => void
  onOpen: (i: SkillItem, el: HTMLButtonElement) => void
  onSwitch: (i: SkillItem) => void
  onPlugin: (plugin: string, enabled: boolean, file?: string) => void
}) {
  const t = useT()
  const [q, setQ] = useState('')
  const says = (plugin?: string): boolean => plugin !== undefined && plugin.toLowerCase().includes(q.trim().toLowerCase())
  const every = groups.map((g) => ({ ...g, rows: [...(g.own ? [g.own] : []), ...g.helpers] }))
  const left = every.filter((g) => !only || g.id === only)
  const rows = left.flatMap((g) => g.rows)
  const shown = left.map((g) => ({ ...g, rows: g.rows.filter((i) => matches(i, q) || says(i.plugin)) })).filter((g) => g.rows.length > 0)
  const plugins = only ? [] : [...new Map(items.flatMap((i) => (i.origin === 'plugin' ? [[i.plugin!, i] as const] : [])))].filter(([name]) => says(name))
  return (
    <section className="fc-list" aria-label={t('List of skills')}>
      <header>
        <h2>{only ? left[0]!.label : t('All your skills')}</h2>
        <span role="status">{t('{n} of {m} on', { n: rows.filter((i) => i.state !== 'off').length, m: rows.length })}</span>
        {only && (
          <button type="button" className="lnk" onClick={() => (onAll(), search.current!.focus())}>
            {t('See all')}
          </button>
        )}
      </header>
      <input ref={search} type="search" placeholder={t('Search by name or by what it does')} aria-label={t('Search by name or by what it does')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onArrows} />
      <div ref={list} className="fc-rows" onKeyDown={onArrows}>
        {shown.map((g) => (
          <section key={g.id} aria-label={g.label}>
            {!only && (
              <h3>
                <Icon name={g.icon} size={15} /> {g.label} <span>{g.rows.length}</span>
              </h3>
            )}
            <ul className="skrows">
              {g.rows.map((i, n) => (
                <SkillRow key={i.path} id={`fc-${g.id}-${n}`} item={i} busy={busy} fresh={fresh.has(fullName(i))} onOpen={(el) => onOpen(i, el)} onSwitch={() => onSwitch(i)} />
              ))}
            </ul>
          </section>
        ))}
        {plugins.length > 0 && (
          <section aria-label={t('Plugins')}>
            <h3>
              {t('Plugins')} <span>{plugins.length}</span>
            </h3>
            <ul className="skrows">
              {plugins.map(([name, { enabled, lockedBy, writesTo }]) => (
                <li key={name} className={enabled === false ? 'off' : undefined}>
                  <span className="fc-plugin" title={name}>
                    {name.split('@')[0]}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    className="sw"
                    aria-checked={enabled !== false}
                    aria-label={t('{name} on', { name })}
                    title={lockedBy && t('Fixed by {file}', { file: lockedBy })}
                    disabled={lockedBy !== undefined}
                    aria-disabled={busy || undefined}
                    onClick={() => !busy && onPlugin(name, enabled === false, writesTo)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        {shown.length === 0 && plugins.length === 0 && <p className="empty">{q.trim() ? t('Nothing is called “{q}”.', { q: q.trim() }) : t('You have none.')}</p>}
      </div>
    </section>
  )
}
