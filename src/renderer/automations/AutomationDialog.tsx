import { useEffect, useRef, useState } from 'react'
import type { Automation, AutomationDraft, AutomationResult, DiskEntry, RepoView, When } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useModalKeys } from '../flow/modalKeys'
import { useLocale, useT } from '../ui'
import { ScriptFields } from './ScriptFields'
import { about, DAYS, diskEntries, every, hourText } from './when'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const EVERY_DAYS = Array.from({ length: 60 }, (_, d) => d + 1)
const FREE_GB = [10, 20, 50, 100]
/** AU46: among the bots, the choice that is none of them. */
const CLAUDE = '!claude'
/** The select has one value for each kind of time; the hour goes apart. */
const kindOf = (w: When): string => ('free' in w ? 'free' : 'on' in w ? w.on : w.every === 'week' ? `day-${w.day}` : w.every)

function whenOf(kind: string, at: number, days: number, free: number): When {
  if (kind === 'hour') return { every: 'hour' }
  if (kind === 'days') return { every: 'days', days, at }
  if (kind === 'free') return { free }
  if (kind === 'weekdays') return { every: 'weekdays', at }
  if (kind === 'merged' || kind === 'ci') return { on: kind }
  return { every: 'week', day: Number(kind.slice(4)), at }
}

