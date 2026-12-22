import { Fragment } from 'react'
import { useT } from '../ui'

/** W822: only accelerators of the «Trabajo» menu (src/main/menu.ts); the test checks each key against it. */
export function Shortcuts() {
  const t = useT()
  const keys: [string, string][] = [
    ['⌘1…9', t('works@@shortcut')],
    ['⌘⇧E', t('code@@shortcut')],
    ['⌘J', t('panel@@shortcut')],
    ['⌘L', t('list@@shortcut')],
    ['⌘K', t('search')],
    ['⌘⇧F', t('focus@@shortcut')]
  ]
  return (
    <p className="kbd-line" title={keys.map(([k, l]) => `${k} ${l}`).join(' · ')}>
      {keys.map(([k, l], n) => (
        <Fragment key={k}>
          {n > 0 && ' · '}
          <span className="kbd-i">
            <kbd>{k}</kbd> {l}
          </span>
        </Fragment>
      ))}
    </p>
  )
}
