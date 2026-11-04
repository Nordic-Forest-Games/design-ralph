'use client'
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog'
import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'
import { Button } from './button'
import styles from './dialog.module.css'

/**
 * A modal task: a title, a short description, a body and the actions that end it.
 *
 * ```tsx
 * <Dialog>
 *   <DialogTrigger>Rename</DialogTrigger>
 *   <DialogPopup
 *     title="Rename project"
 *     footer={<><DialogClose>Cancel</DialogClose><Button variant="primary">Save</Button></>}
 *   >
 *     <Field label="Name"><Input /></Field>
 *   </DialogPopup>
 * </Dialog>
 * ```
 *
 * To open it from a menu item, control it: `<Dialog open={open} onOpenChange={setOpen}>`.
 */
export const Dialog = BaseDialog.Root

/** Renders a secondary `Button`; pass `render={<Button variant="primary" />}` for another look. */
export function DialogTrigger(props: BaseDialog.Trigger.Props) {
  return <BaseDialog.Trigger render={<Button />} {...props} />
}

/** Closes the dialog. Renders a secondary `Button`. */
export function DialogClose(props: BaseDialog.Close.Props) {
  return <BaseDialog.Close render={<Button />} {...props} />
}

export interface DialogPopupProps extends Omit<BaseDialog.Popup.Props, 'className' | 'title'> {
  title: ReactNode
  description?: ReactNode
  /** The actions, right-aligned. Put the cancel action first and the main one last. */
  footer?: ReactNode
  className?: string
}

export function DialogPopup({
  title,
  description,
  footer,
  className,
  children,
  ...props
}: DialogPopupProps) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop className={styles.backdrop} />
      <BaseDialog.Viewport className={styles.viewport}>
        <BaseDialog.Popup className={`${styles.popup} ${className ?? ''}`} {...props}>
          <div className={styles.header}>
            <BaseDialog.Title className={styles.title}>{title}</BaseDialog.Title>
            {description && (
              <BaseDialog.Description className={styles.description}>
                {description}
              </BaseDialog.Description>
            )}
          </div>
          {children && <div className={styles.body}>{children}</div>}
          {footer && <div className={styles.footer}>{footer}</div>}
        </BaseDialog.Popup>
      </BaseDialog.Viewport>
    </BaseDialog.Portal>
  )
}

export interface ConfirmDialogProps extends Omit<BaseAlertDialog.Root.Props, 'children'> {
  title: ReactNode
  /** What happens if they confirm, and whether it can be undone. */
  description?: ReactNode
  /** A verb for the action, such as "Delete project". Never "OK". */
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
}

/**
 * Asks before an action. It can't be dismissed by clicking outside, and focus starts on Cancel.
 * Control it with `open` and `onOpenChange`; confirming calls `onConfirm` and closes it.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  ...props
}: ConfirmDialogProps) {
  return (
    <BaseAlertDialog.Root {...props}>
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop className={styles.backdrop} />
        <BaseAlertDialog.Viewport className={styles.viewport}>
          <BaseAlertDialog.Popup className={`${styles.popup} ${styles.confirm}`}>
            <div className={styles.header}>
              <BaseAlertDialog.Title className={styles.title}>{title}</BaseAlertDialog.Title>
              {description && (
                <BaseAlertDialog.Description className={styles.description}>
                  {description}
                </BaseAlertDialog.Description>
              )}
            </div>
            <div className={styles.footer}>
              <BaseAlertDialog.Close render={<Button />}>{cancelLabel}</BaseAlertDialog.Close>
              <BaseAlertDialog.Close
                render={<Button variant={danger ? 'danger' : 'primary'} />}
                onClick={onConfirm}
              >
                {confirmLabel}
              </BaseAlertDialog.Close>
            </div>
          </BaseAlertDialog.Popup>
        </BaseAlertDialog.Viewport>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  )
}
