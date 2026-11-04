import 'server-only'
import { stub, stubAction } from '@harness/design-kit'
import { requireSession } from './access'
import type { AnsweredQuestion, AnswerQuestionInput, FeatureRef, TranscriptEntry } from './types'

/**
 * STUB: The feature's chat so far, oldest entry first, empty for a brand-new chat. Real: folds the
 * persisted stream-json events of the feature's chat session, in order: a user turn becomes a
 * `user` entry (`queued` until the agent reads it, with the elements picked for it), assistant
 * text an `agent` entry (`unfinished: 'writing'` while its text still streams in, `'stopped'` when
 * the turn was interrupted or the session restarted before the message ended), each question of
 * an `AskUserQuestion` request a `question` entry (`answer` null until replied to),
 * `task_started` and `task_notification` one `builder` entry (`running` until notified, then
 * `done`, or `failed` with the notification's summary as its reason; `stopped` when the user
 * interrupted it or the session restarted while it ran), and the other tool calls between two
 * messages one `work` entry. Throws when the session's events can't be read; the chat shows its
 * own message. Refuses without a session: throws "You're signed out. Sign in again to keep
 * going." In the stub, `partial` ends with a stopped message and a message still being written.
 */
export async function getTranscript(feature: FeatureRef): Promise<TranscriptEntry[]> {
  await requireSession()
  return stub('001-feature-chat-screen/get-transcript', feature)
}

/**
 * STUB: Records the user's answer to one question. Real: stores it on the question entry, and once
 * every question of its `requestId` has an answer replies to the pending `can_use_tool` control
 * request with `updatedInput.answers`, keyed by question text, the chosen label or the free text
 * as the value (a multi-select question's labels, then its free text if any, joined with ", ").
 * Refuses with "The agent isn't waiting for this answer any more. Send it as a message instead."
 * when the request is gone (turn interrupted, session restarted). Refuses without a session:
 * throws "You're signed out. Sign in again to keep going."
 */
export async function answerQuestion(
  _feature: FeatureRef,
  input: AnswerQuestionInput
): Promise<AnsweredQuestion> {
  await requireSession()
  return stubAction('001-feature-chat-screen/answer-question', input)
}
