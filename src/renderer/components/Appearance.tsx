import type { Palette, Theme } from '../../preload/api'
import { PALETTES, sideOf } from '../../preload/themes'
import { useT, useUi, type T } from '../ui'

export const themeName = (t: T): Record<Palette, string> => ({
  original: t('Original'),
  graphite: t('Graphite'),
  vaudeville: t('Vaudeville'),
  nocturne: t('Nocturne'),
  meadow: t('Meadow'),
  voxel: t('Voxel'),
  harvest: t('Harvest'),
  sumi: t('Sumi'),
  lagoon: t('Lagoon'),
  dune: t('Dune'),
  fog: t('Fog'),
  heist: t('Heist')
})

export function Appearance() {
  const { ui, chosen, setTheme, setPalette, setView, setLook } = useUi()
  const t = useT()
  const CHOICES: ReadonlyArray<{ value: Theme; label: string }> = [
    { value: 'light', label: t('Light') },
    { value: 'dark', label: t('Dark') },
    { value: 'auto', label: t('Auto') }
  ]
  const names = themeName(t)
  const current = ui?.theme ?? 'auto'
  const palette = ui?.palette ?? 'original'
  const side = sideOf(palette)
  return (
    <section className="scard" aria-labelledby="appearance-h" data-tour="appearance">
      <h3 id="appearance-h">{t('Appearance')}</h3>
      <div className="themes" role="group" aria-label={t('Theme')}>
        {PALETTES.map((id) => (
          // The card wears the theme it offers, so what it draws cannot differ from it.
          <button key={id} type="button" className="th-card" data-palette={id} data-theme={sideOf(id) ?? chosen} aria-pressed={palette === id} onClick={() => setPalette(id)}>
            <span className="th-win" aria-hidden>
              <span className="th-side">
                <i className="you" />
                <i className="run" />
                <i className="ok" />
              </span>
              <span className="th-sheet">
                <i />
                <i />
                <b />
              </span>
            </span>
            {names[id]}
          </button>
        ))}
      </div>
      {side ? (
        <p className="hint2">{side === 'light' ? t('{theme} is always light.', { theme: names[palette] }) : t('{theme} is always dark.', { theme: names[palette] })}</p>
      ) : (
        <>
          <div className="arow">
            <span className="alabel" aria-hidden>
              {t('Light or dark')}
            </span>
            <div className="seg" role="group" aria-label={t('Light or dark')}>
              {CHOICES.map((c) => (
                <button key={c.value} type="button" aria-pressed={current === c.value} onClick={() => setTheme(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <p className="hint2">{t("Auto follows your Mac's appearance and changes as soon as you change it.")}</p>
        </>
      )}
      <div className="arow">
        <span className="alabel" aria-hidden>
          {t('How Atril looks')}
        </span>
        <div className="seg" role="group" aria-label={t('How Atril looks')}>
          {([undefined, 'dock'] as const).map((v) => (
            <button key={String(v)} type="button" aria-pressed={ui?.look === v} onClick={() => setLook(v)}>
              {v ? t('Dock') : t('The usual@@design')}
            </button>
          ))}
        </div>
      </div>
      <p className="hint2">{t('With the dock, the sections are below and your works above, without bars at the sides.')}</p>
      <div className="arow">
        <span className="alabel" aria-hidden>
          {t('How you see your agents')}
        </span>
        <div className="seg" role="group" aria-label={t('How you see your agents')}>
          {([undefined, 'batuta'] as const).map((v) => (
            <button key={String(v)} type="button" aria-pressed={ui?.view === v} onClick={() => setView(v)}>
              {v ? t('Batuta') : t('The usual@@design')}
            </button>
          ))}
        </div>
      </div>
      <p className="hint2">{t('Batuta adds a section with all your projects at once. The other sections stay as they are.')}</p>
    </section>
  )
}
