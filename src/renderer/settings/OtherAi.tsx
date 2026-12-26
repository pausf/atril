import { useEffect, useState } from 'react'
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

  const ask = async (answer: Promise<DoorState>, again: () => void): Promise<boolean> => {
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
  const renew = async (): Promise<void> => {
    if (await ask(window.atril.mcp.renew(), () => void renew())) setCopied('key')
  }
  const copy = async (what: DoorCopy): Promise<void> => {
    setFailed(null)
    try {
      await window.atril.mcp.copy(what)
      setCopied(what)
    } catch (err) {
      setFailed({ detail: rejection(err), again: () => void copy(what) })
    }
  }
  useEffect(read, [])

  const trouble = door?.trouble
  const cant = t('No other AI can come in until then; the rest of Atril goes on.')
  return (
    <section className="scard oai" aria-labelledby="oai-h">
      <h3 id="oai-h">{t('Connect another AI')}</h3>
      <p className="hint2">{t('Another AI of this Mac, or your robot, can see through MCP what Atril sees: works, conversations, MRs, tests, bots and pods, and learn of each notice as it comes. It only looks: it changes nothing.')}</p>
      <div className="arow">
        <span id="oai-sw">{t('Let them in')}</span>
        <button type="button" role="switch" className="sw" aria-checked={door?.on === true} aria-labelledby="oai-sw" disabled={busy || !door} onClick={() => turn(!door?.on)} />
      </div>
      {trouble && (
        <Problem
          what={trouble.why === 'taken' ? t('Another program is using the port of Atril.') : trouble.why === 'keychain' ? t('The key could not be kept in the Keychain.') : t('The door for other AIs did not open.')}
          cant={cant}
          fix={t('Try again')}
          busy={busy}
          onFix={() => turn(true)}
          detail={trouble.detail}
        />
      )}
      {failed && <Problem what={t('Atril could not do it.')} cant={cant} fix={t('Try again')} busy={busy} onFix={failed.again} detail={failed.detail} />}
      {door?.on && !trouble && (
        <>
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
