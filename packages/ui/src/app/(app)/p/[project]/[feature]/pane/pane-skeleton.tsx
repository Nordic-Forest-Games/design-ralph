import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui'
import styles from './pane-skeleton.module.css'

const CARDS = ['one', 'two', 'three']

/**
 * What a record tab shows while its data loads: grey bars in the shape of what is coming, so the
 * tab doesn't jump when it arrives, and a label saying what is loading.
 */
export function PaneSkeleton({
  shape,
  children,
}: {
  /** `cards`: a list of record cards (Decisions, Tests). `document`: a heading and paragraphs (PRD). */
  shape: 'cards' | 'document'
  children: ReactNode
}) {
  return (
    <div className={styles.skeleton} role="status">
      <p className={styles.label}>{children}</p>
      {shape === 'cards' ? (
        <div className={styles.cards}>
          {CARDS.map((key) => (
            <div key={key} className={styles.card}>
              <Skeleton className={styles.id} />
              <Skeleton className={styles.title} />
              <Skeleton className={styles.line} />
              <Skeleton className={styles.lineShort} />
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.document}>
          <Skeleton className={styles.heading} />
          <Skeleton className={styles.line} />
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShort} />
          <Skeleton className={styles.heading} />
          <Skeleton className={styles.line} />
          <Skeleton className={styles.lineShort} />
        </div>
      )}
    </div>
  )
}
