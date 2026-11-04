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
 * React's dev JSX factory, plus `data-src="file:line"` on every DOM element in design mode.
 * Apps opt in with `"jsxImportSource": "@harness/design-kit"` in tsconfig.
 */
export const jsxDEV: typeof reactJsxDEV = (type, props, key, isStatic, source, self) => {
  if (isDesignMode() && typeof type === 'string' && !UNSTAMPED.has(type)) {
    const src = sourceAttribute(source)
    const current = props as Record<string, unknown> | null
    if (src && current?.['data-src'] === undefined) {
      return reactJsxDEV(type, { ...current, 'data-src': src }, key, isStatic, source, self)
    }
  }
  return reactJsxDEV(type, props, key, isStatic, source, self)
}
