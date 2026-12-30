// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { blankSays, drawn } from '../mockApi'
import { Blank } from './Blank'

afterEach(cleanup)

const css = readFileSync(join(__dirname, '../styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rule = (selector: string, from = css): string => from.slice(from.indexOf(`\n${selector} {`)).split('}')[0]!

it('a section with nothing says what it is for', () => {
  const { container } = render(
    <Blank icon="qa" title="A title">
      <p>A sentence.</p>
      <button className="btn p">A button</button>
    </Blank>
  )
  const block = container.querySelector('.blank')!
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('A title')
  expect(blankSays(block)).toEqual({ icon: drawn('qa'), words: ['A title', 'A sentence.'], buttons: ['A button .btn p'], rows: [] })
  // Nothing has failed, and with no example there is no line about one.
  expect(screen.queryByRole('alert')).toBeNull()
  expect(block.querySelector('.blank-as')).toBeNull()

  // jsdom has no layout: the width is read in the styles.
  expect(rule('.blank')).toContain('container-type: inline-size;')
  expect(rule('.blank')).toContain('justify-content: center;')
  expect(rule('.blank-in')).toContain('grid-auto-flow: column;')
  expect(rule('.blank-in')).toContain('max-width: 920px;')
  const narrow = css.slice(css.indexOf('@container (max-width: 759px)')).split('\n}')[0]!
  expect(narrow).toMatch(/\.blank-in \{[^}]*grid-auto-flow: row;/)
  // Centred in the space there is, also behind the MR screen's own wrapper.
  expect(rule('.tasks-screen > :has(> .blank)')).toContain('flex: 1;')
  expect(rule('.tasks-screen:has(.blank)')).toContain('flex-direction: column;')
  const own = [...css.matchAll(/\n[^\n{}]*\.blank[^{}]*\{([^}]*)\}/g)].map((m) => m[1]).join('')
  expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|dashed/i)
})

it('its example is only to be looked at', () => {
  const rows = [
    { title: 'One', sub: 'first', tag: { text: 'High', tone: 'crit high' } },
    { title: 'Two', sub: 'second', tag: { text: 'Plain' } },
    { title: 'Three', sub: 'third' },
    { title: 'Four', sub: 'fourth' }
  ]
  const { container } = render(
    <Blank icon="mr" title="A title" example={rows}>
      <p>A sentence.</p>
    </Blank>
  )
  const aside = container.querySelector<HTMLElement>('.blank-as')!
  expect(aside.getAttribute('aria-hidden')).toBe('true')
  expect(aside.hasAttribute('inert')).toBe(true)
  expect(aside.querySelector('button, a, input, [tabindex]')).toBeNull()
  // A screen reader finds neither the rows nor their line.
  expect(screen.queryByRole('list')).toBeNull()
  expect(screen.queryAllByRole('listitem')).toEqual([])
  expect(within(aside).getAllByRole('listitem', { hidden: true })).toHaveLength(3)
  expect(aside.firstElementChild!.textContent).toBe('Así se verá (ejemplo)')
  expect(blankSays(aside).rows).toEqual([['One', 'first', 'High [tag crit high]'], ['Two', 'second', 'Plain [tag]'], ['Three', 'third']])
  expect(css).toMatch(/\.blank-card:last-child \{[^}]*mask-image: linear-gradient/)
})
