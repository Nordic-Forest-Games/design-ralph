import styles from './spinner.module.css'

export interface SpinnerProps {
  /** `sm` is icon-sized, for a status row. `md` stands alone in an empty area. */
  size?: 'sm' | 'md'
}

/**
 * Work is running. It carries no text: put a label beside it, because the spinner is hidden from
 * screen readers and stops turning under `prefers-reduced-motion`.
 */
export function Spinner({ size = 'sm' }: SpinnerProps) {
  return <span className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
}
