// The kit as server code sees it (the `react-server` export condition).
import type { ReactNode } from 'react'
import { isDesignMode } from './mode'
import { DesignOverlay } from './overlay'
import { PARENT_ORIGIN_ENV, parseParentOrigin } from './pick'
import { forcedStubStates, listStubs } from './stub'
import { StubRefresh } from './stub-refresh'
import { TweakProvider } from './tweaks'
import { readTweaks } from './tweaks-file'

export { isDesignMode } from './mode'
export { type DesignKitPickMessage, isPickMessage, PICK_MESSAGE_TYPE } from './pick'
export { stub, stubAction } from './stub'
export type { StubInfo, StubState } from './stub-states'
export { Stubbed } from './stubbed'
export type { TweakSpec, TweakValue } from './tweak-spec'
export { useTweak } from './tweaks'

/**
 * Wrap the root layout's children in it. In design mode it adds the tweak values, the overlay
 * and the stub refresh; otherwise it renders the children and nothing else. The overlay posts
 * picks to the origin in `DESIGN_KIT_PARENT_ORIGIN`, read here on the server each time the layout
 * renders, and to its own origin when that is unset.
 */
export async function DesignKit({ children }: { children: ReactNode }) {
  if (!isDesignMode()) {
    return children
  }
  const [tweaks, stubs, states] = await Promise.all([readTweaks(), listStubs(), forcedStubStates()])
  const parentOrigin = parseParentOrigin(process.env[PARENT_ORIGIN_ENV])
  return (
    <TweakProvider initial={tweaks}>
      {children}
      <DesignOverlay stubs={stubs} states={states} parentOrigin={parentOrigin} />
      <StubRefresh />
    </TweakProvider>
  )
}
