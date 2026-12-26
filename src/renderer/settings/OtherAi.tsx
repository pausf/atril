import { useEffect, useRef, useState } from 'react'
import type { DoorCopy, DoorState } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

/** MC11, MC12: the door by which another AI uses Atril. */
export function OtherAi({ onState }: { onState: (door: 'open' | 'shut' | 'stuck') => void }) {
  const t = useT()
  const [door, setDoor] = useState<DoorState | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<DoorCopy | 'key' | null>(null)
  const [failed, setFailed] = useState<{ detail: string; again: () => void } | null>(null)

  /** What was asked before the last press does not say how it stands after it. */
  const presses = useRef(0)

  const ask = async (answer: Promise<DoorState>, again: () => void): Promise<boolean> => {
    presses.current++
    setBusy(true)
    setFailed(null)
    setCopied(null)
    try {
      const now = await answer
      setDoor(now)
      onState(now.trouble ? 'stuck' : now.on ? 'open' : 'shut')
      return !now.trouble
    } catch (err) {
      setFailed({ detail: rejection(err), again })
      return false
    } finally {
      setBusy(false)
    }
  }
  const read = (): void => void ask(window.atril.mcp.get(), read)
  const turn = (on: boolean): void => void ask(window.atril.mcp.turn(on), () => turn(on))
  const act = (on: boolean): void => void ask(window.atril.mcp.acts(on), () => act(on))
  const renew = async (): Promise<void> => {
    if (await ask(window.atril.mcp.renew(), () => void renew())) setCopied('key')
  }
  const copy = async (what: DoorCopy): Promise<void> => {
    setFailed(null)
    try {
      if (!(await window.atril.mcp.copy(what))) throw new Error('no key')
      setCopied(what)
    } catch (err) {
      setFailed({ detail: rejection(err), again: () => void copy(what) })
    }
  }
  useEffect(read, [])
  const open = door?.on === true && !door.trouble
  useEffect(() => {
    if (!open) return
    const timer = setInterval(() => {
      const n = presses.current
      void window.atril.mcp.get().then((now) => n === presses.current && setDoor(now), () => undefined)
    }, 5000)
    return () => clearInterval(timer)
  }, [open])

  const trouble = door?.trouble
  return (
    <section className="scard oai" aria-labelledby="oai-h">
      <h3 id="oai-h">{t('Connect another AI')}</h3>
      <p className="hint2">{t('Another AI of this Mac, or your robot, can see through MCP what Atril sees: works, conversations, MRs, tests, bots and pods, and learn of each notice as it comes. It only looks, unless you let it do things.')}</p>
      <div className="arow">
        <span id="oai-sw">{t('Let them in')}</span>
        <button type="button" role="switch" className="sw" aria-checked={door?.on === true} aria-labelledby="oai-sw" disabled={busy || !door} onClick={() => turn(!door?.on)} />
      </div>
      {trouble && (
        <Problem
          what={trouble.why === 'taken' ? t('Another program is using the port of Atril.') : trouble.why === 'keychain' ? t('The key could not be kept in the Keychain.') : t('The door for other AIs did not open.')}
          cant={t('No other AI can come in until then; the rest of Atril goes on.')}
          fix={t('Try again')}
          busy={busy}
          onFix={() => turn(true)}
          detail={trouble.detail}
        />
      )}
      {failed && <Problem what={t('Atril could not do it.')} cant={t('Everything stays as it was.')} fix={t('Try again')} busy={busy} onFix={failed.again} detail={failed.detail} />}
      {open && (
        <>
          <div className="arow">
            <span id="oai-acts">{t('Let them do things')}</span>
            <button type="button" role="switch" className="sw" aria-checked={door.acts} aria-labelledby="oai-acts" aria-describedby="oai-acts-d" disabled={busy} onClick={() => act(!door.acts)} />
          </div>
          <p className="hint2" id="oai-acts-d">
            {t('Write to your agents, start works, run tests. What is published, deleted or installed is still asked to you, whole, in Atril.')}
          </p>
          <p className="oai-at">
            <span>{t('Address')}</span>
            <code>{door.address}</code>
          </p>
          <div className="oai-do">
            <button type="button" className="btn p" onClick={() => void copy('claude')}>
              {t('Copy for Claude Code')}
            </button>
            <button type="button" className="btn" onClick={() => void copy('other')}>
              {t('Copy for another AI')}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => void renew()}>
              {t('Change the key')}
            </button>
          </div>
          <p className="hint2" role="status">
            {copied === 'claude'
              ? t('Copied: paste it into a terminal.')
              : copied === 'other'
                ? t("Copied: paste it into the other AI's MCP settings.")
                : copied === 'key'
                  ? t('Key changed: whoever had the old one stays out until you copy it again.')
                  : ''}
          </p>
          <p className="hint2">
            {t('What you copy carries the key: give it only to whom you want to see everything.')} {door.last ? t('Last asked: {when}', { when: ago(t, door.last / 1000, Date.now()) }) : t('Nobody has asked for anything since Atril opened.')}
          </p>
        </>
      )}
    </section>
  )
}
