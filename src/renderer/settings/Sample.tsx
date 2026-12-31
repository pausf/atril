import { Icon } from '../components/Icon'
import { useT, useUi } from '../ui'

/** W1895: a small Atril that wears what is chosen; nobody can press it, and it is not read aloud. */
export function Sample() {
  const t = useT()
  const { ui, own } = useUi()
  const dock = ui?.look === 'dock'
  const seen = (h: string): boolean => !own.hide?.some((x) => x === h)
  const works = [
    { name: t('Payment in Safari'), of: t('shop'), branch: 'fix/pay', says: '', mark: 'run' },
    { name: t('Discounts'), of: t('orders'), branch: 'feat/offer', says: t('Do they add up?'), mark: 'you' }
  ]
  if (own.order === 'waiting') works.reverse()
  return (
    <div className={dock ? 'own-sample docked' : 'own-sample'} aria-hidden="true" inert>
      {dock && <p className="own-top">
        {seen('top-waits') && <b>{t('1 waits for you')}</b>}
        {seen('top-usage') && <span>{t('{n} % left', { n: 66 })}</span>}
      </p>}
      <ul>
        {works.map((w) => (
          <li key={w.name} className={`wk ${w.mark}`}>
            <div className="wk-main">
              <b>{w.name}</b>
              <p className="wk-branch">
                <span className="wk-of">{w.of}</span>
                <Icon name="worktree" size={13} />
                <span>{w.branch}</span>
              </p>
              {w.says && <p className="wk-says">{w.says}</p>}
              <p className="wk-foot">
                <b>{w.mark === 'you' ? (own.waits ?? t('Needs you')) : (own.working ?? t('Working'))}</b>
                {dock && <span className="wk-lines">+57 −12</span>}
                <time>{'3 min'}</time>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="ch-me">{t('The payment fails in Safari, can you look?')}</p>
      <p className="own-claude">
        <b>{own.claude ?? 'Claude'}</b>
        {own.you ? t('Found it, {name}: the cookie was missing.', { name: own.you }) : t('Found it: the cookie was missing.')}
      </p>
      <div className="con">
        <code>{'❯ pnpm test'}</code>
      </div>
      <p className="composer-row">{t('Write to the agent…  ⌘↩ sends').replace('⌘↩', own.send === 'enter' ? '↩' : '⌘↩')}</p>
    </div>
  )
}
