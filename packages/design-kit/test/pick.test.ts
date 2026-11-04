import { describe, expect, it } from 'vitest'
import { componentName, isPickMessage, parseParentOrigin } from '../src/pick'

/** An element with the fiber React's dev build attaches to it. */
function elementWith(fiber: object): Element {
  return { __reactFiber$abc123: fiber } as unknown as Element
}

function BuilderCard() {
  return null
}

describe('isPickMessage', () => {
  it('accepts a pick', () => {
    expect(
      isPickMessage({ type: 'design-kit:pick', src: 'a/b.tsx:3', component: 'B', add: false })
    ).toBe(true)
  })

  it('refuses other messages and malformed picks', () => {
    expect(isPickMessage(null)).toBe(false)
    expect(isPickMessage('design-kit:pick')).toBe(false)
    expect(isPickMessage({ type: 'other', src: 'a.tsx:1', component: 'A', add: false })).toBe(false)
    expect(isPickMessage({ type: 'design-kit:pick', src: '', component: 'A', add: false })).toBe(
      false
    )
    expect(isPickMessage({ type: 'design-kit:pick', src: 'a.tsx:1', component: 'A' })).toBe(false)
  })
})

describe('componentName', () => {
  it("reads the owner's function name", () => {
    const element = elementWith({ _debugOwner: { type: BuilderCard } })
    expect(componentName(element, 'x/builder-card.tsx:9')).toBe('BuilderCard')
  })

  it('looks through memo and forwardRef wrappers', () => {
    const memo = { $$typeof: Symbol.for('react.memo'), type: BuilderCard }
    const forwarded = { $$typeof: Symbol.for('react.forward_ref'), render: BuilderCard }
    expect(componentName(elementWith({ _debugOwner: { type: memo } }), 'a.tsx:1')).toBe(
      'BuilderCard'
    )
    expect(componentName(elementWith({ _debugOwner: { type: forwarded } }), 'a.tsx:1')).toBe(
      'BuilderCard'
    )
  })

  it("reads a server component's debug info, which has a name and no type", () => {
    const element = elementWith({ _debugOwner: { name: 'AppLayout', env: 'Server' } })
    expect(componentName(element, 'x/layout.tsx:5')).toBe('AppLayout')
  })

  it('falls back to the nearest component above the element', () => {
    const element = elementWith({ return: { type: 'div', return: { type: BuilderCard } } })
    expect(componentName(element, 'x/other.tsx:5')).toBe('BuilderCard')
  })

  it("names the stamp's file when there is no fiber", () => {
    expect(componentName({} as Element, 'packages/ui/src/chat/builder-card.tsx:12')).toBe(
      'BuilderCard'
    )
    expect(componentName({} as Element, 'packages/ui/src/app/page.tsx:12')).toBe('Page')
  })
})

describe('parseParentOrigin', () => {
  it('is undefined when the variable is unset or blank', () => {
    expect(parseParentOrigin(undefined)).toBeUndefined()
    expect(parseParentOrigin('')).toBeUndefined()
    expect(parseParentOrigin('  ')).toBeUndefined()
  })

  it('reduces a URL to its origin', () => {
    expect(parseParentOrigin('http://localhost:3000')).toBe('http://localhost:3000')
    expect(parseParentOrigin(' https://harness.example.com/p/harness?x=1 ')).toBe(
      'https://harness.example.com'
    )
  })

  it('refuses a value that is not an http(s) origin, never a wildcard', () => {
    for (const value of ['*', 'localhost:3000', 'harness', 'file:///tmp/x', 'null']) {
      expect(() => parseParentOrigin(value)).toThrow(/DESIGN_KIT_PARENT_ORIGIN must be/)
    }
  })
})
