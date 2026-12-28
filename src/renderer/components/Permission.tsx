import { useState } from 'react'
import type { AgentWait, Fact, Judged } from '../../preload/api'
import { useT, type T } from '../ui'
import { Icon, type IconName } from './Icon'

const signOf = (sort: Fact['sort']): IconName => (sort === 'good' ? 'check' : sort === 'bad' ? 'warning' : 'a-edit')

/** W201, PH62: what a permission is for, what it does and how safe it looks; each window's stylesheet draws it. */
export function Permission({ wait, copy }: { wait: Pick<AgentWait, 'permission' | 'several' | 'judged'>; copy: (text: string) => Promise<boolean> }) {
  const t = useT()
  const [copied, setCopied] = useState<boolean | null>(null)
  const { permission, several, judged } = wait
  const summary = permission?.summary
  const command = permission?.tool === 'Bash' && !!summary
  const verdict = judged && judged.verdict !== 'unknown' ? judged.verdict : undefined
  const title = several
    ? t('Asks for several permissions at once: the terminal shows which one goes first')
    : verdict === 'safe'
      ? t('Looks safe')
      : verdict === 'careful'
        ? t('Careful')
        : command
          ? t('Wants to run a command')
          : permission
            ? t('Wants to use {tool}', { tool: permission.tool })
            : t('Wants permission to go on')
  return (
    <>
      <p className={verdict ? `perm-title ${verdict}` : 'perm-title'}>
        {verdict && <Icon name={verdict === 'safe' ? 'shield' : 'warning'} size={18} />}
        {title}
      </p>
      {summary && (
        <div className="perm-cmd">
          {/* Focusable so a long one scrolls by keyboard. */}
          <pre tabIndex={0}>{summary}</pre>
          <button type="button" onClick={() => void copy(summary).then(setCopied)}>
            {copied === null ? t('Copy') : copied ? t('Copied') : t('It was not copied')}
          </button>
        </div>
      )}
      {judged && judged.facts.length > 0 && (
        <ul className="perm-facts">
          {judged.facts.map((f) => (
            <li key={f.say} className={f.sort}>
              <Icon name={signOf(f.sort)} size={16} />
              {t(f.say, f.with)}
            </li>
          ))}
        </ul>
      )}
      {command && judged?.verdict === 'unknown' && judged.facts.length === 0 && <p className="perm-unknown">{t('Atril does not know this command')}</p>}
    </>
  )
}

/** What is said under its buttons. */
export function permissionNote(t: T, judged: Judged | undefined): string | null {
  if (judged?.verdict === 'careful') return t('This one is always asked.')
  return judged?.kind ? t('“Always” is for “{kind}” and only in this work.', { kind: judged.kind }) : null
}
