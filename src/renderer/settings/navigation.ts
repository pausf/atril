import { createContext } from 'react'

export interface Navigation {
  /** Ajustes on its connections. */
  openSettings(): void
  /** Ajustes on its repos: what has to be fixed is a repo's folder (S52). */
  openRepos?(): void
  /** Ajustes with the Jira row already open on its token form. */
  openJiraSettings?(): void
  /** Trabajo with that workspace selected, re-listed first: it may have just been opened. */
  openWorkspace?(id: string): void
}

export const NavigationContext = createContext<Navigation>({ openSettings: () => {}, openWorkspace: () => {} })
