import { useT } from '../ui'

/** P23: a bot that looks while what it is beside is watched, and sleeps when not. */
export function Looker({ name, on, onTurn }: { name: string; on: boolean; onTurn: () => void }) {
  const t = useT()
  return (
    <button type="button" className="looker" aria-pressed={on} aria-label={t('Watch {name}', { name })} title={on ? t('Watching: press to stop') : t('Tell me if it goes down')} onClick={onTurn}>
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        {on ? (
          <>
            <rect className="looker-face" x="2" y="3" width="20" height="18" rx="7" />
            <g className="looker-eyes">
              <rect x="7" y="8.500" width="3" height="7" rx="1.500" />
              <rect x="14" y="8.500" width="3" height="7" rx="1.500" />
            </g>
          </>
        ) : (
          <path d="M9 3.700h6a6.300 6.300 0 0 1 6.300 6.300v4a6.300 6.300 0 0 1-6.300 6.300H9A6.300 6.300 0 0 1 2.700 14v-4A6.300 6.300 0 0 1 9 3.700ZM6.500 12.200q2 1.700 4 0M13.500 12.200q2 1.700 4 0" />
        )}
      </svg>
    </button>
  )
}
