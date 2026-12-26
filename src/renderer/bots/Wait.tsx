import { useState } from 'react'
import type { Bot, BotQuestion, BotResult, BotWait } from '../../preload/api'
import { permissionKind } from '../../preload/standing'
import { useT } from '../ui'

type Go = (call: Promise<BotResult>) => Promise<boolean>

function Question({ q, chosen, onChange }: { q: BotQuestion; chosen: string[]; onChange: (to: string[]) => void }) {
  const t = useT()
  const flip = (label: string): void => onChange(!q.several ? [label] : chosen.includes(label) ? chosen.filter((c) => c !== label) : [...chosen, label])
  return (
    <fieldset>
      <legend>{q.question}</legend>
      {q.detail && <p>{q.detail}</p>}
      {q.options.length === 0 ? (
        <textarea rows={2} aria-label={t('Your answer')} value={chosen[0] ?? ''} onChange={(e) => onChange([e.target.value])} />
      ) : (
        q.options.map((o) => (
          <label key={o.label}>
            <input type={q.several ? 'checkbox' : 'radio'} name={q.id} checked={chosen.includes(o.label)} onChange={() => flip(o.label)} />
            <span>
              <b>{o.label}</b>
              {o.description && <small>{o.description}</small>}
            </span>
          </label>
        ))
      )}
    </fieldset>
  )
}

/** BT5: something a bot waits for the person to say. */
export function Wait({ bot, wait, go, onOpen }: { bot: Bot; wait: BotWait; go: Go; onOpen: () => void }) {
  const t = useT()
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const send = async (call: Promise<BotResult>): Promise<void> => {
    setBusy(true)
    await go(call)
    setBusy(false)
  }
  if (wait.kind === 'there')
    return (
      <section className="bot-wait" aria-label={t('It waits for you in OpenBot.')}>
        <p>{t('This one is only answered in OpenBot: it can be a password or something in its browser.')}</p>
        <button type="button" className="btn p" onClick={onOpen}>
          {t('Open OpenBot')}
        </button>
      </section>
    )
  if (wait.kind === 'allow') {
    const rows = [
      [t('Folder'), wait.cwd],
      [t('Writes in'), wait.writes],
      [t('Why@@permission'), wait.reason],
      [t('Permissions'), wait.permissions]
    ].filter((r): r is [string, string] => r[1] !== undefined)
    return (
      <section className="bot-wait" aria-label={t('{name} asks for your permission', { name: bot.name })}>
        <b>{t('{name} asks for your permission', { name: bot.name })}</b>
        <pre tabIndex={0}>{wait.command ?? permissionKind(t, wait.what)}</pre>
        <dl>
          {[...(wait.command ? [[t('Kind'), permissionKind(t, wait.what)] as const] : []), ...rows].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="acts">
          <button type="button" className="btn" disabled={busy} onClick={() => void send(window.atril.bots.allow(bot.id, wait.id, false))}>
            {t('Deny')}
          </button>
          <button type="button" className="btn p" disabled={busy} onClick={() => void send(window.atril.bots.allow(bot.id, wait.id, true))}>
            {t('Allow')}
          </button>
        </div>
      </section>
    )
  }
  const said = Object.fromEntries(wait.questions.map((q) => [q.id, (answers[q.id] ?? []).map((a) => a.trim()).filter(Boolean)]))
  return (
    <section className="bot-wait" aria-label={t('{name} asks you', { name: bot.name })}>
      {wait.questions.map((q) => (
        <Question key={q.id} q={q} chosen={answers[q.id] ?? []} onChange={(to) => setAnswers((a) => ({ ...a, [q.id]: to }))} />
      ))}
      <div className="acts">
        <button type="button" className="btn p" disabled={busy || Object.values(said).some((a) => a.length === 0)} onClick={() => void send(window.atril.bots.answer(bot.id, wait.id, said))}>
          {t('Answer')}
        </button>
      </div>
    </section>
  )
}
