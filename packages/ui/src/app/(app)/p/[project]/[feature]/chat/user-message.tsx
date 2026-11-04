import type { UserMessageEntry } from '@/lib/features/types'
import { PickChips } from '../shared/pick-chips'
import styles from './transcript.module.css'

/**
 * A message the user sent (D41, D42, D50): a right-aligned bubble, the elements picked for it as
 * chips under the text, and a label while the agent hasn't read it.
 */
export function UserMessage({ entry }: { entry: UserMessageEntry }) {
  const queued = entry.status === 'queued'
  return (
    <li className={`${styles.entry} ${styles.user}`}>
      <span className={styles.srOnly}>You</span>
      <p className={queued ? `${styles.bubble} ${styles.queuedBubble}` : styles.bubble}>
        {entry.text}
      </p>
      {entry.picks && <PickChips picks={entry.picks} className={styles.picks} />}
      {queued && <p className={styles.queued}>Queued until the agent reads it</p>}
    </li>
  )
}
