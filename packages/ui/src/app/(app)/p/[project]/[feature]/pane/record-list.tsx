import type { ReactNode } from 'react'
import styles from './record-list.module.css'

/** The cards of one log, in order. */
export function RecordList({ children }: { children: ReactNode }) {
  return <ol className={styles.list}>{children}</ol>
}
