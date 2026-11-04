import styles from './loading.module.css'

export default function Loading() {
  return (
    <div className={styles.loading} role="status">
      <span className={styles.bar} />
      <span className={styles.bar} />
      <span className={styles.bar} />
      <span className={styles.label}>Loading…</span>
    </div>
  )
}
