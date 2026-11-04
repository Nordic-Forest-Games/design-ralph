import { Button, XIcon } from '@/components/ui'
import type { PickedElement } from '@/lib/features/types'
import styles from './pick-chips.module.css'

/**
 * The elements picked in the preview, one chip each: the component's name and its `file:line`
 * (D26, D50). Removable in the composer; read-only under a sent message, where `onRemove` is left out.
 */
export function PickChips({
  picks,
  onRemove,
  className,
}: {
  picks: PickedElement[]
  onRemove?: (pick: PickedElement) => void
  className?: string
}) {
  if (picks.length === 0) {
    return null
  }
  return (
    <ul className={`${styles.list} ${className ?? ''}`} aria-label="Picked elements">
      {picks.map((pick) => (
        <li key={pick.src} className={styles.item}>
          <span className={onRemove ? `${styles.chip} ${styles.removable}` : styles.chip}>
            <span className={styles.component}>{pick.component}</span>
            <code className={styles.src}>{pick.src}</code>
            {onRemove && (
              <Button
                variant="ghost"
                size="sm"
                className={styles.remove}
                aria-label={`Remove ${pick.component} ${pick.src}`}
                onClick={() => onRemove(pick)}
              >
                <XIcon />
              </Button>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
