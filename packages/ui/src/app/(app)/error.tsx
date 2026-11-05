'use client'
import { useRetryOnHotUpdate } from '@harness/design-kit'
import { Button } from '@/components/ui'
import styles from './error.module.css'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useRetryOnHotUpdate(retry)
  return (
    <section className={styles.empty} role="alert">
      <h1 className={styles.title}>This page didn't load</h1>
      <p className={styles.body}>
        {error instanceof Error ? error.message : 'Something went wrong on our side.'}
      </p>
      <div>
        <Button onClick={() => retry()}>Try again</Button>
      </div>
    </section>
  )
}
