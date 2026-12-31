import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ScriptTried } from '../../preload/api'
import { rejection } from '../components/Problem'
import { useT } from '../ui'

interface Props {
  repoId: string | undefined
  text: string
  onText: (text: string) => void
  script: string
  onScript: (script: string) => void
  /** AU47: what it failed with; Claude mends it as the form opens. */
  mend: string | undefined
  busy: boolean
  onBusy: (busy: boolean) => void
  /** The field main refused. */
  wrong: string | undefined
  onFail: (failed: { error: string; detail?: string } | null) => void
  /** Before the script. */
  children: ReactNode
}

/** AU43, AU44: what to watch and the script that does, by Claude's hand or one's own, tried before it is approved. */
export function ScriptFields({ repoId, text, onText, script, onScript, mend, busy, onBusy, wrong, onFail, children }: Props) {
  const t = useT()
  /** What came of trying, and of which text. */
  const [tried, setTried] = useState<{ of: string; got: Exclude<ScriptTried, { error: string }> }>()
  const [writing, setWriting] = useState(false)
  const [trying, setTrying] = useState(false)
  const answer = useRef<HTMLDivElement>(null)
  useEffect(() => void answer.current?.scrollIntoView({ block: 'nearest' }), [tried])
  /** What there was before Claude's, for as long as the form is open. */
  const [before, setBefore] = useState<string>()
  const bad = (field: string): true | undefined => (wrong === field ? true : undefined)

  const call = async <R extends object>(ask: () => Promise<R | { error: string }>, why: string): Promise<R | undefined> => {
    onBusy(true)
    onFail(null)
    const r = await ask().catch((e: unknown) => ({ error: why, detail: rejection(e) }))
    onBusy(false)
    if (!('error' in r)) return r
    onFail(r)
    return undefined
  }
  const attempt = async (): Promise<void> => {
    setTried(undefined)
    setTrying(true)
    const got = await call(() => window.atril.automations.tryScript(repoId!, script), t('I could not try the script.'))
    setTrying(false)
    if (got) setTried({ of: script, got: got as Exclude<ScriptTried, { error: string }> })
  }
  const write = async (error?: string): Promise<void> => {
    setWriting(true)
    const got = await call(() => window.atril.automations.writeScript({ repoId: repoId!, text, ...(error !== undefined && { script, error }) }), t('I could not ask Claude.'))
    setWriting(false)
    if (!got) return
    setBefore(script)
    onScript((got as { script: string }).script)
  }
  const mended = useRef(false)
  useEffect(() => {
    if (mend === undefined || mended.current) return
    mended.current = true
    void write(mend)
  }, [])

  const failed = tried?.of === script && !tried.got.ok ? tried.got.lines : undefined
  return (
    <>
      <label>
        {t('What there is to watch')}
        <textarea rows={2} value={text} maxLength={2000} aria-invalid={bad('text')} onChange={(e) => onText(e.target.value)} />
      </label>
      <div className="auto-try">
        <button type="button" className="btn" disabled={busy || text.trim() === '' || !repoId} onClick={() => void write()}>
          {writing ? t('Claude is writing it…') : t('Write it with Claude')}
        </button>
        <p>{t('It uses a little of your plan, only this time. Or write it yourself.')}</p>
      </div>
      {children}
      <label>
        {t('The script')}
        <textarea className="auto-script" rows={8} spellCheck={false} value={script} maxLength={20_000} readOnly={writing} aria-invalid={bad('script')} onChange={(e) => onScript(e.target.value)} />
      </label>
      {before !== undefined && (
        <p>
          {t('Claude wrote it: read it and try it before you approve it.')}{' '}
          <button type="button" className="linklike" onClick={() => (onScript(before), setBefore(undefined))}>
            {t('Undo')}
          </button>
        </p>
      )}
      <p>{t('Each line it prints is news; if it prints nothing, all is well. It runs on this Mac with your rights.')}</p>
      <div className="auto-try">
        <button type="button" className="btn" disabled={busy || script.trim() === '' || !repoId} onClick={() => void attempt()}>
          {trying ? t('Trying it…') : t('Try it now')}
        </button>
        {tried?.of === script && (
          <div ref={answer} role="status" className={failed && 'wrong'}>
            {failed ? t('It failed:') : tried.got.lines.length ? t('It works and would tell you this:') : t('It works and found nothing.')}
            {tried.got.lines.length > 0 && (
              <ul>
                {tried.got.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {failed && (
          <button type="button" className="btn" disabled={busy || text.trim() === ''} onClick={() => void write(failed.join('\n'))}>
            {t('Fix it with Claude')}
          </button>
        )}
      </div>
    </>
  )
}
