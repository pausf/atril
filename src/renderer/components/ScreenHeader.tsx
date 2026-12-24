import type { ReactNode } from 'react'

/** W780: every rail screen's header — title (and count), its actions together at the right, then its description. */
export function ScreenHeader({ title, count, lead, children }: { title: string; count?: number; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="screen-head">
      <div className="screen-title">
        <h1>
          {title}
          {count !== undefined && <span className="n">{count}</span>}
        </h1>
        {children && <div className="screen-actions">{children}</div>}
      </div>
      {lead && <p className="lead" title={typeof lead === 'string' ? lead : undefined}>{lead}</p>}
    </header>
  )
}
