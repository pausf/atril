import { useContext, useLayoutEffect, useRef, useState } from 'react'
import type { CodeChange } from '../../preload/api'
import { CodeLinks } from '../code/useCode'
import { Icon } from '../components/Icon'
import { useLocale, useT, type T } from '../ui'

const FEW = 6
const DAY = 86_400_000

/** W1598: who speaks from here on; `at` that is no time tells none. */
export function Who({ at }: { at: number }) {
  const locale = useLocale()
  return (
    <p className="ch-who">
      <i aria-hidden="true" />
      <b>Claude</b>
      {!Number.isNaN(at) && <time>{new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>}
    </p>
  )
}

/** W1599 */
export function Day({ day }: { day: number }) {
  const t = useT()
  const locale = useLocale()
  const now = new Date()
  // By rounding: a day in which the clock changes is not 24 hours long.
  const ago = Math.round((new Date(now).setHours(0, 0, 0, 0) - day) / DAY)
  const year = new Date(day).getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }
  return <p className="ch-day">{ago === 0 ? t('Today@@day') : ago === 1 ? t('Yesterday') : new Date(day).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', ...year })}</p>
}

/** W1600: what a turn changed; each opens its code. */
export function Files({ files }: { files: CodeChange[] }) {
  const t = useT()
  const { open } = useContext(CodeLinks)
  const [all, setAll] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  // «More» goes away under whoever pressed it.
  useLayoutEffect(() => {
    if (all) first.current!.focus({ preventScroll: true })
  }, [all])
  const rest = files.length - FEW
  return (
    <div className="ch-files">
      {(all ? files : files.slice(0, FEW)).map((f, i) => {
        const cut = f.path.lastIndexOf('/')
        const folder = f.path.slice(0, Math.max(cut, 0))
        return (
          <button type="button" key={f.path} ref={i === FEW ? first : undefined} title={t('What the branch has changed in {file}', { file: f.path })} onClick={() => open(f.path)}>
            <Icon name="a-edit" size={16} />
            <b>{f.path.slice(cut + 1)}</b>
            {(folder || f.status !== 'M') && (
              <small>
                {folder && <bdi>{folder}</bdi>}
                {f.status === 'A' && <em>{t('new')}</em>}
                {f.status === 'D' && <em>{t('deleted@@file')}</em>}
              </small>
            )}
            <span>
              {f.added > 0 && <ins>+{f.added}</ins>}
              {f.removed > 0 && <del>−{f.removed}</del>}
            </span>
          </button>
        )
      })}
      {!all && rest > 0 && (
        <button type="button" className="more" onClick={() => setAll(true)}>
          {t('{n} more', { n: rest })}
        </button>
      )}
    </div>
  )
}

/** W1490: how a turn went, in a few figures; what is zero is not told. */
export function figures(t: T, { ms, files, steps }: { ms: number; files: number; steps: number }): string {
  const minutes = Math.floor(ms / 60_000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const time = !(minutes > 0) ? '' : h === 0 ? t('{n} min', { n: m }) : m === 0 ? t('{h} h', { h }) : t('{h} h {m} min', { h, m })
  return [time, files > 0 && (files === 1 ? t('1 file') : t('{n} files', { n: files })), steps > 0 && (steps === 1 ? t('1 step') : t('{n} steps', { n: steps }))].filter(Boolean).join(' · ')
}
