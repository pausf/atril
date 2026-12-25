import { useEffect } from 'react'
import type { UiState } from '../../preload/api'

/** W1534: the model and effort kept for every task, once, as a dialog opens. */
export function useStartWith(use: (s: NonNullable<UiState['startWith']>) => void): void {
  useEffect(() => {
    // Read anew: main writes it, and the window's copy of the settings is older.
    void window.atril.ui.get().then((u) => u.startWith && use(u.startWith), () => undefined)
  }, [])
}
