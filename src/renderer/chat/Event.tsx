import { createContext, useContext, useState } from 'react'
import type { ChatEvent } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useDraft } from '../given'
import { useLocale, useT } from '../ui'
import { openTune } from '../components/Effort'
import { BoxTakes } from './Again'
import { eventLabel, Happened, haltWords, refills, useRefill } from './Happened'
import { writeInBox } from './Next'

const DAY = 24 * 60 * 60_000

/** W1933: whether the work has the card of its model at hand. */
export const Tunes = createContext(false)

/** W1677: why the agent does not go on, and the way out. */
function Halted({ work, e }: { work: string; e: ChatEvent }) {
  const t = useT()
  const locale = useLocale()
  const takes = useContext(BoxTakes)
  const { text, files } = useDraft(work)
  /** The Terminal did not open. */
  const [refused, setRefused] = useState<string>()
  useRefill(e.until)
  const waits = refills(e)
  // With its session gone nothing goes on.
  const other = useContext(Tunes) && waits && takes
  const alone = waits && takes && Date.parse(e.until!) - Date.now() <= DAY
  const cant = [haltWords(t, locale, e), alone && t('Claude Code goes on by itself then if you leave it as it is.'), other && t('With another model it can go on now: choose it and tell it to go on.')].filter(Boolean).join(' ')
  const goes = !waits && takes && !text.trim() && files.length === 0
  return (
    <Problem
      quiet
      what={eventLabel(t, e)}
      cant={refused ?? cant}
      fix={e.what === 'login' ? t('Sign in') : goes ? t('Tell it to go on') : other ? t('Use another model') : undefined}
      onFix={() => (e.what === 'login' ? void window.atril.installTool('claude-login').then((r) => setRefused('error' in r ? r.error : undefined)) : other ? openTune(work) : writeInBox(work, t('Go on from where you left off')))}
      detail={e.text}
    />
  )
}

/** W1674: something that happened in the conversation. `now`: nothing said or done after it. */
export function Event({ work, e, now }: { work: string; e: ChatEvent; now: boolean }) {
  if (now && e.what !== 'stopped') return <Halted work={work} e={e} />
  return <Happened e={e} />
}
