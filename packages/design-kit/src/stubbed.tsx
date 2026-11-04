import type { ReactNode } from 'react'
import { isDesignMode } from './mode'

/**
 * Marks UI fed by stubs, so design mode can outline it. Renders nothing extra outside design
 * mode. The slice that replaces the stub removes the wrapper with it.
 */
export function Stubbed({ by, children }: { by: string | string[]; children: ReactNode }) {
  if (!isDesignMode()) {
    return children
  }
  return (
    <div data-stub={[by].flat().join(' ')} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
