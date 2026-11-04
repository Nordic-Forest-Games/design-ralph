'use server'
import { requireSession } from './access'
import { reconnectChat, sendMessage, stopTurn } from './composer'
import { sendMessageLimitError } from './limits'
import type {
  FeatureRef,
  ReconnectChatResult,
  SendMessageInput,
  SendMessageResult,
  StopTurnResult,
} from './types'

/**
 * The server action behind Send: the message as the chat holds it, or the message to show in the
 * composer. Refuses a signed-out caller (D93), then a message over the limits (D92), with the same
 * messages as the composer.
 */
export async function sendMessageAction(
  feature: FeatureRef,
  input: SendMessageInput
): Promise<SendMessageResult> {
  try {
    await requireSession()
    const refused = sendMessageLimitError(input)
    if (refused) {
      return { error: refused }
    }
    return { sent: await sendMessage(feature, input) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Something went wrong. Try again.' }
  }
}

/** The server action behind Stop: that the turn was stopped, or the message to show in the composer. */
export async function stopTurnAction(feature: FeatureRef): Promise<StopTurnResult> {
  try {
    await requireSession()
    await stopTurn(feature)
    return { stopped: true }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Something went wrong. Try again.' }
  }
}

/** The server action behind Retry: the connection as it now stands, or the message to show in the banner. */
export async function reconnectChatAction(feature: FeatureRef): Promise<ReconnectChatResult> {
  try {
    await requireSession()
    return { connection: await reconnectChat(feature) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Something went wrong. Try again.' }
  }
}
