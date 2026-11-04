import 'server-only'
import { stub } from '@harness/design-kit'
import { requireSession } from './access'
import type { FeaturePreview, FeatureRef } from './types'

/**
 * STUB: Where the feature's preview stands. Real: asks the preview runtime (D85): `running` with
 * its URL on its own port, `http://<harness host>:<port>` (D90), once `next dev` answers HTTP;
 * `starting` while it boots, including right after this call started a preview that had stopped
 * when idle; `failed` with the last non-empty line `next dev` wrote to stderr when it exited, or
 * "Didn't answer on port <port> within 60 s." (D101). Never null: opening the chat starts a
 * stopped preview. Throws when the runtime can't be reached; the tab shows its own message.
 * Refuses without a session: throws "You're signed out. Sign in again to keep going." In the stub,
 * `empty` is `starting` and `partial` is `failed`.
 */
export async function getPreview(ref: FeatureRef): Promise<FeaturePreview> {
  await requireSession()
  return stub('001-feature-chat-screen/get-preview', ref)
}

/**
 * STUB: Restarts the feature's preview. Real: the preview runtime stops the feature's `next dev`
 * if it runs and starts it again, possibly on another port, and returns `starting` at once,
 * without waiting for the app to answer (D100). Refuses with "Couldn't restart the preview. Try
 * again in a moment." when the runtime can't be reached. Refuses without a session: throws
 * "You're signed out. Sign in again to keep going."
 */
export async function restartPreview(ref: FeatureRef): Promise<FeaturePreview> {
  await requireSession()
  return stub('001-feature-chat-screen/restart-preview', ref)
}
