import type { Ref } from 'react'
import { Spinner } from '@/components/ui'
import styles from './preview-status.module.css'

/** The preview while it boots (D57): a spinner and a line, centred where the preview will be. */
export function PreviewStarting({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={styles.area} tabIndex={-1} role="status">
      <p className={styles.starting}>
        <Spinner size="md" />
        Starting the preview…
      </p>
    </div>
  )
}
