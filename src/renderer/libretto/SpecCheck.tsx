import { useState } from 'react'
import type { SpecCheck as Check, SpecGroup } from '../../preload/api'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

const SHOWN = 8

type Phase = { is: 'idle' } | { is: 'running' } | { is: 'done'; r: Check } | { is: 'failed'; detail: string }

/** W950–W959, W962: the spec check of one repo; the screen keys it by repo so a result never outlives its repo. */
export function SpecCheck({ repoId }: { repoId: string }) {
  const t = useT()
  const [phase, setPhase] = useState<Phase>({ is: 'idle' })

  const run = (): void => {
    setPhase({ is: 'running' })
    void window.atril.libretto.specs(repoId).then(
      (r) => setPhase({ is: 'done', r }),
      (e: unknown) => setPhase({ is: 'failed', detail: rejection(e) })
    )
  }
  const open = (file: string): void => void window.atril.libretto.openFile(repoId, file)
  // W1187: the path as text, the action said on the button.
  const file = (f: string) => (
    <>
      <span>{f}</span>{' '}
      <button type="button" className="lnk" aria-label={t('Show {file} in Finder', { file: f })} onClick={() => open(f)}>
        {t('Show in Finder')}
      </button>
    </>
  )
  const byFile = (groups: SpecGroup[]) =>
    groups.map((g) => (
      <li key={g.file}>
        <b>{g.capability}</b> {file(g.file)}
        <ul>
          {g.criteria.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </li>
    ))
  const count = (groups: SpecGroup[]): number => groups.reduce((n, g) => n + g.criteria.length, 0)

  const r = phase.is === 'done' ? phase.r : null
  return (
    <div className="speccheck">
      <button type="button" className="refresh" disabled={phase.is === 'running'} onClick={run}>
        {phase.is === 'running' ? t('Checking specs…') : t('Check specs')}
      </button>
      {phase.is === 'failed' && <Problem what={t("I couldn't check the specs.")} cant={t('The specs stay unchecked.')} fix={t('Try again')} onFix={run} detail={phase.detail} />}
      {r !== null && 'error' in r && (
        <Problem
          what={r.error}
          cant={r.cant}
          fix={r.fix === 'ripgrep' ? t('Install ripgrep') : t('Try again')}
          onFix={() => (r.fix === 'ripgrep' ? void window.atril.installTool('rg').then((i) => 'error' in i && setPhase({ is: 'failed', detail: i.error })) : run())}
          alt={r.fix === 'ripgrep' ? t('Check again') : undefined}
          onAlt={run}
          detail={r.detail ?? ''}
        />
      )}
      {r !== null && 'clear' in r && <p className="lbhint">{t('The specs are up to date')}</p>}
      {r !== null && 'none' in r && <p className="lbhint">{t('This repo has no specs to check yet.')}</p>}
      {r !== null && 'orphans' in r && (
        <div className="specfound">
          {r.orphans.length > 0 && (
            <>
              <h3>{t('Files no spec governs: {n}', { n: r.orphans.length })}</h3>
              <ul>
                {r.orphans.slice(0, SHOWN).map((f) => (
                  <li key={f}>{file(f)}</li>
                ))}
                {r.orphans.length > SHOWN && <li>{t('and {n} more', { n: r.orphans.length - SHOWN })}</li>}
              </ul>
            </>
          )}
          {r.unproven.length > 0 && (
            <>
              <h3>{t('Criteria with no Proof: {n}', { n: count(r.unproven) })}</h3>
              <ul>{byFile(r.unproven)}</ul>
            </>
          )}
          {r.notEars.length > 0 && (
            <>
              <h3>{t('Criteria that cannot fail: {n}', { n: count(r.notEars) })}</h3>
              <ul>{byFile(r.notEars)}</ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}
