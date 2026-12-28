import { useEffect, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import type { PhoneDoor } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

const LOOK_EVERY = 2000

function Code({ url }: { url: string }) {
  const t = useT()
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  const n = qr.getModuleCount()
  const at = [...Array(n).keys()]
  return (
    // Four empty modules around it, as a camera needs them.
    <svg className="phone-qr" role="img" aria-label={t('Code to scan with your phone')} viewBox={`-4 -4 ${n + 8} ${n + 8}`} shapeRendering="crispEdges">
      <path d={at.flatMap((y) => at.filter((x) => qr.isDark(y, x)).map((x) => `M${x} ${y}h1v1h-1z`)).join('')} />
    </svg>
  )
}

/** PH12, PH13: the door by which the person's phone comes in. */
export function Phone({ onState }: { onState: (door: 'open' | 'shut' | 'stuck') => void }) {
  const t = useT()
  const [door, setDoor] = useState<PhoneDoor | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ detail: string; again: () => void } | null>(null)
  /** Who was here when the code was asked for: another one is who scanned it. */
  const [before, setBefore] = useState<string[] | null>(null)
  /** What was asked before the last press does not say how it stands after it. */
  const presses = useRef(0)

  const told = (now: PhoneDoor): void => {
    setDoor(now)
    onState(now.trouble ? 'stuck' : now.on ? 'open' : 'shut')
  }
  const ask = async (answer: Promise<PhoneDoor>, again: () => void): Promise<void> => {
    presses.current++
    setBusy(true)
    setFailed(null)
    try {
      told(await answer)
    } catch (err) {
      setFailed({ detail: rejection(err), again })
    } finally {
      setBusy(false)
    }
  }
  const read = (): void => void ask(window.atril.phone.get(), read)
  const turn = (on: boolean): void => {
    setBefore(null)
    void ask(window.atril.phone.turn(on), () => turn(on))
  }
  const add = (): void => {
    setBefore(door!.phones.map((p) => p.id))
    void ask(window.atril.phone.code(), add)
  }
  const remove = (id: string): void => void ask(window.atril.phone.remove(id), () => remove(id))
  useEffect(read, [])
  useEffect(() => {
    if (!door?.on) return
    const timer = setInterval(() => {
      const n = presses.current
      void window.atril.phone.get().then((now) => n === presses.current && told(now), () => undefined)
    }, LOOK_EVERY)
    return () => clearInterval(timer)
  }, [door?.on])

  const trouble = door?.trouble
  const open = door?.on === true && !trouble
  const came = before && door!.phones.find((p) => !before.includes(p.id))
  return (
    <section className="scard oai" aria-labelledby="phone-h">
      <h3 id="phone-h">{t('Your phone')}</h3>
      <p className="hint2">{t('See your works from your phone, on the same Wi-Fi as this Mac. It is kept as an app from its browser, with no store.')}</p>
      <div className="arow">
        <span id="phone-sw">{t('Let your phone in')}</span>
        <button type="button" role="switch" className="sw" aria-checked={door?.on === true} aria-labelledby="phone-sw" disabled={busy || !door} onClick={() => turn(!door!.on)} />
      </div>
      <p className="hint2">{t('Only turn it on in a network you trust: someone in that same network could get in between, write to your agents and read your files.')}</p>
      {trouble && (
        <Problem
          what={
            trouble.why === 'taken'
              ? t("Another program is using the port of Atril's phone.")
              : trouble.why === 'keychain'
                ? t('The key could not be kept in the Keychain.')
                : trouble.why === 'moved'
                  ? t('This Mac is in another network than the one you turned this on in.')
                  : t('This Mac is not in any local network.')
          }
          cant={trouble.why === 'moved' ? t('Your phone cannot come in. If you open it here, each phone has to scan a code again.') : t('Your phone cannot come in until then; the rest of Atril goes on.')}
          fix={trouble.why === 'moved' ? t('Open it here') : trouble.why === 'keychain' ? t('Open Keychain Access') : t('Try again')}
          busy={busy}
          onFix={() => (trouble.why === 'keychain' ? void window.atril.settings.openKeychain() : turn(true))}
          detail={trouble.detail}
        />
      )}
      {failed && <Problem what={t('Atril could not do it.')} cant={t('Everything stays as it was.')} fix={t('Try again')} busy={busy} onFix={failed.again} detail={failed.detail} />}
      {open && (
        <>
          <ul className="phone-list" aria-label={t('Phones')}>
            {door.phones.map((p) => (
              <li key={p.id} className="arow">
                <span>
                  <b>{p.name === 'Phone' ? t('Phone@@device') : p.name}</b>{' '}
                  <small>{p === came ? t('It has just come in') : p.last ? t('Last here: {when}', { when: ago(t, p.last / 1000, Date.now()) }) : t('It has not come since Atril opened')}</small>
                </span>
                <button type="button" className="btn" disabled={busy} onClick={() => remove(p.id)}>
                  {t('Remove')}
                </button>
              </li>
            ))}
          </ul>
          {door.code ? (
            <div className="phone-code">
              <Code url={door.code.url} />
              <p>{t("Scan it with your phone's camera. It lasts 10 minutes and serves for one phone.")}</p>
            </div>
          ) : (
            <button type="button" className="btn p" disabled={busy} onClick={add}>
              {t('Add a phone')}
            </button>
          )}
          <p className="hint2" role="status">
            {came ? t('Connected. To have it at hand, add the page to its home screen. If it is not yours, remove it.') : ''}
          </p>
        </>
      )}
    </section>
  )
}
