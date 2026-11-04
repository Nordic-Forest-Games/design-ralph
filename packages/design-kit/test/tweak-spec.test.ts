import { describe, expect, it } from 'vitest'
import { coerceTweak, TWEAK_KEY } from '../src/tweak-spec'

describe('coerceTweak', () => {
  it('keeps a value that fits the spec', () => {
    expect(coerceTweak({ type: 'slider', min: 0, max: 24, default: 8 }, 12)).toBe(12)
    expect(coerceTweak({ type: 'toggle', default: true }, false)).toBe(false)
    expect(coerceTweak({ type: 'select', options: ['a', 'b'], default: 'a' }, 'b')).toBe('b')
    expect(coerceTweak({ type: 'color', default: 'accent' }, 'danger')).toBe('danger')
    expect(coerceTweak({ type: 'text', default: 'Hi' }, 'Hello')).toBe('Hello')
  })

  it('falls back to the default when the stored value no longer fits', () => {
    expect(coerceTweak({ type: 'slider', min: 0, max: 24, default: 8 }, 40)).toBe(8)
    expect(coerceTweak({ type: 'slider', min: 0, max: 24, default: 8 }, '12')).toBe(8)
    expect(coerceTweak({ type: 'toggle', default: true }, 'yes')).toBe(true)
    expect(coerceTweak({ type: 'select', options: ['a', 'b'], default: 'a' }, 'gone')).toBe('a')
    expect(coerceTweak({ type: 'text', default: 'Hi' }, undefined)).toBe('Hi')
  })
})

describe('TWEAK_KEY', () => {
  it('accepts <slug>.<what>', () => {
    expect(TWEAK_KEY.test('invoice-totals.row-gap')).toBe(true)
    expect(TWEAK_KEY.test('invoice-totals.header.size')).toBe(true)
    expect(TWEAK_KEY.test('invoice-totals')).toBe(false)
    expect(TWEAK_KEY.test('Invoice.gap')).toBe(false)
  })
})
