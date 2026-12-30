// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('work header', () => {
  it('the work header names the repo and model, never claude', async () => {
    // jsdom cannot mount xterm: the works are stopped in tmux terms.
    const api = mockApi({
      workspaces: [
        workspace('aaaaaaa1', 'PF-1', false),
        { ...workspace('aaaaaaa2', 'PF-2', false), model: 'claude-opus-5-5' },
        { ...workspace('aaaaaaa3', 'PF-3', false), model: 'default' },
        { ...workspace('aaaaaaa4', 'PF-4', false), mode: 'review', model: 'sonnet' }
      ]
    })
    render(createElement(App))
    await screen.findByText('PF-4')
    const line = (): string => document.querySelector('.col.center .whead .m')?.textContent ?? ''
    expect(line()).toBe('Ningún trabajo abierto')
    const expected = ['web', 'web · Opus 5.5', 'web', 'web · Revisión · Sonnet']
    for (const [index, text] of expected.entries()) {
      act(() => api.menu({ kind: 'select', index }))
      await screen.findByRole('heading', { name: `PF-${index + 1}` })
      expect(line()).toBe(text)
      expect(line()).not.toContain('claude')
    }
  })
})
