import { createContext, useEffect, useState } from 'react'
import type { CodeChange } from '../../preload/api'

const EVERY_MS = 3000

/** W1496: what the work has changed, asked again while the window is seen; null until the first answer. */
export function useCode(id: string | null): CodeChange[] | null {
  const [seen, setSeen] = useState<{ id: string; files: CodeChange[] } | null>(null)
  useEffect(() => {
    if (id === null) return
    let live = true
    let pending = false
    const ask = (): void => {
      if (pending || document.hidden) return
      pending = true
      const got = (files: CodeChange[]): void => {
        // The same answer keeps the same object: nothing is drawn again for it.
        if (live) setSeen((was) => (was?.id === id && JSON.stringify(was.files) === JSON.stringify(files) ? was : { id, files }))
      }
      void window.atril.code
        .list(id)
        .then(got, () => undefined)
        .finally(() => (pending = false))
    }
    ask()
    const timer = setInterval(ask, EVERY_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [id])
  return seen !== null && seen.id === id ? seen.files : null
}

/** W1499: how the conversation reaches the code. */
interface Links {
  files: CodeChange[] | null
  open: (file: string, line?: number) => void
}
export const NO_LINKS: Links = { files: null, open: () => undefined }
export const CodeLinks = createContext(NO_LINKS)

/** The one changed file a text names, by its path or the end of it, and the line when it says one. */
export function named(files: CodeChange[] | null, text: string): { file: string; line?: number } | null {
  const only = (path: string): string | undefined => {
    const fit = (files ?? []).filter((f) => f.path === path || f.path.endsWith(`/${path}`))
    return fit.length === 1 ? fit[0]!.path : undefined
  }
  const file = only(text)
  if (file) return { file }
  const [, path, line] = /^(.+):(\d+)$/.exec(text) ?? []
  const lined = path && only(path)
  return lined ? { file: lined, line: Number(line) } : null
}
