'use client'
import { createContext, type ReactNode, useContext, useEffect, useRef } from 'react'
import { isDesignMode } from './mode'

// A new value each time the root layout's <DesignKit> renders on the server. Every hot update of
// server code re-renders it, since Next refetches the whole tree.
const ServerRenderContext = createContext<string | null>(null)

export function HotUpdateProvider({ render, children }: { render: string; children: ReactNode }) {
  return <ServerRenderContext value={render}>{children}</ServerRenderContext>
}

/**
 * Call it in every error.tsx with the boundary's `retry`. In design mode, a boundary showing an
 * error retries on the next hot update. Next resets a route's error boundary only when the
 * pathname changes, and Fast Refresh remounts it only after a client module update, so after a
 * server component throws, the fixed code would not show until a reload. Outside design mode it
 * does nothing.
 *
 * An error that persists can't loop: `retry` commits its refetch together with the reset, so the
 * error component that mounts again starts from the render its own retry fetched.
 */
export function useRetryOnHotUpdate(retry: () => void): void {
  const render = useContext(ServerRenderContext)
  const seen = useRef(render)
  useEffect(() => {
    if (!isDesignMode() || render === seen.current) {
      return
    }
    seen.current = render
    retry()
  }, [render, retry])
}
