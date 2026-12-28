import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import type { DictationId, DictationState } from '../../preload/api'
import { Icon } from '../components/Icon'
import { Problem, rejection } from '../components/Problem'
import { draftOf, setDraft } from '../given'
import { useT } from '../ui'
import { Coming } from './Coming'
import { isComing, sizeOf, useModels } from './models'
import { LONGEST_S, record, type Recording } from './record'

type Failure = { why: 'refused' | 'none' | 'engine' | 'nothing'; detail?: string; /** To be given to the engine again. */ sound?: Float32Array }
type Phase = { is: 'choosing' } | { is: 'asking' } | { is: 'listening'; to: Recording } | { is: 'writing' } | ({ is: 'failed' } & Failure)

const failure = (err: unknown): Failure => ({ why: (err as Error).name === 'NotAllowedError' ? 'refused' : 'none', detail: rejection(err) })

/** DC5 to DC9: the microphone, what the box shows instead of its field, and what it shows under it. */
export function useDictate(work: string, takes: boolean, box: RefObject<HTMLTextAreaElement | null>): { mic: ReactNode; instead: ReactNode; under: ReactNode } {
  const t = useT()
  const models = useModels()
  const [phase, setPhase] = useState<Phase | null>(null)
  /** What is under way; what comes back to another one is late. */
  const now = useRef<{ to?: Recording } | null>(null)

  const drop = (): void => {
    const was = now.current
    now.current = null
    if (was?.to) was.to.discard()
    else if (was) void window.atril.dictation.discard()
  }
  useEffect(() => drop, [])

  const instead = phase !== null && phase.is !== 'asking' && phase.is !== 'failed'
  const opened = useRef<boolean>(undefined)
  useEffect(() => {
    if (instead) opened.current = true
    else if (opened.current) {
      const { value } = box.current!
      box.current!.setSelectionRange(value.length, value.length)
      // The button pressed is gone; whoever went elsewhere stays there.
      if (document.activeElement === document.body) box.current!.focus()
    }
  }, [instead, box])

  const close = (): void => {
    drop()
    setPhase(null)
  }
  const write = async (sound: Float32Array): Promise<void> => {
    const mine = (now.current = {})
    setPhase({ is: 'writing' })
    const said = await window.atril.dictation.hear(sound).catch((err: unknown) => ({ failed: rejection(err) }))
    if (now.current !== mine) return
    now.current = null
    if ('refused' in said && said.refused === 'none') return setPhase({ is: 'choosing' })
    if (!('text' in said)) return setPhase({ is: 'failed', why: 'engine', detail: 'failed' in said ? said.failed : said.refused, sound })
    if (!said.text) return setPhase({ is: 'failed', why: 'nothing' })
    const { text } = draftOf(work)
    setDraft(work, { text: /(^|\s)$/.test(text) ? text + said.text : `${text} ${said.text}` })
    setPhase(null)
  }
  const listen = async (): Promise<void> => {
    const mine: { to?: Recording } = (now.current = {})
    setPhase({ is: 'asking' })
    try {
      const to = await record()
      if (now.current !== mine) return to.discard()
      mine.to = to
      setPhase({ is: 'listening', to })
    } catch (err) {
      setPhase({ is: 'failed', ...failure(err) })
    }
  }
  const done = async (to: Recording): Promise<void> => {
    // Its button, pressed twice, or as the five minutes end.
    if (now.current?.to !== to) return
    const mine = (now.current = {})
    setPhase({ is: 'writing' })
    try {
      const sound = await to.stop()
      if (now.current === mine) await write(sound)
    } catch (err) {
      if (now.current === mine) setPhase({ is: 'failed', why: 'engine', detail: rejection(err) })
    }
  }

  const coming = models?.models.some(isComing)
  const press = (): void => (models!.chosen ? void listen() : setPhase({ is: 'choosing' }))
  return {
    mic: takes && (
      <button type="button" className="dict-mic" aria-label={t('Dictate')} title={t('Dictate')} disabled={!models || (coming && !models.chosen) || phase?.is === 'asking'} onClick={press}>
        <Icon name="mic" size={18} />
      </button>
    ),
    instead: !instead ? null : phase.is === 'choosing' ? (
      models && <Choose models={models} onClose={close} />
    ) : phase.is === 'listening' ? (
      <Listening to={phase.to} onDone={() => void done(phase.to)} onDiscard={close} />
    ) : phase.is === 'writing' && (
      <Panel key="writing" title={t('Writing it down…')} onEscape={close}>
        <div className="dict-act">
          <button type="button" className="btn" autoFocus onClick={close}>
            {t('Discard')}
          </button>
        </div>
      </Panel>
    ),
    under: (
      <>
        {models?.models.map((m) => <Coming key={m.id} model={m} />)}
        {phase?.is === 'failed' && <Failed {...phase} onAgain={() => void (phase.sound ? write(phase.sound) : listen())} onClose={close} />}
      </>
    )
  }
}

