'use client'
import { Toast as BaseToast } from '@base-ui/react/toast'
import { type ReactNode, useCallback } from 'react'
import { Button } from './button'
import { XIcon } from './icons'
import styles from './toast.module.css'

/** Goes once in the root layout, around the app. Renders the toasts bottom-right. */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <BaseToast.Provider>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className={styles.viewport}>
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  )
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager()
  return toasts.map((toast) => (
    <BaseToast.Root key={toast.id} toast={toast} className={styles.toast}>
      <BaseToast.Content className={styles.content}>
        <div className={styles.text}>
          <BaseToast.Title className={styles.title} />
          <BaseToast.Description className={styles.description} />
        </div>
        <BaseToast.Action render={<Button size="sm" />} />
        <BaseToast.Close
          render={<Button variant="ghost" size="sm" className={styles.close} />}
          aria-label="Dismiss"
        >
          <XIcon />
        </BaseToast.Close>
      </BaseToast.Content>
    </BaseToast.Root>
  ))
}

export interface ToastOptions {
  title: ReactNode
  description?: ReactNode
  /** One follow-up, such as Undo. Clicking it runs `onClick` and closes the toast. */
  action?: { label: string; onClick: () => void }
}

/**
 * Shows a short message bottom-right: `const toast = useToast(); toast({ title: 'Saved' })`.
 * Returns the toast's id. Needs `ToastProvider` above it.
 */
export function useToast() {
  const { add, close } = BaseToast.useToastManager()
  return useCallback(
    ({ action, ...options }: ToastOptions) => {
      const id: string = add({
        ...options,
        actionProps: action && {
          children: action.label,
          onClick() {
            close(id)
            action.onClick()
          },
        },
      })
      return id
    },
    [add, close]
  )
}
