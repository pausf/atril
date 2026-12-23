import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProofVideo as Answer } from '../../preload/api'
import { Problem, rejection, ReplyProblem } from '../components/Problem'
import { useT } from '../ui'

/** W1440: the bundled skill that records the videos and rewrites the MR's description. */
const PREPARE = '/libretto:libretto-pr'

/** W1132, W1133: a work whose open MR has no proof video says so; asked on selection and on each press, never polled. */
export function ProofVideo({ workspaceId }: { workspaceId: string }) {
  const t = useT()
  const [answer, setAnswer] = useState<Answer>(null)
  const [sent, setSent] = useState<'no' | 'sending' | 'yes' | { error: string; fix?: 'reopen' }>('no')
  // Only the newest ask's answer shows; the parent's key drops a previous work's.
  const latest = useRef(0)

  const ask = useCallback(
    (fresh: boolean): void => {
      const mine = ++latest.current
      const done = (a: Answer): void => {
        if (mine !== latest.current) return
        setAnswer(a)
        setSent('no')
      }
      void window.atril.flow.proof(workspaceId, fresh).then(done, (e: unknown) => done({ error: t('Could not check whether the MR has a proof video.'), detail: rejection(e) }))
    },
    [workspaceId, t]
  )

  useEffect(() => {
    ask(false)
  }, [ask])

  if (!answer) return null
  if ('error' in answer) return <Problem what={answer.error} cant={t('The missing-video warning stays hidden until it can be read.')} fix={t('Check again')} onFix={() => ask(true)} detail={answer.detail} />
  if (answer.video) return null
  const send = (): void => {
    latest.current++ // a check still out must not bring the button back
    setSent('sending')
    void window.atril.status.compose(workspaceId, PREPARE).then(
      (r) => setSent('ok' in r ? 'yes' : r),
      (e: unknown) => setSent({ error: rejection(e) })
    )
  }
  if (typeof sent === 'object')
    return <ReplyProblem key={sent.error} workspaceId={workspaceId} what={sent.error} gone={sent.fix === 'reopen'} cant={t('The MR still has no proof video.')} onRetry={send} onReopened={() => setSent('no')} />
  return (
    <Problem
      what={t('The MR has no proof video')}
      cant={sent === 'yes' ? t('Sent. When the agent finishes, check again.') : t('Ask the agent: it records the app doing the change and the tests passing, and links them in the MR description.')}
      fix={sent === 'yes' ? undefined : t('Ask the agent')}
      onFix={send}
      alt={t('Check again')}
      onAlt={() => ask(true)}
      busy={sent === 'sending'}
      detail=""
    />
  )
}
