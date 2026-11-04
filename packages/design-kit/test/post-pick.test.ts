// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { postPick } from '../src/pick'

function frameParent() {
  return { postMessage: vi.fn() } as unknown as Window & { postMessage: ReturnType<typeof vi.fn> }
}

describe('postPick', () => {
  const element = document.createElement('div')

  it('posts the pick to the configured parent origin', () => {
    const parent = frameParent()
    postPick(element, 'src/app/builder-card.tsx:12', true, 'https://harness.example.com', parent)
    expect(parent.postMessage).toHaveBeenCalledExactlyOnceWith(
      {
        type: 'design-kit:pick',
        src: 'src/app/builder-card.tsx:12',
        component: 'BuilderCard',
        add: true,
      },
      'https://harness.example.com'
    )
  })

  it("falls back to the page's own origin, never to every origin", () => {
    const parent = frameParent()
    postPick(element, 'src/app/page.tsx:3', false, undefined, parent)
    expect(parent.postMessage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'design-kit:pick', add: false }),
      window.location.origin
    )
    expect(parent.postMessage.mock.calls[0]?.[1]).not.toBe('*')
  })

  it('does nothing outside a frame', () => {
    const post = vi.spyOn(window, 'postMessage')
    postPick(element, 'src/app/page.tsx:3', false, 'https://harness.example.com', window)
    expect(post).not.toHaveBeenCalled()
  })
})
