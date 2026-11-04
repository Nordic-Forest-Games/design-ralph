import { Skeleton } from '@/components/ui'
import styles from './transcript-skeleton.module.css'

/**
 * What the transcript shows while the chat loads: grey bars in the shape of a conversation (the
 * user's message, the agent's text, a question card), against the composer like the real thing,
 * and a label saying what is loading.
 */
export function TranscriptSkeleton() {
  return (
    <div className={styles.skeleton} role="status">
      <p className={styles.label}>Loading the chat…</p>
      <div className={styles.entries}>
        <Skeleton className={styles.bubble} />
        <div className={styles.text}>
          <Skeleton className={styles.line} />
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShort} />
        </div>
        <div className={styles.card}>
          <Skeleton className={styles.title} />
          <Skeleton className={styles.option} />
          <Skeleton className={styles.option} />
        </div>
        <div className={styles.text}>
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShort} />
        </div>
      </div>
    </div>
  )
}
