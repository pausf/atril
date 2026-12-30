import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import type { Bot, Bots } from '../../preload/api'
import type { BotTalking } from '../bots/BotTalk'

/** The panel that is not a bot's. */
export const HEARD = Symbol('heard')

/** BT28, BT39, W1841: which panel is open at the right of Batuta, a bot's or «What matters»; OpenBot is asked more often while it is a bot's (BT4). */
export function useOpenPanel(openbot: Bots, talk: BotTalking, on: boolean, anyWork: boolean) {
  const [open, setOpen] = useState<string | typeof HEARD | null>(null)
  const openBot = typeof open === 'string' ? open : null
  // What it last had, for while OpenBot is quiet.
  const [kept, setKept] = useState<Bot[]>([])
  if (openBot !== null && openbot.state === 'ok' && openbot.bots !== kept) setKept(openbot.bots)
  const bots = openbot.state === 'ok' ? openbot.bots : openBot === null ? [] : kept
  const bot = bots.find((b) => b.id === openBot)
  if (open !== null && (!on || (open === HEARD ? !anyWork : !bot))) setOpen(null)
  const watching = openBot !== null
  useEffect(() => {
    if (!watching) return
    window.atril.bots.watch(true)
    return () => window.atril.bots.watch(false)
  }, [watching])
  // Closed by itself with the last work, the focus goes to what is there now.
  const wasHeard = useRef(false)
  useEffect(() => {
    if (wasHeard.current && !anyWork && document.activeElement === document.body) document.querySelector<HTMLElement>('.bt-none button')?.focus()
    wasHeard.current = open === HEARD
  }, [open])
  const close = (): void => {
    const button = (): HTMLElement | null => document.querySelector(openBot === null ? '.bt-heard' : `:is(.bt-bots, .corner) [data-bot="${openBot}"]`)
    button()?.focus()
    flushSync(() => setOpen(null))
    // One that was only there for being open has gone with it.
    if (!button()) document.querySelector<HTMLElement>(':is(.bt-bots, .corner) > button:last-child')?.focus()
  }
  const press = (id: string | typeof HEARD): void => {
    if (id === open) return close()
    if (typeof id === 'string' && talk.failed?.to !== id) talk.setFailed(null)
    setOpen(id)
  }
  const onEscape = (e: KeyboardEvent): void => {
    // The button of another panel.
    if (e.currentTarget.getAttribute('aria-pressed') === 'false') return
    if (e.key !== 'Escape' || open === null || e.nativeEvent.isComposing || document.querySelector('[aria-modal="true"]')) return
    e.preventDefault()
    close()
  }
  /** For the dock's bar: the one that is open does not leave it. */
  const data: Bots = openBot === null ? openbot : { state: 'ok', bots }
  return { data, bots, bot, open: openBot, listening: open === HEARD, press, close, onEscape }
}

export type OpenPanel = ReturnType<typeof useOpenPanel>
