import { afterEach, describe, expect, it } from 'vitest'
import { callSiteOf, jsxDEV, sourceAttribute } from '../src/jsx-dev-runtime'

const Component = () => null

const source = {
  fileName: '[project]/packages/ui/src/app/page.tsx',
  lineNumber: 12,
  columnNumber: 5,
}

describe('sourceAttribute', () => {
  it('gives the path from the workspace root and the line', () => {
    expect(sourceAttribute(source)).toBe('packages/ui/src/app/page.tsx:12')
  })

  it('keeps a path without the Turbopack prefix', () => {
    expect(sourceAttribute({ fileName: '/abs/src/a.tsx', lineNumber: 3 })).toBe('/abs/src/a.tsx:3')
  })

  it('is undefined without a source', () => {
    expect(sourceAttribute(undefined)).toBeUndefined()
    expect(sourceAttribute({ fileName: 'a.tsx' })).toBeUndefined()
  })
})

describe('jsxDEV', () => {
  afterEach(() => {
    delete process.env.DESIGN_MODE
  })
  const props = (element: unknown) => (element as { props: Record<string, unknown> }).props

  it('stamps DOM elements in design mode', () => {
    process.env.DESIGN_MODE = '1'
    const element = jsxDEV('div', { className: 'x' }, undefined, false, source, undefined)
    expect(props(element)).toEqual({
      className: 'x',
      'data-src': 'packages/ui/src/app/page.tsx:12',
    })
  })

  it('leaves components, document plumbing and explicit stamps alone', () => {
    process.env.DESIGN_MODE = '1'
    expect(props(jsxDEV(Component, {}, undefined, false, source, undefined))).toEqual({})
    expect(props(jsxDEV('meta', {}, undefined, false, source, undefined))).toEqual({})
    expect(
      props(jsxDEV('div', { 'data-src': 'mine' }, undefined, false, source, undefined))['data-src']
    ).toBe('mine')
  })

  it('stamps nothing outside design mode', () => {
    expect(props(jsxDEV('div', {}, undefined, false, source, undefined))).toEqual({})
  })

  it("records a component element's call site by the props React hands its fiber", () => {
    process.env.DESIGN_MODE = '1'
    const element = jsxDEV(Component, { tone: 'accent' }, undefined, false, source, undefined)
    expect(callSiteOf(props(element))).toBe('packages/ui/src/app/page.tsx:12')
    // A `key` in the props makes React copy them: the copy is what the fiber gets.
    const keyed = jsxDEV(
      Component,
      { key: 'a', tone: 'accent' },
      undefined,
      false,
      source,
      undefined
    )
    expect(callSiteOf(props(keyed))).toBe('packages/ui/src/app/page.tsx:12')
    expect(callSiteOf(props(jsxDEV('div', {}, undefined, false, source, undefined)))).toBe(
      undefined
    )
  })

  it('records no call site outside design mode', () => {
    const element = jsxDEV(Component, {}, undefined, false, source, undefined)
    expect(callSiteOf(props(element))).toBeUndefined()
  })
})
