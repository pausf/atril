import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { CredentialFix, ForgeId, ForgeStatus } from '../../preload/api'
import { useT } from '../ui'
import { ConnectSteps, ConnectionRow, Field, Manage, useConnectionState, type OnSaved } from './Connection'

const NAME: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }

/** S20, S25, S29, S30: like Jira's row — the token goes in once and is never shown again. */
export function ForgeCard({ forge, reveal, onSaved }: { forge: ForgeId; reveal?: number; onSaved?: OnSaved }) {
  const t = useT()
  const name = NAME[forge]
  const [status, setStatus] = useState<ForgeStatus | null>(null)
  const [open, setOpen] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [site, setSite] = useState('')
  const [token, setToken] = useState('')
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<string | undefined>()
  const [fix, setFix] = useState<CredentialFix | undefined>()
  const [checking, setChecking] = useState(false)
  const state = useConnectionState(status, forge === 'gitlab')

  const refresh = useCallback(async () => {
    const r = await window.atril.settings.forge.status(forge)
    setStatus(r)
    onSaved?.(forge, r.saved)
  }, [forge, onSaved])
  useEffect(() => void refresh(), [refresh])
  useEffect(() => {
    if (reveal) setOpen(true)
  }, [reveal])

  const save = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setMissing(!token)
    if (!token) return
    setChecking(true)
    const r = await window.atril.settings.forge.save(forge, { token, ...(forge === 'gitlab' && { site: site || 'https://gitlab.com' }) })
    setChecking(false)
    setToken('')
    if ('error' in r) {
      setError(r.error)
      setDetail(r.detail)
      setFix(r.fix)
      return
    }
    setReplacing(false)
    await refresh()
  }

  const remove = async (): Promise<void> => {
    await window.atril.settings.forge.delete(forge)
    setOpen(false)
    await refresh()
  }

  const id = `forge-${forge}`
  return (
    <ConnectionRow
      id={id}
      name={name}
      purpose={t('Your MRs, reviews and new repos')}
      state={state}
      saved={status && status.saved}
      reveal={reveal}
      open={open}
      onToggle={() => {
        setOpen(!open)
        setReplacing(false)
      }}
    >
      {status?.saved && !replacing ? (
        <Manage note={t('The token is never shown. If you lose it, create a new one and press Replace.')} onReplace={() => setReplacing(true)} onRemove={() => void remove()} />
      ) : (
        <ConnectSteps
          createLabel={t('Create token on {forge}', { forge: name })}
          createNote={forge === 'github' ? t('with the repo scope') : t('with the api scope')}
          onCreate={() => void window.atril.settings.forge.openTokenPage(forge, site || undefined)}
          fields={
            <>
              {forge === 'gitlab' && <Field id={`${id}-site`} label={t('Address')} value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://gitlab.com" />}
              <Field
                id={`${id}-token`}
                label={t('Token')}
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                error={missing && !token ? t('The token is missing.') : undefined}
              />
            </>
          }
          error={error}
          detail={detail}
          fix={fix}
          checking={checking}
          onCancel={replacing ? () => setReplacing(false) : undefined}
          onSubmit={(e) => void save(e)}
        />
      )}
    </ConnectionRow>
  )
}
