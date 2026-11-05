'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { STUB_EVENTS_ROUTE } from './stub-states'

/**
 * Re-renders the page's server components each time a stub file changes, since `next dev` doesn't
 * hot-reload `stubs/`. Design mode only: `<DesignKit>` renders it next to the overlay.
 */
export function StubRefresh() {
  const router = useRouter()
  useEffect(() => {
    const events = new EventSource(STUB_EVENTS_ROUTE)
    events.onmessage = () => router.refresh()
    return () => events.close()
  }, [router])
  return null
}
