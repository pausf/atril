import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Palette, Theme, UiState } from '../preload/api'
import { AS_IT_COMES, OWN, type Own, type OwnChoice, type Style } from '../preload/own'
import { sideOf } from '../preload/themes'
import { translate, type Lang, type LangChoice } from '../preload/i18n'

const NOTHING: Own = {}

interface UiContextValue {
  /** null until ui.json has been read. */
  ui: UiState | null
  /** The side a theme with both is worn with now. */
  chosen: 'light' | 'dark'
  setTheme(theme: Theme): void
  setPalette(palette: Palette): void
  /** Main answers with the resolved language, which the window then speaks (W48). */
  setLanguage(language: LangChoice): void
  setFolded(id: string, folded: boolean): void
  markTutorialSeen(): void
  dismissSetup(): void
  setLibrettoRepo(id: string): void
  /** P13. */
  setPodsCluster(name: string): void
  /** W1801: none is the usual design. */
  setView(view: UiState['view']): void
  /** W1877: none is the usual design. */
  setLook(look: UiState['look']): void
  /** W1895: what is not said is as Atril comes. */
  own: Own
  setOwn(own: Own): void
  /** W1899: a whole look at once; the ones saved. */
  wear(style: Style): void
  setStyles(styles: Record<string, Style>): void
  /** M114: none is all of them. */
  setMrForge(forge: UiState['mrForge']): void
  /** W1849: without a width, it shares the room again. */
  setBatutaWidth(id: string, width: number | undefined): void
  setPodsCompare(sides: NonNullable<UiState['podsCompare']>): void
  /** W1447: the commit accepted on «Por revisar»; the sidebar's mark follows (W1454). */
  accept(id: string, commit: string): void
  /** M80: the files of an MR marked as seen, each with what it held. */
  setSeen(url: string, files: Record<string, string>): void
}

const noop = (): void => {}
export const UiContext = createContext<UiContextValue>({
  ui: null,
  chosen: 'light',
  setTheme: noop,
  setPalette: noop,
  setLanguage: noop,
  setFolded: noop,
  markTutorialSeen: noop,
  dismissSetup: noop,
  setLibrettoRepo: noop,
  setPodsCluster: noop,
  setView: noop,
  setLook: noop,
  own: NOTHING,
  setOwn: noop,
  wear: noop,
  setStyles: noop,
  setMrForge: noop,
  setPodsCompare: noop,
  accept: noop,
  setBatutaWidth: noop,
  setSeen: noop
})

export const useUi = (): UiContextValue => useContext(UiContext)

export type T = (es: string, vars?: Record<string, string | number>) => string

/** Atril's own texts in the language main resolved; Spanish until ui.json is read. */
export function useT(): T {
  const lang: Lang = useContext(UiContext).ui?.lang ?? 'es'
  return useCallback((text: string, vars?: Record<string, string | number>) => translate(lang, text, vars), [lang])
}

/** The locale dates and weekdays are written in. */
export const useLocale = (): string => (useContext(UiContext).ui?.lang === 'en' ? 'en-GB' : 'es-ES')

const DARK = '(prefers-color-scheme: dark)'

