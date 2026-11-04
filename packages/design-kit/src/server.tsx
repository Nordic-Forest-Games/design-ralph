// The kit as server code sees it (the `react-server` export condition).
import type { ReactNode } from 'react'
import { isDesignMode } from './mode'
import { DesignOverlay } from './overlay'
import { forcedStubStates, listStubs } from './stub'
import { TweakProvider } from './tweaks'
import { readTweaks } from './tweaks-file'

export { isDesignMode } from './mode'
export { stub, stubAction } from './stub'
export type { StubInfo, StubState } from './stub-states'
export { Stubbed } from './stubbed'
export type { TweakSpec, TweakValue } from './tweak-spec'
export { useTweak } from './tweaks'

/**
 * Wrap the root layout's children in it. In design mode it adds the tweak values and the
 * overlay; otherwise it renders the children and nothing else.
 */
export async function DesignKit({ children }: { children: ReactNode }) {
  if (!isDesignMode()) {
    return children
  }
  const [tweaks, stubs, states] = await Promise.all([readTweaks(), listStubs(), forcedStubStates()])
  return (
    <TweakProvider initial={tweaks}>
      {children}
      <DesignOverlay stubs={stubs} states={states} />
    </TweakProvider>
  )
}
