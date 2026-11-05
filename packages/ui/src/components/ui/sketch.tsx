import type { ComponentProps } from 'react'
import styles from './sketch.module.css'

export interface SketchProps extends ComponentProps<'div'> {
  /** The box's name: what the design log and the polish brief call it. */
  name: string
}

/**
 * A box at sketch fidelity: grey and flat (the sketch theme in tokens.css), labelled with its
 * name. Build its inside from the layout primitives and components/ui, with static text.
 */
export function Sketch({ name, className, children, ...props }: SketchProps) {
  return (
    <div
      {...props}
      className={`${styles.sketch} ${className ?? ''}`}
      data-fidelity="sketch"
      data-box={name}
    >
      <span className={styles.label}>Sketch · {name}</span>
      {children}
    </div>
  )
}
