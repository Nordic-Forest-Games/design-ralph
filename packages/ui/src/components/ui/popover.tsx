'use client'
import { Popover as BasePopover } from '@base-ui/react/popover'
import type { ReactNode } from 'react'
import { Button } from './button'
import styles from './popover.module.css'

/**
 * Non-modal content anchored to a trigger: details, a short form, a filter.
 *
 * ```tsx
 * <Popover>
 *   <PopoverTrigger>Details</PopoverTrigger>
 *   <PopoverPopup title="Build 1042">…</PopoverPopup>
 * </Popover>
 * ```
 */
export const Popover = BasePopover.Root

/** Renders a secondary `Button`; pass `render={<Button variant="ghost" />}` for another look. */
export function PopoverTrigger(props: BasePopover.Trigger.Props) {
  return <BasePopover.Trigger render={<Button />} {...props} />
}

export interface PopoverPopupProps extends Omit<BasePopover.Popup.Props, 'className' | 'title'> {
  /** Names the popup for assistive tech, and shows as its heading. */
  title?: ReactNode
  className?: string
}

export function PopoverPopup({ title, className, children, ...props }: PopoverPopupProps) {
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner className={styles.positioner} sideOffset={6}>
        <BasePopover.Popup className={`${styles.popup} ${className ?? ''}`} {...props}>
          {title && <BasePopover.Title className={styles.title}>{title}</BasePopover.Title>}
          {children}
        </BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  )
}
