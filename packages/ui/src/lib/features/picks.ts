// No `server-only`: the composer compares picks in the browser.
import type { PickedElement } from './types'

/**
 * True when two picks are the same element in the code (D117). Every use of a shared component has
 * the same `src`, so a pick with an owner is told apart by where it is used.
 */
export function samePick(a: PickedElement, b: PickedElement): boolean {
  return a.src === b.src && a.owner?.src === b.owner?.src
}
