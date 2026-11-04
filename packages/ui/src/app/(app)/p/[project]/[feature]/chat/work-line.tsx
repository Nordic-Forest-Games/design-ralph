import { ChevronDownIcon } from '@/components/ui'
import type { WorkStep } from '@/lib/features/types'
import styles from './work-line.module.css'

/** The agent's own tool work between two messages (D25): a collapsed line that opens to its steps. */
export function WorkLine({ steps }: { steps: WorkStep[] }) {
  return (
    <details className={styles.work}>
      <summary className={styles.summary}>
        <ChevronDownIcon className={styles.chevron} />
        Worked: {steps.length} {steps.length === 1 ? 'step' : 'steps'}
      </summary>
      <ul className={styles.steps}>
        {steps.map((step) => (
          <li key={`${step.tool} ${step.detail}`} className={styles.step}>
            <span className={styles.tool}>{step.tool}</span>
            <span className={styles.detail}>{step.detail}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}
