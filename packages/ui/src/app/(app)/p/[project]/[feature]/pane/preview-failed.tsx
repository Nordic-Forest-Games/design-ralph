'use client'
import { useState } from 'react'
import { AlertIcon, Button } from '@/components/ui'
import { restartPreviewAction } from '@/lib/features/preview-actions'
import type { FeaturePreview, FeatureRef } from '@/lib/features/types'
import styles from './preview-status.module.css'

/** The preview when it failed to start (D66): what it said last, and a way to start it again. */
export function PreviewFailed({
  feature,
  error,
  onRestarted,
}: {
  feature: FeatureRef
  /** The last error line `next dev` wrote. */
  error: string
  /** The preview as it stands after the restart: `starting`. */
  onRestarted(preview: FeaturePreview): void
}) {
  const [restarting, setRestarting] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function restart() {
    setRestarting(true)
    setFailure(null)
    const result = await restartPreviewAction(feature)
    setRestarting(false)
    if ('error' in result) {
      setFailure(result.error)
    } else {
      onRestarted(result.preview)
    }
  }

  return (
    <div className={styles.area}>
      <div className={styles.failed}>
        <h2 className={styles.title}>The preview didn't start</h2>
        <p className={styles.errorLine}>{error}</p>
        <div className={styles.actions}>
          <Button variant="primary" onClick={restart} disabled={restarting}>
            {restarting ? 'Restarting…' : 'Restart preview'}
          </Button>
        </div>
        {failure && (
          <p className={styles.failure} role="alert">
            <AlertIcon className={styles.failureIcon} />
            {failure}
          </p>
        )}
      </div>
    </div>
  )
}
