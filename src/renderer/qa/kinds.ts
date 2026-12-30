import type { QaFix, QaPlatform, QaTarget } from '../../preload/api'
import type { T } from '../ui'

export const PLATFORMS: readonly QaPlatform[] = ['chrome', 'safari', 'android', 'ios']

/** W113: the chosen target's platform in words; «sin detectar» when there is none. */
export function platformLabel(t: T, platform: QaPlatform | null | undefined): string {
  switch (platform) {
    case 'chrome':
      return t('Chrome')
    case 'safari':
      return t('Safari')
    case 'android':
      return t('Android')
    case 'ios':
      return t('iOS')
    default:
      return t('not detected')
  }
}

/** W1886: where a work is tested, as people call it. */
export function placeLabel(t: T, platform: QaPlatform): string {
  return { chrome: t('Web'), safari: t('Web, in Safari'), android: 'Android', ios: 'iPhone' }[platform]
}

/** W1886: the chosen target and the phones tested along with it. */
export const placesOf = (target: QaTarget | null | undefined): QaPlatform[] => (target ? [target.platform, ...(target.others ?? []).filter((o) => o.on).map((o) => o.platform)] : [])

export const placeIcon = (platform: QaPlatform): 'web' | 'phone' => (platform === 'android' || platform === 'ios' ? 'phone' : 'web')

/** W123: a tab's name, with its folder after «·» when it is not the root. */
export const targetLabel = (t: T, x: QaTarget): string => (x.dir ? `${platformLabel(t, x.platform)} · ${x.dir}` : platformLabel(t, x.platform))

/** W125: each fix's button. */
export function fixLabel(t: T, fix: QaFix): string {
  switch (fix) {
    case 'pick-manual':
      return t('Pick by hand')
    case 'install-node':
      return t('Install Node')
    case 'install-android-studio':
      return t('Install Android Studio')
    case 'create-avd':
      return t('Create a Pixel 8')
    case 'update-xcode':
      return t('Update Xcode')
    case 'open-xcode':
      return t('Open Xcode')
    case 'open-workspace':
      return t('See the other QA')
  }
}
