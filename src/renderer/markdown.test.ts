// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Markdown } from './chat/Markdown'
import { mockApi } from './mockApi'

afterEach(cleanup)
const html = (text: string): string => {
  const { container, unmount } = render(createElement(Markdown, { text }))
  const out = container.querySelector('.md')!.innerHTML.replaceAll(' type="button" class="md-a" role="link"', '').replaceAll(' tabindex="0"', '')
  unmount()
  return out
}

describe('markdown', () => {
  it('agent text is formatted and never becomes HTML', async () => {
    const cases: [string, string][] = [
      ['a **b *c*** _d_ __e__ ~~f~~', '<p>a <strong>b <em>c</em></strong> <em>d</em> <strong>e</strong> <s>f</s></p>'],
      ['`x **y**` and ``a ` b``', '<p><code>x **y**</code> and <code>a ` b</code></p>'],
      ['snake_case_name 2 * 3 * 4 a*b*c', '<p>snake_case_name 2 * 3 * 4 a*b*c</p>'],
      ['\\*no\\*', '<p>*no*</p>'],
      ['one\ntwo\r\n\r\nthree', '<p>one\ntwo</p><p>three</p>'],
      ['# A\n### B `c` ##\n###### F', '<h2>A</h2><h4>B <code>c</code></h4><h6>F</h6>'],
      ['a\n---\n* * *', '<p>a</p><hr><hr>'],
      ['> q\n> - i\nout', '<blockquote><p>q</p><ul><li><p>i</p></li></ul></blockquote><p>out</p>'],
      ['- a\n  more\n  - b\n\n- c\n1. d', '<ul><li><p>a\nmore</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ul><ol start="1"><li><p>d</p></li></ol>'],
      ['3. x\n4) y', '<ol start="3"><li><p>x</p></li><li><p>y</p></li></ol>'],
      ['- a\n\nafter', '<ul><li><p>a</p></li></ul><p>after</p>'],
      ['| A | B |\n|---|:-:|\n| 1 | a \\| b |\n| 2 |\nend', '<div class="md-table"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>a | b</td></tr><tr><td>2</td><td></td></tr></tbody></table></div><p>end</p>'],
      ['a | b', '<p>a | b</p>'],
      ['<b>x</b><img src=x onerror=alert(1)>', '<p>&lt;b&gt;x&lt;/b&gt;&lt;img src=x onerror=alert(1)&gt;</p>'],
      ['[bad](javascript:alert(1)) [f](file:///x) ![i](data:x)', '<p>[bad](javascript:alert(1)) [f](file:///x) ![i](data:x)</p>'],
      ['[**s**](https://e.co/a) see https://e.co/b.', '<p><button title="https://e.co/a"><strong>s</strong></button> see <button title="https://e.co/b">https://e.co/b</button>.</p>'],
      ['![shot](https://e.co/i.png)![](http://e.co/j)', '<p><button title="https://e.co/i.png">shot</button><button title="http://e.co/j">http://e.co/j</button></p>'],
      ['[x](nada) [y](xhttp://e.co)', '<p>[x](nada) [y](xhttp://e.co)</p>'],
      ['`` `a` `` y `  `', '<p><code>`a`</code> y <code>  </code></p>'],
      ['a\n   \nb', '<p>a</p><p>b</p>'],
      ['- a\nmore', '<ul><li><p>a</p></li></ul><p>more</p>'],
      ['- a\nmore\n- b', '<ul><li><p>a</p></li></ul><p>more</p><ul><li><p>b</p></li></ul>'],
      ['- a\n x', '<ul><li><p>a\nx</p></li></ul>'],
      ['- a\n\n   \n- b', '<ul><li><p>a</p></li><li><p>b</p></li></ul>'],
      ['  | A | B |  \n  | --- | --- |  \n| 1 | 2 |', '<div class="md-table"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>'],
      ...['| a | b |\n| - | x |', '| a | b |\n| x- | - |', '| a | b |\n| -x | - |', 'a | b | c\n:- | -'].map((t): [string, string] => [t, `<p>${t}</p>`]),
      ['', '']
    ]
    for (const [text, want] of cases) expect(html(text), text).toBe(want)

    // Code keeps its marks, a longer fence holds a shorter one, and one left open reaches the end.
    const code = (text: string): (string | null)[] => {
      const { container, unmount } = render(createElement(Markdown, { text }))
      const out = [...container.querySelectorAll('.md-code')].flatMap((c) => [c.querySelector('span')!.textContent, c.querySelector('pre')!.textContent])
      unmount()
      return out
    }
    expect(code('before\n```ts\nconst a = `**x**`\n\n  <b>\n```\nafter')).toEqual(['ts', 'const a = `**x**`\n\n  <b>'])
    expect(code('````\n```\nin\n```\n````')).toEqual(['', '```\nin\n```'])
    expect(code('~~~\nopen')).toEqual(['', 'open'])
    expect(code('```  ts x\na\n~~~\n  ````  \nb')).toEqual(['ts', 'a\n~~~'])
    // Past twelve levels, the rest is the text it is.
    const deep = html(`${'> '.repeat(15)}a\n${'> '.repeat(15)}b`)
    expect([deep.match(/<blockquote>/g)!.length, deep.replace(/<\/?blockquote>/g, '')]).toEqual([13, '<p>&gt; &gt; a\n&gt; &gt; b</p>'])

    const user = userEvent.setup()
    const api = mockApi()
    render(createElement(Markdown, { text: '[site](https://e.co/a)\n```\nnpm test\n```' }))
    await user.click(screen.getByRole('link', { name: 'site' }))
    expect(api.chat.open).toHaveBeenCalledWith('https://e.co/a')
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copiar' }))
    expect(write).toHaveBeenCalledWith('npm test')
    const copied = await screen.findByRole('button', { name: 'Copiado' })
    write.mockRejectedValueOnce(new Error('no'))
    await user.click(copied)
    await screen.findByRole('button', { name: 'Copiar' })
  })

  it('a long text of loose marks is drawn at once', () => {
    // 30 KB that opens a mark thousands of times and never closes it: unbounded, one of these took minutes.
    for (const mark of ['`', '**a ', '[a](', '_a ', '~~a', '![', '![a](b ', '| - ', '> ', '1. ']) {
      const t0 = performance.now()
      html(mark.repeat(5000))
      expect(performance.now() - t0, mark).toBeLessThan(4000)
    }
    // Long runs of spaces, blank lines or marks inside one line or list: these took up to 90 s.
    const gap = ' '.repeat(40_000)
    for (const text of [`# a${gap}x`, `a|b\n${gap}x-`, `a|b\n-${gap}x|-`, `\`\`\`${gap}\``, `# ${'#'.repeat(40_000)}x`, `- a${'\n'.repeat(40_000)}b`, `- -${gap}x`]) {
      const t0 = performance.now()
      html(text)
      expect(performance.now() - t0, text.slice(0, 6)).toBeLessThan(4000)
    }
  })

  it('headings, fences and links end where they should', () => {
    expect(html('# Uno #')).toContain('<h2>Uno</h2>')
    expect(html('# C#')).toContain('<h2>C#</h2>')
    expect(html('# Uno ##  ')).toBe('<h2>Uno</h2>')
    expect(html('# #')).toContain('<h2></h2>')
    expect(html('```ts title=x\na\n```')).toContain('ts')
    expect(html('```ts title=x\na\n```')).not.toContain('title=x')
    expect(html('- a\n\n\n- b\n\nc').match(/<li>/g)).toHaveLength(2)
    expect(html('[w](https://en.wikipedia.org/wiki/A_(b)) fin')).toMatch(/title="https:\/\/en\.wikipedia\.org\/wiki\/A_\(b\)"[^>]*>w<\/button> fin/)
  })
})
