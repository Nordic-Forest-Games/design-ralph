'use client'
import { useChatSession } from '../shared/chat-session'
import { UserMessage } from './user-message'

/** What the user sent from this page, after the transcript the server rendered (D27). */
export function SentMessages() {
  const { sent } = useChatSession()
  return sent.map(({ key, entry }) => <UserMessage key={key} entry={entry} />)
}
