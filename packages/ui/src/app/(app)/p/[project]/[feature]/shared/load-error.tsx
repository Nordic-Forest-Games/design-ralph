'use client'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'
import { AlertIcon, Button } from '@/components/ui'
import styles from './load-error.module.css'

/**
 * A part of the screen whose data couldn't be read (D70): what went wrong and a way to try again,
 * in the part's own place. Trying again refreshes the route: the server reads again, the part that
 * failed is replaced, and client state (the draft, the tab, the preview) is kept. This component
 * is kept too when the read fails again, so it can say so under the button.
 */
export function LoadError({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [retrying, startRetry] = useTransition()
  const [retried, setRetried] = useState(false)
  return (
    <div className={styles.error}>
      <p className={styles.message} role="alert">
        <AlertIcon className={styles.icon} />
        {children}
      </p>
      <Button
        disabled={retrying}
        onClick={() => {
          setRetried(true)
          startRetry(() => router.refresh())
        }}
      >
        {retrying ? 'Trying again…' : 'Try again'}
      </Button>
      {retried && !retrying && (
        <p className={styles.again} role="alert">
          Still couldn't load it.
        </p>
      )}
    </div>
  )
}
