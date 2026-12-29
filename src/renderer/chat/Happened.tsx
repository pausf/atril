import { useEffect, useState } from 'react'
import type { ChatEvent } from '../../preload/api'
import { Icon, type IconName } from '../components/Icon'
import { resetLabel } from '../quota'
import { useLocale, useT, type T } from '../ui'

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

/** W1677: the plan has yet to fill up again; what is no limit has no time, and NaN is never later. */
export const refills = (e: Partial<ChatEvent>): boolean => Date.parse(e.until!) > Date.now()
/** Draws again when that time comes. */
export function useRefill(until: string | undefined): void {
  const at = Date.parse(until!)
  // The time itself: with none yet the timer goes off at once, and a flag already set would not draw again.
  const [, refilled] = useState<number>()
  useEffect(() => {
    // Past 24 days a timer goes off at once. With no time, or one gone by, there is nothing new to say then.
    const timer = setTimeout(() => refilled(at), Math.min(at - Date.now(), 2 ** 31 - 1))
    return () => clearTimeout(timer)
  }, [at])
}
/** W1677, PH68. */
export const refillWords = (t: T, locale: string, until: string): string => t('It cannot go on until the plan refills: {when}.', { when: resetLabel(t, locale, until)! })
/** W1677: what it means that it left the agent without going on. */
export function haltWords(t: T, locale: string, e: ChatEvent): string {
  if (refills(e)) return refillWords(t, locale, e.until!)
  return { limit: t('The plan has refilled: it can go on.'), login: t('It cannot go on until you do.'), slept: t('Its work so far is saved.'), failed: t('Its work so far is saved. The detail has what Claude Code said.') }[e.what as 'limit']
}

/** W1676. */
export function Cut({ tokens }: { tokens: [number, number] | undefined }) {
  const t = useT()
  const locale = useLocale()
  const short = (n: number): string => n.toLocaleString(locale, { notation: 'compact' })
  return (
    <>
      {t('The conversation was summarised here')}
      {tokens && ` · ${t('from {before} to {after} tokens', { before: short(tokens[0]), after: short(tokens[1]) })}`}
    </>
  )
}

/** W1678: each window's stylesheet draws it. */
export function Happened({ e }: { e: ChatEvent }) {
  const t = useT()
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
      {e.command !== undefined ? <code>{said}</code> : <span>{said}</span>}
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
