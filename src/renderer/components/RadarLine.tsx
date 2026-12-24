import type { RadarHit } from '../../preload/api'
import { useT } from '../ui'

/** W168, W311: the first collision with files and how many more; the first with ids; every one of them on hover. */
export function RadarLine({ hits = [] }: { hits?: RadarHit[] }) {
  const t = useT()
  const withFile = hits.find((h) => h.files.length > 0)
  const withIds = hits.find((h) => (h.ids ?? []).length > 0)
  // W168: the last segments fit the row; the whole names are in the title.
  const last = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
  const files = withFile && { branch: last(withFile.branch), file: last(withFile.files[0]!), n: hits.reduce((n, h) => n + h.files.length, 0) - 1 }
  const ids = withIds && { branch: withIds.branch, id: withIds.ids![0]!, n: withIds.ids!.length - 1 }
  return (
    <>
      {files && (
        <span className="ws-radar" title={hits.flatMap((h) => h.files.map((f) => `${h.branch}: ${f}`)).join('\n')}>
          {files.n > 0 ? t('Clashes in {file} +{n} · {branch}', files) : t('Clashes in {file} · {branch}', files)}
        </span>
      )}
      {ids && (
        <span className="ws-radar ids" title={hits.flatMap((h) => (h.ids ?? []).map((i) => `${h.branch}: ${i}`)).join('\n')}>
          {ids.n > 0 ? t('Criterion ids {id} and {n} more also in {branch}', ids) : t('Criterion id {id} also in {branch}', ids)}
        </span>
      )}
    </>
  )
}
