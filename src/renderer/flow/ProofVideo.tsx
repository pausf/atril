import { useCallback, useEffect, useRef, useState } from 'react'
import type { ProofVideo as Answer } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

const FORGE = { github: 'GitHub', gitlab: 'GitLab' } as const

/** W1132, W1133: a work whose open MR has no «Demo» video says so; asked on selection and on each press, never polled. */
export function ProofVideo({ workspaceId }: { workspaceId: string }) {
  const t = useT()
  const [answer, setAnswer] = useState<Answer>(null)
  // Only the newest ask's answer shows; the parent's key drops a previous work's.
  const latest = useRef(0)

  const ask = useCallback(
    (fresh: boolean): void => {
      const mine = ++latest.current
      const done = (a: Answer): void => {
        if (mine === latest.current) setAnswer(a)
      }
      void window.atril.flow.proof(workspaceId, fresh).then(done, (e: unknown) => done({ error: t('Could not check whether the MR has a proof video.'), detail: rejection(e) }))
    },
    [workspaceId, t]
  )

  useEffect(() => {
    ask(false)
    return () => {
      latest.current++
    }
  }, [ask])

  if (!answer) return null
  if ('error' in answer) return <Problem what={answer.error} cant={t('The missing-video warning stays hidden until it can be read.')} fix={t('Check again')} onFix={() => ask(true)} detail={answer.detail} />
  if (answer.video) return null
  return (
    <Problem
      what={t('The MR has no proof video')}
      cant={t('Record the app doing the change (or the tests and lint passing) and link the gif or mp4 under a «Demo» heading in its description.')}
      fix={t('Open in {forge} ↗', { forge: FORGE[answer.forge] })}
      onFix={() => void window.atril.forge.open(answer.url)}
      alt={t('Check again')}
      onAlt={() => ask(true)}
      detail=""
    />
  )
}
