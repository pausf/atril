import { useState } from 'react'
import type { PodsProblem } from '../../preload/api'
import { podsTrouble } from '../../preload/pods-i18n'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

/** P7, P12, P46: what happens, what it stops, and the way back in when there is one. */
export function Trouble({ of, cluster, onAgain }: { of: PodsProblem; cluster: string; onAgain: () => void }) {
  const t = useT()
  const [opened, setOpened] = useState('')
  const [refused, setRefused] = useState('')
  const { trouble, way } = of
  const there = opened === cluster
  const again = (): void => {
    setOpened('')
    onAgain()
  }
  const cant = {
    'no-kubectl': t('Atril reads the pods with it. Install it and come back.'),
    'no-cluster': t('Add one the way your team does it, and it will show here.'),
    'signed-out': t('Whoever runs the cluster gives you a new way in.'),
    silent: t('It may be off, or need the VPN.'),
    'not-allowed': t('Ask whoever runs it for leave to see them.'),
    other: ''
  }[trouble]
  const signing = way && (there ? (way === 'back' ? t('Finish in the Terminal: it comes back by itself.') : t('Finish in the Terminal, and then check again.')) : t('You sign in in the Terminal: Atril does not see your password.'))
  const signIn = (): void => {
    setRefused('')
    void window.atril.pods.signIn(cluster).then(
      () => setOpened(cluster),
      (e: unknown) => setRefused(rejection(e))
    )
  }
  const install = trouble === 'no-kubectl'
  const first = install ? { fix: t('How to install it'), onFix: () => void window.atril.pods.install() } : way ? { fix: t('Sign in'), onFix: signIn } : undefined
  return (
    <>
      <Problem what={podsTrouble(t, trouble, cluster || 'kubectl')} cant={signing ?? cant} {...(first ? { ...first, alt: t('Check again'), onAlt: again } : { fix: t('Check again'), onFix: again })} detail={of.detail} />
      {refused && <Problem what={t('The sign-in could not be opened.')} detail={refused} />}
    </>
  )
}
