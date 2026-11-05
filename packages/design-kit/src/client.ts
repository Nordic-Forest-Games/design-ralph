// The kit as client code sees it (the default export condition). TypeScript reads its types from
// here too, so it has the same exports as server.tsx; the server-only ones throw.
import type { ReactNode } from 'react'

export { useRetryOnHotUpdate } from './hot-update'
export { isDesignMode } from './mode'
export { type DesignKitPickMessage, isPickMessage, PICK_MESSAGE_TYPE } from './pick'
export type { StubInfo, StubState } from './stub-states'
export { Stubbed } from './stubbed'
export type { TweakSpec, TweakValue } from './tweak-spec'
export { useTweak } from './tweaks'

function serverOnly(name: string): never {
  throw new Error(
    `${name} is server code: call it from a server component, a server action or a route handler`
  )
}

/** Stand-in for a data function the backend doesn't have yet. Server code only. */
export async function stub<T>(_id: string, _input?: unknown): Promise<T> {
  return serverOnly('stub()')
}

/** Stand-in for an action; echoes its input over the stub's value. Server code only. */
export async function stubAction<T>(_id: string, _input?: unknown): Promise<T> {
  return serverOnly('stubAction()')
}

/** Wrap the root layout's children in it. Server component only. */
export async function DesignKit(_props: { children: ReactNode }): Promise<ReactNode> {
  return serverOnly('<DesignKit>')
}
