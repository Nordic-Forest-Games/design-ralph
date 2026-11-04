import type { ReactNode } from 'react'
import styles from './badge.module.css'

export interface BadgeProps {
  tone: 'accent' | 'neutral' | 'success' | 'warning' | 'danger'
  children: ReactNode
}

/** A short label on a record: who decided it, what kind of work it is, how it ended. Always text, never colour alone. */
export function Badge({ tone, children }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>
}
