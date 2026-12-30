import type { ReactNode } from 'react'
import { useT } from '../ui'
import { Icon, type IconName } from './Icon'

interface Example {
  title: string
  sub: string
  tag?: { text: string; tone?: string }
}

/** W1821: a section with nothing in it: what it is for, what it will look like, and what fills it. */
export function Blank({ icon, title, children, example }: { icon: IconName; title: string; children: ReactNode; example?: Example[] }) {
  const t = useT()
  return (
    <div className="blank">
      <div className="blank-in">
        <div className="blank-words">
          <span className="blank-icon">
            <Icon name={icon} size={22} />
          </span>
          <h2>{title}</h2>
          {children}
        </div>
        {example && (
          // Made-up rows: not to be pressed, nor read out as if they were the person's.
          <div className="blank-as" aria-hidden="true" inert>
            <p>{t('This is how it will look (example)')}</p>
            <ul>
              {example.slice(0, 3).map(({ title, sub, tag }) => (
                <li key={title} className="blank-card">
                  <span>
                    <b>{title}</b>
                    <small>{sub}</small>
                  </span>
                  {tag && <span className={tag.tone ? `tag ${tag.tone}` : 'tag'}>{tag.text}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
