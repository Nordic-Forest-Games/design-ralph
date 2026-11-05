import { Button, XIcon } from '@/components/ui'
import type { PickedElement } from '@/lib/features/types'
import styles from './pick-chips.module.css'

/**
 * The elements picked in the preview, one chip each: the component's name and its `file:line`
 * (D26, D50). A shared component's chip names its owner and the owner's `file:line` instead, since
 * every use has the same `src` (D117). Removable in the composer; read-only under a sent message,
 * where `onRemove` is left out.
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
      {picks.map((pick) => {
        const label = pick.owner ? `${pick.component} in ${pick.owner.component}` : pick.component
        const at = pick.owner?.src ?? pick.src
        return (
          <li key={`${pick.src} ${pick.owner?.src ?? ''}`} className={styles.item}>
            <span className={onRemove ? `${styles.chip} ${styles.removable}` : styles.chip}>
              <span className={styles.component}>{label}</span>
              <code className={styles.src}>{at}</code>
              {onRemove && (
                <Button
                  variant="ghost"
                  size="sm"
                  className={styles.remove}
                  aria-label={`Remove ${label} ${at}`}
                  onClick={() => onRemove(pick)}
                >
                  <XIcon />
                </Button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
