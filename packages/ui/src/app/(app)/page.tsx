import { Stubbed } from '@harness/design-kit'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getLatestFeature } from '@/lib/features/feature'
import styles from './error.module.css'
import commandStyles from './not-found.module.css'

export const metadata: Metadata = { title: 'No features yet' }

/**
 * Sends the user to the feature whose chat had the latest activity (D7). With no features at all it
 * shows the empty page, in the same shape as the 404.
 */
export default async function Home() {
  const latest = await getLatestFeature()
  if (latest) {
    redirect(`/p/${encodeURIComponent(latest.project)}/${encodeURIComponent(latest.feature)}`)
  }
  return (
    <Stubbed by="001-feature-chat-screen/get-latest-feature">
      <section className={styles.empty}>
        <h1 className={styles.title}>No features yet</h1>
        <p className={styles.body}>
          Add one with <code className={commandStyles.command}>harness:add-feature</code>.
        </p>
      </section>
    </Stubbed>
  )
}
