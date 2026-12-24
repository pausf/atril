import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Effort, Model, Tune, WorkspaceView } from '../../preload/api'
import { useT, type T } from '../ui'
import { Problem, rejection } from './Problem'

const MODELS: readonly Model[] = ['default', 'haiku', 'sonnet', 'opus']
const modelName = (t: T, m: Model): string => (m === 'default' ? t('Default model') : m[0]!.toUpperCase() + m.slice(1))
const STOPS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max']
const PERMANENT = STOPS.length
const SHARES = [10, 20, 40, 100]
/** W1529: name, what it is for, what it spends. Permanent is Atril's own: the highest, and it goes on by itself. */
const levels = (t: T): readonly [string, string, string][] => [
  [t('Low@@effort'), t('Goes straight to it. For small, clear changes.'), t('Spends little')],
  [t('Medium@@effort'), t('Thinks just enough. For every day.'), t('Spends the usual')],
  [t('High@@effort'), t('Thinks before touching. For what has some substance.'), t('Spends a bit more')],
  [t('Extra@@effort'), t('Goes over it several times and checks itself. For the hard things.'), t('Spends quite a lot')],
  [t('Maximum@@effort'), t('Thinks all it needs. For what resists.'), t('Spends a lot and takes longer')],
  [t('Permanent@@effort'), t('Moves forward and does not stop until everything is done.'), t('Spends what it takes')]
]
/** A crescendo: 49 bars, each higher, never quite even. */
const BARS = Array.from({ length: 49 }, (_, i) => {
  const at = i / 48
  return { at, height: 7 + at ** 1.35 * 52 * (0.86 + 0.14 * Math.sin(i * 1.9)), delay: (i % 7) * -0.23 }
})

interface Choice {
  model: Model
  /** Its place in the bar; null while it is Claude Code's own. */
  stop: number | null
  share: number
  all: boolean
}
const choiceOf = (ws: WorkspaceView): Choice => ({
  model: ws.model ?? 'default',
  stop: ws.permanent !== undefined ? PERMANENT : ws.effort && ws.effort !== 'default' ? STOPS.indexOf(ws.effort) : null,
  share: ws.permanent ?? 20,
  all: false
})
const tuneOf = (c: Choice): Tune => ({
  model: c.model,
  effort: c.stop === null ? 'default' : (STOPS[c.stop] ?? 'max'),
  ...(c.stop === PERMANENT && { permanent: c.share }),
  ...(c.all && { all: true })
})

