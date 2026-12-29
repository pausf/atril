import { useCallback, useEffect, useRef, useState } from 'react'
import type { NewTests as Answer, TestSeen } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useT, type T } from '../ui'

const DOT: Record<TestSeen, { cls: string; label: (t: T) => string }> = {
  'red-green': { cls: 'rg both', label: (t) => t('Seen red, then green') },
  green: { cls: 'rg green', label: (t) => t('Only seen green') },
  red: { cls: 'rg red', label: (t) => t('Seen red, not green yet') }
}

/** W1125, W1126: each new test file with what the agent's own runs showed; asked again on each boxes answer. */
export function NewTests({ workspaceId, tick }: { workspaceId: string; tick: number }) {
  const t = useT()
  const [answer, setAnswer] = useState<Answer | null>(null)
  const busy = useRef(false)
  // Only the newest ask's answer shows: a press does not wait for a pending poll.
  const latest = useRef(0)

  const ask = useCallback(
    (now = false): void => {
      if (busy.current && !now) return
      const mine = ++latest.current
      busy.current = true
      const done = (a: Answer | null, failed = false): void => {
        if (mine !== latest.current) return
        busy.current = false
        // W1796: a list already shown outlives a read that failed.
        setAnswer((was) => (failed && was && !('error' in was) ? was : a))
      }
      void window.atril.flow.tests(workspaceId).then((a) => done(a), (e: unknown) => done({ error: t("Could not read this work's new tests."), detail: rejection(e) }, true))
    },
    [workspaceId, t]
  )

  useEffect(() => ask(), [ask, tick])

  if (!answer) return null
  if ('error' in answer) return <Problem what={answer.error} cant={t('Its red and green dots stay hidden until they can be read.')} fix={t('Try again')} onFix={() => ask(true)} detail={answer.detail} />
  if (answer.files.length === 0) return null
  return (
    <section className="ftests" aria-label={t('New tests')}>
      <p className="fa-title">{t('New tests')}</p>
      <ul>
        {answer.files.map((f) => {
          const name = f.path.split('/').pop() ?? f.path
          const dot = f.seen && DOT[f.seen]
          return (
            <li key={f.path} aria-label={dot ? undefined : t('{file}: not run yet', { file: name })}>
              {dot && <span className={dot.cls} role="img" aria-label={dot.label(t)} title={dot.label(t)} />}
              <span className="rg-name" title={f.path}>
                {name}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
