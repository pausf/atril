import { useContext, useEffect, useState } from 'react'
import type { ChatEvent } from '../../preload/api'
import { resetLabel } from '../components/Footer'
import { Icon, type IconName } from '../components/Icon'
import { Problem } from '../components/Problem'
import { useDraft } from '../given'
import { useLocale, useT, type T } from '../ui'
import { BoxTakes } from './Again'
import { writeInBox } from './Next'

const OPEN_LINES = 8
const ICONS: Record<ChatEvent['what'], IconName> = {
  limit: 'paused',
  login: 'lock',
  slept: 'idle',
  failed: 'a-fail',
  stopped: 'stopped',
  background: 'done',
  ran: 'a-run',
  recap: 'a-says',
  scheduled: 'automations',
  killed: 'stopped',
  note: 'notices',
  hook: 'a-tool'
}

/** What it calls the task, that Claude Code puts between quotes. */
const named = (text: string): string => /"(.+)"/s.exec(text)?.[1] ?? text

/** W1678: what happened, in the person's language. */
export function eventLabel(t: T, e: ChatEvent): string {
  switch (e.what) {
    case 'limit':
      return t("You have used up your plan's limit")
    case 'login':
      return t('Claude needs you to sign in again')
    case 'slept':
      return t('The Mac went to sleep half way through the answer')
    case 'failed':
      return t('Claude could not answer')
    case 'stopped':
      return t('You stopped it here')
    case 'background':
      return e.bad ? t('It failed in the background: {name}', { name: named(e.text) }) : t('It ended in the background: {name}', { name: named(e.text) })
    case 'ran':
      return e.command ?? t('What the command printed')
    case 'recap':
      return t('While you were away')
    case 'scheduled':
      return t('A scheduled task woke it up')
    case 'killed':
      return t('The subagents it had running were stopped')
    case 'note':
      return e.text
    case 'hook':
      return e.bad ? t('An automatic check made it go on') : t('An automatic check has something to say')
  }
}

/** W1677: why the agent does not go on, and the way out. */
function Halted({ work, e }: { work: string; e: ChatEvent }) {
  const t = useT()
  const locale = useLocale()
  const takes = useContext(BoxTakes)
  const { text, files } = useDraft(work)
  const left = Date.parse(e.until ?? '') - Date.now()
  const [, refilled] = useState(false)
  /** The Terminal did not open. */
  const [refused, setRefused] = useState<string>()
  useEffect(() => {
    // Past 24 days a timer goes off at once.
    if (!(left > 0 && left < 2 ** 31)) return
    const timer = setTimeout(() => refilled(true), left)
    return () => clearTimeout(timer)
  }, [left])
  const waits = e.what === 'limit' && left > 0
  const cant = waits
    ? t('It cannot go on until the plan refills: {when}.', { when: resetLabel(t, locale, e.until!)! })
    : { limit: t('The plan has refilled: it can go on.'), login: t('It cannot go on until you do.'), slept: t('Its work so far is saved.'), failed: t('Its work so far is saved. The detail has what Claude Code said.') }[e.what as 'limit']
  const goes = e.what !== 'login' && !waits && takes && !text.trim() && files.length === 0
  return (
    <Problem
      quiet
      what={eventLabel(t, e)}
      cant={refused ?? cant}
      fix={e.what === 'login' ? t('Sign in') : goes ? t('Tell it to go on') : undefined}
      onFix={() => (e.what === 'login' ? void window.atril.installTool('claude-login').then((r) => setRefused(r && 'error' in r ? r.error : undefined)) : writeInBox(work, t('Go on from where you left off')))}
      detail={e.text}
    />
  )
}

/** W1674: something that happened in the conversation. `now`: nothing said or done after it. */
export function Event({ work, e, now }: { work: string; e: ChatEvent; now: boolean }) {
  const t = useT()
  if (now && e.what !== 'stopped') return <Halted work={work} e={e} />
  const said = eventLabel(t, e)
  if (e.what === 'recap')
    return (
      <div className="ch-recap" role="note" aria-label={said}>
        <b>{said}</b>
        {/* Claude Code ends it with how to turn it off, in its own settings. */}
        <p>{e.text.replace(/\s*\([^()]*\/config\)$/, '')}</p>
      </div>
    )
  // A check that made it go on did its job.
  const bad = e.bad && e.what === 'background'
  const line = (
    <>
      <Icon name={bad ? 'a-fail' : ICONS[e.what]} size={16} />
      {e.what === 'ran' && e.command !== undefined ? <code>{said}</code> : <span>{said}</span>}
    </>
  )
  const kind = `ch-ev ev-${e.what}${bad ? ' bad' : ''}`
  if (e.text === '' || (e.text === said && said.length <= 80)) return <p className={kind}>{line}</p>
  return (
    <details className={kind} open={e.what === 'ran' && e.text.split('\n').length <= OPEN_LINES}>
      <summary>{line}</summary>
      {e.what === 'ran' ? <pre>{e.text}</pre> : <p>{e.text}</p>}
    </details>
  )
}
