import type { PhoneStep } from '../../preload/phone'
import { stagesOf } from '../flow/stages'
import type { T } from '../ui'

export const stageWords = (t: T, { stage }: PhoneStep): string => stagesOf(t).find((s) => s.name === stage)!.label
export const partsWords = (t: T, { closed, total }: NonNullable<PhoneStep['parts']>): string => t('{closed} of {total} parts', { closed, total })
