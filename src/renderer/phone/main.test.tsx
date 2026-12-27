// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import './main'

// Before the page is loaded, as in its document.
vi.hoisted(() => void (document.body.innerHTML = '<div id="root"></div>'))

it('the page draws itself', async () => {
  await vi.waitFor(() => expect(document.querySelector('#root h1')?.textContent).toMatch(/not connected|no está conectado/))
})
