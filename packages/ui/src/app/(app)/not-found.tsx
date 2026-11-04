import type { Metadata } from 'next'
import styles from './error.module.css'
import notFoundStyles from './not-found.module.css'

export const metadata: Metadata = { title: 'No feature here' }

/** Shown in the app shell for a project or feature that doesn't exist (D94). Same shape as the error page. */
export default function NotFound() {
  return (
    <section className={styles.empty}>
      <h1 className={styles.title}>No feature here</h1>
      <p className={styles.body}>
        Check the address, or add the feature with{' '}
        <code className={notFoundStyles.command}>harness:add-feature</code>.
      </p>
    </section>
  )
}
