// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { QaTarget } from '../../preload/api'
import { Also } from './Also'

afterEach(cleanup)

const HEAVY = 'Dos móviles a la vez piden mucho a un Mac de 16 GB.'
const target = (platform: QaTarget['platform'], ...others: NonNullable<QaTarget['others']>): QaTarget => ({ key: `${platform}:`, platform, dir: '', command: 'x', why: 'x', source: 'detected', ...(others.length > 0 && { others }) })

it('the other devices are chosen in the qa card', async () => {
  const user = userEvent.setup()
  const onPick = vi.fn()
  const { rerender, container } = render(<Also target={target('safari')} locked={false} onPick={onPick} />)
  expect(container.innerHTML).toBe('')

  rerender(<Also target={target('chrome', { platform: 'android', on: true }, { platform: 'ios', on: false })} locked={false} onPick={onPick} />)
  const box = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name })
  expect(screen.getByRole('group', { name: 'También en' }).contains(box('Android'))).toBe(true)
  expect([box('Android').checked, box('iOS').checked, screen.queryByText(HEAVY)]).toEqual([true, false, null])
  await user.click(box('iOS'))
  await user.click(box('Android'))
  expect(onPick.mock.calls).toEqual([['ios', true], ['android', false]])

  // Two phones: with a browser, or an app of both.
  rerender(<Also target={target('chrome', { platform: 'android', on: true }, { platform: 'ios', on: true })} locked onPick={onPick} />)
  expect(screen.queryByText(HEAVY)).not.toBeNull()
  expect(box('iOS').matches(':disabled')).toBe(true)
  rerender(<Also target={target('ios', { platform: 'android', on: true })} locked={false} onPick={onPick} />)
  expect(screen.queryByText(HEAVY)).not.toBeNull()
  rerender(<Also target={target('ios', { platform: 'android', on: false })} locked={false} onPick={onPick} />)
  expect(screen.queryByText(HEAVY)).toBeNull()
})
