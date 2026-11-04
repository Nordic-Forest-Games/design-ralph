// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TweakProvider, useTweak, useTweakPanel } from '../src/tweaks'

function Card() {
  const gap = useTweak('invoice-totals.gap', { type: 'slider', min: 0, max: 24, default: 8 })
  const layout = useTweak('invoice-totals.layout', {
    type: 'select',
    options: ['table', 'cards'],
    default: 'table',
  })
  return (
    <p>
      {layout} {gap}
    </p>
  )
}

let panel: ReturnType<typeof useTweakPanel> = null
function PanelProbe() {
  panel = useTweakPanel()
  return null
}

describe('useTweak', () => {
  const fetchMock = vi.fn(async () => new Response('{}'))
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    fetchMock.mockClear()
  })

  it('returns the default without a provider', () => {
    render(<Card />)
    expect(screen.getByText('table 8')).toBeTruthy()
  })

  it('starts from the saved values and ignores ones that no longer fit', () => {
    render(
      <TweakProvider initial={{ 'invoice-totals.gap': 16, 'invoice-totals.layout': 'gone' }}>
        <Card />
      </TweakProvider>
    )
    expect(screen.getByText('table 16')).toBeTruthy()
  })

  it('registers specs for the panel and saves a change once, debounced', async () => {
    render(
      <TweakProvider initial={{}}>
        <Card />
        <PanelProbe />
      </TweakProvider>
    )
    expect(Object.keys(panel?.specs ?? {}).sort()).toEqual([
      'invoice-totals.gap',
      'invoice-totals.layout',
    ])

    act(() => {
      panel?.setValue('invoice-totals.layout', 'cards')
      panel?.setValue('invoice-totals.gap', 12)
    })
    expect(screen.getByText('cards 12')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(250)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/design-kit/tweaks')
    expect(JSON.parse(init.body as string)).toEqual({
      set: { 'invoice-totals.layout': 'cards', 'invoice-totals.gap': 12 },
      unset: [],
    })
  })

  it('sends a reset as unset', async () => {
    render(
      <TweakProvider initial={{ 'invoice-totals.gap': 16 }}>
        <Card />
        <PanelProbe />
      </TweakProvider>
    )
    act(() => panel?.setValue('invoice-totals.gap', undefined))
    expect(screen.getByText('table 8')).toBeTruthy()
    await act(async () => {
      vi.advanceTimersByTime(250)
    })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({ set: {}, unset: ['invoice-totals.gap'] })
  })

  it('unregisters a spec when its last user unmounts', () => {
    const view = render(
      <TweakProvider initial={{}}>
        <Card />
        <PanelProbe />
      </TweakProvider>
    )
    view.rerender(
      <TweakProvider initial={{}}>
        <PanelProbe />
      </TweakProvider>
    )
    expect(panel?.specs).toEqual({})
  })
})
