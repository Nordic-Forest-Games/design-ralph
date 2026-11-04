import { describe, expect, it } from 'vitest'
import { rawColours } from './check-css.mjs'

describe('rawColours', () => {
  it('flags hex and colour functions in CSS', () => {
    const css =
      '.a { color: #fff; }\n.b { color: var(--color-text); }\n.c { background: oklch(50% 0.1 250); }'
    expect(rawColours('src/a.module.css', css)).toEqual([
      'src/a.module.css:1: .a { color: #fff; }',
      'src/a.module.css:3: .c { background: oklch(50% 0.1 250); }',
    ])
  })

  it('allows anything in tokens.css', () => {
    expect(rawColours('src/styles/tokens.css', '--color-bg: #fff;')).toEqual([])
  })

  it('flags colour strings in TSX but not ids or anchors', () => {
    const tsx = '<a href="#section" />\n<div style={{ color: \'#ff0000\' }} />\n<p id="abc" />'
    expect(rawColours('src/x.tsx', tsx)).toEqual([
      "src/x.tsx:2: <div style={{ color: '#ff0000' }} />",
    ])
  })
})
