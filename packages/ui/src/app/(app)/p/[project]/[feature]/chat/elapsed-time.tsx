'use client'
import { useEffect, useState } from 'react'

/** m:ss. A builder that has run an hour reads 60:00 and on, which is rare enough not to need hours. */
export function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * How long a builder has run. Counts up from `seconds`, as of when the page was read, while
 * `running`; the time shown is final otherwise.
 */
export function ElapsedTime({ seconds, running }: { seconds: number; running: boolean }) {
  const [extra, setExtra] = useState(0)

  useEffect(() => {
    if (!running) {
      return
    }
    // From the clock, not from counting ticks: a background tab throttles its timers.
    const startedAt = Date.now()
    const timer = setInterval(() => setExtra(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [running])

  return <span>{formatElapsed(seconds + (running ? extra : 0))}</span>
}
