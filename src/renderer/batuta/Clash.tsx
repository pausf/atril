import { useState, type Dispatch, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import type { FlowStage, RadarHit, WorkspaceView } from '../../preload/api'
import { nameOf } from '../projects'
import { useRadar } from '../radar'
import { useT } from '../ui'
import { first } from './order'
import type { Saying } from './Say'

const LINES = 2
const PATHS = 5

/** W1835, W1836: what each card says of the files it shares; `setWritable` takes the works that the box can write to. */
export function useClash(flows: Record<string, FlowStage | null | undefined>, onSaid: Dispatch<SetStateAction<Saying>>) {
  const radar = useRadar()
  const [writable, setWritable] = useState('')
  const of = (w: WorkspaceView, works: WorkspaceView[]) => <Clash w={w} works={works} hits={radar[w.id]} flows={flows} writable={writable.split(',').includes(w.id)} onSaid={onSaid} />
  return { of, setWritable }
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
  const clashes = works
    .flatMap((other) => {
      const files = hits.find((h) => h.id === other.id)?.files
      return files?.length ? [{ other, files, after: first(w, other, works, flows) > 0 }] : []
    })
    .sort((a, b) => Number(b.after) - Number(a.after))
  if (!clashes.length) return null
  const rest = clashes.slice(LINES)

  const leave = (other: WorkspaceView, files: string[]): void => {
    const paths = files.slice(0, PATHS).join(', ')
    const listed = files.length > PATHS ? `${paths} ${t('and {n} more', { n: files.length - PATHS })}` : paths
    const message = t('Another work, «{work}», changes these files too and will be merged first: {files}. Leave them for last.', { work: nameOf(other), files: listed })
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

  return (
    <div className="bt-clash">
      {clashes.slice(0, LINES).map(({ other, files, after }) => {
        const last = files[0]!.slice(files[0]!.lastIndexOf('/') + 1)
        const file = files.length > 1 ? `${last} +${files.length - 1}` : last
        return (
          <div key={other.id}>
            <p title={files.join('\n')}>{`${t('Also changes {file}: {work}', { file, work: nameOf(other) })} · ${after ? t('goes after') : t('this one goes first')}`}</p>
            {after && writable && (
              <button type="button" className="btn" aria-label={t('Leave it for last: after {work}', { work: nameOf(other) })} onClick={() => leave(other, files)}>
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
