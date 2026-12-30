import { useEffect, useRef, useState } from 'react'
import type { Automation, AutomationDraft, AutomationResult, RepoView, When } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useLocale, useT } from '../ui'
import { about, DAYS, every, hourText } from './when'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
/** The select has one value for each kind of time; the hour goes apart. */
const kindOf = (w: When): string => ('on' in w ? w.on : w.every === 'week' ? `day-${w.day}` : w.every)

function whenOf(kind: string, at: number): When {
  if (kind === 'hour') return { every: 'hour' }
  if (kind === 'weekdays') return { every: 'weekdays', at }
  if (kind === 'merged' || kind === 'ci') return { on: kind }
  return { every: 'week', day: Number(kind.slice(4)), at }
}

/** AU8: one form for a new one, a template and an old one. */
export function AutomationDialog({ from, repos, onClose, onSaved }: { from: AutomationDraft | Automation; repos: RepoView[]; onClose: () => void; /** With the id of one just made. */ onSaved: (id?: string) => void }) {
  const t = useT()
  const locale = useLocale()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, onClose)
  const [name, setName] = useState(from.name)
  const [text, setText] = useState(from.text!)
  const [repoId, setRepoId] = useState((repos.find((r) => r.id === from.repoId) ?? repos[0])?.id)
  const [kind, setKind] = useState(kindOf(from.when))
  const [at, setAt] = useState('at' in from.when ? from.when.at : 9)
  const [bots, setBots] = useState<{ id: string; name: string }[]>(from.bot ? [from.bot] : [])
  const [botId, setBotId] = useState(from.bot?.id ?? '')
  const [ask, setAsk] = useState(from.bot?.ask ?? t('Look at why this happens and tell me what you would do. Do not change anything.'))
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ error: string; field?: string; detail?: string } | null>(null)

  useEffect(() => {
    if (from.kind === 'ask') return
    void window.atril.bots.get().then((b) => b.state === 'ok' && setBots((now) => [...now.filter((x) => !b.bots.some((y) => y.id === x.id)), ...b.bots]), () => undefined)
  }, [])
  const bot = bots.find((b) => b.id === botId)

  const go = async (call: () => Promise<AutomationResult>): Promise<void> => {
    setBusy(true)
    setFailed(null)
    const r = await call().catch((e: unknown) => ({ error: t('I could not save the automation.'), detail: rejection(e) }))
    setBusy(false)
    if ('error' in r) return setFailed(r)
    onSaved(r.id)
  }
  const save = (andRun = false): Promise<void> => {
    const draft: AutomationDraft = { ...(from.id && { id: from.id }), name, kind: from.kind, when: whenOf(kind, at), ...(from.kind !== 'stuck' && repoId && { repoId }), ...(from.kind === 'ask' && { text }), ...(bot && { bot: { id: bot.id, name: bot.name, ask } }) }
    return go(() => window.atril.automations.save(draft, andRun))
  }
  const blank = busy || name.trim() === '' || (from.kind === 'ask' && text.trim() === '') || (bot !== undefined && ask.trim() === '')
  const bad = (field: string): true | undefined => (failed?.field === field ? true : undefined)

  return (
    <div className="modal" onKeyDown={keys}>
      <div className="dlg open auto-dlg" role="dialog" aria-modal="true" aria-labelledby="auto-title" tabIndex={-1} ref={dialog}>
        <h3 id="auto-title">{from.id ? t('Edit automation') : t('New automation')}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          <label>
            {t('Name')}
            <input value={name} maxLength={80} aria-invalid={bad('name')} onChange={(e) => setName(e.target.value)} />
          </label>
          {from.kind === 'ask' ? (
            <label>
              {t('What it has to do')}
              <textarea rows={4} value={text} maxLength={2000} aria-invalid={bad('text')} onChange={(e) => setText(e.target.value)} />
            </label>
          ) : (
            <p>{about(t, from.kind)}.</p>
          )}
          <div className="auto-two">
            {from.kind !== 'stuck' && (
              <label>
                {t('Project')}
                <select value={repoId} aria-invalid={bad('repoId')} onChange={(e) => setRepoId(e.target.value)}>
                  {repos.map((r) => (
                    <option key={r.id}>{r.id}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {t('When')}
              <select id="auto-when" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="hour">{t('Every hour')}</option>
                <option value="weekdays">{t('Monday to Friday')}</option>
                {DAYS.map((d) => (
                  <option key={d} value={`day-${d}`}>
                    {every(t, locale, d)}
                  </option>
                ))}
                {from.kind !== 'stuck' && <option value="merged">{t('When an MR is merged')}</option>}
                {from.kind !== 'stuck' && <option value="ci">{t('When CI turns red')}</option>}
              </select>
            </label>
            {(kind === 'weekdays' || kind.startsWith('day-')) && (
              <label>
                {t('At')}
                <select value={at} onChange={(e) => setAt(Number(e.target.value))}>
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourText(h)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {bots.length > 0 && (
            <label>
              {t('Tell a bot')}
              <select value={botId} onChange={(e) => setBotId(e.target.value)}>
                <option value="">{t('None@@bot')}</option>
                {bots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {bot && (
            <label>
              {t('What to ask it')}
              <textarea rows={3} value={ask} maxLength={2000} aria-invalid={bad('bot')} onChange={(e) => setAsk(e.target.value)} />
            </label>
          )}
          <p>
            {bot
              ? t('The look is free. When it finds something new it wakes {name}, which uses its own plan.', { name: bot.name })
              : from.kind === 'ask'
                ? t('It uses your Claude plan: an agent opens in a work of its own, reads and tells you.')
                : t('Free: Atril does it by itself, without Claude.')}
            {(bot ? !from.id || bot.id !== from.bot?.id || ask !== from.bot.ask : from.kind === 'ask' && !from.id) && ` ${t('It starts turned off.')}`}
          </p>
          {failed && <Problem what={failed.error} detail={failed.detail ?? ''} />}
          {asking ? (
            <div key="asking" className="acts" role="group" aria-label={t('Delete «{name}»?', { name: from.name })}>
              <span>{t('Delete it? What it found stays.')}</span>
              <button autoFocus type="button" className="btn" onClick={() => setAsking(false)}>
                {t('No, keep it')}
              </button>
              <button type="button" className="btn p" disabled={busy} onClick={() => void go(() => window.atril.automations.remove(from.id!))}>
                {t('Delete')}
              </button>
            </div>
          ) : (
            <div className="acts">
              {from.id && (
                <button type="button" className="btn auto-del" onClick={() => setAsking(true)}>
                  {t('Delete…')}
                </button>
              )}
              <button type="button" className="btn" onClick={onClose}>
                {t('Cancel')}
              </button>
              <button type="button" className="btn" disabled={blank} onClick={() => void save(true)}>
                {t('Save and try it now')}
              </button>
              <button type="submit" className="btn p" disabled={blank}>
                {t('Save')}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
