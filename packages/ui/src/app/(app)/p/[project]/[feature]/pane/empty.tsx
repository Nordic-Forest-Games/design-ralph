import type { ReactNode } from 'react'
import styles from './empty.module.css'

/** A tab with nothing in it yet: one muted line that says what fills it and when. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}
