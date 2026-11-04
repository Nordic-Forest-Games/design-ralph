import { AlertIcon, Badge, type BadgeProps, CheckIcon, MinusIcon, Spinner } from '@/components/ui'
import type { BuilderEntry } from '@/lib/features/types'
import { InlineMarkdown } from '../shared/markdown'
import styles from './builder-card.module.css'
import { ElapsedTime } from './elapsed-time'

const OUTCOME: Record<BuilderEntry['status'], { tone: BadgeProps['tone']; label: string }> = {
  running: { tone: 'accent', label: 'Running' },
  done: { tone: 'success', label: 'Done' },
  failed: { tone: 'danger', label: 'Failed' },
  stopped: { tone: 'neutral', label: 'Stopped' },
}

/**
 * A background builder's status (D24, D51): the box it fills and how long it ran, and how it
 * stands: running, done (with what to look at), failed (with why) or stopped.
 */
export function BuilderCard({ entry }: { entry: BuilderEntry }) {
  const running = entry.status === 'running'
  const outcome = OUTCOME[entry.status]
  return (
    <section className={styles.card} aria-label={`Builder: ${entry.box}`}>
      <div className={styles.head}>
        <StatusIcon status={entry.status} />
        <span className={styles.kind}>Builder</span>
        <strong className={styles.box}>{entry.box}</strong>
        <span className={styles.time}>
          <ElapsedTime seconds={entry.elapsedSeconds} running={running} />
        </span>
        <Badge tone={outcome.tone}>{outcome.label}</Badge>
      </div>
      {(entry.lookAt || entry.reason) && (
        <dl className={styles.look}>
          {entry.lookAt && <Row label="Look at" text={entry.lookAt} />}
          {entry.reason && <Row label="Reason" text={entry.reason} />}
        </dl>
      )}
    </section>
  )
}

function StatusIcon({ status }: { status: BuilderEntry['status'] }) {
  switch (status) {
    case 'running':
      return <Spinner />
    case 'done':
      return <CheckIcon className={styles.check} />
    case 'failed':
      return <AlertIcon className={styles.failed} />
    case 'stopped':
      return <MinusIcon className={styles.stopped} />
  }
}

function Row({ label, text }: { label: string; text: string }) {
  return (
    <>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>
        <InlineMarkdown>{text}</InlineMarkdown>
      </dd>
    </>
  )
}
