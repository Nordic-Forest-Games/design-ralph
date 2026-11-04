// No `server-only`: the composer checks the same limits before it sends (D92).
import type { SendMessageInput } from './types'

/** The most characters a message may hold. */
export const MAX_MESSAGE_LENGTH = 10_000

/** The most elements a message may carry. */
export const MAX_PICKS = 10

export const MESSAGE_TOO_LONG_ERROR = `Your message is too long: keep it under ${MAX_MESSAGE_LENGTH.toLocaleString('en-US')} characters.`

export const TOO_MANY_PICKS_ERROR = `Pick at most ${MAX_PICKS} elements.`

/** The server's word for an empty or whitespace-only message. Send is disabled on one, so the composer never shows it. */
export const EMPTY_MESSAGE_ERROR = 'Write a message before sending.'

/**
 * Why a message can't be sent, or null when it can (D92): empty or only whitespace, over
 * `MAX_MESSAGE_LENGTH` characters, or more than `MAX_PICKS` picks. The composer and the server
 * both call it, so the numbers and the messages never drift apart.
 */
export function sendMessageLimitError({ text, picks }: SendMessageInput): string | null {
  if (!text.trim()) {
    return EMPTY_MESSAGE_ERROR
  }
  // UTF-16 units never count fewer than characters, so the spread only runs on long text.
  if (text.length > MAX_MESSAGE_LENGTH && [...text].length > MAX_MESSAGE_LENGTH) {
    return MESSAGE_TOO_LONG_ERROR
  }
  if (picks.length > MAX_PICKS) {
    return TOO_MANY_PICKS_ERROR
  }
  return null
}
