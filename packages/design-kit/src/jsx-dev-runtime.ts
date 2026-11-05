import { Fragment, jsxDEV as reactJsxDEV } from 'react/jsx-dev-runtime'
import { isDesignMode } from './mode'

export type { JSX } from 'react/jsx-dev-runtime'
export { Fragment }

/** Elements that never take the stamp: document plumbing nobody points at. */
const UNSTAMPED = new Set([
  'html',
  'head',
  'meta',
  'link',
  'script',
  'style',
  'title',
  'base',
  'noscript',
  'template',
])

interface Source {
  fileName?: string
  lineNumber?: number
}

/** `data-src` for an element: its file relative to the workspace root, and its line. */
export function sourceAttribute(source: Source | undefined): string | undefined {
  if (!source?.fileName || !source.lineNumber) {
    return undefined
  }
  return `${source.fileName.replace(/^\[project\]\//, '')}:${source.lineNumber}`
}

/**
 * The `file:line` of the JSX that made each component element in design mode, keyed by the
 * element's props object. React hands that object on unchanged as the component fiber's
 * `memoizedProps`, so a pick can find where a shared component was used (`pick.ts`). A WeakMap,
 * so an element's entry goes when its props do.
 */
const callSites = new WeakMap<object, string>()

/** The `file:line` of the JSX that made a component element with these props, if this runtime made it. */
export function callSiteOf(props: unknown): string | undefined {
  return typeof props === 'object' && props !== null ? callSites.get(props) : undefined
}

/**
 * React's dev JSX factory, plus `data-src="file:line"` on every DOM element in design mode, and
 * each component element's call site in `callSites`.
 * Apps opt in with `"jsxImportSource": "@harness/design-kit"` in tsconfig.
 */
export const jsxDEV: typeof reactJsxDEV = (type, props, key, isStatic, source, self) => {
  if (!isDesignMode()) {
    return reactJsxDEV(type, props, key, isStatic, source, self)
  }
  const src = sourceAttribute(source)
  if (typeof type !== 'string') {
    const element = reactJsxDEV(type, props, key, isStatic, source, self)
    // React copies the props when they carry a `key`, so record the element's, not the argument.
    const made = (element as { props?: unknown }).props
    if (src && typeof made === 'object' && made !== null) {
      callSites.set(made, src)
    }
    return element
  }
  const current = props as Record<string, unknown> | null
  if (src && !UNSTAMPED.has(type) && current?.['data-src'] === undefined) {
    return reactJsxDEV(type, { ...current, 'data-src': src }, key, isStatic, source, self)
  }
  return reactJsxDEV(type, props, key, isStatic, source, self)
}
