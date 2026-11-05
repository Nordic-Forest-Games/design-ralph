import { describe, expect, it } from 'vitest'
import { samePick } from './picks'
import type { PickedElement } from './types'

const BUTTON = 'packages/ui/src/components/ui/button.tsx:21'
const send: PickedElement = {
  src: BUTTON,
  component: 'Button',
  owner: { src: 'packages/ui/src/composer.tsx:180', component: 'Composer' },
}
const answer: PickedElement = {
  src: BUTTON,
  component: 'Button',
  owner: { src: 'packages/ui/src/question-card.tsx:150', component: 'QuestionCard' },
}
const layout: PickedElement = {
  src: 'packages/ui/src/app/(app)/layout.tsx:17',
  component: 'AppLayout',
}

describe('samePick (D117)', () => {
  it('tells two uses of one shared component apart by their owner', () => {
    expect(samePick(send, answer)).toBe(false)
  })

  it('matches the same use picked twice, with or without its text', () => {
    expect(samePick(send, { ...send, text: 'Send' })).toBe(true)
  })

  it('matches picks without an owner by src alone, as D62 did', () => {
    expect(samePick(layout, { ...layout })).toBe(true)
    expect(samePick(layout, send)).toBe(false)
  })
})
