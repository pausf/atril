import { useRef, useState } from 'react'
import type { ChatStep } from '../../preload/api'
import { nearer } from '../../preload/words'
import { Icon } from '../components/Icon'
import { useT } from '../ui'

const LATEST = 3
const ENDS = 2
const ENDS_FAILED = 8

type Copy = (text: string) => Promise<boolean>

/** W1710: the commands of a stretch, as in a small terminal; each window's stylesheet draws it. */
export function Console({ steps, folder, going, runs, copy }: { /** W1921 */ going?: boolean; steps: ChatStep[]; folder?: string | undefined; /** Without an answer, it goes on. */ runs: boolean; copy: Copy }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set())
  const from = all ? 0 : Math.max(0, steps.length - LATEST)
  const failed = steps.slice(0, from).filter((s) => s.failed).length
  // The button pressed goes away: the focus stays here.
  const stay = (): void => box.current!.focus()
  if (steps.length === 0) return null
  return (
    <div ref={box} className={going ? 'con going' : 'con'} role="group" aria-label={t('Commands')} tabIndex={-1}>
      {from > 0 && (
        <button
          type="button"
          className="con-more"
          onClick={() => {
            stay()
            setAll(true)
          }}
        >
          {from === 1 ? t('See the one before') : t('See the {n} before', { n: from })}
          {failed > 0 && ' · '}
          {failed > 0 && <span className="con-bad">{failed === 1 ? t('1 failed') : t('{n} failed', { n: failed })}</span>}
        </button>
      )}
      {steps.slice(from).map((s, i) => (
        <One
          key={from + i}
          s={s}
          folder={folder}
          runs={runs}
          copy={copy}
          open={open.has(from + i)}
          onOpen={() => {
            stay()
            setOpen(new Set(open).add(from + i))
          }}
        />
      ))}
    </div>
  )
}

function One({ s, folder, runs, copy, open, onOpen }: { s: ChatStep; folder: string | undefined; runs: boolean; copy: Copy; open: boolean; onOpen: () => void }) {
  const t = useT()
  const [copied, setCopied] = useState<boolean | null>(null)
  const command = s.command!
  const lines = s.out ? s.out.split('\n') : []
  const seen = open ? lines : lines.slice(s.failed ? -ENDS_FAILED : -ENDS)
  const hidden = lines.length - seen.length
  return (
    <div className={s.failed ? 'con-one con-failed' : 'con-one'}>
      <div className="con-run">
        <span className="con-sign" aria-hidden="true">
          ❯
        </span>
        {/* Focusable so a long line scrolls by keyboard. */}
        <pre tabIndex={0}>
          <code>
            {folder ? nearer(command, folder) : command}
            {s.cut && '…'}
          </code>
        </pre>
        {s.failed && <span className="sr-only ph-only">{t('failed@@step')}</span>}
        {runs && s.out === undefined && !s.lost && (
          <span className="con-going">
            <Icon name="working" size={14} />
            <span className="sr-only ph-only">{t('working')}</span>
          </span>
        )}
        {!s.cut && (
          <button type="button" onClick={() => void copy(command).then(setCopied)}>
            {copied === null ? t('Copy') : copied ? t('Copied') : t('It was not copied')}
          </button>
        )}
      </div>
      {hidden > 0 && (
        <button type="button" className="con-more" onClick={onOpen}>
          {hidden === 1 ? t('See 1 more line') : t('See {n} more lines', { n: hidden })}
        </button>
      )}
      {hidden === 0 && s.more !== undefined && <p className="con-more">{s.more === 1 ? t('1 line more in the terminal') : t('{n} lines more in the terminal', { n: s.more })}</p>}
      {seen.length > 0 && (
        <pre className="con-out" tabIndex={0}>
          {seen.join('\n')}
        </pre>
      )}
    </div>
  )
}
