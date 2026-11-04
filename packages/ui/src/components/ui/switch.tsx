'use client'
import { Switch as BaseSwitch } from '@base-ui/react/switch'
import type { ReactNode } from 'react'
import styles from './switch.module.css'

export interface SwitchProps extends Omit<BaseSwitch.Root.Props, 'className' | 'children'> {
  /** The visible label, after the switch. The whole row is clickable. */
  children: ReactNode
  className?: string
}

export function Switch({ children, className, ...props }: SwitchProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: Switch.Root renders a hidden <input> inside it
    <label className={`${styles.label} ${className ?? ''}`}>
      <BaseSwitch.Root className={styles.track} {...props}>
        <BaseSwitch.Thumb className={styles.thumb} />
      </BaseSwitch.Root>
      <span className={styles.text}>{children}</span>
    </label>
  )
}
