import 'server-only'
import { stub } from '@harness/design-kit'
import { requireSession } from './access'
import type { Decision, DesignTest, FeatureRef, Prd } from './types'

/**
 * STUB: The feature's decision log in log order, empty before the first decision. Real: parses
 * `docs/features/<feature>/decisions.md` in the feature's working tree (or reads the `decision`
 * table): one entry per `**D<n>.**`, split into Q, A and Why, with `byAgent` true for `_(agent)_`.
 * Throws when the log can't be read; the tab shows its own message. Refuses without a session:
 * throws "You're signed out. Sign in again to keep going."
 */
export async function getDecisions(ref: FeatureRef): Promise<Decision[]> {
  await requireSession()
  return stub('001-feature-chat-screen/get-decisions', ref)
}

/**
 * STUB: The feature's design tests in T-number order, empty before the first test. Real: parses
 * `docs/features/<feature>/tests.md` in the feature's working tree: one entry per `## T<n>.`
 * section, with its Arrange, Act and Assert paragraphs. Throws when the file can't be read; the
 * tab shows its own message. Refuses without a session: throws "You're signed out. Sign in again
 * to keep going."
 */
export async function getDesignTests(ref: FeatureRef): Promise<DesignTest[]> {
  await requireSession()
  return stub('001-feature-chat-screen/get-design-tests', ref)
}

/**
 * STUB: The feature's PRD and its slices, or null before the PRD exists. Real: reads
 * `docs/features/<feature>/prd.md` for the markdown and `slices.toml` (plus any `slices-2.toml`)
 * in the feature's working tree for the slices; `slices` is empty until the PRD is cut. Throws
 * when a file can't be read; the tab shows its own message. Refuses without a session: throws
 * "You're signed out. Sign in again to keep going."
 */
export async function getPrd(ref: FeatureRef): Promise<Prd | null> {
  await requireSession()
  return stub('001-feature-chat-screen/get-prd', ref)
}
