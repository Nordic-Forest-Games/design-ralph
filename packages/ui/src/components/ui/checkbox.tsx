'use client'
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import type { ReactNode } from 'react'
import styles from './checkbox.module.css'
import { CheckIcon, MinusIcon } from './icons'

export interface CheckboxProps extends Omit<BaseCheckbox.Root.Props, 'className' | 'children'> {
  /** The visible label. The whole row is clickable. */
  children: ReactNode
  className?: string
}

export function Checkbox({ children, className, ...props }: CheckboxProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Checkbox.Root renders a hidden <input> inside it
    <label className={`${styles.label} ${className ?? ''}`}>
      <BaseCheckbox.Root className={styles.box} {...props}>
        <BaseCheckbox.Indicator
          className={styles.indicator}
          render={(indicatorProps, state) => (
            <span {...indicatorProps}>{state.indeterminate ? <MinusIcon /> : <CheckIcon />}</span>
          )}
        />
      </BaseCheckbox.Root>
      <span className={styles.text}>{children}</span>
    </label>
  )
}
