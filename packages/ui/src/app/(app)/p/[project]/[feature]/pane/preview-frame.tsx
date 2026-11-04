'use client'
import { useEffect, useRef, useState } from 'react'
import type { FeaturePreview, FeatureRef } from '@/lib/features/types'
import { PREVIEW_FRAME_ID } from '../shared/preview-frame-id'
import { PreviewFailed } from './preview-failed'
import styles from './preview-frame.module.css'
import { PreviewStarting } from './preview-status'

/**
 * The feature's preview, filling the pane with no chrome around it (D5, D21): the iframe once the
 * preview answers, a spinner while it starts (D57), and a way to restart it when it failed (D66).
 */
export function PreviewFrame({
  feature,
  preview,
}: {
  feature: FeatureRef
  preview: FeaturePreview
}) {
  // After a restart the pane shows `starting` without waiting for the server to be asked again.
  const [restarted, setRestarted] = useState<FeaturePreview | null>(null)
  const [seen, setSeen] = useState(preview)
  // By value: a refresh from another part's Try again sends an equal status as a new object.
  if (JSON.stringify(seen) !== JSON.stringify(preview)) {
    // The server sent a newer status (the overlay forcing another state): it replaces ours.
    setSeen(preview)
    setRestarted(null)
  }
  const current = restarted ?? preview

  // The button the user pressed is gone once the pane shows `starting`: focus follows to the status.
  const startingRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (restarted) {
      startingRef.current?.focus()
    }
  }, [restarted])

  switch (current.status) {
    case 'running':
      return (
        <iframe id={PREVIEW_FRAME_ID} className={styles.frame} src={current.url} title="Preview" />
      )
    case 'starting':
      return <PreviewStarting ref={startingRef} />
    case 'failed':
      return <PreviewFailed feature={feature} error={current.error} onRestarted={setRestarted} />
  }
}
