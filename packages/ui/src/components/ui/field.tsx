'use client'
import { Field as BaseField } from '@base-ui/react/field'
import { Input as BaseInput } from '@base-ui/react/input'
import type { ComponentProps, ReactNode } from 'react'
import styles from './field.module.css'
import { AlertIcon } from './icons'

export interface FieldProps extends Omit<BaseField.Root.Props, 'className'> {
  label: ReactNode
  description?: ReactNode
  /** Shown under the control and marks the field invalid. Without it, Base UI's own validation message shows. */
  error?: ReactNode
  className?: string
}

/**
 * A label, a control and its messages, wired together by Base UI: the control gets its accessible
 * name and description without ids. Wrap one `Input`, `Textarea`, `Select` or `Combobox`.
 */
export function Field({
  label,
  description,
  error,
  invalid,
  className,
  children,
  ...props
}: FieldProps) {
  return (
    <BaseField.Root
      className={`${styles.field} ${className ?? ''}`}
      invalid={invalid ?? (error ? true : undefined)}
      {...props}
    >
      {/* A non-native label works for inputs and for button controls (Select) alike. */}
      <BaseField.Label className={styles.label} nativeLabel={false} render={<div />}>
        {label}
      </BaseField.Label>
      {children}
      {description && (
        <BaseField.Description className={styles.description}>{description}</BaseField.Description>
      )}
      {error ? (
        <BaseField.Error className={styles.error} match render={renderError}>
          {error}
        </BaseField.Error>
      ) : (
        <BaseField.Error className={styles.error} render={renderError} />
      )}
    </BaseField.Root>
  )
}

/** The message, from `error` or from Base UI's validation, behind an icon so it never relies on colour. */
function renderError({ children, ...props }: ComponentProps<'div'>) {
  return (
    <div {...props}>
      <AlertIcon className={styles.errorIcon} />
      <span>{children}</span>
    </div>
  )
}

export interface InputProps extends Omit<BaseInput.Props, 'className'> {
  className?: string
}

export function Input({ className, ...props }: InputProps) {
  return <BaseInput className={`${styles.control} ${className ?? ''}`} {...props} />
}

export interface TextareaProps extends Omit<ComponentProps<'textarea'>, 'className'> {
  className?: string
}

export function Textarea({ rows = 3, className, ...props }: TextareaProps) {
  return (
    <BaseInput
      render={<textarea rows={rows} />}
      className={`${styles.control} ${styles.textarea} ${className ?? ''}`}
      // Base UI types its Input as an <input>; rendered as a <textarea>, it takes textarea props.
      {...(props as BaseInput.Props)}
    />
  )
}
