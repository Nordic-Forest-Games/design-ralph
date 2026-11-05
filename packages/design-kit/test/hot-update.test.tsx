// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HotUpdateProvider, useRetryOnHotUpdate } from '../src/hot-update'

function ErrorPage({ retry }: { retry: () => void }) {
  useRetryOnHotUpdate(retry)
  return <p>This page didn't load</p>
}

/** Renders the error page under a server render id, and returns how to move to the next one. */
function showError(retry: () => void) {
  const page = (id: string) => (
    <HotUpdateProvider render={id}>
      <ErrorPage retry={retry} />
    </HotUpdateProvider>
  )
  const { rerender } = render(page('boot.1'))
  return (id: string) => rerender(page(id))
}

describe('useRetryOnHotUpdate', () => {
  afterEach(() => {
    cleanup()
    delete process.env.DESIGN_MODE
  })

  it('retries once on each new server render in design mode, and not on mount', () => {
    process.env.DESIGN_MODE = '1'
    const retry = vi.fn()
    const next = showError(retry)
    expect(retry).not.toHaveBeenCalled()

    next('boot.2')
    expect(retry).toHaveBeenCalledTimes(1)
    next('boot.2')
    expect(retry).toHaveBeenCalledTimes(1)
    next('boot.3')
    expect(retry).toHaveBeenCalledTimes(2)
  })

  it('does nothing outside design mode, even when the server renders again', () => {
    process.env.DESIGN_MODE = '0'
    const retry = vi.fn()
    const next = showError(retry)
    next('boot.2')
    next('boot.3')
    expect(retry).not.toHaveBeenCalled()
  })

  it('does nothing without the provider, as outside design mode where DesignKit adds none', () => {
    process.env.DESIGN_MODE = '1'
    const retry = vi.fn()
    const { rerender } = render(<ErrorPage retry={retry} />)
    rerender(<ErrorPage retry={() => retry()} />)
    expect(retry).not.toHaveBeenCalled()
  })
})