/** AU8: one form for a new one, a template and an old one. */
export function AutomationDialog({ from, mend, repos, onClose, onAgent, onSaved }: { from: AutomationDraft | Automation; /** AU47: what a script to be mended failed with. */ mend?: string | undefined; repos: RepoView[]; onClose: () => void; /** AU45: to the form of a request, from a new script. */ onAgent: (typed: { name: string; text: string }) => void; /** With the id of one just made. */ onSaved: (id?: string) => void }) {
  const t = useT()
  const locale = useLocale()
  const dialog = useRef<HTMLDivElement>(null)
  const keys = useModalKeys(dialog, () => leave())
  const [name, setName] = useState(from.name)
  const [text, setText] = useState(from.text!)
  const [script, setScript] = useState(from.script ?? '')
  /** One just made whose yes was refused is not made again. */
  const made = useRef(from.id)
  const [repoId, setRepoId] = useState((repos.find((r) => r.id === from.repoId) ?? repos[0])?.id)
  const [kind, setKind] = useState(kindOf(from.when))
  const [at, setAt] = useState('at' in from.when ? from.when.at : 9)
  const [days, setDays] = useState('days' in from.when ? from.when.days : 7)
  const [free, setFree] = useState('free' in from.when ? from.when.free : 20)
  const [entries, setEntries] = useState(from.entries ?? [])
  const [erase, setErase] = useState(from.erase === true)
  const [bots, setBots] = useState<{ id: string; name: string }[]>(from.bot ? [from.bot] : [])
  const [botId, setBotId] = useState(from.opens ? CLAUDE : (from.bot?.id ?? ''))
  const [ask, setAsk] = useState(from.bot?.ask ?? t('Look at why this happens and tell me what you would do. Do not change anything.'))
  const [asking, setAsking] = useState(false)
  const [leaving, setLeaving] = useState(false)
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
  /** Of one project; the others look at the whole Mac and wait for no event. */
  const scripted = from.kind === 'script'
  const local = from.kind === 'repo' || from.kind === 'ask' || scripted
  const disk = from.kind === 'disk'
  const draftNow = (): AutomationDraft => {
    return { ...(made.current && { id: made.current }), name, kind: from.kind, when: whenOf(kind, at, days, free), ...(local && repoId && { repoId }), ...((from.kind === 'ask' || scripted) && { text: text.trim() }), ...(scripted && { script }), ...(disk && { entries, erase }), ...(bot && { bot: { id: bot.id, name: bot.name, ask: ask.trim() } }), ...(scripted && botId === CLAUDE && { opens: true as const }) }
  }
  /** What there was as it opened. */
  const first = useRef<string>(undefined)
  // A bot goes by its name of now: that is no change of the person's.
  const typed = (): string => {
    const { bot: told, ...rest } = draftNow()
    return JSON.stringify([rest, told?.id, told?.ask])
  }
  first.current ??= typed()
  const leave = (): void => (typed() === first.current ? onClose() : setLeaving(!leaving))
  const save = (andRun = false): Promise<void> => go(() => window.atril.automations.save(draftNow(), andRun))
  /** AU39: the yes is to what is in sight, kept first. */
  const approve = (): Promise<void> =>
    go(async () => {
      const { id, ...shown } = draftNow()
      const r = await window.atril.automations.save({ ...(id && { id }), ...shown }, false)
      if ('error' in r) return r
      made.current ??= r.id
      const yes = await window.atril.automations.approve(made.current!, shown)
      if (!('error' in yes)) return r
      // Another program changed it in between: what is kept now is what there is to read.
      const now = (await window.atril.automations.get()).items.find((a) => a.id === made.current)
      if (now) {
        setText(now.text!)
        setScript(now.script!)
        setRepoId(now.repoId)
        setBotId(now.opens ? CLAUDE : (now.bot?.id ?? ''))
        if (now.bot) setAsk(now.bot.ask)
      }
      return yes
    })
  const blank = busy || name.trim() === '' || ((from.kind === 'ask' || scripted) && text.trim() === '') || (scripted && script.trim() === '') || (bot !== undefined && ask.trim() === '') || (disk && entries.length === 0)
  const tick = (id: DiskEntry): void => setEntries((now) => diskEntries(t).map((e) => e.id).filter((e) => now.includes(e) !== (e === id)))
  // AU27, AU18: what is turned off for, until the person turns it on.
  const newYes = bot ? !from.id || bot.id !== from.bot?.id || ask !== from.bot.ask : from.kind === 'ask' && !from.id
  const newErase = erase && (!from.id || from.erase !== true || entries.join() !== from.entries?.join())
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
          ) : scripted ? (
            <ScriptFields repoId={repoId} text={text} onText={setText} script={script} onScript={setScript} mend={mend} busy={busy} onBusy={setBusy} wrong={failed?.field} onFail={setFailed}>
              {!from.id && (
                <p>
                  {t('For what a script cannot judge. It spends your plan each time it runs.')}{' '}
                  <button type="button" className="linklike" onClick={() => onAgent({ name, text })}>
                    {t('Ask an agent instead')}
                  </button>
                </p>
              )}
            </ScriptFields>
          ) : (
            !disk && <p>{about(t, from.kind)}.</p>
          )}
          <div className="auto-two">
            {local && (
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
                <option value="days">{t('Every few days')}</option>
                {disk && <option value="free">{t('When little room is left')}</option>}
                {local && <option value="merged">{t('When an MR is merged')}</option>}
                {local && <option value="ci">{t('When CI turns red')}</option>}
              </select>
            </label>
            {kind === 'days' && (
              <label>
                {t('How many days apart')}
                <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  {EVERY_DAYS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            )}
            {kind === 'free' && (
              <label>
                {t('Fewer than')}
                <select value={free} onChange={(e) => setFree(Number(e.target.value))}>
                  {FREE_GB.map((n) => (
                    <option key={n} value={n}>
                      {t('{n} GB', { n })}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(kind === 'weekdays' || kind === 'days' || kind.startsWith('day-')) && (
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
          {disk && (
            <>
              <fieldset className="auto-disk">
                <legend>{t('What it can delete')}</legend>
                {diskEntries(t).map((e) => (
                  <label key={e.id}>
                    <input type="checkbox" checked={entries.includes(e.id)} onChange={() => tick(e.id)} />
                    <span>
                      <b>{e.name}</b>
                      <small>{e.cost}</small>
                    </span>
                    {e.care && <em>{t('With care')}</em>}
                  </label>
                ))}
              </fieldset>
              <div className="seg" role="group" aria-label={t('When it finds something')}>
                {([false, true] as const).map((v) => (
                  <button key={String(v)} type="button" aria-pressed={erase === v} onClick={() => setErase(v)}>
                    {v ? t('Delete and tell me') : t('Ask me first')}
                  </button>
                ))}
              </div>
              {erase && <p>{t('It deletes only at its time.')}</p>}
            </>
          )}
          {(scripted || bots.length > 0) && (
            <label>
              {scripted ? t('If it finds something') : t('Tell a bot')}
              <select value={botId} onChange={(e) => setBotId(e.target.value)}>
                <option value="">{scripted ? t('Only tell me') : t('None@@bot')}</option>
                {scripted && <option value={CLAUDE}>{t('Let Claude look at it')}</option>}
                {bots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {scripted ? t('Wake {name}', { name: b.name }) : b.name}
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
                : scripted && botId === CLAUDE
                  ? t('The look is free. When it finds something new it opens a Claude, which uses your plan and asks you before each command you have not already allowed.')
                  : scripted
                    ? t('Free: the script looks by itself, without Claude. It does not run until you approve it, and if it changes it is approved again.')
                    : t('Free: Atril does it by itself, without Claude.')}
            {disk && ` ${t('It never touches your projects or your documents.')}`}
            {scripted && ` ${t('It runs on this Mac with your rights.')}`}
            {!scripted && (newYes || newErase) && ` ${t('It starts turned off.')}`}
          </p>
          <div className="auto-foot">
          {failed && <Problem what={failed.error} detail={failed.detail ?? ''} />}
          {leaving ? (
            <div key="leaving" className="acts" role="group" aria-label={t('Discard changes')}>
              <span>{t('You have unsaved changes. Discard them?')}</span>
              <button autoFocus type="button" className="btn" onClick={() => setLeaving(false)}>
                {t('Keep editing')}
              </button>
              <button type="button" className="btn p" onClick={onClose}>
                {t('Discard changes')}
              </button>
            </div>
          ) : asking ? (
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
              <button type="button" className="btn" onClick={leave}>
                {t('Cancel')}
              </button>
              {!scripted && (
                <button type="button" className="btn" disabled={blank} onClick={() => void save(true)}>
                  {t('Save and try it now')}
                </button>
              )}
              <button type="submit" className={scripted ? 'btn' : 'btn p'} disabled={blank}>
                {t('Save')}
              </button>
              {scripted && (
                <button type="button" className="btn p" disabled={blank} onClick={() => void approve()}>
                  {t('Approve and turn on')}
                </button>
              )}
            </div>
          )}
          </div>
        </form>
      </div>
    </div>
  )
}
