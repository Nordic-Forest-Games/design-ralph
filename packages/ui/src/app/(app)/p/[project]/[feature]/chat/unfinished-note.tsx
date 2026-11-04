import { MinusIcon, Spinner } from '@/components/ui'
import type { AgentMessageEntry } from '@/lib/features/types'
import styles from './transcript.module.css'

/**
 * Under an agent message that isn't complete: still being written, or cut off for good. A cut-off
 * message must never look like it is still coming, so each says so in words and in its icon.
 */
export function UnfinishedNote({ kind }: { kind: NonNullable<AgentMessageEntry['unfinished']> }) {
  if (kind === 'writing') {
    return (
      <p className={styles.note} role="status">
        <Spinner />
        Writing…
      </p>
    )
  }
  return (
    <p className={styles.note}>
      <MinusIcon className={styles.noteIcon} />
      Stopped before finishing
    </p>
  )
}
