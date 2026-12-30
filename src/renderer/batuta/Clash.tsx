import { useState, type Dispatch, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import type { FlowStage, RadarHit, WorkspaceView } from '../../preload/api'
import { nameOf } from '../projects'
import { useOutside, useRadar } from '../radar'
import { useT } from '../ui'
import { first } from './order'
import type { Saying } from './Say'

const LINES = 2
const PATHS = 5

/** W1835, W1836, W1838, W1839: the foot of each card, its plan and the files it shares; `setWritable` takes the works that the box can write to. */
export function useClash(flows: Record<string, FlowStage | null | undefined>, onSaid: Dispatch<SetStateAction<Saying>>) {
  const radar = useRadar()
  const outside = useOutside()
  const [writable, setWritable] = useState('')
  const of = (w: WorkspaceView, works: WorkspaceView[]) => {
    const can = writable.split(',').includes(w.id)
    return (
      <>
        <Outside w={w} files={outside[w.id]} writable={can} onSaid={onSaid} />
        <Clash w={w} works={works} hits={radar[w.id]} flows={flows} writable={can} onSaid={onSaid} />
      </>
    )
  }
  return { of, setWritable }
}

/** The first file by its last segment, and how many more. */
const shortOf = (files: string[]): string => {
  const last = files[0]!.slice(files[0]!.lastIndexOf('/') + 1)
  return files.length > 1 ? `${last} +${files.length - 1}` : last
}

/** W1836, W1839: writes in the box, for this work, a message about `files`; nothing is sent. */
function useLeave(w: WorkspaceView, onSaid: Dispatch<SetStateAction<Saying>>) {
  const t = useT()
  return (files: string[], say: (listed: string) => string): void => {
    const paths = files.slice(0, PATHS).join(', ')
    const message = say(files.length > PATHS ? `${paths} ${t('and {n} more', { n: files.length - PATHS })}` : paths)
    // At once, so that the focus lands after the new text.
    flushSync(() =>
      onSaid((was) => {
        const mine = was.left?.id === w.id ? was.left.messages : []
        // A message goes to one work only: what was left for another does not go to this one.
        const others = mine.length ? [] : (was.left?.messages ?? [])
        const lines = was.text.split('\n').filter((line) => !others.includes(line))
        const text = (lines.includes(message) ? lines : [...lines, message]).join('\n').replace(/^\n/, '')
        return { ...was, picked: w.repoId, forced: w.id, text, left: { id: w.id, messages: [...mine, message] } }
      })
    )
    const box = document.querySelector<HTMLTextAreaElement>('.bt-foot .say textarea')!
    box.focus()
    box.setSelectionRange(box.value.length, box.value.length)
  }
}

/** W1838, W1839: what the work changes that its plan did not name. */
function Outside({ w, files = [], writable, onSaid }: { w: WorkspaceView; files: string[] | undefined; writable: boolean; onSaid: Dispatch<SetStateAction<Saying>> }) {
  const t = useT()
  const leave = useLeave(w, onSaid)
  if (!files.length) return null
  return (
    <div className="bt-outside">
      <p title={files.join('\n')}>{t('It leaves its plan: {file}', { file: shortOf(files) })}</p>
      {writable && (
        <button type="button" className="btn" aria-label={t('Ask it why: {work}', { work: nameOf(w) })} onClick={() => leave(files, (listed) => t('You are changing files that your plan did not name: {files}. Tell me why, and add them to the plan if they are needed.', { files: listed }))}>
          {t('Ask it why')}
        </button>
      )}
    </div>
  )
}

interface Props {
  w: WorkspaceView
  /** Those of its column, in its order. */
  works: WorkspaceView[]
  hits: RadarHit[] | undefined
  flows: Record<string, FlowStage | null | undefined>
  writable: boolean
  onSaid: Dispatch<SetStateAction<Saying>>
}

function Clash({ w, works, hits = [], flows, writable, onSaid }: Props) {
  const t = useT()
  const leave = useLeave(w, onSaid)
  const clashes = works
    .flatMap((other) => {
      const files = hits.find((h) => h.id === other.id)?.files
      return files?.length ? [{ other, files, after: first(w, other, works, flows) > 0 }] : []
    })
    .sort((a, b) => Number(b.after) - Number(a.after))
  if (!clashes.length) return null
  const rest = clashes.slice(LINES)

  return (
    <div className="bt-clash">
      {clashes.slice(0, LINES).map(({ other, files, after }) => {
        const file = shortOf(files)
        return (
          <div key={other.id}>
            <p title={files.join('\n')}>{`${t('Also changes {file}: {work}', { file, work: nameOf(other) })} · ${after ? t('goes after') : t('this one goes first')}`}</p>
            {after && writable && (
              <button type="button" className="btn" aria-label={t('Leave it for last: after {work}', { work: nameOf(other) })} onClick={() => leave(files, (listed) => t('Another work, «{work}», changes these files too and will be merged first: {files}. Leave them for last.', { work: nameOf(other), files: listed }))}>
                {t('Leave it for last')}
              </button>
            )}
          </div>
        )
      })}
      {rest.length > 0 && <p title={rest.map((c) => nameOf(c.other)).join('\n')}>{`+${rest.length}`}</p>}
    </div>
  )
}
