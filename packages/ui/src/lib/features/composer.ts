import 'server-only'
import { stub, stubAction } from '@harness/design-kit'
import { requireSession } from './access'
import type {
  ChatConnection,
  ChatState,
  FeatureRef,
  SendMessageInput,
  UserMessageEntry,
} from './types'

/**
 * STUB: Where the feature's chat session stands. Real: `turnRunning` is true from the moment a
 * `user` message is written to the session's stdin until its `result` event arrives, and false
 * when the session is idle or not running. `connection` is `connected` while the session's process
 * is up, `reconnecting` while a new process is starting with `--resume <session-id>` after a crash
 * or an idle stop, and `disconnected` when that didn't come back. Throws when the session manager
 * can't be reached; `readChatState` turns that into `disconnected`. Refuses without a session:
 * throws "You're signed out. Sign in again to keep going." In the stub, `success` is mid-turn,
 * `empty` is idle, `partial` is `reconnecting`, and `error` is the read failing, which the screen
 * shows as `disconnected`.
 */
export async function getChatState(feature: FeatureRef): Promise<ChatState> {
  await requireSession()
  return stub('001-feature-chat-screen/get-chat-state', feature)
}

/**
 * The chat state for the screen. When it can't be read the session can't be reached either, so
 * the chat shows as disconnected, with Retry, instead of the route's error page. The real error
 * is logged on the server, not shown. A missing session is not an unreadable state: it throws
 * before the read, instead of showing as disconnected.
 */
export async function readChatState(feature: FeatureRef): Promise<ChatState> {
  await requireSession()
  try {
    return await getChatState(feature)
  } catch (error) {
    console.error("Couldn't read the chat state.", error)
    return { turnRunning: false, connection: 'disconnected' }
  }
}

/**
 * STUB: Starts a new chat process for the feature's session. Real: starts the session's
 * `claude -p` stream-json process with `--resume <session-id>` in the feature's working tree and
 * returns `reconnecting` at once, without waiting for it to answer; the chat state turns
 * `connected` when it does. Returns the current connection without starting a second process when
 * one is up or starting: two processes on one session fork its history. Refuses with "Couldn't
 * reconnect to the chat. Try again in a moment." when the session manager can't be reached.
 * Refuses without a session: throws "You're signed out. Sign in again to keep going."
 */
export async function reconnectChat(feature: FeatureRef): Promise<ChatConnection> {
  await requireSession()
  return stub('001-feature-chat-screen/reconnect-chat', feature)
}

/**
 * STUB: Sends the user's message, with the elements they picked, to the feature's chat agent.
 * Real: writes it to the chat session's stdin as a stream-json `user` message, the picks as lines
 * after the text, one each (D116): `Picked: <component> (<file:line>)`, then
 * ` in <owner component> (<owner file:line>)` when the pick has an owner, then its text as a JSON
 * string when it has one, as in `Picked: Badge (packages/ui/src/components/ui/badge.tsx:11) in
 * QuestionCard (packages/ui/src/app/(app)/p/[project]/[feature]/chat/question-card.tsx:120)
 * "Recommended"`. Returns the entry the transcript now holds, `queued` when a turn is running or
 * the session isn't connected (the message is held and written once the session is back) and
 * `read` otherwise. Refuses with "Couldn't send your
 * message. Try again in a moment." when the harness can't take the message (the session manager
 * can't be reached). Refuses without a session: throws "You're signed out. Sign in again to keep
 * going." Refuses with `sendMessageLimitError(input)` from `./limits` (D92) when the text is empty or
 * only whitespace, is over `MAX_MESSAGE_LENGTH` characters, or the picks are over `MAX_PICKS`:
 * the same numbers and messages as the composer, whose action checks them first.
 */
export async function sendMessage(
  feature: FeatureRef,
  input: SendMessageInput
): Promise<UserMessageEntry> {
  await requireSession()
  const { turnRunning, connection } = await readChatState(feature)
  // The stub has no session to give the message an id, so it makes one up.
  return stubAction('001-feature-chat-screen/send-message', {
    ...input,
    id: `sent-${crypto.randomUUID()}`,
    status: turnRunning || connection !== 'connected' ? 'queued' : 'read',
  })
}

/**
 * STUB: Stops the agent's running turn. Real: sends the chat session an `interrupt` control
 * request. The turn ends and the session stays alive, so the next message still has the whole
 * history. Does nothing when no turn is running. Refuses with "Couldn't stop the agent. Try again
 * in a moment." when the session can't be reached. Refuses without a session: throws "You're
 * signed out. Sign in again to keep going."
 */
export async function stopTurn(feature: FeatureRef): Promise<void> {
  await requireSession()
  await stub('001-feature-chat-screen/stop-turn', feature)
}