/** The theme the page really wears: Automático asks the system. */
export function resolveTheme(theme: Theme, systemDark: boolean): 'light' | 'dark' {
  return theme === 'auto' ? (systemDark ? 'dark' : 'light') : theme
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [ui, setUi] = useState<UiState | null>(null)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.(DARK).matches ?? false)

  useEffect(() => {
    let live = true
    window.atril.ui.get().then((u) => live && setUi(u), () => undefined)
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const mq = window.matchMedia?.(DARK)
    if (!mq) return
    const on = (e: MediaQueryListEvent): void => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const palette = ui?.palette ?? 'original'
  const chosen = resolveTheme(ui?.theme ?? 'auto', systemDark)
  const side = sideOf(palette) ?? chosen
  useEffect(() => {
    document.documentElement.dataset['theme'] = side
  }, [side])

  useEffect(() => {
    document.documentElement.dataset['palette'] = palette
  }, [palette])

  // W1895: one mark for each choice, that the styles read.
  const own = ui?.own ?? NOTHING
  useEffect(() => {
    const root = document.documentElement
    for (const key of Object.keys(OWN) as OwnChoice[]) {
      if (own[key]) root.setAttribute(`data-own-${key}`, own[key])
      else root.removeAttribute(`data-own-${key}`)
    }
    root.setAttribute('data-own-hide', (own.hide ?? []).join(' '))
    window.atril.zoom(own.size === 'small' ? 0.92 : own.size === 'large' ? 1.12 : 1)
  }, [own])

  const patch = useCallback((p: Partial<UiState>): void => {
    setUi((u) => (u ? { ...u, ...p, folded: { ...u.folded, ...p.folded }, reviewed: { ...u.reviewed, ...p.reviewed }, seen: { ...u.seen, ...p.seen } } : u))
    void window.atril.ui.set(p).catch(() => undefined)
  }, [])

  const value = useMemo<UiContextValue>(
    () => ({
      ui,
      chosen,
      // W1593: asked for from the palette, where a one-sided theme could not show it.
      setTheme: (t) => patch({ theme: t, ...(sideOf(palette) && { palette: 'original' }) }),
      setPalette: (p) => {
        // Set in the click itself (W73), not after the re-render.
        document.documentElement.dataset['palette'] = p
        patch({ palette: p })
      },
      setLanguage: (language) => {
        setUi((u) => (u ? { ...u, language } : u))
        void window.atril.ui.set({ language }).then((next) => setUi((u) => (u ? { ...u, language: next.language, lang: next.lang } : next)))
      },
      setFolded: (id, folded) => patch({ folded: { [id]: folded } }),
      markTutorialSeen: () => patch({ tutorialSeen: true }),
      dismissSetup: () => patch({ setupDismissed: true }),
      setLibrettoRepo: (id) => patch({ librettoRepo: id }),
      setPodsCluster: (name) => patch({ podsCluster: name }),
      setView: (view) => patch({ view }),
      setLook: (look) => patch({ look }),
      own,
      setOwn: (to) => patch({ own: to }),
      setStyles: (styles) => patch({ styles }),
      wear: ({ theme, palette: p, own: to }) => patch({ own: { ...AS_IT_COMES, ...to }, ...(theme && { theme }), ...(p && { palette: p }) }),
      setMrForge: (mrForge) => patch({ mrForge }),
      setBatutaWidth: (id, width) => {
        const rest = Object.entries(ui?.batutaWidths ?? {}).filter(([k]) => k !== id)
        patch({ batutaWidths: Object.fromEntries(width === undefined ? rest : [...rest, [id, width]]) })
      },
      setPodsCompare: (podsCompare) => patch({ podsCompare }),
      accept: (id, commit) => patch({ reviewed: { [id]: commit } }),
      setSeen: (url, files) => patch({ seen: { [url]: files } })
    }),
    [ui, own, chosen, palette, patch]
  )
  return <UiContext.Provider value={value}>{children}</UiContext.Provider>
}

const WIDE = '(min-width: 1240px)'
const onWide = (cb: () => void): (() => void) => {
  const mq = window.matchMedia?.(WIDE)
  mq?.addEventListener('change', cb)
  return () => mq?.removeEventListener('change', cb)
}
/** W521, W1460: from 1240 px up the Libretto panel has its own column; below, it is a drawer. */
export const useWide = (): boolean => useSyncExternalStore(onWide, () => window.matchMedia?.(WIDE).matches ?? true)

/** `defaultFolded` applies until the person clicks the title once. */
export function useFolded(id: string, defaultFolded: boolean): [boolean, () => void] {
  const { ui, setFolded } = useUi()
  const folded = ui?.folded[id] ?? defaultFolded
  return [folded, () => setFolded(id, !folded)]
}
