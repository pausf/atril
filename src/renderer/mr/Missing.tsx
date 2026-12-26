import type { CiState, MrItem, MrPage, MrThread } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useT } from '../ui'

type Mark = 'good' | 'wait' | 'bad'

/** M66: what is missing to merge, a line for each thing Atril knows. */
export function Missing({ m, page, threads }: { m: MrItem; page: Extract<MrPage, { files: unknown }> | null; threads: MrThread[] }) {
  const t = useT()
  const ci: Partial<Record<CiState, [Mark, string]>> = { pass: ['good', t('The checks pass')], fail: ['bad', t('The checks fail')], running: ['wait', t('The checks are running')] }
  const lines: Array<[Mark, string]> = []
  if (m.ci && ci[m.ci]) lines.push(ci[m.ci]!)
  const target = m.target ?? ''
  if (m.conflict) lines.push(['bad', t('It clashes with {target}', { target })])
  else if (m.mergeable) lines.push(['good', t('It does not clash with {target}', { target })])
  if (threads.some((th) => th.resolved !== undefined)) {
    const n = threads.filter((th) => th.resolved === false).length
    lines.push(n ? ['wait', n === 1 ? t('1 thread unresolved') : t('{n} threads unresolved', { n })] : ['good', t('Everything resolved')])
  }
  if (page && Array.isArray(page.reviewers)) {
    const people = page.reviewers
    const names = (state: string): string => people.filter((r) => r.state === state).map((r) => r.name).join(', ')
    const [changes, pending, approved] = [names('changes'), names('pending'), names('approved')]
    if (changes) lines.push(['bad', t('{names} asks for changes', { names: changes })])
    if (pending) lines.push(['wait', t('Waiting for {names}', { names: pending })])
    if (approved) lines.push(['good', t('Approved by {names}', { names: approved })])
  }
  const said: Record<Mark, string> = { good: t('fine'), wait: t('missing@@mark'), bad: t('wrong@@mark') }
  const icon = { good: 'done', wait: 'needs-you', bad: 'a-fail' } as const
  return (
    <section className="mr-card">
      <h3>{t('To merge')}</h3>
      {lines.length === 0 ? (
        <p className="f-note">{t('Nothing known yet.')}</p>
      ) : (
        <ul className="mr-missing">
          {lines.map(([mark, text]) => (
            <li key={text} className={mark}>
              <Icon name={icon[mark]} size={16} />
              <span className="sr-only">{said[mark]}: </span>
              {text}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
