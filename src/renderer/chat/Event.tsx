import { useContext, useEffect, useState } from 'react'
import type { ChatEvent } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useDraft } from '../given'
import { useLocale, useT } from '../ui'
import { BoxTakes } from './Again'
import { eventLabel, Happened, haltWords, refills } from './Happened'
import { writeInBox } from './Next'

/** W1677: why the agent does not go on, and the way out. */
function Halted({ work, e }: { work: string; e: ChatEvent }) {
  const t = useT()
  const locale = useLocale()
  const takes = useContext(BoxTakes)
  const { text, files } = useDraft(work)
  const until = Date.parse(e.until!)
  const [, refilled] = useState(false)
  /** The Terminal did not open. */
  const [refused, setRefused] = useState<string>()
  useEffect(() => {
    // Past 24 days a timer goes off at once. With no time, or one gone by, there is nothing new to say then.
    const timer = setTimeout(() => refilled(true), Math.min(until - Date.now(), 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [until])
  const waits = refills(e)
  const cant = haltWords(t, locale, e)
  const goes = !waits && takes && !text.trim() && files.length === 0
  return (
    <Problem
      quiet
      what={eventLabel(t, e)}
      cant={refused ?? cant}
      fix={e.what === 'login' ? t('Sign in') : goes ? t('Tell it to go on') : undefined}
      onFix={() => (e.what === 'login' ? void window.atril.installTool('claude-login').then((r) => setRefused('error' in r ? r.error : undefined)) : writeInBox(work, t('Go on from where you left off')))}
      detail={e.text}
    />
  )
}

/** W1674: something that happened in the conversation. `now`: nothing said or done after it. */
export function Event({ work, e, now }: { work: string; e: ChatEvent; now: boolean }) {
  if (now && e.what !== 'stopped') return <Halted work={work} e={e} />
  return <Happened e={e} />
}
