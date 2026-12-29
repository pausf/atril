import { useEffect, useState } from 'react'
import type { AgentState, Line as Data, LineResult, LineTask } from '../../preload/api'
import { rejection } from '../components/Problem'
import { StateLabel } from '../components/StateLabel'
import { useT } from '../ui'

interface Props {
  /** The works there are and what each agent does. */
  works: ReadonlyMap<string, AgentState | undefined>
  onOpenWorkspace: (id: string) => void
  onFail: (failed: { error: string; detail: string; retry?: () => void } | null) => void
}

/** AU16: the tasks in line, and those that had their turn. */
export function Line({ works, onOpenWorkspace, onFail }: Props) {
  const t = useT()
  const [line, setLine] = useState<Data | null>(null)
  const load = (): void => {
    window.atril.automations.line.get().then(setLine, (e: unknown) => onFail({ error: t('I could not read your line of tasks.'), detail: rejection(e), retry: () => (onFail(null), load()) }))
  }
  useEffect(() => {
    load()
    return window.atril.automations.onChange(load)
  }, [])
  const ask = (call: Promise<LineResult | boolean>): Promise<boolean> =>
    call.then(
      (r) => {
        const bad = typeof r === 'object' && 'error' in r
        onFail(bad ? { error: r.error, detail: '' } : null)
        return !bad
      },
      (e: unknown) => (onFail({ error: t('I could not change the line.'), detail: rejection(e) }), false)
    )
  if (!line) return null
  const api = window.atril.automations.line
  const waiting = line.tasks.filter((x) => !x.at)
  const had = line.tasks.filter((x) => x.at)
  const back = async (x: LineTask): Promise<void> => {
    // Main keeps only what a task is made of.
    if (await ask(api.add({ ...x, auto: x.auto === true }))) await ask(api.remove(x.id))
  }
  const title = (x: LineTask): string => x.text.split('\n')[0]!
  const what = (x: LineTask) => (
    <div className="auto-what">
      <b title={x.text}>{title(x)}</b>
      <span className="auto-meta">
        <span>{x.repoId}</span>
        <code>{x.branch}</code>
        <span>{x.auto ? t('Auto') : t('Manual')}</span>
      </span>
    </div>
  )
  return (
    <>
      {line.aside && <p className="notice">{t('The file of your line was damaged: I kept it as {file} and began a new one.', { file: line.aside })}</p>}
      <div className="line-top">
        <button type="button" className={line.on ? 'btn' : 'btn p'} disabled={!line.on && waiting.length === 0} onClick={() => void ask(api.turn(!line.on))}>
          {line.on ? t('Stop the line') : t('Start the line')}
        </button>
        <p role="status">{line.why ?? (line.on ? t('Going: when one stops working, the next one starts.') : t('They start one after another, and each spends your plan. Closing Atril stops it.'))}</p>
      </div>
      {waiting.length === 0 ? (
        <div className="empty">{t('Nothing waits. In «New task», leave one in line and it will be here.')}</div>
      ) : (
        <ol className="auto-list" aria-label={t('Waiting')}>
          {waiting.map((x, i) => (
            <li key={x.id}>
              <span className="auto-mark" aria-hidden="true">
                {i + 1}
              </span>
              {what(x)}
              <div className="auto-acts">
                <button type="button" className="ibtn" disabled={i === 0} aria-label={t('Move «{name}» up', { name: title(x) })} onClick={() => void ask(api.move(x.id, -1))}>
                  ↑
                </button>
                <button type="button" className="ibtn" disabled={i === waiting.length - 1} aria-label={t('Move «{name}» down', { name: title(x) })} onClick={() => void ask(api.move(x.id, 1))}>
                  ↓
                </button>
                <button type="button" className="btn" aria-label={t('Take «{name}» out of the line', { name: title(x) })} onClick={() => void ask(api.remove(x.id))}>
                  {t('Remove')}
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {had.length > 0 && (
        <>
          <h2 className="auto-h">{t('Already had their turn')}</h2>
          <ul className="auto-list" aria-label={t('Already had their turn')}>
            {had.map((x) => {
              const state = x.workspaceId && works.get(x.workspaceId)
              return (
                <li key={x.id}>
                  <span className="auto-mark" aria-hidden="true">
                    {x.error ? '!' : '·'}
                  </span>
                  {what(x)}
                  <div className="auto-acts">
                    {x.error ? <span className="auto-last wrong">{x.error}</span> : state ? <StateLabel state={state} /> : <span className="auto-last">{t('Its work is closed')}</span>}
                    {x.error && (
                      <button type="button" className="btn" aria-label={t('Put «{name}» back in line', { name: title(x) })} onClick={() => void back(x)}>
                        {t('Back in line')}
                      </button>
                    )}
                    {x.workspaceId && works.has(x.workspaceId) && (
                      <button type="button" className="btn" aria-label={t('Open «{name}»', { name: title(x) })} onClick={() => onOpenWorkspace(x.workspaceId!)}>
                        {t('Open')}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
