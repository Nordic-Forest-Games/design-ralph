import type { ComponentProps } from 'react'
import styles from './skeleton.module.css'

export type SkeletonProps = Omit<ComponentProps<'span'>, 'children'>

/**
 * A grey bar where text, a control or a card will be, so a loading part keeps its shape. It is
 * as wide as its container and 12px tall: set its width, height and radius from a class. It says
 * nothing to screen readers, so put a label beside the skeletons, and it stops pulsing under
 * `prefers-reduced-motion`.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return <span aria-hidden="true" className={`${styles.skeleton} ${className ?? ''}`} {...props} />
}
