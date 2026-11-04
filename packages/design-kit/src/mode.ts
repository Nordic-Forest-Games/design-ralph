/**
 * Design mode is on only under `next dev` started with DESIGN_MODE=1. `withDesignKit` inlines the
 * flag at compile time, so a production build drops every design-mode branch.
 */
export function isDesignMode(): boolean {
  return process.env.DESIGN_MODE === '1'
}