function Panel({ title, extra, onEscape, children }: { title: string; extra?: ReactNode; onEscape: () => void; children: ReactNode }) {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return
    // It would also leave the focus mode.
    e.preventDefault()
    e.stopPropagation()
    onEscape()
  }
  return (
    // Pressed where there is nothing it keeps the focus, so that Escape still gets here.
    <div className="dict" role="group" aria-label={title} tabIndex={-1} onKeyDown={onKey}>
      <div className="dict-top">
        <b role="status">{title}</b>
        {extra}
      </div>
      {children}
    </div>
  )
}

/** DC6. */
function Choose({ models: { models }, onClose }: { models: DictationState; onClose: () => void }) {
  const t = useT()
  const [picked, setPicked] = useState<DictationId>(models[0]!.id)
  const has = models.find((m) => m.id === picked)!.state === 'here'
  const go = (): void => {
    void (has ? window.atril.dictation.use(picked) : window.atril.dictation.download(picked, true))
    onClose()
  }
  return (
    <Panel title={t('Choose what writes down your voice')} onEscape={onClose}>
      {models.map((m, i) => (
        <label key={m.id} className="dict-one">
          <input type="radio" name="dict-model" checked={picked === m.id} autoFocus={i === 0} onChange={() => setPicked(m.id)} />
          <span>
            {m.name}
            <small>{i === 0 ? t('Recommended. {why}', { why: m.good }) : m.good}</small>
          </span>
          <small className={m.state === 'here' ? 'dict-has' : undefined}>{m.state === 'here' ? t('✓ You have it') : sizeOf(m, t)}</small>
        </label>
      ))}
      <div className="dict-act">
        <button type="button" className="btn" onClick={onClose}>
          {t('Not now')}
        </button>
        <button type="button" className="btn p" onClick={go}>
          {has ? t('Use') : t('Download and use')}
        </button>
      </div>
    </Panel>
  )
}

const BARS = 48

/** DC8. */
function Listening({ to, onDone, onDiscard }: { to: Recording; onDone: () => void; onDiscard: () => void }) {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  const [levels, setLevels] = useState<number[]>(() => Array<number>(BARS).fill(0))
  const [seconds, setSeconds] = useState(0)
  const ends = useRef<{ onDone: () => void; onDiscard: () => void }>(null!)
  ends.current = { onDone, onDiscard }
  useEffect(() => {
    const began = Date.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setInterval(() => {
      const past = Math.floor((Date.now() - began) / 1000)
      setSeconds(past)
      // Nobody is listened to from a screen that does not show it.
      if (root.current!.closest('[hidden]')) ends.current.onDiscard()
      else if (past >= LONGEST_S) ends.current.onDone()
      else if (!still) setLevels((all) => [...all.slice(1), to.level()])
    }, 100)
    return () => clearInterval(timer)
  }, [to])
  return (
    <Panel title={t("I'm listening")} extra={<span className="dict-time">{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</span>} onEscape={onDiscard}>
      <div className="dict-wave" ref={root} aria-hidden="true">
        {levels.map((level, i) => (
          <i key={i} style={{ height: `${10 + 90 * level}%` }} />
        ))}
      </div>
      <div className="dict-act">
        <button type="button" className="btn" onClick={onDiscard}>
          {t('Discard')}
        </button>
        <button type="button" className="btn p" autoFocus onClick={onDone}>
          {t('Done@@dictation')}
        </button>
      </div>
    </Panel>
  )
}

/** DC9. */
function Failed({ why, detail = '', onAgain, onClose }: Failure & { onAgain: () => void; onClose: () => void }) {
  const t = useT()
  const what = {
    refused: t('Atril may not use the microphone.'),
    none: t('Atril finds no microphone.'),
    engine: t('What you said could not be written down.'),
    nothing: t('Nothing was understood.')
  }[why]
  const [fix, onFix] = why === 'refused' ? [t("Open the microphone's settings"), () => void window.atril.dictation.openPrivacy()] : [t('Try again'), onAgain]
  return <Problem what={what} cant={t('What you had written is still in the box.')} fix={fix} onFix={onFix} detail={detail} onClose={onClose} />
}
