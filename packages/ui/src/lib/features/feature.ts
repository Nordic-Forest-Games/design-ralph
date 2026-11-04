import 'server-only'
import { stub } from '@harness/design-kit'
import { requireSession } from './access'
import type { FeatureRef, FeatureSummary } from './types'

/**
 * STUB: The feature a URL names, or null when the project or the feature doesn't exist (D94: the
 * screen then shows its 404). Real: looks up the `feature` row by project slug and feature slug
 * and returns the fields the screen needs; null when there is no such project or no such feature
 * in it. Refuses without a session: throws "You're signed out. Sign in again to keep going." In
 * the stub, `empty` is null, which shows the 404; nothing else tells a stub which features exist.
 */
export async function getFeature(ref: FeatureRef): Promise<FeatureSummary | null> {
  await requireSession()
  return stub('001-feature-chat-screen/get-feature', ref)
}

/**
 * STUB: The feature whose chat had the latest activity, where `/` sends the user (D7), or null when
 * no feature exists. Real: the `feature` row with the latest `chat_event` (D86), by that event's
 * time; when no feature's chat has events yet, the newest feature by creation time. Returns its
 * project slug and feature slug. Refuses without a session: throws "You're signed out. Sign in
 * again to keep going." In the stub, `empty` is null, which shows "No features yet".
 */
export async function getLatestFeature(): Promise<FeatureRef | null> {
  await requireSession()
  return stub('001-feature-chat-screen/get-latest-feature')
}
