'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { AlertIcon, Button, Spinner } from '@/components/ui'
import { reconnectChatAction } from '@/lib/features/composer-actions'
import type { FeatureRef } from '@/lib/features/types'
import { useChatSession } from '../shared/chat-session'
import styles from './connection-banner.module.css'

/**
 * Above the composer while the chat session isn't connected (D67). The user can keep typing: a
 * message sent now is queued. While the session resumes it says so; when it didn't come back it
 * says that and offers Retry, which starts the resume again.
 */
export function ConnectionBanner({ feature }: { feature: FeatureRef }) {
  const { connection, setConnection } = useChatSession()
  const [retrying, startRetry] = useTransition()
  const [failure, setFailure] = useState<string | null>(null)
  const reconnecting = useRef<HTMLDivElement>(null)
  const focusStatus = useRef(false)

  // Retry is gone once the banner reads "Reconnecting": focus follows to the status.
  useEffect(() => {
    if (focusStatus.current && connection === 'reconnecting') {
      focusStatus.current = false
      reconnecting.current?.focus()
    }
  }, [connection])

  function retry() {
    setFailure(null)
    startRetry(async () => {
      const result = await reconnectChatAction(feature)
      if ('error' in result) {
        setFailure(result.error)
      } else {
        focusStatus.current = true
        setConnection(result.connection)
      }
    })
  }

  if (connection === 'connected') {
    return null
  }
  if (connection === 'reconnecting') {
    return (
      <div ref={reconnecting} className={styles.banner} tabIndex={-1} role="status">
        <p className={styles.message}>
          <Spinner />
          Reconnecting to the chat…
        </p>
      </div>
    )
  }
  return (
    <div className={`${styles.banner} ${styles.failed}`}>
      <div className={styles.body}>
        <p className={styles.message} role="alert">
          <AlertIcon className={styles.icon} />
          The chat didn't reconnect
        </p>
        {failure && (
          <p className={styles.failure} role="alert">
            {failure}
          </p>
        )}
      </div>
      <Button size="sm" disabled={retrying} onClick={retry}>
        {retrying ? 'Retrying…' : 'Retry'}
      </Button>
    </div>
  )
}
