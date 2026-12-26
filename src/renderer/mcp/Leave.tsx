import { useEffect, useState } from 'react'
import type { Asked } from '../../preload/api'
import { useT, type T } from '../ui'

/** What the arguments of most tools are called; any other goes by its own name. */
const called = (t: T): Record<string, string> => ({
  work: t('Work'),
  project: t('Project'),
  bot: t('Bot'),
  text: t('Text'),
  body: t('Text'),
  title: t('Title'),
  name: t('Name'),
  file: t('File'),
  line: t('Line@@code'),
  path: t('Folder'),
  branch: t('Branch'),
  command: t('Command'),
  since: t('Since@@asked'),
  mr: 'MR',
  thread: t('Thread'),
  author: t('Author')
})

/** Each value by where it is, down to the last one: nothing is folded or cut. */
function rows(value: unknown, at: string[] = []): [string[], string][] {
  if (typeof value !== 'object' || value === null) return [[at, String(value)]]
  const all = Object.entries(value)
  if (all.length === 0 && at.length > 0) return [[at, '—']]
  return all.flatMap(([k, v]) => rows(v, [...at, k]))
}

/** A permission Atril knows only by its tool, or by its tool and a file: what it would write is not here. */
const bare = (seen: unknown): boolean => {
  const p = (seen as { permission?: { tool: string } } | null)?.permission
  return p !== undefined && p.tool !== 'Bash'
}

function Values({ of }: { of: unknown }) {
  const names = called(useT())
  return (
    <dl>
      {rows(of).map(([at, value]) => (
        <div key={at.join('.')}>
          <dt>{at.map((k) => names[k] ?? k).join(' · ')}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Card({ asked, more }: { asked: Asked; more: number }) {
  const t = useT()
  /** A press already on its way was meant for what was here before. */
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 700)
    return () => clearTimeout(timer)
  }, [])
  const answer = (yes: boolean): void => void window.atril.leave.answer(asked.id, yes)
  const { failed } = asked
  return (
    <section className="leave" aria-labelledby="leave-h">
      <p className="leave-who">
        {failed === undefined ? t('Another AI wants to') : t('It could not be done')}
        {more > 0 && <span>{more === 1 ? t('and 1 more') : t('and {n} more', { n: more })}</span>}
      </p>
      <h2 id="leave-h" role="alert">
        {t(asked.title)}
      </h2>
      {failed !== undefined && <p className="leave-why">{failed === 'changed' ? t('It changed after you saw it, so nothing was done.') : failed}</p>}
      {(asked.seen !== undefined || Object.keys(asked.args).length > 0) && (
        <div className="leave-what" tabIndex={0} role="group" aria-label={t('What it would do')}>
          <Values of={asked.args} />
          {asked.seen !== undefined && (
            <>
              <h3>{t('What it is about')}</h3>
              <Values of={asked.seen} />
              {bare(asked.seen) && <p className="leave-why">{t('Atril knows no more of it: look at its conversation before you answer.')}</p>}
            </>
          )}
        </div>
      )}
      <div className="leave-do">
        {failed === undefined ? (
          <>
            <button type="button" className="btn" disabled={!ready} onClick={() => answer(false)}>
              {t('No')}
            </button>
            <button type="button" className="btn p" disabled={!ready} onClick={() => answer(true)}>
              {t('Let it')}
            </button>
          </>
        ) : (
          <button type="button" className="btn" disabled={!ready} onClick={() => answer(false)}>
            {t('Understood')}
          </button>
        )}
      </div>
    </section>
  )
}

/** MC19: what another AI wants to do, over any screen, one at a time. It takes no focus: who is writing goes on writing. */
export function Leave() {
  const [list, setList] = useState<Asked[]>([])
  useEffect(() => {
    let heard = false
    const off = window.atril.leave.onChange((now) => {
      heard = true
      setList(now)
    })
    void window.atril.leave.list().then((now) => heard || setList(now), () => undefined)
    return off
  }, [])
  const [first] = list
  return first ? <Card key={`${first.id} ${first.failed}`} asked={first} more={list.length - 1} /> : null
}