/** W1528–W1530: the model and the effort of a work, under its message box. */
export function EffortButton({ ws, onChanged }: { ws: WorkspaceView; onChanged: () => void }) {
  const t = useT()
  const [draft, setDraft] = useState<Choice | null>(null)
  const [refused, setRefused] = useState<{ tune: Tune; what: string; detail: string } | null>(null)
  /** What it opened with: the work may change under an open card. */
  const from = useRef('')
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const now = choiceOf(ws)
  const names = levels(t)
  const model = modelName(t, now.model)
  const level = now.stop === null ? t('Default@@effort') : names[now.stop]![0]
  const shown = [now.model !== 'default' && model, now.stop !== null && level].filter(Boolean).join(' · ')

  const ask = (tune: Tune): void => {
    setRefused(null)
    window.atril.workspaces.tune(ws.id, tune).then(
      (r) => ('error' in r ? setRefused({ tune, what: r.error, detail: '' }) : onChanged()),
      (e: unknown) => setRefused({ tune, what: t('I could not change the model and the effort.'), detail: rejection(e) })
    )
  }
  const close = (): void => {
    setDraft(null)
    if (!draft || from.current === '') return
    const tune = tuneOf(draft)
    const was = from.current
    // Once per opening, whichever way out comes first.
    from.current = ''
    if (JSON.stringify(tune) !== was) ask(tune)
  }
  // The listener reads the draft of the moment it is pressed.
  const closing = useRef(close)
  closing.current = close
  const open = draft !== null
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) closing.current()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Another work picked from the keyboard takes the card away.
  useEffect(() => () => closing.current(), [])

  return (
    <div
      className="eff"
      ref={root}
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close()
      }}
      onKeyDown={(e) => {
        if (!open || (e.key !== 'Escape' && !(e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT'))) return
        // Enter in one of its fields would send the message; Escape would also leave the focus mode.
        e.preventDefault()
        e.stopPropagation()
        close()
        button.current?.focus()
      }}
    >
      <button
        ref={button}
        type="button"
        className="eff-chip"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={[t('Model and effort: {model}, {level}', { model, level }), ws.tuning && t('from its next turn')].filter(Boolean).join(', ')}
        title={t('Model and effort')}
        onClick={() => {
          if (!open) {
            from.current = JSON.stringify(tuneOf(now))
            return setDraft(now)
          }
          close()
          button.current?.focus()
        }}
      >
        <Marks stop={now.stop} />
        <span>{shown || t('Default@@effort')}</span>
        {ws.tuning && <small>{t('from its next turn')}</small>}
      </button>
      {draft && <EffortCard names={names} draft={draft} onDraft={setDraft} />}
      {refused && <Problem what={refused.what} cant={t('It goes on with the model and the effort it had.')} fix={t('Try again')} onFix={() => ask(refused.tune)} detail={refused.detail} onClose={() => setRefused(null)} />}
    </div>
  )
}

function Marks({ stop }: { stop: number | null }) {
  return (
    <span className="eff-marks" aria-hidden="true">
      {Array.from({ length: PERMANENT + 1 }, (_, i) => (
        <i key={i} className={stop !== null && i <= stop ? 'on' : undefined} style={{ '--at': i / PERMANENT, height: 3 + i * 2 } as CSSProperties} />
      ))}
    </span>
  )
}

function EffortCard({ names, draft, onDraft }: { names: readonly [string, string, string][]; draft: Choice; onDraft: (c: Choice) => void }) {
  const t = useT()
  const range = useRef<HTMLInputElement>(null)
  useEffect(() => range.current?.focus(), [])
  const own = draft.stop !== null
  const stop = draft.stop ?? 1
  const at = stop / PERMANENT
  const [name, what, spends] = own ? names[stop]! : [t('Default@@effort'), t('The one your Claude Code has. Move the bar to choose another.'), '']
  const to = (n: number): void => onDraft({ ...draft, stop: n })
  return (
    <div className={['eff-card', own && 'set', stop >= 4 && own && 'most', stop === PERMANENT && own && 'forever'].filter(Boolean).join(' ')} role="dialog" tabIndex={-1} aria-label={t('Model and effort')} style={{ '--x': at, '--beat': `${2.6 - stop * 0.36}s` } as CSSProperties}>
      <Pick label={t('Model')} name="eff-model" value={draft.model} options={MODELS.map((m) => [m, modelName(t, m)])} onPick={(model) => onDraft({ ...draft, model })} />
      <div className="eff-head">
        <b>{name}</b>
        <span>{spends}</span>
      </div>
      <div className="eff-rise">
        <div className="eff-bars" aria-hidden="true">
          {BARS.map((b) => (
            <i key={b.at} className={own && b.at <= at + 0.001 ? 'on' : undefined} style={{ '--at': b.at, height: b.height, animationDelay: `${b.delay}s` } as CSSProperties} />
          ))}
        </div>
        <span className="eff-knob" aria-hidden="true" />
        <input ref={range} type="range" min={0} max={PERMANENT} step={1} value={stop} aria-label={t('Effort')} aria-valuetext={[name, spends].filter(Boolean).join('. ')} onChange={(e) => to(Number(e.target.value))} />
      </div>
      <div className="eff-stops">
        {names.map(([n], i) => (
          <button key={n} type="button" tabIndex={-1} className={own && i === stop ? 'on' : undefined} onClick={() => to(i)}>
            {n}
          </button>
        ))}
      </div>
      <div className="eff-say">
        <p>{what}</p>
        {own && stop === PERMANENT && (
        <label className="eff-share">
          {t('It stops if it needs you, or when it has spent')}{' '}
          <select value={draft.share} onChange={(e) => onDraft({ ...draft, share: Number(e.target.value) })}>
            {SHARES.map((n) => (
              <option key={n} value={n}>
                {t('{n} % of your week', { n })}
              </option>
            ))}
          </select>
        </label>
        )}
      </div>
      <div className="eff-keep">
        <span aria-hidden="true">{t('Keep it for')}</span>
        <Pick label={t('Keep it for')} name="eff-keep" value={draft.all ? 'all' : 'task'} options={[['task', t('This task')], ['all', t('Every task')]]} onPick={(v) => onDraft({ ...draft, all: v === 'all' })} />
      </div>
    </div>
  )
}

function Pick<V extends string>({ label, name, value, options, onPick }: { label: string; name: string; value: V; options: readonly (readonly [V, string])[]; onPick: (v: V) => void }) {
  return (
    <div className="eff-pick" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <label key={v}>
          <input type="radio" name={name} checked={v === value} onChange={() => onPick(v)} />
          {text}
        </label>
      ))}
    </div>
  )
}

/** W1531, W1533: main drops `tuning` and `permanent` by itself; nothing tells the window, so it lists again while it shows one. */
export function useTuned(works: WorkspaceView[], list: () => void): void {
  const every = works.some((w) => w.tuning) ? 2_000 : works.some((w) => w.permanent !== undefined) ? 60_000 : 0
  useEffect(() => {
    if (!every) return
    const timer = setInterval(list, every)
    return () => clearInterval(timer)
  }, [every])
}
