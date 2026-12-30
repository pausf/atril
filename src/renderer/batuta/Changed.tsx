import { useCode } from '../code/useCode'
import { useT } from '../ui'

/** W1819: how much code the work has changed; a press shows it. */
export function Changed({ id, onOpen }: { id: string; onOpen: () => void }) {
  const t = useT()
  const files = useCode(id)
  if (!files?.length) return null
  const added = files.reduce((n, f) => n + f.added, 0)
  const removed = files.reduce((n, f) => n + f.removed, 0)
  const name = files.length === 1 ? t('See its changes: 1 file, {added} lines added and {removed} removed', { added, removed }) : t('See its changes: {n} files, {added} lines added and {removed} removed', { n: files.length, added, removed })
  return (
    <button type="button" className="bt-changed" aria-label={name} title={name} onClick={onOpen}>
      <span className="add">+{added}</span> <span className="del">−{removed}</span>
    </button>
  )
}
